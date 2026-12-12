# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)

## Next
- [ ] Timeline follow-ups (S, qa39 verify): personal exams (no course) all share one hashed colour, the same as a real course; open take-home also repeated in the "Then" line; day filter has no automated test; the old strip's "due before it", planned days and grade line are gone (decide if any return)
- [ ] Work list is work only (S/M, ux39 #1 #2, ux37 #3 #4): open exam window leads the headline and button ("Exam open: ECE 306 take-home, closes Sun 9 AM"); events lose checkbox and points, day-level events become a quiet line in the day header; missing work in an at-risk course can lead when nothing is due in ~6 h; timed exam drops once started; `countdown(null)` returns '' (qa39 #5); Planned-for-today kept out of Then (ui39 #5)
- [ ] Focus and screen reader (S, a11y39 #1 #2 #4, a11y37 #3 #4, a11y35 #4, a11y30): stable `data-k` on group/Since summaries, Then/exam/dates links, "Add to calendar" so the 60 s re-render keeps focus; group summaries as `h4`; checkbox `aria-label="Done: title"`; no aria-live on rebuilt `.status`/`.rstat`; restore `.campus` scrollTop; "Skip Docket" link
- [ ] Calm pass leftovers (S, ui39 #2 #3 #4, ui37, a11y37): bold only on row titles and section summaries; drop per-course mini bars; meta lines as sentences without the kind word; dark highlighter Corn Yellow or `--mark #7d6a25`; Ask/Do on reveal under `(hover: hover)`; `.cstrip` a closed `<details>` on narrow; check inside a mock Canvas frame next to its right sidebar
- [ ] Contrast and overflow (S, a11y39 #3 #5, a11y33, qa39 #4): dark `.seg`/`.rule` drawn with `color-mix(var(--c) 65%, #fff)` to 3:1; control borders `--ink-2`; forced-colors block; `.wbar` min-width 0 + overflow hidden; titles wrap under 640px
- [ ] Your courses follow-ups (S, iter35): `storage` listener; ticked overdue keeps Overdue at 2; one courseId with two strings; personal finals get no block
- [ ] Plan my week fixes (S, a11y35, qa35): arrow keys on "Do on" lose focus; announce "Move one?"; clock freezes on focused select; plan past 7 days; touch shows "Do on" everywhere
- [ ] Graded in the Since line, linked ("Graded: ECE 304 Lab 10, 9/10"), plus announcements max 7 days (S/M, ux39 #5, ux28 #1)
- [ ] Josh to decide: CLAUDE.md data rule doesn't list the "Ask TA" mailto (review33 #2, review35 #1). PM does not edit CLAUDE.md
- [ ] Code tidy (S/M, review39 #4 #5, review37, review35): courseOpts once per render; Finals helpers (if any survive); drop `*.campusgroups.com`; delete `nextUp`; one clockText/dayLabel; one cache-write helper
- [ ] Campus column rebuild (M, ui37 #5, ui33): day tabs, kinds in one select, 64px thumbnails or none, dark `--band #2b2824`, photos don't reload, multi-day .ics
- [ ] Date trust (S, qa30, qa37 #5): midnight calendar events a day early; running multi-day exam drops from headline; .ics TZID; bad cached `due`; "Midterm (Sections A, B)" cut at comma
- [ ] Odd API shapes, real submitted times, test the one write (S, qa30, qa31, review28 #5)
- [ ] Done state: graded-0, "Redo", `unlock_at` "Opens Wed" (S/M, ux28); own to-dos with "Repeat weekly" (M, ux28 #4)

## Later
- [ ] Peek inside an item (M, ux35 #2); store listing (S, ux35 #5); local streak (decide vs gimmick ban); toolbar badge; j/k/x; custom domains; snooze; Gradescope (L)

## Shipped
- [x] Iter 39: Exam timeline at the top: day row today to last exam with course-colour exam blocks, work ticks, click a day to filter; side Finals strip deleted; event+quiz merge keeps time/room, quizzes say "due", midterms don't trigger finals, tested `examWeek()`, instructor-only filter falls back to All
- [x] Iter 38: Finals week mode (strip per exam day: time, countdown, work due before it, plans, grade line); section labels in instructor blocks and reminders
- [x] Iter 37: segmented week bar, per-course "N of M done this week", same-code sections kept apart, phantom planner rows dropped
- [x] Iter 34-36: Plan my week ("Do on", walkthrough, "Move one?"); Your courses blocks; Calm pass (type scale, quiet links, Coming up capped)
- [x] Iter 1-33: cache per user; missing work; Since line; feedback tags; search; campus; mark done; reminders; .ics; exam tag; Miami dates; instructors + "Ask"; one next thing; Study first; trust sweeps
