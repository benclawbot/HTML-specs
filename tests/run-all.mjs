#!/usr/bin/env node
/**
 * Test runner. Runs every test file in tests/*.test.mjs and reports
 * the total pass/fail count. Exits 1 if any test fails.
 */

import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const testFiles = readdirSync(__dirname).filter((f) => f.endsWith(".test.mjs") && f !== "run-all.mjs" && f !== "e2e.test.mjs");

let totalPass = 0;
let totalFail = 0;
let failedFiles = [];

for (const file of testFiles) {
  const result = spawnSync(process.execPath, [join(__dirname, file)], { stdio: "inherit" });
  if (result.status === 0) {
    totalPass++;
  } else {
    totalFail++;
    failedFiles.push(file);
  }
}

console.log(`\n==========`);
console.log(`Tests: ${totalPass} files passed, ${totalFail} failed`);
if (failedFiles.length > 0) {
  console.log(`Failed: ${failedFiles.join(", ")}`);
  process.exit(1);
}
process.exit(0);
