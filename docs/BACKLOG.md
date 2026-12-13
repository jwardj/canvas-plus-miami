# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)

## Next
- [ ] Exam and date trust leftovers (S, qa41 #2 #5 #6, review41 #2 #5, qa40 #5 #6, qa39, qa30): two "Final Exam Part N" quizzes with no event turn finals on; bad cached `due` ('garbage', 12345) lands in no group or 1969; non-number title crashes render (`String(pl.title …)`); exam room lost for event+quiz outside finals (`examWhere` on `.gev` lines); `sameExam` loose contains-match; personal copy of a final counts twice; "final" in a midterm's parenthesis; midnight events a day early; .ics TZID; "Midterm (Sections A, B)" cut at comma
- [ ] Exams-lead follow-ups (S, ux41 #1 #2, iter40): work due within 3 h leads over an open exam with >12 h left, Then says "in 1 h"; course code on every event line; `dayAt` style times; Planned-for-today out of Then; render tests for done-event row and big-button link
- [ ] Timeline readable (S, ui41 #3, review41 #3, a11y41 #2, ux40 #3): ticks become "2 due" / "1 of 2 done" in `--ink-2` (aria-label too); 7-column grid; hide empty wells; "Everything due that day is done" instead of "Nothing due"; finals headline counts to the last exam (ux41 #3)
- [ ] Focus and screen reader (S, a11y41 #1 #3 #5, a11y40, a11y35): stable `data-k` on group/Since/"old" summaries, Then/Since links, `.mdates`, `a.ics` (60 s redraw drops focus); `.gev` lines `aria-hidden` + `aria-describedby`; `.tday.now` focus offset -5px; no aria-live on `.status`/`.rstat`; summaries as `h4`; "Done: title"; "/" only from body or Docket; "Skip Docket" link
- [ ] Ticks pay off (S/M, ux41 #5): a tick fills its week-bar segment and lowers the headline count at once; no confetti or streaks
- [ ] Toolbar badge: unfinished items due within 6 h via `chrome.action.setBadgeText`, no new permission (S, ux40 #4)
- [ ] Right rail as one calm column (M, ui41 top + #1 #5, ux41 #4, ui40): no image without a photo, 64px thumbnails dimmed in dark, day tabs as underlined text, kinds in one select, drop "Today 0", Your courses one plain line per course, dark `--band #2b2824`; finals mode shows Miami dates + "N events this week"; multi-day .ics
- [ ] Calm and contrast (S, ui41 #2 #4, a11y41 #4, a11y40 #4, ui40): bold only titles/summaries/headline, Then/Since weight 400; Since into a group summary; pressed course filter underlined; dark `.seg`/`.rule`/`.xb` via `color-mix`; dark today ring `--bad`; control borders `--ink-2`; forced-colors; `.wbar` min-width 0; titles wrap <640px; mock Canvas frame (~800px)
- [ ] Code tidy (S, review41 #4, review40): delete `examNow`; drop `*.campusgroups.com`; `csrf()` in try/catch; delete `nextUp`; split >250-char lines; one clockText/dayLabel; one cache-write helper. Fixture: Miami "Final Exam Week" dates match its Dec 20-22 exams (ux41 side note)
- [ ] Your courses follow-ups (S, ux40 #2): "Edit lines" per course in `chrome.storage.local`; `storage` listener; one courseId with two strings
- [ ] Plan my week fixes (S, a11y35, qa35): arrow keys on "Do on" lose focus; announce "Move one?"; plan past 7 days; touch shows "Do on" everywhere
- [ ] Graded in the Since line, linked, plus announcements max 7 days (S/M, ux39 #5, ux28 #1)
- [ ] Josh to decide: "Ask TA" mailto sends a title off origin and CLAUDE.md doesn't list it (review40 #4). PM does not edit CLAUDE.md
- [ ] Odd API shapes, real submitted times, test the one write (S, qa30, qa31, review28 #5)
- [ ] Done state: graded-0, "Redo", `unlock_at` "Opens Wed" (S/M, ux28); own to-dos with "Repeat weekly" (M, ux28 #4)

## Later
- [ ] What you need on each final (M/L, ux40 #5): Josh to decide, VISION lists grade calculators as a non-goal. Peek inside an item (M); store listing (S); local streak (gimmick ban?); j/k/x; custom domains; snooze; Gradescope (L)

## Shipped
- [x] Iter 41: Overdue triage: "Still accepted" rows say when they close, headline counts only points you can still get; exam names drop a leading course code, the open exam's quiz isn't repeated, "exam week" events aren't exams
- [x] Iter 40: Exams lead: open exam takes headline and button; events are quiet lines; `runsUntil`/all-day fixes, quiz merge by name, Parts counted as one final
- [x] Iter 39: Exam timeline at the top; side Finals strip deleted; event+quiz merge keeps time/room
- [x] Iter 37-38: Finals week mode; segmented week bar; "N of M done this week"; same-code sections kept apart
- [x] Iter 34-36: Plan my week; Your courses blocks; Calm pass
- [x] Iter 1-33: cache per user; missing work; Since line; feedback tags; search; campus; mark done; reminders; .ics; exam tag; Miami dates; instructors + "Ask"; one next thing; Study first; trust sweeps
