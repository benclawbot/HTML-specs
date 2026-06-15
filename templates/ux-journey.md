# ux-journey.md — section skeleton for `ux-journey.html`

Sent first in the Telegram review. Executive view. Designer-readable. Engineer-actionable.

The produced HTML uses the design system in `spec-style.css` (ivory bg, slate text, clay accent, oat chips, olive success). Inline the CSS in a `<style>` block — the file is self-contained.

## Required structure

```
<header.page-head>
  <div.eyebrow>UX JOURNEY · {build-name}</div>
  <h1>{Persona or build summary}</h1>
  <div.prompt-box>
    <span.label>PROMPT</span>
    {verbatim original ask}
  </div.prompt-box>
</header.page-head>

<div.summary>                          ← 4 stat cells
  effort · screens · primary user · v1 success criterion
</div.summary>

<section>                              ← 01 Personas
  <div.sec-head><span.num>01</span><h2>Personas</h2></div.sec-head>
  <div.persona> for each persona
    <div.name>Priya · Senior PM</div.name>
    <div.role>{one-line role}</div.role>
    <div.quote>"{what they care about}"</div.quote>
  </div.persona>
</section>

<section>                              ← 02 Primary journey
  <div.sec-head><span.num>02</span><h2>Primary journey</h2></div.sec-head>
  <div.journey> for each numbered step
    <div.journey-step>
      <div.step-num>1</div.step-num>
      <div.step-body><h3>{step}</h3><p>{what happens, including empty/loading states}</p></div.step-body>
    </div.journey-step>
  </div.journey>
</section>

<section>                              ← 03 Screen-by-screen
  <div.sec-head><span.num>03</span><h2>Screen-by-screen</h2></div.sec-head>
  <div.screen> for each screen
    <div.screen-head>
      <span.route>/path</span.route>
      <span.name>Screen name</span.name>
    </div.screen-head>
    <div.screen-body>
      <p><strong>Purpose:</strong> {one line}</p>
      <p><strong>Layout:</strong> {describe regions in prose, then a real <pre> ASCII sketch OR a <div> mockup using the design system classes}</p>
      <p><strong>Key interactions:</strong></p>
      <ul>{bullets, each is a concrete user action and what happens}</ul>
      <div.states> for default, loading, empty, error, success
        <div.state><div.k>DEFAULT</div.k>{description}</div.state>
      </div.states>
      <p><strong>Transitions:</strong> in from {x}, out to {y}</p>
    </div.screen-body>
  </div.screen>
</section>

<section>                              ← 04 Navigation map
  <div.sec-head><span.num>04</span><h2>Navigation map</h2></div.sec-head>
  <div.diagram>
    <pre>ASCII grid showing how screens connect (e.g. Login → Home, Home ↔ Settings, etc.)</pre>
  </div.diagram>
</section>

<section>                              ← 05 Edge cases
  <div.sec-head><span.num>05</span><h2>Edge cases</h2></div.sec-head>
  <div.open-q> for each edge case (use the open-q style, no owner)
    <div.q>
      <div.qt>{the situation}</div.qt>
      <div.qd>{what the system should do}</div.qd>
    </div.q>
  </div.open-q>
</section>

<section>                              ← 06 Open questions
  <div.sec-head><span.num>06</span><h2>Open questions</h2></div.sec-head>
  <div.open-q> for each unresolved decision
    <div.q>
      <div.qt>{the question}</div.qt>
      <div.qd>{why we need an answer before building}</div.qd>
      <div.owner>OWNER · {role}</div.owner>
    </div.q>
  </div.open-q>
</section>
```

## Hard rules

- **Sections are numbered 01, 02, 03 ...** in oat-colored chips next to the heading.
- **Persona quote** uses the clay left-border style. Never invent metrics for personas; the persona is qualitative.
- **Journey steps** are clay circles with a connecting vertical gray line. Each step is a verb.
- **Screens** each get their own `.screen` panel with a `.route` chip (e.g. `/dashboard`, `/settings`).
- **States grid** uses `.states` / `.state` — at minimum: default, loading, empty, error.
- **Navigation map** is ASCII in a `<pre>` inside `.diagram`. No SVG, no mermaid, no images.
- **Edge cases** and **Open questions** use the same `.open-q` / `.q` styling, but only open questions have an OWNER line.
- **Mockups** use real CSS classes (`.card-mock`, `.composer`, etc. from `spec-style.css`). If you need a layout the stylesheet doesn't cover, add a single utility class to the inline `<style>` block and document it in a comment.
- No `[TBD]`. Anything you can't decide is an open question, not a gap.
- No marketing. No "delightful," "intuitive," "seamless." Direct, technical, opinionated.
