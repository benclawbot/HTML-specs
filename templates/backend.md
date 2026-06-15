# backend.md — section skeleton for `backend.html`

Sent last in the Telegram review. Schema, API contract, data flow, key code, idempotency, failure modes.

The produced HTML uses the design system in `spec-style.css` (ivory bg, slate text, clay accent, oat chips, olive success). Inline the CSS in a `<style>` block — the file is self-contained.

## Required structure

```
<header.page-head>
  <div.eyebrow>BACKEND · {build-name}</div.eyebrow>
  <h1>{API surface summary — what the backend does, in one sentence}</h1>
  <div.prompt-box>...original ask...</div.prompt-box>
</header.page-head>

<div.summary>                          ← 4 stat cells
  runtime · schema count · API style · feature flag
</div.summary>

<section>                              ← 01 Schema
  <div.sec-head><span.num>01</span><h2>Schema</h2></div.sec-head>
  <p>Real SQL, with constraints, indexes, and the reasoning behind non-obvious choices called out.</p>
  <div.code-block>
    <div.file-label>packages/db/migrations/0042_tasks.sql</div.file-label>
    <div.code><pre><span class=cm>-- tasks: the core entity</span>
<span class=kw>CREATE TABLE</span> tasks (
  id           <span class=kw>UUID PRIMARY KEY DEFAULT</span> gen_random_uuid(),
  workspace_id <span class=kw>UUID NOT NULL REFERENCES</span> workspaces(id) <span class=kw>ON DELETE CASCADE</span>,
  external_id  <span class=kw>TEXT</span>,
  title        <span class=kw>TEXT NOT NULL CHECK</span> (length(title) <span class=kw>BETWEEN</span> 1 <span class=kw>AND</span> 500),
  status       <span class=kw>task_status NOT NULL DEFAULT</span> <span class=str>'open'</span>,
  created_at   <span class=kw>TIMESTAMPTZ NOT NULL DEFAULT</span> now(),
  updated_at   <span class=kw>TIMESTAMPTZ NOT NULL DEFAULT</span> now(),

  <span class=kw>UNIQUE</span> (workspace_id, external_id)
);

<span class=kw>CREATE INDEX</span> tasks_workspace_status_idx <span class=kw>ON</span> tasks (workspace_id, status) <span class=kw>WHERE</span> deleted_at <span class=kw>IS NULL</span>;</pre></div.code>
  </div.code-block>
</section>

<section>                              ← 02 API contract
  <div.sec-head><span.num>02</span><h2>API contract</h2></div.sec-head>
  <p>Each endpoint, its request/response shape, and its error modes.</p>
  <h3>POST /tasks</h3>
  <p><strong>Idempotency:</strong> key on <code>(workspace_id, external_id)</code>. Repeat calls with the same external_id return the existing row.</p>
  <div.code-block>
    <div.file-label>Request</div.file-label>
    <div.code><pre>{
  <span class=str>"title"</span>: <span class=str>"Ship v1"</span>,
  <span class=str>"external_id"</span>: <span class=str>"jira-1234"</span>
}</pre></div.code>
  </div.code-block>
  <div.code-block>
    <div.file-label>Response 201</div.file-label>
    <div.code><pre>{
  <span class=str>"id"</span>: <span class=str>"01H8..."</span>,
  <span class=str>"workspace_id"</span>: <span class=str>"01H0..."</span>,
  <span class=str>"external_id"</span>: <span class=str>"jira-1234"</span>,
  <span class=str>"title"</span>: <span class=str>"Ship v1"</span>,
  <span class=str>"status"</span>: <span class=str>"open"</span>,
  <span class=str>"created_at"</span>: <span class=str>"2026-06-15T..."</span>
}</pre></div.code>
  </div.code-block>
  <table>
    <thead><tr><th>Status</th><th>When</th><th>Body</th></tr></thead>
    <tbody>
      <tr><td>201</td><td>Created (or 200 on idempotent replay)</td><td>the task</td></tr>
      <tr><td>400</td><td>title missing or &gt;500 chars</td><td>{ error: "title_length", message: "..." }</td></tr>
      <tr><td>404</td><td>workspace_id not found</td><td>{ error: "workspace_not_found" }</td></tr>
    </tbody>
  </table>
</section>

<section>                              ← 03 Data flow
  <div.sec-head><span.num>03</span><h2>Data flow</h2></div.sec-head>
  <p>One or two flows. Same format as architecture, but focused on the server side: what handler runs, what SQL it issues, what the response shape is.</p>
  <div.diagram>
    <pre>...same ASCII conventions as architecture.html data flow...</pre>
  </div.diagram>
</section>

<section>                              ← 04 Idempotency
  <div.sec-head><span.num>04</span><h2>Idempotency</h2></div.sec-head>
  <p>Which operations are idempotent, on what key, and what a replay returns. This is the single most-tested property of a backend; nail it down before building.</p>
  <table>
    <thead><tr><th>Operation</th><th>Idempotency key</th><th>Replay returns</th></tr></thead>
    <tbody>...</tbody>
  </table>
</section>

<section>                              ← 05 Failure modes
  <div.sec-head><span.num>05</span><h2>Failure modes</h2></div.sec-head>
  <p>What happens when X breaks. The answer is always concrete: error code, retry behavior, user-visible message.</p>
  <table>
    <thead><tr><th>Failure</th><th>Detection</th><th>Response</th><th>Recovery</th></tr></thead>
    <tbody>
      <tr><td>Postgres unreachable on write</td><td>connection error</td><td>503 + Retry-After: 30</td><td>client retries with exp backoff capped at 5min</td></tr>
      ...
    </tbody>
  </table>
</section>

<section>                              ← 06 Key code
  <div.sec-head><span.num>06</span><h2>Key code</h2></div.sec-head>
  <p>The two pieces most likely to be done wrong: the migration and the idempotent handler.</p>
  <div.code-block> for each file </div.code-block>
</section>

<section>                              ← 07 Decisions
  <div.sec-head><span.num>07</span><h2>Decisions</h2></div.sec-head>
  <p>Tradeoffs rejected. (Same table format as architecture.)</p>
</section>

<section>                              ← 08 Risks
  <div.sec-head><span.num>08</span><h2>Risks & mitigations</h2></div.sec-head>
  <div.risks>...same styling...</div.risks>
</section>

<section>                              ← 09 Open questions
  <div.sec-head><span.num>09</span><h2>Open questions</h2></div.sec-head>
  <div.open-q>...</div.open-q>
</section>
```

## Hard rules

- **SQL is real SQL.** With constraints, indexes, default values, ON DELETE behavior. No `...` placeholders for things that affect correctness.
- **API responses are real JSON.** No `// task object`. The reader should be able to copy-paste the response shape into a TypeScript type generator and have it work.
- **Error tables are exhaustive.** Every status code is documented, including the boring 200/201 cases. If a status can occur, it has a row.
- **Idempotency is its own section** because it spans endpoints. Don't fold it into the API contract — call it out as a property of the system.
- **Failure modes table** is concrete: detection, response, recovery. No "handle gracefully."
- **Key code** is two or three snippets, not the whole system. The migration, the handler, and one more. The reader's job is to copy-paste the patterns, not to find them.
- **Decisions** are post-hoc-justified rejections of alternatives. "Chose Postgres, rejected Mongo, because we need transactions and our data is highly relational."
