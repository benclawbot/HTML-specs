#!/usr/bin/env node
/**
 * Inline the spec-style.css into a string the LLM can use as a literal
 * CSS block. The LLM is told to put this exact CSS into a <style> tag
 * at the top of every spec, with no changes, no additions, no removals.
 *
 * This guarantees:
 *   - Self-contained files (no broken ../spec-style.css reference)
 *   - Identical look across every spec
 *   - The LLM can't drift on colors / spacing / typography
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSS_PATH = path.join(__dirname, "spec-style.css");

let _cached = null;
export function getInlineCSS() {
  if (_cached === null) {
    _cached = fs.readFileSync(CSS_PATH, "utf8");
  }
  return _cached;
}

/**
 * Get the "skeleton" example HTML — a minimal page that shows the LLM
 * the exact structure (doctype, head, body, the section-header pattern,
 * the four numbered sections, the summary strip). The LLM copies this
 * structure and fills in the content.
 */
export function getSkeleton() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{TYPE} · {BUILD-NAME}</title>
<style>
${getInlineCSS()}
</style>
</head>
<body>
<div class="page">

<header class="page-head">
  <div class="eyebrow">{TYPE} · {BUILD-NAME}</div>
  <h1>{One-sentence summary}</h1>
  <div class="prompt-box">
    <span class="label">PROMPT</span>
    {verbatim original ask}
  </div>
</header>

<div class="summary">
  <div class="cell"><div class="k">SURFACE</div><div class="v">web app</div></div>
  <div class="cell"><div class="k">RUNTIME</div><div class="v">Node 22</div></div>
  <div class="cell"><div class="k">STORAGE</div><div class="v">Postgres 16</div></div>
  <div class="cell"><div class="k">FLAG</div><div class="v accent">v1_alpha</div></div>
</div>

<section>
  <div class="sec-head"><span class="num">01</span><h2>First section</h2></div>
  <p class="sec-intro">One-sentence intro for the section.</p>
  <!-- content here -->
</section>

<section>
  <div class="sec-head"><span class="num">02</span><h2>Second section</h2></div>
  <p class="sec-intro">...</p>
</section>

</div>
</body>
</html>`;
}
