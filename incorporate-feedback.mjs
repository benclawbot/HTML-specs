#!/usr/bin/env node
/**
 * Phase 3.5: Incorporate feedback.
 *
 * After the final review, the user can reply with feedback instead of
 * clicking Approve. This module takes that feedback, asks the LLM to
 * emit section-level fixes, applies them, and the bot re-sends the
 * final review message with [🆕 Updated] label.
 *
 * Same fix format as open-questions.mjs. Hard cap of 3 feedback rounds
 * per build (tracked in state.feedback_rounds).
 *
 * Returns the diff summary for the bot to display in the re-review message.
 */

import fs from "node:fs";
import path from "node:path";
import { chat } from "./llm.mjs";

const MAX_ROUNDS = 3;

const SYSTEM = `You are a senior engineer applying user feedback to an existing spec set.

You will be given:
- The user's feedback (free-form text, may include quoted HTML excerpts)
- The full current spec set
- A list of section markers (the <h2>/<h3> headings in each file)

Your job: identify which file(s) and section(s) need to change to reflect the
feedback, and emit a "fixes" array. Each fix has file, section, old (the exact
text to find), and new (the replacement text).

If the feedback is unclear or conflicts with itself, return:
  { "fixes": [], "clarification": "..." }
and the user will be asked to clarify.

Return JSON:
{
  "fixes": [
    { "file": "<filename>", "section": "<h2 or h3 heading>", "old": "<exact substring of current spec>", "new": "<replacement text>", "why": "<one-line reason>" }
  ],
  "clarification": "<if the feedback is unclear, what to ask>"
}

Be PRECISE about the old/new strings. They must match exactly (whitespace and all).
If the section is large and only part changes, capture a small surrounding context
in both old and new to make the match reliable.`;

/**
 * @param {object} state
 * @param {string} buildDir
 * @param {string} feedback — the user's free-form feedback text
 * @returns {Promise<{applied: number, failed: number, clarification: string|null, summary: string}>}
 */
export async function runFeedbackLoop(state, buildDir, feedback) {
  if (state.feedback_rounds >= MAX_ROUNDS) {
    return {
      applied: 0,
      failed: 0,
      clarification: `Three rounds of feedback already used. Commit current specs and start the build with what we have. Remaining concerns become build-time issues.`,
      summary: "Max feedback rounds reached.",
    };
  }

  const allSpecs = readAllSpecs(buildDir, state);
  const sectionMarkers = extractSectionMarkers(allSpecs);

  const { content } = await chat({
    system: SYSTEM,
    user: `# User feedback\n\n${feedback}\n\n# Section markers in each file\n\n${sectionMarkers}\n\n# Current spec set\n\n${allSpecs}\n\n# Your output\n\nJSON object: {"fixes": [...], "clarification": "..."}`,
    response_format: { type: "json_object" },
    max_tokens: 8000,
    temperature: 0.2,
  });

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return {
      applied: 0,
      failed: 0,
      clarification: "LLM returned non-JSON; feedback may be malformed. Try rephrasing.",
      summary: "Parse error.",
    };
  }

  if (parsed.clarification && (!parsed.fixes || parsed.fixes.length === 0)) {
    return { applied: 0, failed: 0, clarification: parsed.clarification, summary: "Needs clarification." };
  }

  const failed = [];
  const applied = [];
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
    applied.push(fix);
  }

  state.feedback_rounds = (state.feedback_rounds ?? 0) + 1;

  // Update manifest history
  const manifest = JSON.parse(fs.readFileSync(path.join(buildDir, "manifest.json"), "utf8"));
  manifest.feedback_rounds = state.feedback_rounds;
  manifest.history = manifest.history ?? [];
  manifest.history.push({
    ts: new Date().toISOString(),
    event: "feedback_round",
    files_changed: [...new Set(applied.map((f) => f.file))],
    failed_count: failed.length,
  });
  fs.writeFileSync(path.join(buildDir, "manifest.json"), JSON.stringify(manifest, null, 2));

  // Build a human-readable summary
  const lines = [];
  for (const f of applied) {
    lines.push(`✓ ${f.file} > ${f.section}: ${f.why ?? "(no reason given)"}`);
  }
  for (const f of failed) {
    lines.push(`✗ ${f.file} > ${f.section}: ${f.reason}`);
  }
  const summary = lines.length > 0 ? lines.join("\n") : "No changes made.";

  return {
    applied: applied.length,
    failed: failed.length,
    clarification: null,
    summary,
  };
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
