# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)

## Next
- [ ] Exams-lead follow-ups (S, iter40 verify): Planned-for-today kept out of Then (ui39 #5); event lines use `dayAt` style ("Sun 8 AM", "midnight") not "(Sun, Dec 20, 8:00 AM)"; render tests for the done-event row and the quiz link on the big button
- [ ] Exam and date trust leftovers (S, qa40 #5 #6, qa39, qa30, qa37 #5): personal copy of a course final counts twice; "final" in a midterm's parenthesis triggers finals; personal exams share one hashed colour; day filter + search says "Nothing due that day" (review40 #2); midnight calendar events a day early; .ics TZID; bad cached `due`; "Midterm (Sections A, B)" cut at comma
- [ ] Timeline readable (S, ux40 #3, ui40 #4): ticks become "2 due" / "1 of 2 done" in `--ink-2`; 7-column grid so rows are weeks; hide empty wells; day filter test
- [ ] Toolbar badge: count of unfinished items due within 6 h via `chrome.action.setBadgeText`, no new permission (S, ux40 #4)
- [ ] Focus and screen reader (S, a11y40 #1-#3 #5, a11y39, a11y37, a11y35, a11y30): stable `data-k` on group/Since/"old" summaries, Then/Since links, `.mdates`, `a.ics`; no aria-live on rebuilt `.status`/`.rstat`; group summaries as `h4`; checkbox `aria-label="Done: title"`; "/" only from body or inside Docket (WCAG 2.1.4); restore `.campus` scrollTop; "Skip Docket" link
- [ ] Calm pass leftovers (S, ui40 #2 #3, ui39, ui37): bold only on titles, summaries, headline; dark highlighter not a Corn Yellow shade (underline `#fde778`); drop per-course mini bars; Ask/Do on reveal under `(hover: hover)`; check inside a mock Canvas frame (~800px)
- [ ] Contrast and overflow (S, a11y40 #4, a11y39, a11y33, qa39 #4): dark `.seg`/`.rule`/`.xb` via `color-mix(var(--c) 65%, #fff)`; dark today ring `--bad`; control borders `--ink-2`; forced-colors block; `.wbar` min-width 0; titles wrap under 640px
- [ ] Your courses follow-ups (S, ux40 #2, iter35): "Edit lines" per course (default 90/80/70, `chrome.storage.local`), drop disclaimer once set; `storage` listener; ticked overdue keeps Overdue at 2; one courseId with two strings
- [ ] Plan my week fixes (S, a11y35, qa35): arrow keys on "Do on" lose focus; announce "Move one?"; clock freezes on focused select; plan past 7 days; touch shows "Do on" everywhere
- [ ] Graded in the Since line, linked ("Graded: ECE 304 Lab 10, 9/10"), plus announcements max 7 days (S/M, ux39 #5, ux28 #1)
- [ ] Josh to decide: "Ask TA" mailto sends a title off origin and CLAUDE.md doesn't list it (review40 #4, review33, review35). PM does not edit CLAUDE.md
- [ ] Code tidy (S/M, review40 #3-#5, review39): drop `*.campusgroups.com` + bump version; `csrf()` decode in try/catch; delete `nextUp`; split >250-char lines (ui.js:179,258,305,407; docket.js:150-155); courseOpts once per render; one clockText/dayLabel; one cache-write helper
- [ ] Campus column rebuild (M, ui40 #1 #5, ui37, ui33): 64px thumbnails (dimmed in dark) or none, day tabs as underlined text, kinds in one select, drop "Today 0", dark `--band #2b2824`, photos don't reload, multi-day .ics
- [ ] Odd API shapes, real submitted times, test the one write (S, qa30, qa31, review28 #5)
- [ ] Done state: graded-0, "Redo", `unlock_at` "Opens Wed" (S/M, ux28); own to-dos with "Repeat weekly" (M, ux28 #4)

## Later
- [ ] What you need on each final (M/L, ux40 #5): Josh to decide, VISION lists grade calculators as a non-goal. Peek inside an item (M, ux35 #2); store listing (S); local streak (decide vs gimmick ban); j/k/x; custom domains; snooze; Gradescope (L)

## Shipped
- [x] Iter 40: Exams lead: an open exam takes the headline and button ("Open Take-home midterm exam"); events are quiet lines in day headers, done events keep a checkbox; `runsUntil`/all-day fixes, quiz merge by name and midnight, Parts kept and counted as one final
- [x] Iter 39: Exam timeline at the top (day row to last exam, course-colour blocks, work ticks, click to filter); side Finals strip deleted; event+quiz merge keeps time/room
- [x] Iter 37-38: Finals week mode; segmented week bar; "N of M done this week"; same-code sections kept apart
- [x] Iter 34-36: Plan my week ("Do on", walkthrough, "Move one?"); Your courses blocks; Calm pass (type scale, quiet links, Coming up capped)
- [x] Iter 1-33: cache per user; missing work; Since line; feedback tags; search; campus; mark done; reminders; .ics; exam tag; Miami dates; instructors + "Ask"; one next thing; Study first; trust sweeps
