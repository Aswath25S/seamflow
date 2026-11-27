Follow SPEC.md. Work milestone by milestone.

## Builder feedback (DECISIONS D-41)

The builder records notes on the running site (dev server → `feedback/notes.json`, readable copy in
`feedback/FEEDBACK.md`). Every note must be fixed and closed:

1. At the start of a session, and before reporting any work as finished, run `npm run feedback:open`
   (exits 1 while notes are open).
2. For each open note: open `page.url` at `page.viewport` and find `target.selector`/`target.text`, so you
   see what the builder saw. Fix it within SPEC's rules. A note that would break SPEC, invent data or
   change what the founders see in a way that needs a decision: don't guess, ask the builder and keep
   the note open.
3. Verify the fix: tests, `tic check` when data changed, and a screenshot at the same URL and viewport.
4. Close it with what changed: `npm run feedback:done -- F-001 "…"`. The reply shows in the site's Notes
   panel. Log real decisions in docs/DECISIONS.md.
5. Commit and push the fixes. Never commit `feedback/`.
