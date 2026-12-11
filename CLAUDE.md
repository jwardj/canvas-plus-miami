# Docket

A Chrome extension (MV3) that puts every Canvas assignment due, across all courses, in one list at the top of the Canvas dashboard. Built by a team of role agents in iterations; see `docs/ITERATE.md`.

- `src/docket.js`: Canvas API (same-origin, uses the student's login) plus pure planning logic. No DOM. Tested by node.
- `src/ui.js` + `src/docket.css`: rendering inside a shadow root. `src/content.js`: mounts on the Canvas dashboard.
- `dev/index.html` + `dev/fixtures.js`: renders Docket with synthetic data and no Canvas. `?theme=light|dark`.
- `node --test` runs the tests. `node scripts/shot.js <out.png> [theme=light|dark] [width]` takes a headless screenshot (min width 500).
- Product: `docs/VISION.md`. Look and feel: `docs/DESIGN.md` (read the banned list). Work queue: `docs/BACKLOG.md`. History: `docs/LOG.md`.

Rules: vanilla JS, no build step, no dependencies. Escape every string that comes from Canvas. Data never leaves the Canvas origin. The only write to Canvas is the planner override for mark done. No real student data in the repo.
