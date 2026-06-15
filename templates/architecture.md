# architecture.md — section skeleton for `architecture.html`

Sent third in the Telegram review. System context, components, data flow, deployment, state, decisions.

The produced HTML uses the design system in `spec-style.css` (ivory bg, slate text, clay accent, oat chips, olive success). Inline the CSS in a `<style>` block — the file is self-contained.

## Required structure

```
<header.page-head>
  <div.eyebrow>ARCHITECTURE · {build-name}</div.eyebrow>
  <h1>{System summary — one sentence, what it is and isn't}</h1>
  <div.prompt-box>...original ask...</div.prompt-box>
</header.page-head>

<div.summary>                          ← 4 stat cells
  runtime · storage · external services · trust boundary
</div.summary>

<section>                              ← 01 System context
  <div.sec-head><span.num>01</span><h2>System context</h2></div.sec-head>
  <p>Where this system sits in the world. What calls it, what it calls, who can reach it.</p>
  <div.diagram>
    <pre>
    Users
       │ HTTPS
       ▼
   ┌───────┐    ┌──────────┐    ┌────────────┐
   │ Edge  │───▶│  API     │───▶│  Postgres  │
   │ (TLS) │    │ (Node)   │    │  (primary) │
   └───────┘    └────┬─────┘    └────────────┘
                     │
                     ▼
                 ┌────────┐
                 │ Worker │──▶ {external service}
                 └────────┘
    </pre>
  </div.diagram>
  <p class=caption>Boxes are processes. Arrows are calls. Solid = sync, dashed = async (use -- or ~~ in ASCII to convey).</p>
</section>

<section>                              ← 02 Components
  <div.sec-head><span.num>02</span><h2>Components</h2></div.sec-head>
  <p>Each component is a deployable unit (or a clear cluster of units) with a single responsibility.</p>
  <table>
    <thead><tr><th>Component</th><th>Responsibility</th><th>Interface</th><th>Owns</th></tr></thead>
    <tbody> for each component, one row </tbody>
  </table>
</section>

<section>                              ← 03 Data flow
  <div.sec-head><span.num>03</span><h2>Data flow</h2></div.sec-head>
  <p>The one or two most important flows in the system, end-to-end. (Don't draw all flows — pick the load-bearing ones.)</p>
  <div.diagram>
    <pre>
    [client]                    [api]                     [db]
       │                           │                         │
       │  POST /tasks              │                         │
       │──────────────────────────▶│                         │
       │                           │  INSERT INTO tasks      │
       │                           │────────────────────────▶│
       │                           │                         │
       │                           │  ◀── 201 + row ────────│
       │  ◀───── 201 + task ───────│                         │
       │                           │                         │
    </pre>
  </div.diagram>
  <p class=caption>Solid arrows = request/response. Dashes = internal DB calls. Mark async (dashed in real life) clearly.</p>
</section>

<section>                              ← 04 State
  <div.sec-head><span.num>04</span><h2>State</h2></div.sec-head>
  <p>Where state lives, who reads, who writes, how it expires.</p>
  <table>
    <thead><tr><th>State</th><th>Location</th><th>Readers</th><th>Writers</th><th>Expiry</th></tr></thead>
    <tbody>...</tbody>
  </table>
</section>

<section>                              ← 05 Deployment
  <div.sec-head><span.num>05</span><h2>Deployment & trust boundaries</h2></div.sec-head>
  <p>How this ships, where it runs, what the network looks like.</p>
  <div.diagram>
    <pre>
    {internet}
        │  TLS
        ▼
    {edge proxy, e.g. fly.io / caddy / cloudflare}
        │  mTLS
        ▼
    {private network}
       ├── api (3 replicas)
       ├── worker (1 replica)
       └── postgres (managed, single primary + read replica)
    </pre>
  </div.diagram>
  <p><strong>Trust boundary:</strong> {one line on where untrusted input stops being trusted}</p>
  <p><strong>Single box deployable?</strong> {yes / no, and why}</p>
</section>

<section>                              ← 06 Decisions
  <div.sec-head><span.num>06</span><h2>Decisions</h2></div.sec-head>
  <p>Tradeoffs that were weighed, alternatives that were rejected, with reasons.</p>
  <table>
    <thead><tr><th>Decision</th><th>Chose</th><th>Rejected</th><th>Why</th></tr></thead>
    <tbody>
      for each load-bearing decision, one row.
      Example: <tr><td>Persistence</td><td>Postgres</td><td>SQLite</td><td>Need concurrent writes; SQLite is fine for v1 but breaks the moment we add a worker.</td></tr>
    </tbody>
  </table>
</section>

<section>                              ← 07 Risks
  <div.sec-head><span.num>07</span><h2>Risks & mitigations</h2></div.sec-head>
  <div.risks>...same styling as frontend...</div.risks>
</section>

<section>                              ← 08 Open questions
  <div.sec-head><span.num>08</span><h2>Open questions</h2></div.sec-head>
  <div.open-q>...</div.open-q>
</section>
```

## Hard rules

- **System context is ASCII only.** Use box-drawing characters (`┌ ─ ┐ │ └ ┘ ┬ ┴ ├ ┤ ┼`) or simple `<pre>` boxes. The reader can copy-paste it into a Slack message and it stays readable.
- **Data flow** shows ONE flow per diagram. Multiple flows = multiple `<div.diagram>` blocks. Don't try to draw the whole system in one picture.
- **Components table** has 4 columns: what it does, how you talk to it, what data it owns. If a row is missing any of these, the component isn't well-defined.
- **State table** has 5 columns: name, location, readers, writers, expiry. Every column filled.
- **Decisions** are specific. "We picked Postgres" is a decision. "We picked the right tool" is not.
- **Trust boundary** is one sentence. Where does untrusted input stop being trusted? (e.g. "at the API edge — all input is schema-validated before any handler runs.")
