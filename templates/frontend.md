# Frontend template

**Use when:** every build that has a frontend (web, mobile, desktop).
**Sends second** in the final review (after UX-journey, if present).
**Audience:** the engineer building the UI.

---

## Section skeleton

### 1. Title strip
`<Frontend> · <build-name>`

### 2. Prompt
Verbatim copy of the original ask.

### 3. Surfaces touched
Bullet list. Each item is a file path, route, or component file that this spec changes or creates. One line per item, no prose.

Example:
- `apps/web/src/routes/boards.$id.tsx` (new)
- `apps/web/src/components/TaskCard.tsx` (modified — adds comment thread)

### 4. Component tree
ASCII tree showing parent/child relationships and state ownership. Mark state location with `(local)` `(url)` `(server)` `(cache)`.

```
App
└── BoardPage
    ├── BoardHeader        (server: board.title)
    ├── TaskList           (cache: tasks)
    │   └── TaskCard      (local: hover, expanded)
    │       └── CommentThread   (server: comments)
    └── Sidebar            (local: collapsed)
```

If a component's state location isn't obvious, that's a design smell — flag it.

### 5. State model
Table. Columns: state name | location | lifecycle | who reads | who writes.

If state is server-of-truth, say so explicitly. If it's optimistic, say so explicitly. The reader should never have to guess.

### 6. Mockups
The screen states from the UX-journey, in HTML/CSS. Inline, no images. Each mockup has:
- A short caption (1 line)
- The HTML/CSS to render it
- Notes on what changes between states (hover, focus, error, etc.)

The minimum: default, empty, loading, error, success. Add per-screen if the design has more.

### 7. Key interactions
Numbered list. Each item: trigger → result. Concrete, observable.

Bad: *"The user can interact with tasks."*
Good: *"Click on a task card → task detail panel slides in from the right (200ms ease-out). Clicking outside or pressing Esc dismisses it. The panel traps focus while open."*

### 8. Design tokens
Section. List the tokens this build introduces or uses heavily:
- Colors: `--accent: #4F46E5` (existing)
- Spacing: `--space-2: 8px` (existing), `--space-card: 16px` (new)
- Typography: `--font-display: Inter, system-ui` (existing)
- Radius: `--radius-card: 12px` (new)

If a build hardcodes a value that should be a token, the spec must call that out: *"Note: this build uses `#4F46E5` directly in two places. Promote to `--accent-primary` before merging."*

### 9. Accessibility baseline
Bullet list. The a11y commitments this build makes:
- Keyboard nav: every interactive element reachable via Tab; Esc closes modals; arrow keys move through lists
- Screen reader: live regions for async updates, `aria-label` on icon-only buttons, focus announcement on route change
- Contrast: meets WCAG AA on all text and interactive states
- Focus indicators: visible on all focusable elements; never `outline: none` without a replacement

If a build can't meet one of these, it goes in Open questions, not in this section as a quiet omission.

### 10. Risks & mitigations
Concrete failure modes. *"If the WebSocket disconnects, the comment thread falls back to polling at 30s intervals and shows a 'reconnecting...' banner."* Not categories.

### 11. Open questions
What the LLM couldn't decide. Folds into the open-questions loop.

---

## Voice rules

- Concrete artifacts (files, components, tokens) beat prose
- Every state has a home — local, url, server, cache. Pick one.
- Mockups are HTML, not images
- A11y is a section, not an afterthought
- If a section could apply to any app, rewrite it
