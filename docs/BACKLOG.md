# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)

## Next
- [ ] One-next-thing follow-ups (S/M, ux37 #3 #4, iter33): the pick ignores overdue work (`queue()` keeps `due >= now`): let a missing item in an at-risk course lead when nothing is due in ~6 h, with its reason; "Exam open now: ECE 306 take-home, closes Sun 9 AM (22 h)" line above the button; "Next 14 days" link below 960px; timed exam with no end drops once started; group events read as a course
- [ ] Your courses follow-ups (S, iter35 verify): no `storage` listener, a stale tab shows a plan another tab deleted; ticked overdue row keeps Overdue at 2 while the headline says 1; one courseId with two course strings gets one block; personal finals get no block
- [ ] Calm pass leftovers (S, ui37 #1 #2 #4, a11y37 #1 #2 #5): `.sum .all button`, `.since button`, `.prog button`, `.morerows` to quiet bold links; dark highlighter real Corn Yellow with black title text (or `--mark #7d6a25`, 3.27:1); Ask/Do on reveal with opacity under `(hover: hover)` so rows don't jump; dark today ring `--bad`; dark header input border `#fff`; narrow: search and picker on one row, `.cstrip` a closed `<details>`; check inside a mock Canvas frame
- [ ] Plan my week fixes (S, a11y35 #1 #3, qa35 #3 #4, iter34): arrow keys on "Do on" move the row and lose focus; announce "Move one?"; clock freezes while a select keeps focus; walk counts done as skipped; plan past 7 days; touch shows "Do on" on every row
- [ ] Screen reader (S, a11y37 #3 #4, a11y35 #4, a11y33 #1): drop aria-live on rebuilt `.status`/`.rstat`, say() after load and reminder change; Saved toggle keeps visible text "Save" (2.5.3); dark empty wells outline
- [ ] Josh to decide: CLAUDE.md data rule doesn't list the student-initiated "Ask TA" mailto (title, course, link leave origin); add a clause or cut to subject only (review33 #2, review35 #1). PM does not edit CLAUDE.md
- [ ] Code tidy (S/M, review37 #1 #2, review35 #2-#4): drop unused `*.campusgroups.com` host permission; delete `nextUp`; split the one-line `state`; one clockText/wdFmt/dayLabel; single `state.plans`; one `date`/`fixDate`; `loadInstructors` reuses course list; one cache-write helper
- [ ] Campus column rebuild (M, ui37 #5, ui33 #3-#5): days as one row of underlined tabs, kinds in one select, 64px thumbnails or none, time left and red title as on events.miamioh.edu, a full day fits one screen; dark `--band #2b2824`; photos don't reload each render; multi-day .ics; club events without ORGANIZER
- [ ] Study first leftovers (S): "Midterm (Sections A, B)" cut at the comma (qa33 #5); announce reorder on "Aim for"; "Course grade:" sr prefix; undated "Final Exam" quiz (decide)
- [ ] Date trust (S, qa30, qa37 #5): midnight calendar events a day early (`dueDay` skips `calendar_event`); running multi-day exam drops from headline; .ics TZID other than New_York; bad cached `due`; all-day event >12h from UTC (documented ceiling)
- [ ] Odd API shapes (S, qa30, qa24): HTML login page = signed out; `{errors}` planner body
- [ ] Real submitted times (S/M, qa31): `students/submissions` for done rows, or drop; verify `plannable.lock_at`
- [ ] Focus and scroll (S, a11y30, review33 #5): restore `.campus` scrollTop; "Skip Docket" link
- [ ] Contrast (S, a11y33): control borders `--ink-2`, 1.66:1 now; runway bars 3:1; forced-colors block
- [ ] Announcements in the Since line, linked, max 7 days (S/M, ux28 #1)
- [ ] Done state: graded-0 check; "Redo"; `unlock_at` "Opens Wed" (S/M, ux28, ux24)
- [ ] Test the one write: stubbed PUT/POST; empty csrf() message (S, review28 #5)
- [ ] Own to-dos: "+ To-do" saved locally, "Repeat weekly" (M, ux28 #4)

## Later
- [ ] Peek inside an item: "Details" fold, description, attempts, lock time, rubric (M, ux35 #2); store listing led by no account, no AI, Canvas pages only (S, ux35 #5); local streak (ux37 #1, decide vs gimmick ban); "Later 3, through Jan 14"; toolbar badge; j/k/x; custom domains; snooze; Gradescope (L)

## Shipped
- [x] Iter 38: Finals week mode: in exam week or with 2+ exams in 10 days the runway becomes a Finals strip (per exam day: time, countdown, work due before it, planned days, grade line); section labels in instructor blocks and reminders. Not done from the item: exam markers on runway bars, `.stack` 40px, "Window opens" rows say "open until ..."
- [x] Iter 37: Progress you can see: segmented week bar in course colours, per-course mini bars and "N of M done this week", "Week cleared"; same-code sections kept apart; phantom planner rows dropped
- [x] Iter 36 (recovered): Calm pass: 15/13/11 type, quiet bold links, box-shadow highlighter, one-row header, full-width search under 640px, Coming up capped at 5 with "Show all N", "Saved" aria-pressed, Ask/Do on visually hidden
- [x] Iter 35: Your courses: one block per course (grade vs target, next exam, "N left" filter, instructors folded); plans survive other tabs; very late quizzes keep their id; planned overdue stays in Overdue
- [x] Iter 34: Plan my week: "Do on" day per row, "Plan the rest" walkthrough, runway planned vs due with "Move one?"; plans local per user
- [x] Iter 31-33: One next thing (pick, reason, "Then" next 3); Study first vs target letter; finals exam end time and room; old/closed overdue folded
- [x] Iter 1-30: cache per user; missing work; Since line; feedback tags; search; campus with photos; mark done; reminders; progress; .ics; exam tag; saved events; Miami dates; instructors + "Ask"; trust sweeps
