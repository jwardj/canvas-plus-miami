# Canvas+ for Miami (Unofficial)

A Chrome extension that puts everything you have due, across all of your Canvas courses, in one list at the top of the Canvas dashboard. Overdue work comes first, then what's next, then a 14-day strip that shows how heavy each day is. Checking an item off marks it done in Canvas too. Miami University's campus events, clubs, Greek chapters and intramurals sit in a column beside it.

![Canvas+ on the Canvas dashboard](store/screen-1.png)

It reads Canvas with the login you already have. There's no account, no token and no server, and your Canvas data stays in your browser.

Not affiliated with Instructure or Miami University. Canvas is a trademark of Instructure, Inc.

## Install (unpacked)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this folder.
3. Open your Canvas dashboard (for example `https://miamioh.instructure.com/`). Canvas+ appears above your course cards.

## Develop

- Vanilla JavaScript, no build step, no dependencies.
- `dev/index.html` renders the extension with made-up data, no Canvas needed.
- `node --test` runs the tests (234).
- `node scripts/shot.js out.png theme=dark` takes a screenshot.

The code was written by Claude Code agents working in fixed roles (developer, product, UX, QA, accessibility and code review), 81 short iterations over five days. `docs/LOG.md` has every iteration and `docs/ITERATE.md` has the process.
