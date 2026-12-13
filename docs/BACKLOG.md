# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "I need more sweeping improvements iteration over iteration"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next). New Canvas writes or off-origin sends wait for Josh. src/ is 1901 lines and ~172K chars: past ~2000 lines the next goal is a simplification pass, so goals delete as they add, and no packing lines to dodge the cap (review49 #3; log `wc -c` too).

## Now (in order)

## Next
- [ ] Count and view trust (S, qa49 #2 #5-#9, review49 #4 #5, ux49 #5, qa50 #4 #5, ux50 #2 #3, ux51 #2 #3, review51 #4, qa51 #7 #8): bar total = tab totals, Missing = Overdue; Before tab counts only the exam's course; headline and tab counts share one window and word; no "0 of 0" segment for an events-only course; `bare()`/isExam head `.slice(0, 200)`; "window opens" notice dropped once that exam is running; `title: String(...)`; `csrf()` decode in try/catch, `pos(r.data?.id)`; Next 24 hours caps at 4 stops + "and N more"; search with no hits on Missing falls back for that render; "no close date" only when past due
- [ ] Next 24 hours as a list (S, ui51 #1 #3 #5, a11y51 #2-#5): `<ol>` one stop per line, tabular time column, red time only; bold + sr ", due within 6 hours"; underline `--ink-2`; "Quiz 9, 15 points", course on exam stops; roving tabindex; Peek returns focus to its stop; "Plan the rest" outlined button
- [ ] Redraw and focus (S, a11y49 #1, review49 #2, a11y50 #4, review50 #3, a11y47 #4, review46 #1-#3): the minute tick only updates `.status`; `state.finAt` keeps the bar's roving stop on the last focused segment, Home/End on both roving groups; `closePeek`, Peek Up/Down and `keyOf` use `[data-row]`; `restore()` falls back to `key.near`; Peek keeps scroll
- [ ] Contrast (S, a11y50 #1 #2 #5, a11y49 #2 #4, a11y48 #5, a11y47 #3): dark `.sq` fill gets a 2px `--ink` edge (ECE 345/ENG 313 2.4-2.6:1 now); forced-colors block for `.sq` and today ring; unselected tab borders `--ink-2`, dark selected tab 2px ink underline; `--ctl` control borders; search box on the band
- [ ] Exam schedule reads whole (S, ui50 #3 #4, review50 #4, ui48 #5, a11y48 #3 #4): build `boardHtml` once; below 960px show the next 2 exams + "All 5 exams" after the tabs; "Closes Mon 9 AM" via `D.examOpenText`; `.xd` nowrap; `.xb` 2-line clamp; `<h3 class="sr">`
- [ ] Row meta and group heads (S, ui50 #5, a11y50 #3, ui49 #4 #5, ux49 #4, ui48 #2 #3): Overdue above Planned; drop bare group counts; tab counts read ", 8 items" to screen readers; Planned rows say "due Tue"; "Mon 11:59 PM" no comma; narrow rows keep points as a muted suffix
- [ ] Right rail as one calm column (M, ui50 #2, ux50 #5, ui49 #2 #3, ui48 #4): campus day tabs solid Miami Red like `.tabs`, never `--bad`; in finals campus folds to one line "On campus: 3 today, 2 with food"; 120px event thumbnail; kinds in one select; multi-day .ics
- [ ] Your courses says what's next (S, ux50 #3 #4, ux40 #2): one "Next: Proposal memo, in 2 h" line per course, opens Peek; grade line keeps the % and drops "a B is a long way off"
- [ ] Exam trust leftovers (S, qa47 #3 #5, qa46 #4 #5, qa45 #4 #5 #8, qa44 #4 #6, qa43 #1 #3, qa48 #3): `make[-\s]?ups?`; New Quizzes exams (check a real response first); "Heaviest" rounds `top`; 00:00 `todo_date`; "Take-home_midterm_exam"; `sameExam` on two empty names; "Final Exam Part N" alone; personal copy counts twice; "Exam Jam"/"Midterm Retake"/"Project Presentations"
- [ ] Focus and screen reader (S, a11y49 #3 #5, a11y48 #2, a11y45 #1 #2 #4 #7): headline `<h3 class="sum">`; Save keeps "Save" in its name; "/" only in the panel; groups `<ul aria-labelledby>`; `role="alert"` once via `say()`; no aria-live on `.status`/`.rstat`; "Skip Docket" link
- [ ] Peek follow-ups (S, a11y46 #2, review44 #2 #3, review45 #3, qa44 #3 #5, qa45 #7 #8, ux44 #2): `.pk-head h3:focus-visible`; Up/Down scroll long instructions; url-less rows as `<button class="title">`; 0 points shown; `aria-haspopup aria-expanded`; locked work says so; below 960px open under the row
- [ ] Code tidy, about -30 lines (S, review50 #5, review49 #3, review48 #2 #4 #5, review47 #5): notice regex as a `NOTICE` array; unpack lines over 250 chars; `examOpenText(e, verb)`; `D.dateOf` replaces ui `date()`; `r2`; merge doneText/statusText; drop `*.campusgroups.com`; stale "course picker" comment (ui.js:603); `.gitattributes` eol=lf
- [ ] Shorter list and exam notes (S, ux51 #4 #5): after 3 days fold into "Later this week: 3 items, 70 pts"; one note line per exam in `chrome.storage.local`
- [ ] Plan around exams (S, ux46 #2, a11y35, qa35): exams count as load on their day; "Do on" reads "Sun (final 10 AM)"; plan past 7 days; "Plan the rest (9)" says what it does (ux50)
- [ ] Own to-dos and study blocks (M, ux47 #2, ux45 #7, ux43 #4): "+ Add to-do" and "+ Study block" in `chrome.storage.local`; a Canvas planner note write needs Josh
- [ ] Finals to calendar: one .ics with the TZID fix (S, ux46 #3 #4). Toolbar badge = due in the next 24 h via `chrome.action.setBadgeText`, no new permission (S, ux48 #5, ux47 #4)
- [ ] Graded in the Since line plus announcements max 7 days (S/M, ux45 #5, ux39 #5)
- [ ] Josh to decide: "Ask TA" mailto sends a title off origin and CLAUDE.md doesn't list it (review40 #4). PM does not edit CLAUDE.md
- [ ] Odd API shapes, real submitted times, test the one write; done state: graded-0 (S/M, qa30, qa31, review28 #5, ux28)

## Later
- [ ] What you need on each final (M/L, ux40 #5): Josh decides, grade calculators are a non-goal. Gradescope sync (L, new host, Josh decides). Store listing (S); custom domains; snooze

## Shipped
- [x] Iter 51: Do this now: one ranked pick drives the headline card, red Open, Mark done, Not now and the yellow mark; late work counts when ticked; no guessed exam closes
- [x] Iter 50: Next 24 hours line (replaces Tonight tab, Then line, close line); urgent work leads the button; late work counts in the bar; Done sorts by hand-in
- [x] Iter 49: The finish line: one course bar under the headline, each segment the course filter; exam schedule tops the right column; Done lists everything; Tonight shows an exam once
- [x] Iter 48: Views: All, Tonight, Before [next exam], Missing, Done tabs with counts; both folds gone; a done Part 1 keeps the final's room; notice titles fixed
- [x] Iter 1-47: cache per user; missing work; Since line; search; campus; mark done; reminders; .ics; Miami dates; Study first; finals mode; Plan my week; Your courses; exam schedule; Peek; `sameExam`; trust sweeps
