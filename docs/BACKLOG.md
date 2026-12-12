# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)
- (empty: iteration 35 runs the full panel and the PM writes the next sweeping feature here)

## Next
- [ ] Plan my week follow-ups (S, iter34): plan past 7 days for Later items; walkthrough N counts overdue too (decide); in-browser recheck after fix round; touch screens show "Do on…" on every row
- [ ] One-next-thing follow-ups (S, iter33 verify): runway sits after the list below 960px (add a "Next 14 days" link, ui); timed exam with no end leads the headline but its row drops once started; group events ("ECE 287 Team 4") read as a course (qa); Study first screenshot with the fold open
- [ ] Josh to decide: CLAUDE.md data rule doesn't list the student-initiated "Ask TA" mailto (title, course, link leave origin); add a clause or drop the context (review33 #2). PM does not edit CLAUDE.md
- [ ] Study first follow-ups: "Course 1.4 short of a B" on rows (ui32 #3); "Midterm (Sections A, B)" cut at the comma (qa33 #5); announce reorder on "Aim for" (a11y33 #3); "Course grade:" sr prefix (a11y33 #5); one link style, `.sx` 400 / links 600 no underline (ui33 #6); undated "Final Exam" quiz never shows (qa33, decide) (S)
- [ ] Real submitted times: planner `submissions` likely has no `submitted_at`; get it from `students/submissions?student_ids[]=self` for done rows this week, or drop it; verify `plannable.lock_at` (S/M, qa31)
- [ ] Date trust (qa30): midnight calendar events a day early (`dueDay` skips `calendar_event`); running multi-day exam drops from headline; .ics TZID other than New_York; bad cached `due` = No due date (S)
- [ ] Odd API shapes: HTML login page = signed out, not "Unexpected token"; `{errors}` planner body; drop entries without plannable_type/id (S, qa30 #4 #5, qa24)
- [ ] Focus and scroll: restore `.campus` scrollTop; scrollIntoView only when focus moved (review33 #5); "Show all N" focuses first new event; one persistent `role=status`; sr h3 "Your work" before the groups (a11y33 #1); "Skip Docket" link (S, a11y20 #3, a11y30, a11y28, review28 #3)
- [ ] Campus column tidy: photo as thumbnail at wide widths, grid 64px 1fr 96px (ui33 #3, ui30 #1); no club tile repeating the org (ui33 #4); day buttons as underlined tabs, kind chips stay (ui33 #5); dark `--band #2b2824`; skip link to campus; photos don't reload each render (M, ui30, a11y30, review30)
- [ ] Contrast + dark: control borders `--ink-2` at the shared rule, 1.66:1 now (a11y33 #2); dark search edge `#fff` (a11y33 #4); `color-scheme` on :host; runway bars 3:1; forced-colors block; reduced motion (S, ui24, a11y28, a11y30)
- [ ] Code tidy: one `date`/`fixDate`; use `isEv`; countdown/examWhere once per row (review33 #4); `loadInstructors` reuses the course list, syllabus only when no address (review33 #3); drop `*.campusgroups.com`; one cache-write helper (S/M, review30, review28)
- [ ] Runway says where exams are: exam marker and count on each bar, `.stack` 40px, empty days aria-hidden (S/M, ux33 #4, ui20 #4, qa22)
- [ ] Progress counts agree: one rule for "8 due" and "1 of 8 done"; earlier-this-week work; ticked overdue leaves Overdue; calendar events not tasks (S, qa20 #2, qa18, ux24 #5)
- [ ] Header + rows: narrow header controls full width under 640px (ui33 #8); "Updated" into `.prog`; exam rows drop the duplicate time and "Event" tag (ui33 #7); highlighter as inset box-shadow (ui33 #9); `.course` 400 `--ink` (S, ui30 #6, ui28)
- [ ] Announcements in the Since line, linked, max 7 days, out of counts (S/M, ux28 #1)
- [ ] Done state: graded-0 check; "Redo"; `unlock_at` "Opens Wed"; per-course "(3 left)" and "2 missing" filters (S/M, ux28 #2 #3, ux24 #2)
- [ ] Campus details: multi-day .ics spans days; "(opens in new tab)"; club events without ORGANIZER; long titles 2-line clamp (S, qa26, qa29, a11y24, qa24 #5)
- [ ] Test the one write: stubbed PUT/POST; empty csrf() = "Reload Canvas and try again" (S, review28 #5)
- [ ] Own to-dos: "+ To-do" saved locally, "Repeat weekly" (M, ux28 #4)

## Later
- [ ] shortCode lecture vs lab (qa30); item preview (M); "Later 3, through Jan 14" (S); reminder copy; toolbar badge; j/k/x; custom domains; snooze; store listing; Gradescope (L)

## Shipped
- [x] Iter 34: Plan my week: "Do on" day per row, "Plan the rest" walkthrough, runway planned vs due with "Move one?" warning, "Planned for today" first; plans local to the Canvas page per user
- [x] Iter 33: One next thing: one pick for headline, button and highlighter with its reason; "Then" next 3; Since and Study first fold; list ~350px higher; Study first by risk; exam detection and personal-exam trust fixes
- [x] Iter 32: Study first: upcoming exams vs your target letter (Canvas current score, Aim for A/B/C); exam false positives rejected
- [x] Iter 31: finals week: exam end time and room; exam today takes the button; old/closed overdue folded
- [x] Iter 28-30: "Your instructors" + row "Ask"; two columns with Localist photos; trust sweep 3
- [x] Iter 1-27: cache per user; missing work; Since line; feedback tags; search; campus; next-up; mark done; reminders; progress; .ics; exam tag; saved events; Miami dates
