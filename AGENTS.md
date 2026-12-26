# Food-Hunt Project Rules

## Session Work Logging (Always Apply)

At the end of every work session on this project (or whenever a meaningful batch of changes is completed), **append a new entry at the top of [`SESSION_LOG.md`](SESSION_LOG.md)** right below the header — never overwrite or delete earlier entries.

Each entry must include:
1. **Date & short title** (e.g. `## YYYY-MM-DD — Batch 2: Vendor photo album & fuzzy search`)
2. **Branch / HEAD commit** (and any backup branches or untracked context files worth noting)
3. **Commits / files changed** (concise bullet list or table)
4. **Decisions & discoveries** (explicit choices made by the user, gotchas encountered)
5. **Verification** (exact checks run and results — clearly note anything *not* tested)
6. **Open / next steps** (remaining bugs, unverified items, queued batches)

Safety rules when logging:
- Never write secrets, tokens, passwords, `.env` values, or unnecessary personal email addresses into `SESSION_LOG.md`.
- Keep `HANDOVER.md` untouched as the 17–20 December milestone handover; put ongoing session logs in `SESSION_LOG.md`.
- Only update `CONTEXT.md`, `DESIGN.md`, or `README.md` when architecture, design tokens, setup, or current feature status actually changed.
- Do not commit or push `SESSION_LOG.md` unless the user asks or approves a commit.
