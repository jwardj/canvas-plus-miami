# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)
- [ ] Calm pass rest (M, ui35 #1-#5): 3 font sizes 15/13/11 only; inline titles 600 no underline, "Saved" an aria-pressed toggle; highlighter inset box-shadow both themes; runway drops "Heaviest" when it repeats "Move one?"; one-row header, Refresh/Updated/Show done into `.prog`, full-width controls under 640px; Coming up caps at 5; check inside a mock Canvas frame

## Next
- [ ] Your courses follow-ups (S, iter35 verify): no `storage` listener, a stale tab shows a plan another tab deleted until reload; ticked overdue row keeps the Overdue group at 2 while the headline says 1; one courseId with two course strings gets one block; personal finals (no course) get no block
- [ ] Plan my week fixes (S, a11y35 #1 #3, qa35 #3 #4, iter34): arrow keys on "Do on" move the row and lose focus (regroup on focusout); announce "Move one?"; minute clock freezes while a select keeps focus; walk counts done as skipped and re-asks rows planned meanwhile; plan past 7 days; touch shows "Do on" on every row
- [ ] Screen reader (S, a11y35 #2 #4 #5, a11y33 #1): "Do on"/"Ask" visually hidden not display:none; drop aria-live on rebuilt `.status`/`.rstat`, say() after refresh; reduced motion `*, ::before, ::after`; `color-scheme` on :host; dark empty wells outline
- [ ] Josh to decide: CLAUDE.md data rule doesn't list the student-initiated "Ask TA" mailto (title, course, link leave origin); add a clause or cut to subject only (review33 #2, review35 #1). PM does not edit CLAUDE.md
- [ ] Code tidy (S/M, review35 #2-#4, review33): delete `nextUp` + ui.js:42; one clockText/wdFmt/dayLabel in docket.js; single `state.plans`, pass plans/walkIds as args; one `date`/`fixDate`; `loadInstructors` reuses course list; drop `*.campusgroups.com` only if the .ics 302 allows; one cache-write helper
- [ ] One-next-thing follow-ups (S, iter33): "Next 14 days" link below 960px; timed exam with no end drops its row once started; group events read as a course
- [ ] Study first leftovers (S): "Midterm (Sections A, B)" cut at the comma (qa33 #5); announce reorder on "Aim for" (a11y33 #3); "Course grade:" sr prefix; undated "Final Exam" quiz (decide)
- [ ] Exams at a glance (S/M, ux35 #3, ux33 #4): exam marker + course on runway bars, `.stack` 40px; "Window opens" rows say "open until ..."
- [ ] Date trust (S, qa30): midnight calendar events a day early (`dueDay` skips `calendar_event`); running multi-day exam drops from headline; .ics TZID other than New_York; bad cached `due`
- [ ] Odd API shapes (S, qa30, qa24): HTML login page = signed out; `{errors}` planner body; drop entries without plannable_type/id
- [ ] Real submitted times (S/M, qa31): `students/submissions` for done rows, or drop; verify `plannable.lock_at`
- [ ] Focus and scroll (S, a11y30, review33 #5): restore `.campus` scrollTop; "Show all N" focuses first new event; "Skip Docket" link
- [ ] Campus column (M, ui33 #3-#5, ui30): photo 96px thumbnail; no club band repeating the org; day buttons as underlined tabs; dark `--band #2b2824`; photos don't reload each render; multi-day .ics; club events without ORGANIZER; 2-line title clamp
- [ ] Contrast (S, a11y33): control borders `--ink-2`, 1.66:1 now; dark search edge `#fff`; runway bars 3:1; forced-colors block
- [ ] Progress counts agree (S, qa20, ux24 #5): one rule for "8 due" and "1 of 8 done"; calendar events not tasks
- [ ] Announcements in the Since line, linked, max 7 days (S/M, ux28 #1)
- [ ] Done state: graded-0 check; "Redo"; `unlock_at` "Opens Wed" (S/M, ux28, ux24)
- [ ] Test the one write: stubbed PUT/POST; empty csrf() message (S, review28 #5)
- [ ] Own to-dos: "+ To-do" saved locally, "Repeat weekly" (M, ux28 #4)

## Later
- [ ] Peek inside an item: "Details" fold, description, attempts, lock time, rubric (M, ux35 #2); store listing led by no account, no AI, Canvas pages only, nothing sent (S, ux35 #5); shortCode lecture vs lab; "Later 3, through Jan 14"; toolbar badge; j/k/x; custom domains; snooze; Gradescope (L)

## Shipped
- [x] Iter 35: Your courses: one block per course (grade vs target, next exam, "N left" filter, instructors folded), strip above the list on narrow screens; plans survive other tabs; very late quizzes keep their id; planned overdue stays in Overdue
- [x] Iter 34: Plan my week: "Do on" day per row, "Plan the rest" walkthrough, runway planned vs due with "Move one?" warning, "Planned for today" first; plans local to the Canvas page per user
- [x] Iter 33: One next thing: one pick for headline, button and highlighter with its reason; "Then" next 3; Since and Study first fold; list ~350px higher; Study first by risk; exam detection and personal-exam trust fixes
- [x] Iter 31-32: Study first vs target letter; finals week exam end time and room; old/closed overdue folded
- [x] Iter 28-30: "Your instructors" + row "Ask"; two columns with Localist photos; trust sweep 3
- [x] Iter 1-27: cache per user; missing work; Since line; feedback tags; search; campus; next-up; mark done; reminders; progress; .ics; exam tag; saved events; Miami dates
