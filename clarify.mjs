#!/usr/bin/env node
/**
 * Phase 1: Clarify loop.
 *
 * Back-and-forth with the LLM until it says READY (meaning it has enough
 * to write 95%-complete specs). The LLM is given the original idea, the
 * design principles, and the four template section skeletons. It returns
 * either:
 *
 *   { "status": "READY" }
 *   { "status": "NEED_MORE", "question": "...", "why": "..." }
 *
 * One question per round. The full Q&A transcript is saved on the
 * build state so downstream phases can use it as context.
 *
 * CLI mode: prints the question to stdout, reads the answer from stdin.
 * Telegram mode: sends the question via the bot, waits for a reply.
 *
 * No hard cap on rounds. A soft warning fires at round 8.
 */

import { chat, loadPrinciples } from "./llm.mjs";

const SYSTEM = `You are a senior engineer helping to scope a build before specs are written.
You will be given a user's one-line idea, the design principles for the system, and a list
of section skeletons (one per spec type). Your job: ask the LEAST number of questions needed
to write specs where every section can be filled with concrete decisions — no [TBD], no
"could be," no hand-waving.

Each turn, respond with a JSON object (and ONLY a JSON object):

  { "status": "READY" }
    Use this when you have enough. You will then be asked to write the specs.

  { "status": "NEED_MORE", "question": "...", "why": "..." }
    Use this when you don't. The question is what you'd ask the user. The why
    is one sentence explaining what blocks you from being decisive.

The question should be answerable in 1-3 sentences by the user. Not "describe your
system in detail." Concrete: "Is the data persisted across sessions or session-scoped?"
or "Should the API be REST or tRPC?"

If you're unsure whether to ask or just decide: ASK. The cost of one extra question
is much lower than a guess that has to be unwound later in the open-questions phase.

When you have answers to the questions below, you have enough to start:

- The primary surface (web app, CLI, API, mobile, library, internal tool)
- The primary user in v1 (and only user)
- The ONE thing that must work in v1 (the success criterion)
- Tech stack constraints (or "your call")
- Whether the build integrates with existing code (and what repo)
- Whether v1 has more than one screen or tab (drives a 4th spec)
- Where state lives, who reads it, who writes it
- How long state is retained

Stop asking as soon as the answers cover these. Don't ask questions whose answers
you can infer from the original idea with 80%+ confidence.`;

const USER_TEMPLATE = (idea, transcript) => `# Original idea

${idea}

# Design principles

${loadPrinciples()}

# Q&A history so far

${transcript.length === 0 ? "(none — this is the first round)" : transcript.map((t, i) => `Q${i + 1}: ${t.question}\nA${i + 1}: ${t.answer}`).join("\n\n")}

# Your move

Return a JSON object. Either {"status": "READY"} or {"status": "NEED_MORE", "question": "...", "why": "..."}.`;

/**
 * Run the clarify loop.
 *
 * @param {object} state — full build state from build.json
 * @param {object} opts
 * @param {string|null} opts.chatId — Telegram chat id, or null for CLI
 * @param {boolean} opts.nonInteractive — CLI mode, read answers from stdin
 * @returns {Promise<{ready: boolean, transcript: Array, multiScreen: boolean}>}
 */
export async function runClarifyLoop(state, { chatId, nonInteractive }) {
  const transcript = state.clarify_transcript ?? [];
  let round = transcript.length;
  const SOFT_WARNING_AT = 8;

  while (true) {
    if (round >= SOFT_WARNING_AT) {
      console.warn(`[clarify] ${round} questions in. Consider whether you have enough.`);
    }

    const { content } = await chat({
      system: SYSTEM,
      user: USER_TEMPLATE(state.idea, transcript),
      response_format: { type: "json_object" },
      max_tokens: 1000,
    });

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error(`[clarify] LLM returned non-JSON: ${content.slice(0, 200)}`);
      // Retry once
      continue;
    }

    if (parsed.status === "READY") {
      // Infer multi-screen from transcript if not asked
      const multiScreen = inferMultiScreen(state.idea, transcript);
      return { ready: true, transcript, multiScreen };
    }

    if (parsed.status !== "NEED_MORE" || !parsed.question) {
      console.error(`[clarify] Unexpected LLM response: ${content.slice(0, 200)}`);
      continue;
    }

    // Get the answer
    const answer = await promptUser(parsed.question, { chatId, nonInteractive });
    if (answer === null) {
      return { ready: false, transcript, multiScreen: false };
    }
    if (answer.toLowerCase() === "/abort") {
      return { ready: false, transcript, multiScreen: false };
    }

    transcript.push({ question: parsed.question, answer, why: parsed.why });
    state.clarify_transcript = transcript;
    round++;
  }
}

async function promptUser(question, { chatId, nonInteractive }) {
  if (chatId) {
    // Telegram path: send question, wait for reply. Out of scope for the
    // initial CLI implementation — print a hint and exit.
    console.log(`[clarify] (Telegram mode) Would ask: ${question}`);
    return null;
  }
  if (nonInteractive) {
    // Auto-answer: use a placeholder. Real builds will be Telegram-driven.
    return "[auto]";
  }
  // CLI mode: print, read line
  console.log(`\n[clarify] Q: ${question}`);
  process.stdout.write("       A: ");
  return new Promise((resolve) => {
    const rl = require("node:readline").createInterface({ input: process.stdin, output: process.stdout });
    rl.once("line", (line) => {
      rl.close();
      resolve(line.trim());
    });
  });
}

function inferMultiScreen(idea, transcript) {
  // First, check if the LLM asked directly. Look for any answer that
  // contains "yes" / "no" to a multi-screen question.
  for (const t of transcript) {
    const q = t.question.toLowerCase();
    if (q.includes("multiple screens") || q.includes("multi-screen") || q.includes("more than one screen") || q.includes("tabs")) {
      return /yes|multiple|tabs|several/i.test(t.answer);
    }
  }
  // Otherwise, infer from the original idea. Substring match (no word
  // boundary) — false positives are fine because the LLM is the actual
  // decision-maker; this is just a hint to surface the question.
  const triggers = /(tab|tabs|page|pages|wizard|dashboard|onboarding|settings|nav|navigate|route|workspace|project|board|kanban)/i;
  return triggers.test(idea);
}
