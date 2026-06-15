# UX journey template

**Use when:** the build has more than one screen or tab in v1.
**Sends first** in the final review (Telegram order: UX → frontend → architecture → backend).
**Audience:** designers, PMs, and the engineer who needs to see the shape of the thing before reading the spec.

---

## Section skeleton

### 1. Title strip
`<UX journey> · <build-name>`

### 2. Prompt
Verbatim copy of the original ask. First thing after the title. Reader verifies "yes, this answers what was asked."

### 3. Personas
Maximum 3. For each:
- **Name** (one word, descriptive: "Maya the manager")
- **Goal** (what they came to do)
- **Frustration** (what they put up with in the current world)

No demographic data. No empathy maps. The persona is *one paragraph*, three sentences max.

### 4. Primary user journey
The one path that must work end-to-end in v1. Numbered steps, each one a sentence:

1. Maya opens the app and sees her three active boards
2. She clicks "New task" on the "Q3 launch" board
3. ...

Cap at 8 steps. If v1 needs more, that's a smell — surface it as an open question.

### 5. Screen-by-screen
One section per screen, in the order the user encounters them. Each section has the same shape:

- **Route / surface** — `app.example.com/boards/:id` or `[tab] Settings`
- **Purpose** — one line
- **Layout sketch** — HTML/CSS mockup, inline. Not an image, not ASCII art.
- **Key interactions** — bullet list, each item names the trigger and the result
- **States** — bullet list: default, loading, empty, error, success. One line each.
- **Transitions in / out** — what gets the user here, what gets them out. The "out" is what makes this a journey.

### 6. Navigation map
ASCII or `<div>` grid showing how screens connect. The reader should be able to draw this on a whiteboard in 30 seconds. Example:

```
[Boards] ──click──> [Board detail] ──click──> [Task detail]
   │                     │                          │
   └──new──> [Modal: New] └──new──> [Modal: New task] ──@mention──> [Modal: Mention]
```

### 7. Edge cases
Bullet list. Each one is a concrete scenario with a concrete answer:
- "First-time user with zero boards → redirect to onboarding with 'Create your first board' CTA"
- "User has 50+ boards → virtualized list, default sort is 'last accessed'"
- "Network failure mid-task-creation → optimistic insert with retry banner, never block on success"

### 8. Open questions
Anything the LLM couldn't decide. These get folded into the open-questions loop. Empty list is fine; means the LLM was decisive.

---

## Voice rules

- Direct. Active voice. No "the user is able to."
- No marketing. No "delightful," "seamless," "intuitive."
- Every sentence commits to a position. Replace "could be," "might want to consider" with actual choices.
- If a section is a list of adjectives, it's wrong. Lists are for artifacts.
- Mockups are real HTML, not descriptions. `<div class="empty-state">` is better than *"there's a friendly empty state"*.

## Section count target

6–10 sections for a typical v1. More than 12 is bloat. The frontend spec carries the implementation detail; this spec carries the shape.
