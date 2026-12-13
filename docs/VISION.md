# Docket: vision

**Who:** a college student with 4 to 6 courses who opens Canvas on a laptop between classes. Heavy weeks (labs, problem sets, finals) are the normal case, not the edge case.

**The job:** in under 3 seconds, answer four questions: *Is anything overdue? What do I do next? How bad are the next two weeks? What's on campus this week that I'd go to?* Then let them act: open it, mark it done, or RSVP.

**The bar (Josh, Dec 11):** small polish isn't enough. Docket has to be 2 to 4 times better than Canvas at these jobs, good enough to be every Miami student's default. `docs/RESEARCH.md` lists what students and teachers say is broken, with sources, and the measured targets ("4 places to check becomes 1", "7 items becomes all of them").

## Big bets (in order; each is split into M-sized milestones in BACKLOG `## Now`)

1. **Nothing drops off.** Missing work from every course, merged from `missing_submissions`, at the top, saying how late each item is. (Research 1, 2)
2. **Since you last looked.** One short digest: new work posted, due dates that moved, things graded or with new feedback. This replaces the pile of Canvas emails. (Research 3)
3. **Find anything due.** Type to filter every item in every course; `/` jumps to the box. (Research 5)
4. **Reminders you asked for.** Opt-in desktop reminder for unsubmitted work, 24 h and 3 h before it's due, from the service worker. (Research 7)
5. **Big weeks coming.** Exams and finals flagged with a countdown; heavy days on the runway named ("Tue: 3 things, 90 pts"). (Research 6)
6. **On campus, part 2.** Save events you're interested in, add one to your calendar, and Miami's "Dates & deadlines" (drop dates, registration) in the due list. (Research 8)

## Scorecard

Owned by product-manager, with evidence from ux-researcher. Use ✓, ~ or ✗, and add a footnote with the source for every competitor claim. Never guess.

| Criterion | Canvas To Do | Canvas Planner | Tasks for Canvas | Better Canvas | Canvas dashboard (2026) | Docket |
|---|---|---|---|---|---|---|
| Every course in one list, overdue included | ✗ 7 items, past due kept 4 weeks [^1][^8] | ✓ [^2] | ✓ "Unfinished" list, no date window [^6] | ~ overdue opt-in, cards 7 days back [^7] | ✓ Coursework widget, due/missing/submitted, filter by course or status [^19] | ✓ missing_submissions merged; a failed fetch shows a note [^14] |
| "What's next" answerable at a glance | ✗ | ~ "Today" jump [^4] | ? | ~ date sort, 6-hour due-soon flag [^7] | ? | ~ highlighter lands on overdue work [^3][^10] |
| How soon or how late, in words | ? | ? | ? | ✓ "in 2 hours", "2 days ago" [^11] | ? | ✓ "2 days late", "in 3 h" [^14] |
| Two-week workload at a glance | ✗ | ✗ | ~ one week at a time, week paging; three-day and semester views [^6][^18] | ✗ count-capped lists, no day view [^7] | ✗ widgets are counts and lists, no day or week view [^25] | ✓ runway |
| Mark done syncs back to Canvas | ✓ | ✓ | ✓ planner overrides [^10] | ✗ cross-off stored locally [^7] | ? | ✓ planner overrides |
| Undo a mis-click in place | ? | ✓ [^5] | ✓ "Revert" on the card [^10] | ✓ cross-off toggles back [^7] | ? | ✓ ticked row stays struck through until the next load; tick again to undo; then it is gone, Planner keeps it on its day [^5][^23][^29] |
| Instant paint (cached) | ✗ | ✗ | ? | ? | ? | ✓ cached list paints only for the user who saved it [^14] |
| Fully usable by keyboard | ? | ? | ? | ? | ? | ~ tab order passes; campus scroll kept on redraw; group summaries keep focus on redraw, Then/exam and .ics links still lose it; main button is tab stop 16 of 168 behind 11 timeline buttons; typing in search rebuilds the box; no skip link; Tab out of Peek jumps to the top of the list [^9][^18][^21][^28][^29][^30][^31] |
| WCAG AA contrast, screen-reader labels | ? | ? | ? | ? | ? | ~ text AA both themes (all ≥4.84); "Updated N min ago" announced every minute, dark today ring 2.87:1 and week-bar outlines 2.7-3.1:1, control borders 1.6:1, week bar and today ring lost in forced colors; dark course-picker options 1.2-1.9:1, dark search border 1.78:1 on the band [^9][^18][^29][^31] |
| Progress shown as you finish | ? | ? | ✓ per-course rings, streaks; "Completed" tab split Graded/Ungraded ("Graded: 18/20") [^6][^13][^31] | ? | ? | ~ "1 of 9 done this week" as grey text mid-sentence, misses work finished earlier in the week, and can read "0 of 1" while the headline says nothing is due; finished work only behind a "Show done" checkbox, ticked rows gone on reload [^16][^24][^31] |
| Dark mode | ✗ | ✗ | ✓ [^10] | ✓ | ? | ~ follows the OS, so a dark slab on white Canvas [^9] |
| Filter by course | ✗ | ✗ | ✓ [^10] | ? | ✓ Coursework widget [^19] | ~ two sections with the same short code (lecture and lab) merge into one filter [^24] |
| Personal to-dos | ? | ✓ "Add To Do" [^4] | ✓ custom + weekly recurring [^6] | ✓ custom assignments [^7] | ? | ~ shows Canvas To Do notes, can't add one [^9] |
| Feedback / new activity | ✓ "Recent Feedback", 4 weeks [^8] | ✓ "New Activity", Feedback/Replies/Graded pills [^4][^9] | ? | ? | ~ Announcements widget, Read/Unread filter [^19] | ✓ "New feedback", "3 new replies" tags [^14] |
| Zero setup (no token, no account) | ✓ | ✓ | ✓ | ✗ Nov 2026 update requires an account, adds AI, all-websites access and ads [^13][^23] | ✓ built in, opt-in for student-only roles [^19] | ✓ |
| Campus events next to coursework | ✗ | ✗ | ✗ | ✗ | ? | ✓ events.miamioh.edu + Miami Central, by day, quick filters [^12] |
| What changed since your last visit | ~ emails per change [^12] | ~ "New Activity" pills [^4] | ~ recent announcements, no due-date changes [^18] | ? | ? | ~ "Since Tue" line; announcements never shown [^14][^18] |
| Search everything due | ✗ [^12] | ✗ | ? | ? | ? | ✓ header search, `/` [^14] |
| Opt-in desktop reminder before due | ? | ? | ? | ~ in-page pop-up on other sites at 6 h and 2 h, needs all-websites access [^26] | ? | ~ opens the item, tied to the Canvas user; turning off can leave the list and alarm behind [^15][^16] |
| Exams and finals flagged | ? | ? | ? | ✗ no exam signal in options [^16] | ? | ~ timeline of exam days, finals run one day at a time with the exam in the day heading, quizzes pair only on matching names; the open exam is named four times above the list, "Exam Jam" and "Midterm Project Presentations" count as exams, the room drops on event lines [^17][^27][^28][^29][^30] |
| Grade next to the work | ? | ? | ? | ✓ dashboard grades, GPA calculator with editable cutoffs [^26] | ✓ Course Grades widget; What-If on the Grades page, off when totals hidden [^19][^20] | ✗ |
| Contact instructors with the assignment in hand | ? | ? | ? | ? | ~ People widget sends an Inbox message, filter by course or role; no assignment context [^19] | ✗ |
| Read an item without leaving the list | ? | ? | ? | ✓ "Preview assignments and announcements from the dashboard" [^30] | ? | ~ Peek opens instructions, rubric, files and Mark done in place; Status says "Graded" for a redo request and "Not submitted" when excused, arrow keys block scrolling long instructions, locked work reads "No instructions" [^30][^31] |
| Plan when you'll do each task | ? | ? | ? | ~ BetterCampus Planner: drag or guided "Plan tasks" onto a day, free; time slots, multiple work sessions, Work Times are Pro ($19/mo, $119/yr); separate sidebar app, account needed [^22] | ? | ✗ due dates only |

[^1]: Sidebar To Do shows at most 7 items (https://community.canvaslms.com/t5/Canvas-Question-Forum/To-Do-Items/m-p/587703); PSU and Iowa reported To Do/List View missing assigned work (https://www.it.psu.edu/?p=239160, https://its.uiowa.edu/alert/10226, https://its.uiowa.edu/alert/10876).
[^2]: Missing-items banner reads the opportunities feed with no date window (canvas-lms `ui/shared/planner/components/MissingAssignments/index.tsx`).
[^3]: Iteration 1 internal review: `src/docket.js` 21-day window and `nextUp`; `src/ui.js` 350 ms re-render and innerHTML focus loss; contrast ratios from accessibility-tester.
[^4]: canvas-lms `ui/shared/planner/components/PlannerHeader/index.tsx` (Today, Add To Do, New Activity).
[^5]: canvas-lms `ui/shared/planner/components/CompletedItemsFacade/index.tsx` keeps completed items in place per day.
[^6]: ux-researcher iter 2: Tasks for Canvas README (github.com/jtcheng26/canvas-task-extension) and Chrome Web Store changelog (v1.6.4). Whether its mark-complete writes Canvas planner overrides is unconfirmed, so that cell stays ?.
[^7]: ux-researcher iter 3: Better Canvas README and `js/content.js` (github.com/UseBetterCanvas/bettercanvas, main). Overdue needs `todo_overdues`/`card_overdues`; `/api/v1/planner/overrides` call is commented out; `crs` cross-off vs `rem` remove; `custom_assignments_overflow`; `num_todo_items` cap; `combineAssignments` sort and `dueSoon` at 6 h.
[^8]: ux-researcher iter 4: Seton Hall KB, To Do List and Sidebar in the Canvas Dashboard (setonhall.atlassian.net/wiki/spaces/PUBLICKBA/pages/3773988872). Canvas's opt-in customizable student dashboard (GA April 2026) adds a Coursework widget filterable by course and Missing/Upcoming (dts.ucla.edu, canvas.rutgers.edu 2026-05-25); whether it has a day-by-day workload view or mark done is unconfirmed, so no column yet. Iter 16 ux-researcher: its Coursework widget shows due/missing/submitted counts and students add personal to-dos from Calendar "My To Do" (https://canvas.rutgers.edu/2026/05/25/canvas-student-dashboard-changes/), so one list across courses is no longer a differentiator.
[^9]: Iteration 5 internal review: accessibility-tester (headless Edge tab order, CDP forced-colors emulation, computed contrast); ui-designer (`src/docket.css:19-21` uses prefers-color-scheme, `src/content.js` never reads Canvas's theme); ux-researcher (`src/ui.js:5` labels `planner_note` as Note; `normalize` drops `new_activity`, `has_feedback`, `unread_count`; Planner pills from canvas-lms `ui/shared/planner/utilities/statusUtils.js` and `components/PlannerItem/index.tsx`).

[^10]: Iteration 6: ux-researcher read Tasks for Canvas source (github.com/UseBetterCanvas/canvas-task-extension, `src/pages/Content/modules/`): `markAssignment.ts` PUT/POST `planner/overrides`; `TaskCard.tsx:277` "Revert"; course filter and dark mode in the extension; `loadMissingAssignments.ts` merges `missing_submissions`. qa-expert: `nextUp` (`src/docket.js:96`) ignores `now`, so the dev fixture highlights a 2-day-overdue item.

[^11]: Iteration 7: ux-researcher read Better Canvas `js/content.js` (github.com/UseBetterCanvas/bettercanvas): `formatTodoDate` appends "(in 2 hours)"/"(2 days ago)", the `relative_dues` option shows "in 3h"/"3h ago"; its To Do lists only assignments, discussions, quizzes and announcements (no calendar events). Docket's `when()` (`src/ui.js:10-15`) prints only a clock time or date. qa-expert: an item due exactly 00:00 lands in "Tomorrow" (`src/docket.js:66-70`).

[^13]: Iteration 12 ux-researcher: Tasks for Canvas, about 1M users, 3.2/5 from 702 ratings; since the Sep 2026 update reviews say "completely broken now" and it points users to BetterCampus (https://chromewebstore.google.com/detail/tasks-for-canvas-%E2%80%93-now-su/kabafodfnabokkkddjbnkgbcbmipdlmb/reviews). BetterCampus (renamed Better Canvas) planner needs an account; subtasks and calendar sync are Pro at $119/yr (https://bettercampus.com/). Rings: github.com/jtcheng26/canvas-task-extension.

[^14]: Shipped iterations 8 to 11 (`docs/LOG.md`); iteration 12 qa-expert (`src/docket.js:178` `.catch(() => [])` on missing_submissions) and code-reviewer (`src/ui.js:40-42` sessionStorage `docket:v1` has no user id).

[^12]: Dec 11 research pass (`docs/RESEARCH.md`). Canvas's own search is per course; notification overload from Oregon State and App Store reviews; campus feeds tested live (Localist JSON with `access-control-allow-origin: *`, Miami Central `.ics` of about 2 MB per semester).

[^15]: Iteration 16 review of iter 15: code-reviewer #1 and qa-expert #1 (relative `html_url` makes `new URL()` throw in `src/bg.js:44`, no tab opens); code-reviewer #2 and qa-expert #6 (reminder list in device-wide `chrome.storage.local`, not cleared on 401). Shipped iterations 12 and 13 per `docs/LOG.md`.

[^16]: Iteration 20 review: ux-researcher read Better Canvas `js/content.js` (github.com/UseBetterCanvas/bettercanvas; options include hover_preview, todo_overdues, hide_completed, assignment_states, none for exams) and bettercampus.com pricing (Subtasks, Work Times, Calendar Sync are Pro, $119/yr); no exam signal in Docket `src/`. qa-expert ran `D.progress` with 5 items done Mon-Wed and 3 open Fri: "0 of 3" (`src/docket.js:129`). code-reviewer: `src/bg.js:15-18` writes the list after an await, so the turn-off cleanup at `bg.js:26-27` can run first, and `check()` (`bg.js:33-35`) returns without cleaning up. accessibility-tester: `keyOf()` in `src/ui.js` has no key for group summaries or Since links.

[^17]: Shipped iterations 21-22 (`docs/LOG.md`, `src/docket.js:126-128` isExam). Iteration 24 qa-expert: titles with feedback, survey, wrapper, corrections, reflection or accommodation still pass isExam and reach the headline.

[^18]: Iteration 28 review. ux-researcher deep-dive on Tasks for Canvas: Chrome Web Store listing v1.6.4 changelog (recent announcements, locked/ungraded toggles, per-course rings, custom + weekly recurring tasks, three-day and semester views; https://chromewebstore.google.com/detail/tasks-for-canvas-%E2%80%93-now-su/kabpbpgnfjbppnihigaoikbglplifgkp), BetterCampus To-Do help (https://help.bettercampus.com/to-do-list-uv9r1), AMO reviews including a 2026 "does not work" (https://addons.mozilla.org/en-US/firefox/addon/tasks-for-canvas/); tasksforcanvas.info redirects to bettercampus.com. Docket discards announcements (`src/docket.js:17`). accessibility-tester: re-render every 60 s (`src/ui.js:348`), `keyOf` misses summaries and links; `role=alert` re-inserted each tick; dark runway bars #7A4FA0 2.57:1, #A3366B 2.45:1. qa-expert: `past()` uses start, not `end_at` (`src/docket.js:14`); "Midterm break, no class" reaches the headline.

[^19]: Iteration 30 ux-researcher: Canvas customizable student dashboard, opt-in for student-only roles, in production since 2026-04-18; widgets Coursework, To-Do, Course Grades ("Show all grades"), Announcements (Read/Unread), People (filter, send Inbox message). https://canvas.rutgers.edu/2026/05/25/canvas-student-dashboard-changes/ . The source does not mention mark done, a day view or campus events, so those cells stay ?.

[^20]: What-If grades, unavailable when the instructor hides totals: https://students.canvas.ubc.ca/what-if-grades-in-canvas/ , https://it.umn.edu/services-technologies/how-tos/canvas-students-approximate-my

[^21]: Iteration 30 review. qa-expert: `src/docket.js:9-11` `dueDay` applied to calendar events (05:00Z Tue exam reads "today" on Mon); `countdown` (`docket.js:138`) bails on dayDiff -1 before checking `end`. accessibility-tester: `src/ui.js:235` innerHTML re-render resets `.campus` scroll; "Show all N events" button removed so focus goes to document.

[^22]: Iteration 33 ux-researcher deep-dive on BetterCampus (formerly Better Canvas): about 2M users, 4.4 from 4.7K ratings, v10.1.1 Dec 10, 2026 (https://chromewebstore.google.com/detail/bettercampus-prev-betterc/cndibmoanboadcifjkjbdpjgfedanolh?hl=en); planner scheduling, free tier day-only (https://help.bettercampus.com/features/schedule-tasks-in-planner-rgd0y, https://help.bettercampus.com/features/planner-overview-ipm4c); Pro $19/mo or $119/yr with Work Times, Subtasks, Calendar Sync, free Agenda today only (https://bettercampus.com/). Dec 7-11 reviews on the same listing: Pro too expensive, themes revert, streak resets, sync stops, school blocked it.

## Non-goals

Grade or GPA calculators, themes, social features, and AI summaries. Others do these. They don't help someone decide what to do next.

## Lines we don't cross

- Student data never leaves the Canvas page: no servers, no analytics, nothing about the student sent anywhere.
- The only other network reads are Miami's two public event calendars (events.miamioh.edu and Miami Central). The service worker fetches them with no cookies and no referrer.
- The only thing Docket writes to Canvas is the planner "mark done" override.

[^23]: Iteration 35 ux-researcher: `src/ui.js:423` keeps a ticked row in place, struck through, until the next load. BetterCampus (formerly Better Canvas) Nov 2026 update added AI, an account requirement, all-websites access and ads; 24 of the 25 newest Firefox reviews (Oct 30 to Dec 11, 2026) are 1 star, seven pointing to Canvas Refined (https://addons.mozilla.org/api/v5/ratings/rating/?addon=better-canvas&page_size=25). Canvas Refined: free open-source fork, v7.2.1 (2026-11-15), 556 daily users, 4.92 from 13, what-if grades, fuzzy search, deadline alerts (https://addons.mozilla.org/api/v5/addons/addon/canvas-refined/).

[^24]: Iteration 37 review. qa-expert: `courseMap` gives "ECE 306 A FS26" and "ECE 306 L FS26" the same code, and `src/ui.js:316` filters by that string, so both show together; `progress` (`src/docket.js:272`) counts an open item due 9 AM at 3 PM the same day, giving "0 of 1 done this week" beside "Nothing due in the next 7 days". ux-researcher: Docket's only progress signal is the grey 13px clause at `src/ui.js:334`; Tasks for Canvas reviewers on Firefox (https://addons.mozilla.org/api/v5/ratings/rating/?addon=tasks-for-canvas&page_size=25, 2022-2025) credit its filling course rings for seeing how much work is left.

[^25]: Iteration 39 ux-researcher: the 2026 dashboard's default widgets (Course work, Course grades, Announcements, People) and optional ones (To-do, Recent grades & feedback, Progress overview, Inbox); none of the three sources mentions a day or week view, exam flags or a timeline (https://www.rmit.edu.vn/students/student-news-and-events/student-news/2026/a-new-canvas-dashboard-to-help-you-stay-organised , https://canvas.rutgers.edu/2026/05/25/canvas-student-dashboard-changes/ , https://canvas.web.baylor.edu/news/story/2026/new-canvas-functionality-students).

[^26]: Iteration 40 ux-researcher: Better Canvas README ("Dashboard grades", GPA calculator; https://github.com/UseBetterCanvas/bettercanvas) and `js/content.js` main (`gpa_calc_bounds` at 309 and 1648; reminder pop-up on non-Canvas pages for unfinished work due within 6 h and 2 h at 145-153; https://raw.githubusercontent.com/UseBetterCanvas/bettercanvas/main/js/content.js).

[^27]: Iteration 40 qa-expert (scratch script against `src/docket.js:209-226`): only the first matching quiz attaches to an exam event, so "Final Exam Part 2" disappears; an exam whose Canvas end equals its start drops out of `finals()` once it starts; a quiz due 00:00 doesn't merge with its same-name event later that day.

[^28]: Iteration 41 review. qa-expert (node probes, now Sat Dec 12 2026 10:00): `examName` (`src/docket.js:202`) cuts at the first colon so "ECE 306: Final Exam" becomes "ECE 306" and `bare()` merges "ECE 306: Midterm 2 retake" into it; `isExam` passes "Final Exam Week" (`docket.js:188`). code-reviewer: `examWhere` only in `row()`/`examLine` (`src/ui.js:163, 297`), so the room disappears outside finals mode. accessibility-tester: 60 s redraw (`ui.js:543`) and `keyOf` (`ui.js:429`) miss summaries and links; `.campus` scroll restored (`ui.js:381, 420`).

[^29]: Iteration 42 review. accessibility-tester: `restore()`/`keyOf()` (`src/ui.js:436-449`) miss group, "old" and Since summaries, Then/exam, `.mdates` and `.ics` links; `.status` (`ui.js:329`) and `.rstat` (339) are aria-live; dark contrast measured #c41230 ring 2.87:1, `.seg` 2.73-3.07:1, `--rule` 1.61:1; no forced-colors rules. qa-expert (node probes): `sameExam` contains-match pairs quiz "Exam 1" with event "Exam 10" and "Final" with "Lab Final" (`src/docket.js:221`); "Exam Jam", "Midterm Retake", "Midterm Project Presentations" pass isExam; `.gev` lines omit `examWhere` (`ui.js:417`). ux-researcher: ticked rows vanish on reload (`src/docket.js:118`); Canvas 2018 List View release said peer reviews were not shown (https://community.canvaslms.com/t5/Canvas-Releases-Board/Canvas-Release-Student-Dashboard-List-View-2018-08-04/td-p/388945); Docket lists them (`before-light.png`, "Peer review: two proposal memos").

[^30]: Iteration 43 review. ux-researcher: Better Canvas README lists "Preview assignments and announcements from the dashboard" (https://raw.githubusercontent.com/UseBetterCanvas/bettercanvas/main/README.md); of its 25 newest Firefox reviews (Oct 30 to Dec 11, 2026) 23 are 1 star, citing AI features, broad access, slowness and a new account requirement (https://addons.mozilla.org/api/v5/ratings/rating/?addon=better-canvas&page_size=25); Docket rows link to `html_url` (`src/docket.js:72`). ui-designer and ux-researcher: the open exam appears in the headline, timeline cell, red button and Today heading. accessibility-tester: 11 timeline buttons (`src/ui.js:248-251`) put the main button at tab stop 16 of 168; search input re-rendered every keystroke (`ui.js:502`, `:407`). Iter 42 `sameExam` fix per `docs/LOG.md`.

[^31]: Iteration 44 review. ux-researcher read Tasks for Canvas source (github.com/jtcheng26/canvas-task-extension `src/pages/Content/modules/` useHeadings.ts, groupByHeadings.ts, TaskCard.tsx: Completed tab, Submitted / Waiting for grade / Graded) and its Firefox reviews (https://addons.mozilla.org/api/v5/ratings/rating/?addon=tasks-for-canvas&page_size=25: ring chart praised 2023-11-16, 2025-03-25, 2025-03-28; "does not work at all" 2026-04-06); Docket hides done work behind a checkbox (`src/ui.js:346`) and drops ticked rows on reload (`src/docket.js:112`). qa-expert: Peek Status (`src/ui.js:364`) ignores redo_request and excused, prints "8.666666666666666"; locked work shows "No instructions in Canvas." code-reviewer: arrow keys taken in Peek (`src/ui.js:531-534`). accessibility-tester: `header option { color:#000 }` on a transparent select (`src/docket.css:46`), search field (`docket.css:52`), Peek before `.work` in DOM order (`src/ui.js:444`).
