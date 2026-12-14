# Iteration protocol (one unattended run)

Each run ships **one sweeping, visible improvement**: a whole feature a student would notice within 5 seconds of opening the dashboard, verified, or nothing. Never leave the repo broken. Nobody is around to answer questions: decide, and write the decision in the LOG.

**Sweeping runs (Josh, Dec 12: "I need more sweeping improvements iteration over iteration").** The goal is the top unchecked `## Now` item, the whole thing, not a sliver: size L is fine in one run. Split an item only if it truly can't fit, and then every part must be visible on its own. Fixes and polish never get a run of their own: pick 1 to 3 `## Next` items that touch the same files and fold them into the build as extra acceptance checks. Write 3 to 6 acceptance checks yourself from the item text, skip steps 3 and 4, and go to step 5. Run the full panel (steps 3 and 4) only when N is a multiple of 5 or `## Now` is empty; then the product-manager writes a new sweeping feature into `## Now` and that is the goal, not a fix. The only thing that jumps the queue is shipped work showing wrong data: a wrong date, a missing item, a wrong done state, data leaving its origin, or another user's data.

**Josh's queue (Dec 13: "worth $1 million... literally perfect", secure, ready to submit to the Chrome Web Store by Mon Dec 14).** Shipped: 1 in iter 53, 2 in iter 54, 3 in iter 55. Keep their bar for everything after. Go above and beyond: research what students would brag about and try it, rather than polishing what's there.
1. **Laptop layout, campus feed on the right.** At 960px+ of Docket's box: the left column, 2/3 wide, holds all the assignment stuff (headline, Do this now, exams, courses, work list). The right column, 1/3, is the campus feed only: sticky, with its own scroll (max-height 100vh), so you can browse events while the work list stays put. At its top: a search box for events (title, club, place) and the filter chips. Under that, banners: the next 3 standout events as big photo cards (16:9 photo, title, day and time, place, Save, Add to calendar). Then every event as a compact card with a square thumbnail (Localist `square_300`), title, time, place, tags; club events with no photo keep a plain name tile. "Your exams" and "Your courses" move to the left column. On the real Canvas dashboard, Canvas's own right sidebar (`#right-side-wrapper`: To Do, Coming Up) duplicates Docket and takes width: hide it while Docket shows, with a remembered "Show Canvas sidebar" link to bring it back. Under 960px everything stacks, work first.
2. **Store-ready.** Keep `store/README.md` (listing text, permission reasons, submission steps) true to what ships. Make `store/screen-1.png` to `screen-5.png` at exactly 1280x800 from the dev page (work + campus feed, Peek, finals, dark, narrow-free states) and `store/promo-440x280.png`. `powershell -File scripts/pack.ps1` must build a zip that loads unpacked with no errors or warnings. Narrow the content script to the dashboard (`https://*.instructure.com/` and `https://*.instructure.com/?*`) unless something else needs it; drop `*.campusgroups.com` only if the Miami Central .ics redirect still loads without it. The visible-difference test doesn't apply.
3. **Security pass.** code-reviewer and qa-expert read all of `src/` for: every Canvas or calendar string escaped (text, attributes, URLs; links https only; `mailto:` built with `encodeURIComponent`); no `innerHTML` with unescaped data; no `eval`, `new Function` or inline handlers; `bg.js` checks `sender.id` and message shape; notification clicks open only https `*.instructure.com`; stored data validated on read; no request to a host CLAUDE.md doesn't allow. Add `content_security_policy.extension_pages` = `script-src 'self'; object-src 'self'`. Fix everything found, a test per fix. The visible-difference test doesn't apply.
4. **Club finder (Josh, Dec 13: "easily search for clubs with keywords... when and where they are, what it's all about, the description... a picture to make it look good").** Not shipped until a LOG entry says so; it goes ahead of `## Now`. Source, checked Dec 13: The Hub (Campus Labs) is gone; Miami's clubs are on Miami Central (CampusGroups). `https://miamicentral.miamioh.edu/club_signup` is public, server-rendered HTML, no login: 615 groups, 30 per page. `?search=<keyword>` filters on the server; `?group_type=<id>` filters by type (ids are in the page's filter links). Each `li.list-group-item` has: club id (`cb_club_<id>`), name, logo `img.media-object` (relative `/upload/miamioh/...`; make it absolute https on miamicentral.miamioh.edu, anything else dropped), type and category line (`p.grey-element`, e.g. "Affiliated Student Organization - Oxford - Health and Wellness"), mission text (`p#club_<id>`), contact name. The club's own page (`/student_community?club_id=<id>`) needs a Miami login: link to it ("Open on Miami Central"), don't fetch it. Find how the page loads past the first 30 (watch the page's own requests; `page=`/`start=` don't work); if you can get all 615, cache the directory 24 h in `chrome.storage.local` and search on the device (instant and private); if not, send the typed keyword to `?search=` (debounced) and say so in `store/privacy.html`. Build: a right-column switch "Events | Clubs" sharing the search box. Clubs view: category chips (Academic, Arts, Cultural, Service, Sports clubs, Wellness, Faith, Greek, ...from the real types), then club cards: logo (square, `referrerpolicy=no-referrer`, `loading=lazy`, a plain name tile when there's none or it fails), name, category, mission clamped to 3 lines with "More", and "Next meeting: Tue Dec 15, 7 PM, Benton 006" taken from the Miami Central events Docket already loads, matched by club name; "No upcoming events listed" when there are none. An event card's club name opens that club in Clubs view. Parse in `src/campus.js` as a pure string function (no DOM in the service worker; tests run in node) on a synthetic fixture page; fetch through `bg.js` with no cookies; escape every field. Update CLAUDE.md's network rule (club directory and logos from miamicentral.miamioh.edu) and `store/README.md`.
5. **Greek life finder (Josh, Dec 13: "the different kinds of frats and like business frats and sororities and everything that there are at Miami to make all that kind of stuff easier to find").** Not shipped until a LOG entry says so; after item 4, ahead of `## Now`. Build it inside item 4's Clubs view as a "Greek life" chip that opens its own sub-view, not a third switch; if item 4 isn't shipped yet, ship it first. Sources, checked Dec 13:
   - **Social chapters: Miami's official chapters page.** `https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/join-our-community/chapters/` is public HTML, about 340 KB, one fetch; cache it parsed for 24 h. It has sections `id="IFC"`, `id="MGC"`, `id="NPHC"` and `id="Panhellenic"` (the last occurrence of each id is the section; earlier ones are jump links). Each chapter is an accordion: the name is in `span.accordion-primary__button-label`, and the panel that follows has:
     - a group photo `img.leftImage` with a relative src `../../_images/chapters/<slug>.jpg|png`, resolved against the page URL; keep only https URLs on miamioh.edu under `/life-at-miami/student-involvement/fraternity-sorority-life/`;
     - "About Us" paragraphs;
     - a `table.footable` of `<td><strong>Key</strong></td><td>value</td>` rows.
     There are 54 chapters (IFC 25, MGC 3, NPHC 7, Panhellenic 19), and 53 have photos. Row keys vary, so read them by name with fallbacks: Address or Suite; Average GPA or GPA; Chapter Founding or Local Founding; GPA Required to Join; Membership; National Philanthropy; Nickname; Colors; Open Motto; National Founding; Social Media (an Instagram link; keep only https instagram.com). Take the council from the section. Miami Central's tags get it wrong: Pi Beta Phi is tagged IFC, Alpha Phi has no council, and Delta Chi and Lambda Chi Alpha are tagged professional.
   - **Business and professional frats: Miami Central.** They're Registered Student Organizations there, not on the official page. `club_signup?category_tags=<id>&group_type=25437&order=name_asc` returns the first 30; the same URL with `order=name_desc` returns the last 30. The two together give the whole list whenever it is 60 or fewer: checked on the Fraternity & Sorority type (27087), where 54 came back from the two orders. Item 4's directory can page the same way, by category. Fetch categories 6551678 (Professional Greek Letter Organizations), 6551662 (Business) and 2178290 (Career/Professional), both orders each. Keep names that start with two or three Greek letter words. Drop names with "Honor" and any name that is a social chapter on the official page. Checked Dec 13, this yields:
     - business: Alpha Kappa Psi, Delta Sigma Pi, Phi Chi Theta, Phi Gamma Nu, Pi Sigma Epsilon, Mu Sigma Lambda, Beta Alpha Psi, Sigma Eta Pi;
     - other professional: Theta Tau, Alpha Rho Chi, Delta Epsilon Mu, Kappa Alpha Pi, Phi Alpha Delta, Pi Mu Epsilon, Sigma Alpha Iota, Sigma Tau Delta, and a few honoraries.
     "Business" means the category line has Business or Accounting.
   - **Build.**
     - Chips: Fraternities (IFC), Sororities (Panhellenic), NPHC, Multicultural (MGC), Business frats, Other professional. Search on name, nickname, philanthropy and about text. Sort by A to Z, Most members, or Highest GPA.
     - Social chapter card: photo (16:9, `loading=lazy`, `referrerpolicy=no-referrer`, a plain name tile when there's none or it fails), name and nickname, council, house address or suite, members, average GPA and GPA to join, philanthropy, Instagram, "About" clamped to 3 lines with More, and "Open on Miami's page" linking to the chapters page `#<council>`.
     - Professional and business cards: the same as item 4's club cards (logo, mission, next meeting), with a Business or field tag.
     - Never show the President, Advisor, Recruitment Chair or Intake Contact names or emails. They're private students and staff, and Miami's page has them for anyone who opens it.
   - **Wiring.** Parse in `src/campus.js` as pure string functions, tested in node on a small synthetic fixture with made-up chapters (not a copy of Miami's page). Fetch through `bg.js` with no cookies, and escape every field. Add only `https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/*` to `host_permissions`, not all of miamioh.edu. Update CLAUDE.md's network rule, `store/README.md` (the permission reason) and `store/privacy.html`.

## Running a role

The roles are in `.claude/agents/*.md`. If `product-manager`, `ui-designer` and the others appear as subagent types, launch them by name. If they don't (the session started outside this folder), launch a `general-purpose` agent and put the role file's full text, minus the frontmatter, at the top of its prompt. Every role prompt must include the absolute repo path `C:\Users\mrwar\OneDrive\Desktop\Claude\docket`.

## 0. Guard
- If `.iterate.lock` exists, another run may be in progress. Treat the lock as stale (an earlier run died, usually at the usage limit) if it is more than 3 hours old, **or** if no file in the repo outside `.git/` has changed in the last 45 minutes. Otherwise stop.
- Write the current time to `.iterate.lock` (it's git-ignored). Delete it when you finish, including on failure.
- Get times from `date`, never from memory.
- N = the highest iteration number in `docs/LOG.md` + 1. NN = N zero-padded to 2 digits.

## 1. Recover
- Run `git status --porcelain`. If it's dirty, an earlier run died partway, usually at a usage limit. Run `node --test` and take screenshots. If the tests pass and the screenshots look right, commit with the message `iter <N> (recovered): <goal>` (the dead run was iteration N; it never logged), log it as Iteration N, then add 1 to N for this run. If not, run `git stash push -u -m "abandoned run <time>"` and log that.
- Never run `git reset --hard`, never force anything, and never delete files that this run didn't create.

## 2. Look
- `node --test`
- `node scripts/shot.js docs/screens/before-light.png theme=light`, then `... before-dark.png theme=dark`, then `... before-narrow.png theme=light 500`. Read all three.

## 3. Review panel (parallel, read-only)
Launch all five in **one** message. Give each one N, the three screenshot paths, and its focus:
- **ux-researcher:** You're a student in a heavy week. What slows you down, confuses you, or is missing compared with Canvas To Do/Planner, Tasks for Canvas and Better Canvas? Do a deep-dive on one competitor per run, rotating through them, and cite your sources.
- **ui-designer:** Critique against `docs/DESIGN.md`, especially the banned list. Give a slop score from 0 to 10 (0 means none). Hierarchy, spacing, and how it sits inside Canvas.
- **accessibility-tester:** The keyboard path, focus order and visibility, computed contrast in both themes, screen-reader names and roles, and reduced motion.
- **qa-expert:** Hunt bugs in `src/` with edge-case data: timezones and DST, all-day events, items with no points, very long titles, 0 items, 200 items, planner notes, missing course, unexpected API shapes. Give every bug as a concrete input and the wrong output it produces.
- **code-reviewer:** Correctness, security (XSS from Canvas strings, CSRF handling, anything that leaves the Canvas origin), and creeping complexity in recent commits (`git log -5 --stat`, then read `src/`).

Odd N leans toward UX and design findings. Even N leans toward robustness (QA and code-review findings win ties).

## 4. Decide (product-manager)
Give it all five reports verbatim. It must:
- Update `docs/BACKLOG.md`: merge duplicates, reprioritize, keep it under 40 lines, and move shipped items down.
- Update the `docs/VISION.md` scorecard, but only with sourced evidence.
- Pick **one** goal for this run, sized M or L, that a student would notice within 5 seconds. Prefer the top `## Now` item unless shipped work shows wrong data (a wrong due date, a missing item, a wrong done state). Other fixes ride along with a feature as 1 to 3 extra checks. If the same goal shows up as failed twice in the LOG, drop it to the bottom of the backlog instead.
- Return the goal, 2 to 4 observable acceptance checks, and the files it expects to touch.

## 5. Build (frontend-developer)
Give it the goal and the acceptance checks. Its rules: the smallest diff that works, no new dependencies or build step, escape every Canvas string, add or extend a test in `test/` for any logic change, and extend `dev/fixtures.js` when it needs new data shapes. It runs `node --test` before it returns.

## 6. Verify (you)
- `node --test` must pass.
- Take screenshots `docs/screens/iter-NN-light.png`, `-dark.png` and `-narrow.png` (`theme=light 500`) and read them yourself.
- Visible-difference test: look at `before-light.png` and `iter-NN-light.png` together. If a student couldn't tell at a glance what's new, the run isn't done: keep building in this run, or stash it and log it as too small.
- Send **ui-designer** and **qa-expert** the after screenshots plus `git diff`, and ask: pass or fail on each acceptance check, and did this add slop?
- You get one fix round through frontend-developer. If it still fails, run `git stash push -u -m "iter N failed: <goal>"`, log it, release the lock, and stop.
- Delete the `before-*.png` files.

## 7. Ship
- Add 1 to the last number of the version in `manifest.json` (e.g. 0.2.20 → 0.2.21).
- Append to `docs/LOG.md` using the template below.
- Run `git add -A`, then `git commit` with the message `iter N: <goal>` and a body listing the acceptance checks and the reviewer verdicts.
- Delete `.iterate.lock`.

```
## Iteration N: <goal> (<yyyy-mm-dd hh:mm>)
- Why: <which findings, from which roles>
- Shipped: <1-3 bullets, in words a student would use>
- Checks: tests X/X; slop score a→b; a11y notes
- Screens: docs/screens/iter-NN-light.png
- Decided without Josh: <any judgment calls, or "none">
- Next candidates: <top 2 backlog items>
```

## Hard rules
- Never sign in to anything, never type a password or token, never push to a remote, never install global tools, never change settings outside this folder.
- Network: Canvas data never leaves the Canvas origin. The only other reads allowed are Miami's public event calendars (`src/campus.js`) and event photos from Localist's image server (`localist-images.azureedge.net`, as `<img referrerpolicy="no-referrer">`). Fixtures stay synthetic; never commit real event or student data.
- Leave `docs/ITERATE.md` alone. Edit a role file in `.claude/agents/` only if that role clearly misbehaved, and log why.
- Keep the code small. If `src/` grows past about 2000 lines, the next goal is a simplification pass.
