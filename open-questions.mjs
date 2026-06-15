#!/usr/bin/env node
/**
 * Phase 3: Open-questions loop.
 *
 * Walks the open_questions array from the manifest, one at a time.
 * For each question, gets the user's answer and asks the LLM to apply
 * a fix to the affected section(s) of the affected spec(s).
 *
 * The fix format is a JSON object:
 *
 *   {
 *     "fixes": [
 *       { "file": "backend.html", "section": "API contract", "old": "...", "new": "..." }
 *     ],
 *     "remaining": ["..."]   // any questions the LLM still can't decide
 *   }
 *
 * We apply fixes by string-replace on (section, old → new). If a fix
 * can't be applied (section moved, old text not found), we report it
 * to the user and ask them to clarify.
 *
 * Loop ends when:
 *   - the open_questions list is empty
 *   - the user says "ship it as-is" / "skip the rest"
 *   - we hit an unfixable section and need user input
 */

import fs from "node:fs";
import path from "node:path";
import { chat, loadPrinciples } from "./llm.mjs";

const SYSTEM = `You are a senior engineer applying a single decision to an existing spec set.

You will be given:
- One open question (the decision)
- The user's answer
- The full current spec set
- A list of section markers (the L<h2>/<h3> headings in each file)

Your job: identify which file(s) and section(s) need to change to reflect the decision,
and emit a "fixes" array. Each fix has file, section, old (the exact text to find),
and new (the replacement text).

If the decision doesn't change any section (e.g. it's about the build environment,
not the spec), return an empty fixes array.

If the decision creates a need for another question (e.g. "30 days" → "what happens
to existing data older than 30 days at launch?"), include that follow-up in the
"remaining" array.

Return only a JSON object:
{
  "fixes": [
    { "file": "<filename>", "section": "<h2 or h3 heading>", "old": "<exact substring of current spec>", "new": "<replacement text>" }
  ],
  "remaining": ["<follow-up question 1>", ...]
}

Be PRECISE about the old/new strings. They must match exactly (whitespace and all).
If the section is large and only part changes, capture a small surrounding context
in both old and new to make the match reliable.`;

/**
 * @param {object} state
 * @param {string} buildDir
 * @param {object} opts
 * @returns {Promise<{remaining: string[]}>}
 */
export async function runOpenQuestionsLoop(state, buildDir, { chatId, nonInteractive }) {
  const manifest = JSON.parse(fs.readFileSync(path.join(buildDir, "manifest.json"), "utf8"));
  let open_questions = [...(state.open_questions ?? manifest.open_questions ?? [])];

  while (open_questions.length > 0) {
    const question = open_questions[0];
    const answer = await promptUser(`[open Q] ${question}`, { chatId, nonInteractive });
    if (answer === null || /^(ship it as-is|skip the rest|\/abort)$/i.test(answer)) {
      break;
    }

    // Ask the LLM to apply the fix
    const allSpecs = readAllSpecs(buildDir, state);
    const sectionMarkers = extractSectionMarkers(allSpecs);

    const { content } = await chat({
      system: SYSTEM,
      user: `# Decision\n\nQ: ${question}\nA: ${answer}\n\n# Section markers in each file\n\n${sectionMarkers}\n\n# Current spec set\n\n${allSpecs}\n\n# Your output\n\nJSON object: {"fixes": [...], "remaining": [...]}`,
      response_format: { type: "json_object" },
      max_tokens: 8000,
      temperature: 0.2,
    });

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error(`[open-q] LLM returned non-JSON: ${content.slice(0, 200)}`);
      continue;
    }

    // Apply fixes
    const failed = [];
    for (const fix of parsed.fixes ?? []) {
      const filePath = path.join(buildDir, fix.file);
      if (!fs.existsSync(filePath)) {
        failed.push({ fix, reason: `file ${fix.file} does not exist` });
        continue;
      }
      const current = fs.readFileSync(filePath, "utf8");
      if (!current.includes(fix.old)) {
        failed.push({ fix, reason: `old text not found in ${fix.file}` });
        continue;
      }
      const updated = current.replace(fix.old, fix.new);
      fs.writeFileSync(filePath, updated);
      console.log(`[open-q] Applied fix to ${fix.file} > ${fix.section}`);
    }

    if (failed.length > 0) {
      console.warn(`[open-q] ${failed.length} fix(es) could not be applied:`);
      for (const f of failed) console.warn(`  - ${f.fix.file} > ${f.fix.section}: ${f.reason}`);
    }

    // Remove the question we just answered; add any follow-ups
    open_questions = open_questions.slice(1);
    if (parsed.remaining && parsed.remaining.length > 0) {
      open_questions.push(...parsed.remaining);
    }
  }

  // Update manifest with the final open_questions list
  manifest.open_questions = open_questions;
  fs.writeFileSync(path.join(buildDir, "manifest.json"), JSON.stringify(manifest, null, 2));

  return { remaining: open_questions };
}

function readAllSpecs(buildDir, state) {
  const manifest = JSON.parse(fs.readFileSync(path.join(buildDir, "manifest.json"), "utf8"));
  const out = [];
  for (const [name, filename] of Object.entries(manifest.specs)) {
    out.push(`\n## ${name} (${filename})\n\n${fs.readFileSync(path.join(buildDir, filename), "utf8")}`);
  }
  return out.join("\n");
}

function extractSectionMarkers(allSpecs) {
  // For each spec, list the h2 and h3 headings. This is the navigation
  // map the LLM uses to target its fixes.
  const lines = allSpecs.split("\n");
  const out = [];
  let currentFile = "";
  for (const line of lines) {
    const fileMatch = line.match(/^## (\S+) \((\S+)\)/);
    if (fileMatch) {
      currentFile = fileMatch[2];
      out.push(`\nFile: ${currentFile}`);
    }
    const h2 = line.match(/<h2[^>]*>(.*?)<\/h2>/);
    const h3 = line.match(/<h3[^>]*>(.*?)<\/h3>/);
    if (h2) out.push(`  <h2>${stripTags(h2[1])}</h2>`);
    if (h3) out.push(`  <h3>${stripTags(h3[1])}</h3>`);
  }
  return out.join("\n");
}

function stripTags(s) {
  return s.replace(/<[^>]+>/g, "").trim();
}

async function promptUser(question, { chatId, nonInteractive }) {
  if (chatId) {
    console.log(`[open-q] (Telegram mode) Would ask: ${question}`);
    return null;
  }
  if (nonInteractive) {
    return "[auto]";
  }
  console.log(`\n${question}`);
  process.stdout.write("A: ");
  return new Promise((resolve) => {
    const rl = require("node:readline").createInterface({ input: process.stdin, output: process.stdout });
    rl.once("line", (line) => {
      rl.close();
      resolve(line.trim());
    });
  });
}
