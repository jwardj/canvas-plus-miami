# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)
- [ ] Through finals (M, iter 42 goal, ux42 #6 #1, qa42 #2 #1, review42 #2): in finals mode the list runs one day at a time from today to the last exam (no "Later" before it); each exam day's heading carries the exam, time and room; runs of empty days read as one "free" line; overdue rows with "no close date" fold into "old or closed" so tonight's work sits right under what closes soonest. Riders: `sameExam` pairs only equal names or "X part N" (quiz "Exam 1" never joins "Exam 10", "Final" never joins "Lab Final"); a running exam's hidden quiz leaves the headline count and week bar too; cached `due` goes through `fixDate` (no "Invalid Date", no 1969)

## Next
- [ ] Exam and date trust leftovers (S, qa42 #3-#9 #11, qa41, qa40, review42 #3): .ics TZID honoured (Chicago 1 h early, UTC 5 h late); two "Final Exam Part N" quizzes with no event turn finals on; personal copy of a final counts twice; "final" inside a midterm's parenthesis; number titles crash render (`String(...)` at docket.js:58); exam room on `.gev` lines and merged quiz rows; "Midterm (Sections A, B)" cut at comma; "Midterm Project Presentations", "Exam Jam", "Midterm Retake" pass isExam; "closes tonight midnight" for a 12:00 AM lock
- [ ] Exams-lead follow-ups (S, ux41 #1 #2, ux42 #2): work due within 3 h leads over an open exam with >12 h left; "moved from Tue" tag on rows while the Since line is up; course code on every event line; Planned-for-today out of Then; render tests for done-event row and big-button link
- [ ] Timeline readable (S, ui42 #4, ui41 #3, a11y41 #2): ticks become "2 due" / "1 of 2 done" in `--ink-2` (aria-label too); 7-column grid (500px wraps 5/5/1 now); hide empty wells; "Everything due that day is done"; narrow: course lines below the list, first row at y≈1015 of 1500 today (ux42 #4)
- [ ] Focus and screen reader (S, a11y42 #1 #2 #3 #6 #7, a11y41, a11y40): stable `data-k` on group/Since/"old" summaries, Then/exam links, `.mdates`, `a.ics` (60 s redraw drops focus); no aria-live on `.status`/`.rstat` (use `say()`); `.tday.now` focus offset -5px; summaries as `h4`, `.gev` `aria-hidden` + `aria-describedby`; "Done: title"; "/" only from body or Docket; "Skip Docket" link
- [ ] Ticks pay off (S/M, ux41 #5, ux42 #3): a tick fills its week-bar segment and lowers the headline count at once; "Done today N" fold under Today (Planner keeps completed items per day); no confetti or streaks
- [ ] Toolbar badge: unfinished items due within 6 h via `chrome.action.setBadgeText`, no new permission (S, ux40 #4)
- [ ] Right rail as one calm column (M, ui42 #1 #6, ui41 #1 #5, ux41 #4, ui40): no image without a photo, 64px thumbnails dimmed in dark, day tabs as underlined text, kinds in one select, drop "Today 0", Your courses one plain line per course, dark `--band #2b2824`; finals mode shows Miami dates + "N events this week"; multi-day .ics
- [ ] Calm and contrast (S, ui42 #2 #3 #5, a11y42 #4 #5, ui41): headline as counts, not the exam title three times; bold only titles/summaries/headline count; Since into a group summary; pressed course filter underlined; dark `.seg` via `color-mix(var(--c) 60%, #fff)`, dark today ring `--bad` (2.87 now), control borders `--ink-2` (1.6 now); forced-colors rules for week bar, today ring, `.next`, `.bar.pl`; `.wbar` min-width 0; titles wrap <640px; mock Canvas frame (~800px)
- [ ] Code tidy (S/M, review42 #4 #5, review41): delete `examNow`, `nextUp`; drop `*.campusgroups.com` from manifest; `csrf()` decode in try/catch (mark done fails silently); `finals()` returns the pair map so `examQuiz` stops re-pairing; split >250-char lines; one clockText/dayLabel; one cache-write helper; trim api exports. Fixture: Miami "Final Exam Week" dates match its Dec 20-22 exams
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
