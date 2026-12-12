# Iteration protocol (one unattended run)

Each run ships **one** verified improvement, or nothing. Never leave the repo broken. Nobody is around to answer questions: decide, and write the decision in the LOG.

**Lean runs (Josh, Dec 11: big improvements, and usage is limited).** While `docs/BACKLOG.md` has an unchecked item under `## Now`, and N is not a multiple of 4, skip steps 3 and 4: the goal is the top unchecked `## Now` item, or its next milestone if it's bigger than M. Write 2 to 4 acceptance checks yourself from the item text, then go to step 5. Every 4th run does the full review panel so bugs still get found. Goals may be size M; split anything bigger into milestones in the backlog and ship the first.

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
- Pick **one** goal for this run, sized S or M. Prefer the top `## Now` item unless a trust bug in shipped work beats it. Bugs that break trust (a wrong due date, a missing item, a wrong done state) beat features. If the same goal shows up as failed twice in the LOG, drop it to the bottom of the backlog instead.
- Return the goal, 2 to 4 observable acceptance checks, and the files it expects to touch.

## 5. Build (frontend-developer)
Give it the goal and the acceptance checks. Its rules: the smallest diff that works, no new dependencies or build step, escape every Canvas string, add or extend a test in `test/` for any logic change, and extend `dev/fixtures.js` when it needs new data shapes. It runs `node --test` before it returns.

## 6. Verify (you)
- `node --test` must pass.
- Take screenshots `docs/screens/iter-NN-light.png`, `-dark.png` and `-narrow.png` (`theme=light 500`) and read them yourself.
- Send **ui-designer** and **qa-expert** the after screenshots plus `git diff`, and ask: pass or fail on each acceptance check, and did this add slop?
- You get one fix round through frontend-developer. If it still fails, run `git stash push -u -m "iter N failed: <goal>"`, log it, release the lock, and stop.
- Delete the `before-*.png` files.

## 7. Ship
- Bump the patch version in `manifest.json` to `0.1.N`.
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
- Network: Canvas data never leaves the Canvas origin. The only other reads allowed are Miami's public event calendars (`src/campus.js`). Fixtures stay synthetic; never commit real event or student data.
- Leave `docs/ITERATE.md` alone. Edit a role file in `.claude/agents/` only if that role clearly misbehaved, and log why.
- Keep the code small. If `src/` grows past about 1200 lines, the next goal is a simplification pass.
