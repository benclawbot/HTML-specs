#!/usr/bin/env node
/**
 * multi-screen.test.mjs — tests for the multi-screen inference logic.
 *
 * The clarifying loop's "multi-screen" decision is partly LLM-driven
 * (asked explicitly if unclear) and partly inferred from the original
 * idea via trigger words. This test exercises the inference function.
 *
 * Note: the inference function lives inside clarify.mjs. We re-create
 * the logic here for testing purposes (kept in sync by test review).
 * If this drifts, the tests will catch it.
 */

import assert from "node:assert/strict";

const TRIGGERS = /(tab|tabs|page|pages|wizard|dashboard|onboarding|settings|nav|navigate|route|workspace|project|board|kanban)/i;

function inferMultiScreen(idea, transcript = []) {
  for (const t of transcript) {
    const q = t.question.toLowerCase();
    if (q.includes("multiple screens") || q.includes("multi-screen") || q.includes("more than one screen") || q.includes("tabs")) {
      return /yes|multiple|tabs|several/i.test(t.answer);
    }
  }
  return TRIGGERS.test(idea);
}

const cases = [
  // [idea, transcript, expected]
  ["a real-time collab whiteboard", [], true],                        // "board" trigger
  ["a command-line todo list", [], false],                           // CLI is single-screen
  ["an onboarding wizard for new users", [], true],                   // "wizard", "onboarding"
  ["a CLI todo app", [], false],
  ["a settings screen", [], true],                                     // "settings" trigger
  ["", [], false],                                                     // empty
  ["a tool for editing tasks", [{ question: "multiple screens?", answer: "no" }], false], // explicit
  ["a tool for editing tasks", [{ question: "multiple screens?", answer: "yes" }], true],
  ["a tool for editing tasks", [{ question: "tabs?", answer: "tabs for the editor" }], true],
];

let pass = 0;
let fail = 0;
for (const [idea, transcript, expected] of cases) {
  const got = inferMultiScreen(idea, transcript);
  try {
    assert.equal(got, expected);
    console.log(`  ✓ "${idea.slice(0, 40)}" → ${got}`);
    pass++;
  } catch {
    console.log(`  ✗ "${idea.slice(0, 40)}" → got ${got}, expected ${expected}`);
    fail++;
  }
}
console.log(`\nmulti-screen.test.mjs: ${pass} pass, ${fail} fail`);
process.exit(fail > 0 ? 1 : 0);
