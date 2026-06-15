#!/usr/bin/env node
/**
 * Build-name derivation: take the user's one-liner and turn it into a
 * filesystem-safe slug. Used for the build directory name and the build id.
 *
 * Rules:
 *   - lowercase
 *   - words separated by hyphens
 *   - max 60 chars (filesystem friendly, slug-tweet friendly)
 *   - trailing punctuation stripped
 *   - common stopwords ("a", "the", "for") dropped at the start
 */

const STOPWORDS = new Set(["a", "an", "the", "for", "to", "of", "in", "on", "with"]);

export function deriveBuildName(idea) {
  let s = idea.toLowerCase();
  // Strip non-alphanumeric, replace runs of whitespace/hyphens with one hyphen
  s = s.replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
  const words = s.split(" ").filter(Boolean);
  // Drop leading stopwords (but not all stopwords — "for" inside the name is fine)
  while (words.length > 0 && STOPWORDS.has(words[0])) {
    words.shift();
  }
  // Re-join and hyphenate
  let name = words.join("-");
  // Truncate
  if (name.length > 60) {
    name = name.slice(0, 60).replace(/-+$/, "");
  }
  // Fallback
  if (!name) {
    name = `build-${Date.now().toString(36)}`;
  }
  return name;
}
