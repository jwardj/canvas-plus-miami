# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "I need more sweeping improvements iteration over iteration"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next). New Canvas writes or off-origin sends wait for Josh. src/ is ~1915 lines: past ~2000 the next goal is a simplification pass, so goals delete as they add.

## Now (in order)
(empty: the next run runs the full panel and writes one)

## Next
- [ ] Done-fold follow-ups (S/M, qa45v #4 #5): confirm planner `submissions` carries `score` on a real response (else "Graded 18/20" never shows live; Peek's submission read could supply it); ticking open work past its close date still grows the bar; Done fold ignores search and day view; a ticked row shows struck in its day and in the fold
- [ ] Calm the top, round 2 (S/M, ui45 #1 #3 #4 #5 #8 #9, ux45 #2 #3 #4 #6, qa45 #6): headline one line, exam named once ("Take-home midterm closes Mon 9 AM · 2 overdue"), button carries the countdown; timeline squares become "2 due" or go; narrow timeline keeps days with work over empty ones, "+2" on the skip; Overdue above Planned for today; count only on folded groups; narrow search and course filter one row; "Plan the rest" underlined, nowrap; narrow rows show points in the meta line; "Planned: today ▾"; Then drops items Planned/Today already list
- [ ] Peek follow-ups (S, review44 #2 #3, review45 #3, qa44 #3 #5, qa45 #7 #8, a11y44 #4 #5, a11y45 #3, ux44 #2): Up/Down scroll long instructions; url-less rows as `<button class="title">`; locked work "Opens Dec 16, 8 AM" from `unlock_at`; 0 points shown (`pts != null`); rubric points via `r2`; planner note `details` shown escaped; title `aria-haspopup="dialog" aria-expanded aria-controls`; Tab out goes to the row's next stop; Gradescope tools say so; exam quiz with no event opens Peek; `clean()` keeps text after "<letter"; below 960px open under the row
- [ ] Exam and date trust leftovers (S, qa45 #4 #5 #8, review45 #4, qa44 #4 #6, review44 #4, qa43 #1 #3, qa40-42, review43 #3): `csrf()` decode in try/catch (Mark done fails on a bad cookie); number title (`localeCompare` throws); 00:00 `todo_date` and `plannable_date` override, confirm against a real response first; redo-requested work back in `remindList`; "Take-home_midterm_exam" fails isExam; finals fold label counts ticked rows; Peek all-day event day; `sameExam` on two empty names; .ics TZID; "Final Exam Part N" alone; personal copy counts twice; "Midterm (Sections A, B)"; "Exam Jam"/"Midterm Retake"/"Project Presentations" pass isExam; "closes tonight midnight"
- [ ] Focus and screen reader (S/M, a11y45 #1 #2 #4 #7, a11y43 #2-#5, a11y42): `data-k` on the "6 courses" and Since folds (focus drops to body each minute); group count read ", 3 items"; timeline day names "Sun, Dec 13: 2 due, 1 done"; header and search rendered once; `role="alert"` once via `say()`; roving tabindex on the timeline; stable `data-k` on Then/exam links, `.mdates`, `a.ics`; no aria-live on `.status`/`.rstat`; "Skip Docket" link
- [ ] Contrast (S, a11y45 #5 #6, a11y44 #1-#3, a11y42 #4 #5): dark course-picker options; white search box on the band both themes; dark today ring `--bad`; open-tick outline `color-mix` 60% white; control borders `--ink-2`; today's timeline focus visible; forced-colors block (today ring, `.next`, pressed day)
- [ ] Own to-dos (M, ux45 #7, ux43 #4, ux28 #4): "+ Add to-do on [day]" in `chrome.storage.local`; a Canvas planner note write needs Josh; "Repeat weekly"
- [ ] Right rail as one calm column (M, ui45 #6 #7, ux45, ui44 #4, ui43 #5, ux43 #5, ux41 #4): event photo a 72-112px thumbnail; no image without a photo; day tabs one row (no orphan "Sat 1"); kinds in one select; "Your courses" drops its repeat week bar; multi-day .ics
- [ ] Exams-lead follow-ups (S, ux41 #1 #2): work due within 3 h leads over an open exam with >12 h left; "moved from Tue" tag; course code on every event line
- [ ] Toolbar badge: unfinished items due within 6 h via `chrome.action.setBadgeText`, no new permission (S, ux40 #4)
- [ ] Code tidy (S, review43 #5, review42 #4 #5): drop `*.campusgroups.com`; `finals()` returns its pair map; fixture Miami dates match its exams; `clean()` slow on 20k "<b"
- [ ] Your courses follow-ups (S, ux40 #2): "Edit lines" per course in `chrome.storage.local`; `storage` listener
- [ ] Plan my week fixes (S, a11y35, qa35): arrow keys on "Do on" lose focus; announce "Move one?"; plan past 7 days
- [ ] Graded in the Since line, linked to the row, plus announcements max 7 days (S/M, ux45 #5, ux39 #5, ux28 #1)
- [ ] Josh to decide: "Ask TA" mailto sends a title off origin and CLAUDE.md doesn't list it (review40 #4). PM does not edit CLAUDE.md
- [ ] Odd API shapes, real submitted times, test the one write; done state: graded-0 (S/M, qa30, qa31, review28 #5, ux28)

## Later
- [ ] What you need on each final (M/L, ux40 #5): Josh to decide, VISION lists grade calculators as a non-goal. Gradescope sync (L, ux44 #2: new host, Josh decides). Store listing (S, ux44 #5); custom domains; snooze; "Tonight" strip (ux45 sweeping proposal, after Calm the top round 2)

## Shipped
- [x] Iter 45: Finals scoreboard bar ("Finals: 5 of 18 done, 75 of 535 pts turned in, 6 exams left.") replaces the grey due line; "Done this week" fold with Graded / Submitted, waiting for grade / Redo requested / Marked done, Show done checkbox gone; every counted overdue item is a row; allDay only for calendar events; Peek cache replaced on refresh/401; finals days after the last exam get their own group
- [x] Iter 44: Calm the finals top: day headings say the day only, exams on quiet lines, no echoed lines, 7-column narrow timeline, course strip folds below 960px; merged exam quiz on its exam day; Peek says Redo requested / Excused, scores rounded; Peek cache cleared on refresh and 401
- [x] Iter 43: Peek: click a row title for instructions, due/close, points, submit type, files, rubric, Mark done and Open in Canvas, without leaving the list; headline counts no-close-date overdue in finals; course filter keeps finals mode; exam quizzes listed once
- [x] Iter 42: Through finals: one day at a time to the last exam, exam in the day heading, "free" runs merged, no-close-date overdue folded; `sameExam` exact-name pairing, running exam's quiz out of counts, cached dates through `fixDate`
- [x] Iter 39-41: Exam timeline at the top; open exam takes headline and button; events are quiet lines; "Still accepted" rows say when they close
- [x] Iter 34-38: Finals week mode; segmented week bar; Plan my week; Your courses blocks; Calm pass
- [x] Iter 1-33: cache per user; missing work; Since line; feedback tags; search; campus; mark done; reminders; .ics; exam tag; Miami dates; instructors + "Ask"; one next thing; Study first; trust sweeps
