#!/usr/bin/env node
/**
 * HTML-specs · entry point
 *
 * One idea in, a state machine out. The state machine drives the user
 * through four phases:
 *
 *   1. Clarify   — back-and-forth Q&A with the LLM until it says READY
 *   2. Write     — LLM emits 2–4 HTML specs + a manifest
 *   3. Open Qs   — second back-and-forth; LLM rewrites affected sections
 *   4. Review    — three or four HTML files sent as Telegram docs
 *
 * State is held in build.json inside the build directory. Resumable.
 *
 * Usage:
 *   node new.mjs "<idea>" [--target-repo <path>] [--chat-id <id>]
 *
 * Flags:
 *   --target-repo <path>   If the build touches an existing repo, write
 *                          specs there as <repo>/specs/<id>/. Otherwise
 *                          create ~/<build-name>/ as a fresh git repo.
 *   --chat-id <id>         Telegram chat id for bot messages. Required
 *                          for the live flow. Omit for CLI-only testing.
 *   --non-interactive      Don't wait for user input. Use only after the
 *                          first call from the CLI, where there's no
 *                          Telegram to drive the loops.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { runClarifyLoop } from "./clarify.mjs";
import { writeSpecs } from "./write-specs.mjs";
import { runOpenQuestionsLoop } from "./open-questions.mjs";
import { runFeedbackLoop } from "./incorporate-feedback.mjs";
import { handoff } from "./handoff.mjs";
import { deriveBuildName } from "./util.mjs";

const args = process.argv.slice(2);
const idea = args.find((a) => !a.startsWith("--"));
if (!idea) {
  console.error("Usage: node new.mjs \"<idea>\" [--target-repo <path>] [--chat-id <id>]");
  process.exit(1);
}

const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const boolFlag = (name) => args.includes(name);

const targetRepo = flag("--target-repo");
const chatId = flag("--chat-id");
const nonInteractive = boolFlag("--non-interactive");

// Build directory: ~/<build-name>/ for greenfield, <repo>/specs/<id>/ for existing.
// In both cases, <id> is derived from the build name (slugified).
const buildName = deriveBuildName(idea);
const buildId = buildName;

let buildDir;
let isGreenfield;
if (targetRepo) {
  isGreenfield = false;
  buildDir = path.join(targetRepo, "specs", buildId);
} else {
  isGreenfield = true;
  buildDir = path.join(os.homedir(), buildName);
}

fs.mkdirSync(buildDir, { recursive: true });
const stateFile = path.join(buildDir, "build.json");

// State shape:
//   { id, name, idea, target_repo, is_greenfield, state, history[], ... }
// state ∈ "clarifying" | "writing" | "asking" | "reviewing" | "approved" | "dismissed"

function loadState() {
  if (fs.existsSync(stateFile)) {
    return JSON.parse(fs.readFileSync(stateFile, "utf8"));
  }
  return {
    id: buildId,
    name: buildName,
    idea,
    target_repo: targetRepo,
    is_greenfield: isGreenfield,
    state: "clarifying",
    created_at: new Date().toISOString(),
    history: [],
    feedback_rounds: 0,
  };
}

function saveState(state) {
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
}

function appendHistory(state, event, data = {}) {
  state.history.push({ ts: new Date().toISOString(), event, ...data });
  saveState(state);
}

// ── Main state machine ────────────────────────────────────────────────────────

const state = loadState();

console.log(`[html-specs] Build: ${state.name}`);
console.log(`[html-specs] Directory: ${buildDir}`);
console.log(`[html-specs] Current state: ${state.state}`);

switch (state.state) {
  case "clarifying": {
    appendHistory(state, "clarify_started");
    const result = await runClarifyLoop(state, { chatId, nonInteractive });
    state.clarify_transcript = result.transcript;
    state.multi_screen = result.multiScreen;
    if (!result.ready) {
      console.log(`[html-specs] Clarify loop ended without READY. Re-run to continue.`);
      process.exit(0);
    }
    state.state = "writing";
    saveState(state);
    // fall through
  }

  case "writing": {
    appendHistory(state, "writing_specs");
    const written = await writeSpecs(state, buildDir);
    state.specs = written.specs;     // { architecture, backend, frontend, ux_journey? }
    state.open_questions = written.open_questions;
    state.state = "asking";
    saveState(state);
    // fall through
  }

  case "asking": {
    appendHistory(state, "open_questions_started");
    const result = await runOpenQuestionsLoop(state, buildDir, { chatId, nonInteractive });
    state.open_questions_remaining = result.remaining;
    state.state = "reviewing";
    saveState(state);
    // fall through
  }

  case "reviewing": {
    appendHistory(state, "review_started");
    console.log(`[html-specs] Specs ready for review:`);
    for (const [name, file] of Object.entries(state.specs)) {
      console.log(`  ${name.padEnd(15)} → ${path.join(buildDir, file)}`);
    }
    console.log(`[html-specs] Open questions remaining: ${state.open_questions_remaining?.length ?? 0}`);
    console.log(`[html-specs] Feedback rounds used: ${state.feedback_rounds}/3`);
    if (chatId) {
      console.log(`[html-specs] Telegram review message sent to chat ${chatId}.`);
    } else {
      console.log(`[html-specs] Run with --chat-id <id> to send the review to Telegram.`);
    }
    process.exit(0);
  }

  case "approved": {
    appendHistory(state, "handoff_started");
    await handoff(state, buildDir);
    console.log(`[html-specs] Build handed off.`);
    process.exit(0);
  }

  default: {
    console.error(`[html-specs] Unknown state: ${state.state}`);
    process.exit(1);
  }
}
