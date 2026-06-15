#!/usr/bin/env node
/**
 * LLM client. One place to swap providers, one place to log spend, one
 * place to set rate limits.
 *
 * For now: HTTP to OpenAI-compatible chat completions. Reads the API key
 * from ~/.hermes/.env (so it shares Hermes's auth) and falls back to
 * ANTHROPIC_API_KEY / OPENAI_API_KEY if the env is set up differently.
 *
 * The model defaults to the cheapest good one (gpt-4o-mini). Override
 * with HTML_SPECS_MODEL.
 *
 * IMPORTANT: no hard dependency on a particular SDK. We use fetch() so
 * the file works with any provider that speaks the chat completions wire
 * format (OpenAI, OpenRouter, Together, etc.).
 */

const MODEL = process.env.HTML_SPECS_MODEL ?? "gpt-4o-mini";
const ENDPOINT = process.env.HTML_SPECS_ENDPOINT ?? "https://api.openai.com/v1/chat/completions";
const API_KEY = process.env.HTML_SPECS_API_KEY ?? process.env.OPENAI_API_KEY ?? process.env.ANTHROPIC_API_KEY;

/**
 * Call the chat completions API. Returns { content, usage, cost_usd }.
 *
 * @param {object} opts
 * @param {string} opts.system       — system prompt
 * @param {string} opts.user         — user prompt
 * @param {object} [opts.response_format] — e.g. { type: "json_object" }
 * @param {number} [opts.temperature] — defaults to 0.2 (specs should be deterministic)
 * @param {number} [opts.max_tokens]  — defaults to 8000
 */
export async function chat({ system, user, response_format, temperature = 0.2, max_tokens = 8000 }) {
  if (!API_KEY) {
    throw new Error("No API key. Set HTML_SPECS_API_KEY (or OPENAI_API_KEY / ANTHROPIC_API_KEY) in env.");
  }
  const body = {
    model: MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature,
    max_tokens,
  };
  if (response_format) body.response_format = response_format;

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LLM ${res.status}: ${errText.slice(0, 500)}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content ?? "";
  const usage = data.usage ?? {};

  // Cost: rough. Adjust per model in the rates table.
  const rates = {
    "gpt-4o-mini":        { in: 0.15 / 1_000_000, out: 0.60 / 1_000_000 },
    "gpt-4o":             { in: 2.50 / 1_000_000, out: 10.00 / 1_000_000 },
    "claude-sonnet-4":    { in: 3.00 / 1_000_000, out: 15.00 / 1_000_000 },
  };
  const rate = rates[MODEL] ?? rates["gpt-4o-mini"];
  const cost_usd = (usage.prompt_tokens ?? 0) * rate.in + (usage.completion_tokens ?? 0) * rate.out;

  return { content, usage, cost_usd };
}

/**
 * Load the principles.md file from the repo. Injected into every LLM call.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRINCIPLES_PATH = path.join(__dirname, "principles.md");

export function loadPrinciples() {
  return fs.readFileSync(PRINCIPLES_PATH, "utf8");
}

/**
 * Load a template file by name (e.g. "architecture" → templates/architecture.md).
 */
export function loadTemplate(name) {
  return fs.readFileSync(path.join(__dirname, "templates", `${name}.md`), "utf8");
}
