# frontend.md — section skeleton for `frontend.html`

Sent second in the Telegram review (when ux-journey exists). Component tree, state, tokens, a11y.

The produced HTML uses the design system in `spec-style.css` (ivory bg, slate text, clay accent, oat chips, olive success). Inline the CSS in a `<style>` block — the file is self-contained.

## Required structure

```
<header.page-head>
  <div.eyebrow>FRONTEND · {build-name}</div.eyebrow>
  <h1>{Frontend surface summary}</h1>
  <div.prompt-box>...original ask...</div.prompt-box>
</header.page-head>

<div.summary>                          ← 4 stat cells
  framework · surfaces · state model · a11y baseline
</div.summary>

<section>                              ← 01 Surfaces
  <div.sec-head><span.num>01</span><h2>Surfaces</h2></div.sec-head>
  <p>One line: what the user opens in a browser.</p>
  <table>
    <thead><tr><th>Route</th><th>Surface</th><th>Owns</th></tr></thead>
    <tbody> for each surface, a row </tbody>
  </table>
</section>

<section>                              ← 02 Component tree
  <div.sec-head><span.num>02</span><h2>Component tree</h2></div.sec-head>
  <div.diagram>
    <pre>
      <App>
        <TopBar user=... onSearch=... />
        <Main>
          <Sidebar activeRoute=... />
          <Outlet>  ← each route's component here
        </Main>
      </App>
    </pre>
  </div.diagram>
  <p class=caption>Tree only — no props, no state, no logic. State model is in the next section.</p>
</section>

<section>                              ← 03 State model
  <div.sec-head><span.num>03</span><h2>State model</h2></div.sec-head>
  <table>
    <thead><tr><th>State</th><th>Lives in</th><th>Optimistic?</th><th>TTL</th></tr></thead>
    <tbody>
      for each meaningful piece of state:
      <tr><td>{state}</td><td>{server / URL / component / cache}</td><td>{yes / no}</td><td>{forever / session / 5min}</td></tr>
    </tbody>
  </table>
  <p><strong>Server of truth:</strong> {one line}</p>
  <p><strong>Cache invalidation:</strong> {when does the client re-fetch}</p>
</section>

<section>                              ← 04 Mockups
  <div.sec-head><span.num>04</span><h2>Mockups</h2></div.sec-head>
  <p>Not pixel-final — enough to show layout, hierarchy, and the design tokens in use.</p>
  <div.mocks> for each of: default state, empty state, error state, key interaction
    <div.mock>
      <div.mock-label>{STATE NAME}</div.mock-label>
      <div.mock-body>
        ...real HTML/CSS using the design system classes...
        (cards: .card-mock; comments: .comment / .avatar; composer: .composer; etc.)
      </div.mock-body>
    </div.mock>
  </div.mocks>
</section>

<section>                              ← 05 Interactions
  <div.sec-head><span.num>05</span><h2>Interactions</h2></div.sec-head>
  <table>
    <thead><tr><th>Trigger</th><th>Result</th><th>Loading?</th><th>Error?</th></tr></thead>
    <tbody> for each meaningful interaction </tbody>
  </table>
</section>

<section>                              ← 06 Design tokens
  <div.sec-head><span.num>06</span><h2>Design tokens</h2></div.sec-head>
  <p>The CSS variables from spec-style.css in use. Add new ones here if needed.</p>
  <table>
    <thead><tr><th>Token</th><th>Value</th><th>Used for</th></tr></thead>
    <tbody>
      <tr><td>--ivory</td><td>#FAF9F5</td><td>page background</td></tr>
      <tr><td>--slate</td><td>#141413</td><td>primary text</td></tr>
      <tr><td>--clay</td><td>#D97757</td><td>accent, primary buttons, focus</td></tr>
      ...
    </tbody>
  </table>
</section>

<section>                              ← 07 Key code
  <div.sec-head><span.num>07</span><h2>Key code</h2></div.sec-head>
  <p>The two pieces most likely to be done wrong — the data hook and the optimistic-mutation reconciler, usually.</p>
  <div.code-block> for each file
    <div.file-label>apps/web/src/hooks/useTasks.ts</div.file-label>
    <div.code><pre>{real code, not pseudocode}</pre></div.code>
  </div.code-block>
</section>

<section>                              ← 08 Risks
  <div.sec-head><span.num>08</span><h2>Risks & mitigations</h2></div.sec-head>
  <div.risks>
    <div.row>
      <div.cell.head>Risk</div.cell.head>
      <div.cell.head>Severity</div.cell.head>
      <div.cell.head>Mitigation</div.cell.head>
    </div.row>
    for each risk:
    <div.row>
      <div.cell>{concrete failure mode}</div.cell>
      <div.cell><span.sev.high>HIGH</span.sev></div.cell>
      <div.cell>{concrete mitigation}</div.cell>
    </div.row>
  </div.risks>
</section>

<section>                              ← 09 Open questions
  <div.sec-head><span.num>09</span><h2>Open questions</h2></div.sec-head>
  <div.open-q>...same styling as ux-journey...</div.open-q>
</section>
```

## Hard rules

- **State table is the heart of this spec.** If you can't fill the four columns (lives in / optimistic / TTL) for every state, the spec isn't ready.
- **Mockups use real CSS classes from the stylesheet.** Cards use `.card-mock`, comments use `.comment` / `.avatar`, etc. Don't re-invent the wheel.
- **Component tree** is a tree, not a network diagram. Just the components, indented. No props shown in the tree — props go in the State model table.
- **Design tokens** are always CSS variables, not hardcoded values. If you find yourself writing `#D97757` anywhere, replace with `var(--clay)`.
- **No marketing copy.** The mockup is the system, not the system advertised.
- **Numbers in the eyebrow/summary match the same hue rules** as the rest of the design system — accent values use `.v.accent`.
