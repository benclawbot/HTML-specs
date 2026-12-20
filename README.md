<p align="center">
  <img src="assets/project-house-ai-cover.webp" alt="HTML Specs" width="100%" />
</p>

# HTML-specs

> One idea in. Three or four HTML files out. Then the build starts.

A spec-driven build flow: clarify the idea, write self-contained HTML
specs, walk the open questions, get explicit approval, hand off to your
build agent. Every spec is a single file you can email, version-control,
and read on a phone.

## The flow

```
   one-line idea
        │
        ▼
   ┌──────────┐    one question at a time,
   │ Clarify  │    until the LLM says READY
   └────┬─────┘
        │
        ▼
   ┌──────────┐    2–4 self-contained HTMLs
   │  Write   │    + manifest.json
   └────┬─────┘
        │
        ▼
   ┌──────────┐    one open question at a time,
   │  Open Qs │    rewrites affected sections
   └────┬─────┘
        │
        ▼
   ┌──────────┐    three or four HTMLs as
   │ Review   │    Telegram docs, single
   └────┬─────┘    [Approve] button
        │
        ▼
   ┌──────────┐    git init (greenfield) or
   │ Handoff  │    git commit (existing repo),
   └────┬─────┘    trigger build agent
        │
        ▼
   build, test, review
```

## The specs

Each build produces up to four HTML files. Every spec is **self-contained**:
inline `<style>`, inline mockups, no external resources, no relative
links. Open one in a browser from any path.

- **`ux-journey.html`** — personas, primary user journey, screen-by-screen
  with HTML/CSS mockups, navigation map, edge cases. Sent first when present.
- **`frontend.html`** — surfaces, component tree, state model, mockups,
  interactions, design tokens, accessibility baseline.
- **`architecture.html`** — system context, components, data flow,
  deployment, state, decisions, risks.
- **`backend.html`** — schema (real SQL), API contract (real signatures),
  data flow, key code, idempotency, failure modes.

Multi-screen builds (tabs, pages, wizard, dashboard + detail view) get
the 4th UX-journey spec. Single-screen builds skip it. The decision is
inferred from the original idea via trigger words (board, page, tab, dashboard,
wizard, etc.) and confirmed with one clarify-loop question when unclear.

## Telegram ordering

When all four specs are present, they're sent in this order:
1. **UX journey** (the executive view)
2. **Frontend** (so the reader sees the shape before the structure)
3. **Architecture**
4. **Backend**

If no ux-journey, the other three go in their natural order.

## Feedback as edit

After the final review, the user can:
- Click `[✅ Approve & build]` → handoff
- Reply with feedback → enters a third loop, capped at **3 rounds**
  - LLM emits section-level diffs (file, section, old, new)
  - Bot applies them and resends the final review with `[🆕 Updated]`
  - After 3 rounds, bot says: *"Three rounds in. Commit and start the
    build with what we have. Remaining concerns become build-time issues."*

## Storage

**Greenfield build** — `~/<build-name>/` becomes a fresh git repo:
```
~/<build-name>/
├── .git/
├── specs/
│   ├── architecture.html
│   ├── backend.html
│   ├── frontend.html
│   ├── ux-journey.html   # if multi-screen
│   └── manifest.json
├── README.md
└── .gitignore
```

**Existing repo** — `node new.mjs "<idea>" --target-repo <path>` writes
into `<repo>/specs/<build-name>/` instead. After build, test, and human
review pass, the spec gets appended to the project's main spec doc as
permanent history.

## Installation

```bash
git clone https://github.com/benclawbot/HTML-specs.git
cd HTML-specs
npm install
```

Requires **Node.js 22+** (uses built-in `node:fetch` and `node:sqlite`-style
patterns; no native deps).

## Configuration

Set the LLM API key in your environment:
```bash
export HTML_SPECS_API_KEY=sk-...      # used first
export OPENAI_API_KEY=sk-...          # fallback
export ANTHROPIC_API_KEY=sk-ant-...   # also fallback
```

Optional overrides:
```bash
export HTML_SPECS_MODEL=gpt-4o-mini        # default
export HTML_SPECS_ENDPOINT=https://api.openai.com/v1/chat/completions
```

Telegram notifications (optional — for the live flow):
```bash
# Add to ~/.hermes/.env (so it shares Hermes's bot identity):
TELEGRAM_BOT_TOKEN=...
TELEGRAM_HOME_CHANNEL=...
```

## Usage

```bash
# CLI — interactive clarify loop in the terminal
node new.mjs "a real-time collab whiteboard"

# CLI — greenfield with explicit build name
node new.mjs "build a real-time collab whiteboard for design teams"

# CLI — spec goes into an existing repo
node new.mjs "add comment threads to task cards" --target-repo ~/projects/acme

# Telegram — for the live flow with a bot, wire the /build command
# in your existing bot (see handoff.mjs for the trigger seam)
```

The state machine lives in `build.json` inside the build directory.
Resumable: if a phase exits, just re-run `node new.mjs` and it picks
up where it left off.

## The LLM call

One chat completions call per phase, `response_format: json_object`,
temperature 0.2–0.3. The prompt is the original idea, the clarify
transcript, the design principles (`principles.md`), and the relevant
section skeletons (`templates/`). For phase 2, **all four specs come
back in a single response** so the LLM maintains a coherent vision
across them.

## Testing

```bash
npm test              # unit tests (no API key needed)
npm run test:e2e      # end-to-end state machine + git, no LLM
```

Test coverage:
- `util.test.mjs` — build name derivation
- `multi-screen.test.mjs` — multi-screen inference from idea + transcript
- `e2e.test.mjs` — full state machine transition, file write, git init, commit

The LLM output quality is **not** tested automatically — it requires a
live API call and human review. Specs are deliverables; the LLM is a
contractor; the contract is the templates.

## File layout

```
HTML-specs/
├── README.md
├── package.json
├── .gitignore
├── new.mjs                  # entry point + state machine
├── clarify.mjs              # phase 1: Q&A loop until READY
├── write-specs.mjs          # phase 2: one LLM call, 2–4 HTMLs out
├── open-questions.mjs       # phase 3: Q&A loop, rewrites affected sections
├── incorporate-feedback.mjs # phase 3.5: feedback-as-edit, max 3 rounds
├── handoff.mjs              # phase 4: git init/commit + trigger build agent
├── llm.mjs                  # chat completions client + loadPrinciples/loadTemplate
├── notify.mjs               # Telegram sendMessage / sendDocument
├── util.mjs                 # build-name derivation
├── principles.md            # the voice & quality bar (injected into every LLM call)
├── templates/
│   ├── ux-journey.md
│   ├── frontend.md
│   ├── architecture.md
│   └── backend.md
└── tests/
    ├── run-all.mjs
    ├── util.test.mjs
    ├── multi-screen.test.mjs
    └── e2e.test.mjs
```

## Voice and quality

`principles.md` is the single most important file in this repo. It
defines the voice of every spec this system produces. Edit deliberately.

The short version:
- Specs are decisions, not documentation
- Concrete beats comprehensive
- Surfaces, not layers
- State lives somewhere (location, TTL, who reads, who writes, expiry)
- Failure is a first-class section
- Show, don't describe (ASCII diagrams, inline HTML/CSS mockups)
- Open questions are honest
- Self-contained HTML
- One prompt, one voice
- The next person is the reader

## License

MIT.
