# Docket

A Chrome extension (MV3) that puts every Canvas assignment due, across all courses, in one list at the top of the Canvas dashboard, with what's happening on Miami's campus this week underneath. Built by a team of role agents in iterations; see `docs/ITERATE.md`. The bar is set in `docs/RESEARCH.md`: 2 to 4 times better than Canvas.

- `src/docket.js`: Canvas API (same-origin, uses the student's login) plus pure planning logic. No DOM. Tested by node.
- `src/campus.js`: Miami's public event calendars (events.miamioh.edu Localist JSON, Miami Central .ics) and Miami Central's club directory: parsing, filtering and club search, no DOM. `src/bg.js`: service worker that fetches them (no cookies).
- `src/ui.js` + `src/docket.css`: rendering inside a shadow root. `src/content.js`: mounts on the Canvas dashboard.
- `dev/index.html` + `dev/fixtures.js`: renders Docket with synthetic data and no Canvas. `?theme=light|dark`, `?campus=fail|off`, `?view=clubs` (Clubs view), `?club=1` (clicks an event's club), `?clubs=fail`, `?cq=` (campus search).
- `node --test` runs the tests. `node scripts/shot.js <out.png> [theme=light|dark] [width] [height]` takes a headless screenshot (min width 500).
- Research and the bar: `docs/RESEARCH.md`.
- Product: `docs/VISION.md`. Look and feel: `docs/DESIGN.md` (read the banned list). Work queue: `docs/BACKLOG.md`. History: `docs/LOG.md`.

Rules: vanilla JS, no build step, no dependencies. Escape every string that comes from Canvas or a campus calendar. Canvas data never leaves the Canvas origin, except the opt-in reminder list (id, title, course, link, due; next 8 days) kept with the Canvas user id in the extension's own `chrome.storage.local` on this device; the only other network reads are Miami's two public event calendars, with no cookies, event photos from Localist's image server (`localist-images.azureedge.net`) as `<img referrerpolicy="no-referrer">`, and the club directory (`club_signup?view=all`, no cookies) and club logos (`/upload/`, as `<img referrerpolicy="no-referrer">`) from miamicentral.miamioh.edu, the directory cached on this device 24 h; club searches never leave the device. The only write to Canvas is the planner override for mark done. No real student data in the repo.
