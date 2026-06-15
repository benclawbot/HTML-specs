#!/usr/bin/env node
/**
 * Phase 2: Write specs.
 *
 * One LLM call. The LLM is given the original idea, the clarify
 * transcript, the design principles, and the four template skeletons.
 * It returns a JSON object:
 *
 *   {
 *     "architecture": "<html>",
 *     "backend": "<html>",
 *     "frontend": "<html>",
 *     "ux_journey": "<html>" | null,    // null if multi-screen = false
 *     "open_questions": ["...", "..."]   // the ones the LLM couldn't decide
 *   }
 *
 * The HTML files are self-contained: inline <style>, inline mockups,
 * no external resources. Each starts with the standard HTML5 doctype +
 * a <title> of the form "<Type> · <build-name>".
 *
 * Cost: ~$0.01–$0.05 per build on gpt-4o-mini for typical inputs.
 */

import fs from "node:fs";
import path from "node:path";
import { chat, loadPrinciples, loadTemplate } from "./llm.mjs";
import { getInlineCSS, getSkeleton } from "./spec-style.mjs";

const SYSTEM = `You are a senior engineer writing a complete spec set for a new build.

Your output is a single JSON object. Each spec value is a COMPLETE, SELF-CONTAINED
HTML document. Every spec MUST follow the design system below EXACTLY — same CSS,
same class names, same section structure. The user will judge the build by whether
the specs are skimmable on a phone; the design system is what makes that possible.

# Design system (mandatory, do not deviate)

Every spec starts with this exact <style> block — copy it verbatim, do not edit
the CSS in any way:

\`\`\`css
${getInlineCSS().replace(/`/g, "\\`").replace(/\$/g, "\\$")}
\`\`\`

Use ONLY the class names defined in the CSS. The LLM is forbidden from:
- Inventing new CSS classes (use the ones provided)
- Using inline styles for color, font, spacing, or layout
- Using a different palette, font, or layout system
- Using emoji, images, SVGs, or external resources

The palette: ivory background, slate text, clay accent (CTAs, focus, severity HIGH),
oat chips, olive success. Type: serif (ui-serif) for h1/h2, sans for body, mono
(ui-monospace) for labels, code, and metadata. ALL of this is in the CSS you copy.

# Section structure (mandatory)

Every spec has the same top-level structure:

  <div class="page">
    <header class="page-head">
      <div class="eyebrow">{TYPE} · {BUILD-NAME}</div>
      <h1>{one-sentence summary}</h1>
      <div class="prompt-box">
        <span class="label">PROMPT</span>
        {verbatim original ask}
      </div>
    </header>

    <div class="summary">       ← 4 cells, mono-label, large number/value
      {K1, V1}  {K2, V2}  {K3, V3}  {K4, V4}
    </div>

    <section>                   ← numbered 01, 02, 03 ...
      <div class="sec-head">
        <span class="num">01</span>
        <h2>{Section name}</h2>
      </div>
      <p class="sec-intro">{one-sentence intro for the section}</p>
      ...content...
    </section>

    ...

    <section>                   ← final section is always Open questions
      <div class="sec-head"><span class="num">NN</span><h2>Open questions</h2></div>
      <div class="open-q">
        <div class="q">
          <div class="qt">{the question}</div>
          <div class="qd">{why we need an answer}</div>
          <div class="owner">OWNER · {role}</div>
        </div>
      </div>
    </section>
  </div>

# Content blocks (use these for the right kind of content)

- For ASCII diagrams (system context, data flow, navigation map):
  <div class="diagram"><pre>{ASCII art with box-drawing chars}</pre></div>
  followed by <p class="caption">{one-line explanation}</p>

- For code (SQL, TypeScript, JSON, shell):
  <div class="code-block">
    <div class="file-label">path/to/file.sql</div.file-label>
    <div class="code"><pre>...code with <span class="kw">keywords</span>,
    <span class="str">strings</span>, <span class="cm">comments</span>...</pre></div>
  </div>

- For risk/severity tables:
  <div class="risks">
    <div class="row">
      <div class="cell head">Risk</div>
      <div class="cell head">Severity</div>
      <div class="cell head">Mitigation</div>
    </div>
    <div class="row">
      <div class="cell">{concrete failure mode}</div>
      <div class="cell"><span class="sev high">HIGH</span></div>
      <div class="cell">{concrete mitigation}</div>
    </div>
  </div>

- For mockups (state visualizations):
  <div class="mock">
    <div class="mock-label">{STATE NAME}</div>
    <div class="mock-body">
      ...real HTML using the design system classes (.card-mock, .comment, .avatar, etc.)...
    </div>
  </div>

- For journey steps (numbered user actions):
  <div class="journey">
    <div class="journey-step">
      <div class="step-num">1</div>
      <div class="step-body"><h3>{action verb}</h3><p>{what happens}</p></div>
    </div>
  </div>

- For personas (ux-journey):
  <div class="persona">
    <div class="name">{Name} · {Role}</div>
    <div class="role">{one-line context}</div>
    <div class="quote">"{what they care about}"</div>
  </div>

- For open questions:
  <div class="q">
    <div class="qt">{the question}</div>
    <div class="qd">{why we need an answer}</div>
    <div class="owner">OWNER · {role}</div>
  </div>

# Voice rules (do not violate)

- Direct, active voice. No "the user is able to."
- No marketing. No "delightful," "seamless," "intuitive."
- Every sentence commits to a position. No "could be," "might want to consider."
- If a section is a list of adjectives, it's wrong. Lists are for artifacts.
- Mockups are real HTML/CSS, not descriptions.
- Diagrams are ASCII art in <pre> blocks, not images.
- Code snippets are real code, not "pseudocode."
- SQL is real SQL with real column types and constraints.
- API signatures are real, not "RESTful endpoints."
- Error shapes are real, not "appropriate error codes."

# Open questions

- Anything you couldn't decide goes in the open_questions array.
- Each open question is a single, concrete decision the user needs to make.
- Phrased as a question, not a topic. "How long should comment history persist?"
  not "history retention."
- Do NOT include things you could have decided yourself — those are decisions,
  not open questions.

# The four spec types (only include ux_journey if multi-screen is true)

- architecture.html  — system context, components, data flow, deployment, state, decisions
- backend.html       — schema, API contract, data flow, key code, idempotency, failure modes
- frontend.html      — surfaces, component tree, state, mockups, interactions, tokens, a11y
- ux-journey.html    — personas, primary journey, screen-by-screen, navigation, edge cases

Each spec section structure is defined in the corresponding template file (passed in
the user prompt). Read those templates. Follow them section by section.

# Your output

A single JSON object:
{
  "architecture": "<complete HTML document>",
  "backend": "<complete HTML document>",
  "frontend": "<complete HTML document>",
  "ux_journey": "<complete HTML document>" | null,
  "open_questions": ["question 1", "question 2", ...]
}

Each HTML value MUST be a complete document (doctype, head, body) — not a fragment.`;

const USER_TEMPLATE = (state) => `# Original idea

${state.idea}

# Clarify transcript

${(state.clarify_transcript ?? []).map((t, i) => `Q${i + 1}: ${t.question}\nA${i + 1}: ${t.answer}`).join("\n\n") || "(none)"}

# Multi-screen build?

${state.multi_screen ? "YES — include ux_journey as the 4th spec." : "NO — skip ux_journey, set to null."}

# Design principles (full text — follow these)

${loadPrinciples()}

# Section skeletons (follow these — these define what each spec MUST contain)

## architecture

${loadTemplate("architecture")}

## backend

${loadTemplate("backend")}

## frontend

${loadTemplate("frontend")}

## ux-journey (only if multi-screen)

${loadTemplate("ux-journey")}

# Your output

Return a single JSON object of this shape:
{
  "architecture": "<complete HTML document>",
  "backend": "<complete HTML document>",
  "frontend": "<complete HTML document>",
  "ux_journey": "<complete HTML document>" | null,
  "open_questions": ["question 1", "question 2", ...]
}

Each HTML value must be a COMPLETE document (doctype, head, body) — not a fragment.`;

/**
 * @param {object} state — full build state
 * @param {string} buildDir — absolute path to write HTML files into
 * @returns {Promise<{specs: object, open_questions: string[]}>}
 */
export async function writeSpecs(state, buildDir) {
  const { content, cost_usd, usage } = await chat({
    system: SYSTEM,
    user: USER_TEMPLATE(state),
    response_format: { type: "json_object" },
    max_tokens: 16000,
    temperature: 0.3,
  });

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    throw new Error(`LLM returned non-JSON for spec write. First 500 chars: ${content.slice(0, 500)}`);
  }

  // Validate
  for (const key of ["architecture", "backend", "frontend"]) {
    if (!parsed[key] || typeof parsed[key] !== "string" || !parsed[key].includes("<!doctype")) {
      throw new Error(`Spec "${key}" missing or not a complete HTML document.`);
    }
  }
  if (state.multi_screen && (!parsed.ux_journey || !parsed.ux_journey.includes("<!doctype"))) {
    throw new Error(`Multi-screen build but ux_journey missing or not a complete HTML document.`);
  }

  // Write files
  const specs = {};
  fs.writeFileSync(path.join(buildDir, "architecture.html"), parsed.architecture);
  specs.architecture = "architecture.html";
  fs.writeFileSync(path.join(buildDir, "backend.html"), parsed.backend);
  specs.backend = "backend.html";
  fs.writeFileSync(path.join(buildDir, "frontend.html"), parsed.frontend);
  specs.frontend = "frontend.html";
  if (parsed.ux_journey) {
    fs.writeFileSync(path.join(buildDir, "ux-journey.html"), parsed.ux_journey);
    specs.ux_journey = "ux-journey.html";
  }

  // Manifest
  const manifest = {
    id: state.id,
    name: state.name,
    idea: state.idea,
    multi_screen: state.multi_screen,
    specs,
    created_at: new Date().toISOString(),
    model: process.env.HTML_SPECS_MODEL ?? "gpt-4o-mini",
    cost_usd,
    tokens: usage,
    open_questions: parsed.open_questions ?? [],
  };
  fs.writeFileSync(path.join(buildDir, "manifest.json"), JSON.stringify(manifest, null, 2));

  console.log(`[write-specs] Wrote ${Object.keys(specs).length} specs. Cost: $${cost_usd.toFixed(4)}. Open questions: ${manifest.open_questions.length}.`);

  return { specs, open_questions: manifest.open_questions };
}
