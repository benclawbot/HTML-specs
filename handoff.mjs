#!/usr/bin/env node
/**
 * Phase 4: Handoff.
 *
 * On user approval:
 *   1. If greenfield, ensure ~/<build-name>/ is a git repo (init if not)
 *   2. Commit specs/ to that repo with a clear initial message
 *   3. Hand the build off to whatever the user's regular build workflow is
 *      (Claude Code, subagent, etc.)
 *   4. Status updates go to the same Telegram thread
 *
 * The handoff to the build agent is intentionally a single function call
 * (`triggerBuildAgent`) that's a thin wrapper around whatever the user
 * has wired up. For now, default behavior: print a message and exit.
 * Wire it up in your environment by setting HTML_SPECS_BUILD_AGENT.
 */

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { sendMessage } from "./notify.mjs";

/**
 * @param {object} state
 * @param {string} buildDir
 */
export async function handoff(state, buildDir) {
  // 1. Ensure git repo
  if (state.is_greenfield) {
    const gitDir = path.join(buildDir, ".git");
    if (!fs.existsSync(gitDir)) {
      run(`git init -b main ${shellQuote(buildDir)}`);
      // Initial commit
      run(`git -C ${shellQuote(buildDir)} config user.email "html-specs@localhost"`);
      run(`git -C ${shellQuote(buildDir)} config user.name "HTML Specs"`);
    }
  } else {
    // Existing repo: make sure it's a git repo (it should be)
    const gitDir = path.join(state.target_repo, ".git");
    if (!fs.existsSync(gitDir)) {
      throw new Error(`Target repo ${state.target_repo} is not a git repo. Initialize it first.`);
    }
  }

  // 2. Commit specs
  const repoDir = state.is_greenfield ? buildDir : state.target_repo;
  const specsRel = state.is_greenfield ? "specs" : `specs/${state.id}`;

  // .gitignore (greenfield only)
  if (state.is_greenfield) {
    const gitignore = path.join(buildDir, ".gitignore");
    if (!fs.existsSync(gitignore)) {
      fs.writeFileSync(gitignore, "node_modules/\n.DS_Store\n*.swp\n.env\n");
    }
    // README placeholder
    const readme = path.join(buildDir, "README.md");
    if (!fs.existsSync(readme)) {
      fs.writeFileSync(readme, `# ${state.name}\n\nBuilt from spec at specs/.\n\nSee [specs/${state.id}/manifest.json](specs/${state.id}/manifest.json) for build provenance.\n`);
    }
  }

  run(`git -C ${shellQuote(repoDir)} add ${shellQuote(specsRel)}`);
  if (state.is_greenfield) {
    run(`git -C ${shellQuote(repoDir)} add .gitignore README.md`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(buildDir, "manifest.json"), "utf8"));
  const specList = Object.keys(manifest.specs).join(", ");
  run(`git -C ${shellQuote(repoDir)} commit -m ${shellQuote(`specs: ${state.name} initial (${specList})`)}`);

  // 3. Trigger the build agent
  console.log(`[handoff] Triggering build agent for ${state.name}...`);
  await triggerBuildAgent(state, buildDir, repoDir);

  // 4. Notify
  if (state.chat_id) {
    await sendMessage({
      chatId: state.chat_id,
      text: `🏗️ Building ${state.name}.\nRepo: ${repoDir}\nWill message you when done or if I need help.`,
    });
  }

  // Mark approved in state
  state.state = "approved";
  state.approved_at = new Date().toISOString();
  fs.writeFileSync(path.join(buildDir, "build.json"), JSON.stringify(state, null, 2));
  console.log(`[handoff] Done. State: approved.`);
}

async function triggerBuildAgent(state, buildDir, repoDir) {
  // This is the seam where the user's build agent is invoked.
  // Default behavior: log the spec paths and exit. The user (or their
  // environment) can replace this with a real call.
  //
  // To wire up Claude Code, for example:
  //   const { spawn } = await import("node:child_process");
  //   spawn("claude", ["code", "--task", `Read the specs at ${buildDir} and build the system.`], {
  //     cwd: repoDir,
  //     stdio: "inherit",
  //     detached: true,
  //   });
  //
  // For now: print and let the user do it.
  console.log(`[handoff] Specs committed to: ${repoDir}`);
  console.log(`[handoff] Build dir: ${buildDir}`);
  console.log(`[handoff] Build agent integration not yet configured. Set up triggerBuildAgent() in handoff.mjs.`);
}

function run(cmd) {
  console.log(`[handoff] $ ${cmd}`);
  try {
    return execSync(cmd, { stdio: "pipe" }).toString();
  } catch (err) {
    throw new Error(`Command failed: ${cmd}\n${err.stderr?.toString() ?? err.message}`);
  }
}

function shellQuote(s) {
  return `'${s.replace(/'/g, "'\\''")}'`;
}
