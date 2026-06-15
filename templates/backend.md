# Backend template

**Use when:** every build that has a backend (API service, worker, batch job).
**Sends last** in the final review.
**Audience:** the engineer implementing the API, the migration, the worker.

---

## Section skeleton

### 1. Title strip
`<Backend> · <build-name>`

### 2. Prompt
Verbatim copy of the original ask.

### 3. Effort
One line. The estimate and the surfaces it touches. Example: *"~2 weeks · 3 packages · 2 new tables · 1 feature flag"*.

### 4. Surfaces touched
Bullet list. Each item is a file path or API surface. Be specific.

Example:
- `services/api/src/trpc/routers/comments.ts` (new)
- `services/api/src/trpc/routers/tasks.ts` (modified — adds `comments.create` mutation)
- `packages/db/migrations/0042_comments.sql` (new)
- `services/realtime/src/channels/task-comments.ts` (new)
- `packages/notify/src/triggers/mention.ts` (modified)

### 5. Milestones
Ship in 2–4 vertical slices, each independently reviewable. Each slice:
- **What ships** (1 line)
- **What surfaces** (file paths)
- **What's behind the flag** (always — no user-visible work ships without one in v1)

Example:

```
Week 1 · Mon–Tue
  Schema & API contract
  packages/db/migrations/0042_*.sql, services/api/src/trpc/routers/comments.ts
  Behind flag: task_comments_v1 (no UI yet)

Week 1 · Wed–Fri
  Comment thread component + composer (UI)
  apps/web/src/components/CommentThread.tsx, apps/web/src/components/CommentComposer.tsx
  Behind flag: task_comments_v1
```

If the build is too small to slice (one-file change), this section is *"Single PR. No slicing."* Don't fake milestones.

### 6. Schema & API contract

**6a. Schema.** SQL. Real columns, real types, real constraints. Inline:

```sql
CREATE TABLE comments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id         uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  parent_id       uuid REFERENCES comments(id) ON DELETE CASCADE,
  author_id       uuid NOT NULL REFERENCES users(id),
  body            text NOT NULL CHECK (length(body) > 0 AND length(body) <= 10000),
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE INDEX comments_task_id_created_at_idx ON comments (task_id, created_at DESC);
CREATE INDEX comments_parent_id_idx ON comments (parent_id) WHERE deleted_at IS NULL;
```

If the build has no DB changes, this section is *"No schema changes."* Don't make up tables.

**6b. API contract.** Real signatures, real error shapes, real status codes.

```typescript
// tRPC
comments: router({
  create: protectedProcedure
    .input(z.object({
      taskId: z.string().uuid(),
      parentId: z.string().uuid().optional(),
      body: z.string().min(1).max(10000),
    }))
    .mutation(async ({ ctx, input }) => {
      // ...
    }),
});
```

Error shapes (real, not abstract):
- `400 INVALID_BODY` — body empty, or > 10000 chars
- `403 NOT_TASK_MEMBER` — user is not a member of the task's workspace
- `409 THREAD_LOCKED` — task's `comments_locked_at` is set
- `429 RATE_LIMITED` — user has hit 30 comments/minute

### 7. Data flow
The critical request path. ASCII. Solid = sync, dashed = async. Same conventions as the architecture spec — this one is the *implementation* view, the architecture one is the *system* view.

### 8. Mockups
Request/response examples. Real JSON. Error responses too.

```json
// POST /api/trpc/comments.create
// Request
{
  "taskId": "f8b1...",
  "body": "Should this go in v1 or v2?"
}

// Response 201
{
  "id": "c4e2...",
  "taskId": "f8b1...",
  "parentId": null,
  "authorId": "u1a3...",
  "body": "Should this go in v1 or v2?",
  "createdAt": "2026-06-15T14:23:01.000Z"
}

// Response 403
{
  "error": {
    "code": "NOT_TASK_MEMBER",
    "message": "User is not a member of this task's workspace."
  }
}
```

### 9. Key code
The 1–3 snippets most likely to be done wrong. Each one has:
- File path
- The snippet (5–20 lines, no more)
- One line of "why this is tricky"

Common candidates:
- Optimistic mutations with temp-id reconciliation
- Idempotency keys
- Migrations with soft deletes
- Read cursor updates (fire-and-forget)
- Pagination cursor generation
- Permission checks (centralized vs. scattered)

If the build is straightforward and has no tricky bits, this section is *"No tricky code — direct implementation."* Don't invent complexity.

### 10. Idempotency
For every mutating endpoint, the spec answers:
- Is it idempotent? On what key?
- What happens on retry?
- What happens on concurrent duplicate requests?

If the endpoint isn't idempotent, that's a design decision worth flagging in Decisions.

### 11. Failure modes
Same as architecture's Risks & mitigations. Each entry: failure → response. Concrete.

Examples:
- DB unreachable on write: return 503, client retries with exp backoff capped at 5 min
- WebSocket fan-out worker down: comments still write to DB; clients fall back to polling at 30s
- Migration 0042 fails halfway: additive change, no destructive ops, manual rollback is `DROP TABLE comments`

### 12. Decisions
Format: *Considered: X. Rejected: Y. Chose: Z.* Same rules as architecture's Decisions section.

### 13. Open questions
Folded into the open-questions loop.

---

## Voice rules

- SQL is SQL, not a description of SQL
- API signatures are real, not "RESTful endpoints"
- Error shapes are real, not "appropriate error codes"
- Idempotency is a section, not a sentence
- Key code is the *hard* code, not the obvious code
- If a section could be true of any backend, it's not specific enough
