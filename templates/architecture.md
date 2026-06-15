# Architecture template

**Use when:** every build.
**Sends third** in the final review.
**Audience:** the engineer who needs to understand the system shape before reading the code spec.

---

## Section skeleton

### 1. Title strip
`<Architecture> · <build-name>`

### 2. Prompt
Verbatim copy of the original ask.

### 3. Surfaces touched
Bullet list of services, packages, or infrastructure components this build changes or creates. One line per item.

Example:
- `services/api` (modified — adds `comments.create` handler)
- `services/realtime` (new — WebSocket fan-out for comments)
- `packages/db` (modified — adds `comments` and `comment_reads` tables)
- `packages/notify` (modified — handles @mention trigger)
- `infra/postgres` (modified — new migration 0042)

### 4. System context
ASCII diagram showing the new build in relation to the rest of the system. One box per service, arrows for data flow. Trust boundaries marked with a dashed line and a `--- trust boundary ---` label.

```
[User browser]
     │ HTTPS
     ▼
[Edge LB] ─────────────────── trust boundary ───────────────────
     │
     ▼
[API service] ◄─── polls ───> [Realtime service]
     │                              │
     │ SQL                          │ WebSocket
     ▼                              ▼
[Postgres]                    [Browser]
```

The reader should be able to redraw this on a whiteboard. If they can't, the diagram is too detailed.

### 5. Components
Table. Columns: component | responsibility | interface | owns.

- **responsibility** — one sentence. What is this thing *for*?
- **interface** — how other components talk to it. Be specific: `tRPC router`, `pg pool`, `S3 GET`, `webhook POST`.
- **owns** — what data does this thing own? Be specific: `task_comments rows`, `read cursors per (user, task)`, not "comment data."

### 6. Data flow
The critical path through the system. ASCII diagram. Two conventions:
- **Solid line** — synchronous request/response
- **Dashed line** — async, fire-and-forget, or eventual

```
[User] --click--> [Composer]
                     │ POST /comments.create
                     ▼
                 [API] ──── SQL INSERT ──> [Postgres]
                     │
                     │ enqueue
                     ▼
                 [Realtime bus] ── broadcast ──> [Other clients]
```

If a flow has more than ~10 nodes, break it into sub-flows.

### 7. Deployment & trust boundaries
- Where does this build run? (existing service / new service / serverless / edge)
- What trust boundary does it cross? (user → API = untrusted; service → DB = trusted internal)
- What credentials does it need? (DB connection string, API keys — and from where)
- What does it depend on that's external? (third-party APIs, S3, etc.) What happens when those are down?

### 8. State
What state does this system hold? Where? For how long?

Table: state | location | TTL | read by | written by | expiry

If a state has no clear expiry, that's an open question.

### 9. Decisions
This section is **explicit tradeoffs that were considered and rejected**. Format:

- *Considered: a single Postgres instance for everything. Rejected: comment realtime fan-out at scale would saturate the primary. Chose: separate read replicas for fan-out, with eventual consistency on read cursors.*

If the build is straightforward and there were no interesting tradeoffs, this section is *"No significant decisions — straightforward application of existing patterns."* Don't invent tradeoffs.

### 10. Risks & mitigations
Concrete failure modes with concrete responses. Categories are not acceptable here.

### 11. Open questions
Folded into the open-questions loop.

---

## Voice rules

- Diagrams in ASCII, not images. The reader can copy-paste these into a doc.
- Every component has a *responsibility* (verb phrase), *interface* (concrete protocol), and *owns* (specific data)
- State has a home, a TTL, and an expiry
- Decisions section is honest — empty is fine, invented is bad
- If a section is true of any system, it's not specific enough
