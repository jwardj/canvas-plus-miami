# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "I need more sweeping improvements iteration over iteration"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next). New Canvas writes or off-origin sends wait for Josh. src/ is 1907 lines: past ~2000 the next goal is a simplification pass, so goals delete as they add.

## Now (in order)

## Next
- [ ] Button and headline agree (S, ui48 #1, ux48 #1 #2, ux47 #3, ux41 #1 #2): work due within 3 h leads over an open exam with >12 h left; an exam not open yet is never the button; when the take-home leads the headline names it and `.gosub` goes when the schedule already shows the close; "Opens 12 AM, closes 9 AM"; inline "moved from Tue" tag; course code on every event line
- [ ] Exam trust leftovers (S, qa47 #3 #5, qa46 #4 #5, qa45 #4 #5 #8, review45 #4, qa44 #4 #6, qa43 #1 #3, qa40-42, qa48 #3): `make[-\s]?ups?` so a Make-up final doesn't turn on finals mode; New Quizzes exams (check a real response first); "Heaviest" rounds `top`; `csrf()` decode in try/catch; 00:00 `todo_date` (confirm first); "Take-home_midterm_exam"; `sameExam` on two empty names; "Final Exam Part N" alone; personal copy counts twice; "Midterm (Sections A, B)"; "Exam Jam"/"Midterm Retake"/"Project Presentations"; "closes tonight midnight"
- [ ] Exam schedule reads whole (S, ui48 #5, a11y48 #3 #4, ux48 #3): `.xb` line-clamp 2 with "+N more", `.xd` nowrap, one date format "Mon Dec 14, 9 AM"; ellipsis off at 560px/200% zoom (1.4.10); `<h3 class="sr">Your exams</h3>`; below 600px next 2 exams + "+3 more"
- [ ] Row meta and group heads (S, ui48 #2 #3, ui47 #5, ux45 #2-#4): Overdue above Planned; count inline after the label, drop `.gl { flex: 1 }`; yellow mark on the button's row; "Mon 11:59 PM" no comma, "Tonight 11:59 PM" in `--bad`; narrow rows keep points; narrow search + filter one row; Since "Dismiss" weight 400 underlined
- [ ] Redraw focus and Peek (S, a11y47 #4, review47 #4, review46 #1-#3, a11y46 #1 #3, qa45v #5): skip the minute tick while focus is in the panel; `restore()` falls back to `key.near`; delete `got`/`workflow_state`; "Review done" in row and Peek; Peek keeps scroll; Up/Down only over shown rows
- [ ] Next 24 hours ruler (M, ux47 #1): now to same time tomorrow, labelled stops in clock order; may fold into the Tonight tab
- [ ] Peek follow-ups (S, a11y46 #2, review44 #2 #3, review45 #3, qa44 #3 #5, qa45 #7 #8, a11y44 #4 #5, a11y45 #3, ux44 #2): `.pk-head h3:focus-visible`; Up/Down scroll long instructions; url-less rows as `<button class="title">`; "Opens Dec 16, 8 AM"; 0 points shown; rubric via `r2`; title `aria-haspopup aria-expanded aria-controls`; Tab out to the row's next stop; exam quiz with no event opens Peek; `clean()` keeps "<letter"; below 960px open under the row
- [ ] Focus and screen reader (S/M, a11y48 #1 #2, a11y47 #5, a11y45 #1 #2 #4 #7, a11y43 #2-#5): exam rows one roving tab stop, aria-label ends "Show only CHM 141"; groups `<ul aria-labelledby>`; `data-k` on "6 courses" and Since folds; header and search rendered once; `role="alert"` once via `say()`; no aria-live on `.status`/`.rstat`; "Skip Docket" link
- [ ] Contrast (S, a11y48 #5, a11y47 #3, a11y45 #5 #6, a11y44 #1-#3): `--ctl` #767676 light / #8a8378 dark on control borders; dark pressed course filter underlined; dark course-picker options; white search box on the band; dark today ring `--bad`; forced-colors block
- [ ] Code tidy, about -30 lines (S, review48 #2 #4 #5, review47 #5, review46 #4, review43 #5): `examOpenText(e, verb)` no regex; `dn`→`dname`; `D.dateOf` replaces ui `date()`; `r2` for hand rounding; `summary` local `live`; inline `countdown`; `exLine` only; `pos()` on override ids (docket.js:85, :600); `ptsOf(l)`; merge doneText/statusText; drop `*.campusgroups.com`; `.gitattributes` eol=lf
- [ ] Right rail as one calm column (M, ui48 #4, ui47 #4, ui46 #3 #4, ui45 #6 #7, ui44 #4): day tabs solid red per DESIGN, 7 on one line in 418px; event photo ~120px thumbnail; kinds in one select; multi-day .ics
- [ ] Finals to calendar (S, ux46 #3 #4): one .ics for all finals with the TZID fix; course card "Final Wed Dec 23, 8 AM"
- [ ] Plan around exams (S, ux46 #2, a11y35, qa35): exams count as load on their day; "Do on" reads "Sun (final 10 AM)"; arrow keys on "Do on" keep focus; plan past 7 days
- [ ] Own to-dos and study blocks (M, ux47 #2, ux45 #7, ux43 #4): "+ Add to-do" and "+ Study block" in `chrome.storage.local`; a Canvas planner note write needs Josh
- [ ] Toolbar badge = the Tonight count via `chrome.action.setBadgeText`, no new permission (S, ux48 #5, ux47 #4)
- [ ] Your courses "Edit lines" per course; Graded in the Since line plus announcements max 7 days (S/M, ux40 #2, ux45 #5, ux39 #5)
- [ ] Josh to decide: "Ask TA" mailto sends a title off origin and CLAUDE.md doesn't list it (review40 #4). PM does not edit CLAUDE.md
- [ ] Odd API shapes, real submitted times, test the one write; done state: graded-0 (S/M, qa30, qa31, review28 #5, ux28)

## Later
- [ ] What you need on each final (M/L, ux40 #5): Josh decides, grade calculators are a non-goal. Gradescope sync (L, new host, Josh decides). Store listing (S); custom domains; snooze

## Shipped
- [x] Iter 48: Views: All, Tonight, Before [next exam], Missing, Done tabs with counts; both folds gone; a done Part 1 keeps the final's room; notice titles fixed
- [x] Iter 47: One calm top: the finals board is a plain exam schedule; headline keeps only the overdue clause, close time under the button; quiz-only exams say "due 11:59 PM"
- [x] Iter 46: Finals board with work due before each exam; notices aren't exams; completed peer reviews count as done
- [x] Iter 43-45: Peek; calm finals top; finals scoreboard; "Done this week" fold; every overdue item a row
- [x] Iter 1-42: cache per user; missing work; Since line; search; campus; mark done; reminders; .ics; Miami dates; Study first; finals mode; Plan my week; Your courses; exam timeline; `sameExam`; trust sweeps
