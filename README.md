# Docket for Canvas

Everything due across your Canvas courses, in one list at the top of your dashboard: what's overdue, what's next (highlighted), and a 14-day runway showing how heavy each day is. Checking an item off marks it done in Canvas too.

## Install (unpacked)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and pick this `docket` folder.
3. Open your Canvas dashboard (for example `https://miamioh.instructure.com/`). Docket appears above your course cards.

After pulling new iterations, press the reload icon on Docket's card in `chrome://extensions`, then refresh Canvas.

## Develop

- `dev/index.html` renders Docket with fake data, no Canvas needed.
- `node --test` runs the tests.
- `node scripts/shot.js out.png theme=dark` takes a screenshot.

Works on `*.instructure.com` Canvas sites. No account, no token, and no data leaves Canvas.
