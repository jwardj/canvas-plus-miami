# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "I need more sweeping improvements iteration over iteration"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next). New Canvas writes or off-origin sends wait for Josh.

## Now (in order)
(empty: product-manager writes the next sweeping feature at iter 45, or promotes "Calm the finals top")

## Next
- [ ] Peek follow-ups (S, qa43v): an exam quiz with no event lives only in its day heading, so it has no Peek or Mark done (make the heading name open Peek); `clean()` drops text after a raw "<letter" ("x<y then z>w" → "xw"); below 960px open the panel under the clicked row, not above the headline; Canvas-file images same-origin only
- [ ] Calm the finals top (S/M, ui43 #1 #2 #3, ux43 #1 #2 #3, a11y43 #1, review43 #4): headline one line of counts plus the next fixed-time event with time and room ("ECE 287 final 10 AM, Benton 102 · take-home closes Mon 9 AM · 1 overdue"), the button carries the exam name; day headers show the day only, exams on the subline one per line; `.group > summary` nowrap with the label `flex:1; min-width:0`; count read as ", 3 items"; "planned for today" folds into Today and is labelled from the group it landed in; hide Then when Today already lists it; grades behind disclosure in finals ("55.0% (F), a B is a long way off" goes); drop "11.2 above a B" from row meta
- [ ] Exam and date trust leftovers (S, qa43 #1 #3, qa42 #3-#9 #11, qa41, qa40, review43 #3): confirm against a real planner response whether `plannable_date` holds a student's override date and prefer it if so (docket.js:36); 00:00 planner_note `todo_date` shifted a day (confirm first); `sameExam` pairs two empty `bare()` names; .ics TZID honoured; two "Final Exam Part N" quizzes with no event turn finals on; personal copy of a final counts twice; number titles crash render (docket.js:58); exam room on `.gev` lines and merged quiz rows; "Midterm (Sections A, B)" cut at comma; "Midterm Project Presentations", "Exam Jam", "Midterm Retake" pass isExam; "closes tonight midnight" for a 12:00 AM lock
- [ ] Focus and screen reader (S/M, a11y43 #2-#5, a11y42, a11y41): render the header and search once outside `.app` and skip innerHTML when unchanged (typing re-reads the field, 60 s tick resets position); `role="alert"` once via `say()`, not per render; roving tabindex on the 11 timeline buttons; "Still accepted" as `<p class="sub">` before the `<ul>`; course filters once below 960px; stable `data-k` on Then/exam links, `.mdates`, `a.ics`; no aria-live on `.status`/`.rstat`; summaries as `h4`; "Skip Docket" link
- [ ] Exams-lead follow-ups (S, ux41 #1 #2): work due within 3 h leads over an open exam with >12 h left; "moved from Tue" tag while the Since line is up; course code on every event line; render tests for done-event row and big-button link
- [ ] Timeline readable (S, ui43 #4, ui42 #4, a11y41 #2): ticks become "2 due" / "1 of 2 done" in `--ink-2`; fixed columns, not `auto-fill` (docket.css:269 gives 5/5/1 at 500px); hide empty wells; narrow: course lines below the list
- [ ] Ticks pay off (S/M, ux41 #5, ux42 #3): a tick fills its week-bar segment and lowers the headline count at once; "Done today N" fold under Today; no confetti or streaks
- [ ] Right rail as one calm column (M, ui43 #5, ux43 #5, ui42, ui41, ux41 #4): no image without a photo, day tabs as one text row (selected solid red), kinds in one select, drop "Today 0", dark `--band #2b2824`, dark search box white on the band; finals mode collapses to "N events this week" + Miami dates; multi-day .ics
- [ ] Toolbar badge: unfinished items due within 6 h via `chrome.action.setBadgeText`, no new permission (S, ux40 #4)
- [ ] Contrast (S, ui42, a11y42 #4 #5): dark `.seg` via `color-mix`, dark today ring `--bad` (2.87 now), control borders `--ink-2` (1.6 now); forced-colors rules for week bar, today ring, `.next`; titles wrap <640px; pressed course filter underlined; `.wbar` min-width 0; Since into a group summary
- [ ] Code tidy (S/M, review43 #5, review42 #4 #5, review41): `groupHtml(g,i,t)` replaces the iter-42 one-offs, reuse `dn` in timeline, no nested ternary at ui.js:431; delete `examNow`, `nextUp`; drop `*.campusgroups.com`; `csrf()` decode in try/catch; `finals()` returns its pair map; fixture Miami "Final Exam Week" dates match its exams
- [ ] Own to-dos (M, ux43 #4, ux28 #4): "+ Add to-do on [day]" in `chrome.storage.local` now; a Canvas planner note write needs Josh's sign-off; "Repeat weekly"
- [ ] Your courses follow-ups (S, ux40 #2): "Edit lines" per course in `chrome.storage.local`; `storage` listener
- [ ] Plan my week fixes (S, a11y35, qa35): arrow keys on "Do on" lose focus; announce "Move one?"; plan past 7 days
- [ ] Graded in the Since line, linked, plus announcements max 7 days (S/M, ux39 #5, ux28 #1)
- [ ] Josh to decide: "Ask TA" mailto sends a title off origin and CLAUDE.md doesn't list it (review40 #4). PM does not edit CLAUDE.md
- [ ] Odd API shapes, real submitted times, test the one write; done state: graded-0, "Redo", `unlock_at` "Opens Wed" (S/M, qa30, qa31, review28 #5, ux28)

## Later
- [ ] What you need on each final (M/L, ux40 #5): Josh to decide, VISION lists grade calculators as a non-goal. Store listing (S); j/k/x; custom domains; snooze; Gradescope (L)

## Shipped
- [x] Iter 43: Peek: click a row title for instructions, due/close, points, submit type, files, rubric, Mark done and Open in Canvas, without leaving the list; headline counts no-close-date overdue in finals; course filter keeps finals mode; exam quizzes listed once
- [x] Iter 42: Through finals: one day at a time to the last exam, exam in the day heading, "free" runs merged, no-close-date overdue folded; `sameExam` exact-name pairing, running exam's quiz out of counts, cached dates through `fixDate`
- [x] Iter 41: Overdue triage: "Still accepted" rows say when they close; exam names drop a leading course code
- [x] Iter 39-40: Exam timeline at the top; open exam takes headline and button; events are quiet lines
- [x] Iter 34-38: Finals week mode; segmented week bar; Plan my week; Your courses blocks; Calm pass
- [x] Iter 1-33: cache per user; missing work; Since line; feedback tags; search; campus; mark done; reminders; .ics; exam tag; Miami dates; instructors + "Ask"; one next thing; Study first; trust sweeps
