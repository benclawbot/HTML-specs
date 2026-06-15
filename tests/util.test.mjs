#!/usr/bin/env node
/**
 * util.test.mjs — tests for deriveBuildName.
 *
 * No LLM, no network. Pure logic. Run as part of `npm test`.
 */

import { deriveBuildName } from "../util.mjs";
import assert from "node:assert/strict";

const cases = [
  // [input, expected]
  ["a real-time collab whiteboard", "real-time-collab-whiteboard"],
  ["Build me a CLI todo app", "build-me-a-cli-todo-app"],   // leading "build" kept; only leading stopwords ("a", "the") stripped
  ["the new auth flow", "new-auth-flow"],                   // leading "the" stripped
  ["a new feature", "new-feature"],                         // leading "a" stripped
  ["...", /^build-/],                                       // non-alpha falls back to timestamp prefix
  ["", /^build-/],                                          // empty falls back
  ["a".repeat(80), "a".repeat(60)],                         // truncated to 60
  ["for the win!!!", "win"],                                // leading "for" stripped (it's in the STOPWORDS set)
  ["tabs for navigation", "tabs-for-navigation"],           // interior "for" is NOT a stopword in our impl
];

let pass = 0;
let fail = 0;
for (const [input, expected] of cases) {
  const got = deriveBuildName(input);
  const ok = expected instanceof RegExp ? expected.test(got) : got === expected;
  if (ok) {
    console.log(`  ✓ "${input}" → "${got}"`);
    pass++;
  } else {
    console.log(`  ✗ "${input}" → got "${got}", expected "${expected}"`);
    fail++;
  }
}
console.log(`\nutil.test.mjs: ${pass} pass, ${fail} fail`);
process.exit(fail > 0 ? 1 : 0);
