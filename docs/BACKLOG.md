# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One milestone per run. A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue.

## Now (in order)
- [ ] Progress counts agree (top of Next, promoted when Now empties)

## Next
- [ ] Progress counts agree: one rule for "8 due" and "1 of 8 done"; count work already done this week (Thu: 5 done Mon-Wed shows "0 of 3"); ticked overdue row leaves the Overdue count; failed refresh unsticks ticked rows (S, qa20 #2, ui18, qa18 #1 #2)
- [ ] Focus survives re-render: `data-act` on group `<summary>`, Since links and "Add to calendar" (`data-ics`); "Show all N events" focuses the first new event; skip IME/typing on the 60 s tick (S, a11y20 #1, a11y24 #1, review24 #2, review20 #5)
- [ ] Calendar events aren't tasks: no checkbox ("Reading day"), 400 weight `--ink-2`, out of the count (S, ux24 #5, ux20, ui16 #4)
- [ ] Odd API shapes: drop entries without plannable_type/id; `{errors}` bodies (planner "undefined:undefined", missing_submissions dropped silently); empty/null `/courses` body; HTML login page = signed out (S, qa24, qa20 #6, qa6/7)
- [ ] Main action up: render `.sum`, `.prog`, `.go`, then `.since`; drop the `.g-overdue` red summary (red 4x); group summary 14px `--ink` (S, ui24 #2 #3 #4, ui20 #1)
- [ ] Dark theme: `color-scheme` light on :host, dark in both dark blocks; header search `#fff`/#000; today ring `#fde778`; pressed campus filters `--ink` border; unselected campus border `--ink-2`; `.next .title` solid highlight; `/` only from body (S, ui24 #1, a11y24 #2 #3, a11y20 #4)
- [ ] Since line correct: titles not cut at first colon; new only if due in (snap.at-21d, snap.at+60d); quiz `assignment_id` alias; second feedback round (M, qa20 #4, qa12 #4, review12 #4)
- [ ] Render header once: body-only render(); one persistent `aria-live` region; drop `role=alert`; "N matches" announced; "Updated" into `.prog`; header wraps cleanly at 500px (M, a11y20 #2, review12 #1, ui24 #5, ui20 #2)
- [ ] Shorter panel: "Coming up" capped at 4 + "Show all N"; remembered collapse of the whole panel; "Skip Docket" link (49 tab stops) (M, ux24 #4, a11y20 #3)
- [ ] Hide an old overdue item locally, "1 hidden" to show again ("Lab 4, 40 days late") (S/M, ux24, ux20 #3)
- [ ] Status filter: "2 missing" and "1 of 9 done" are buttons that filter the list, like "Show all" (S, ux24 #2)
- [ ] Campus details: multi-day .ics spans all days; links say "(opens in new tab)", ".ics file"; day chips "Today, 3 events"; .ics built on click, not every render; saved all-day copy keeps its calendar day in another time zone (S, qa26 #2, qa24 #4, a11y24 #4 #5, review24 #3)
- [ ] Long text + narrow: exam phrase in headline wraps or cuts at ~40 chars; long titles 2-line clamp + `title`; under 640px points move into the meta line (S, qa24 #5, qa20 #5, ux24 #3)
- [ ] Reminder copy: "Next reminder today at 9:00 AM: Quiz 9" (S, ui20 #5); reminder re-check same-origin before firing (M, qa16 #3)
- [ ] Runway quieter: `.stack` 40px; weekend wells outlined; 7 days when week two is empty; empty days aria-hidden; day focus keyed by date (S, ui20 #4, ui16 #3, ui22, qa22)
- [ ] Done state matches Canvas: graded done only if `!missing`; "Redo"/"Late" bad; peer review done (S, ux6 #1, qa5)
- [ ] Screen reader + forced colors: h3 group headers with counts; "Done: title, course"; reduced motion `*, ::before, ::after`; Highlight for selected; disabled Refresh 2.88:1 (S, a11y20 #5, a11y16)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf`; 401 on save; PUT 404 retries as POST (S, review5 #4, review7 #5)
- [ ] Code tidy: drop `*.campusgroups.com`; `use_dynamic_url`; `progress()` shadows `work`; one cache-write helper; failed-mount timers (S, review20 #3 #4, qa14)
- [ ] Own to-dos: "+ To-do" saved locally in planner-note shape; posting to Canvas needs Josh (second write) (M, ux24 #1, ux16 #4)

## Later
- [ ] Grade weight, not points, from `assignment_groups` (M, ux20 #2); item preview disclosure (M, ux20 #4); toolbar badge (M); j/k/x (S); custom Canvas domains (M); snooze; store listing; Gradescope (L)

## Shipped
- [x] Iter 27: "Miami dates" in the campus band: exam week, breaks, commencement from the Provost's Localist calendar (drop/registration deadlines aren't in any public feed yet)
- [x] Iter 26: save campus events on this device, "Saved" filter; saved repeats stay saved on later days
- [x] Iter 25: campus times read as Eastern on a laptop in any time zone (list and .ics)
- [x] Iter 24: trust sweep 2: saved data checked; 12:00 AM campus events keep their time; surveys and wrappers aren't exams
- [x] Iter 21-23: "Add to calendar" .ics on campus events; "Exam" tag + countdown; "Midterm 2 in 4 days." headline; "Heaviest" line; runway days jump to their items
- [x] Iter 20: trust sweep: reminders off forgets everything; cache re-validated; points coerced; "Loading your Canvas work…"
- [x] Iter 15-19: opt-in reminders 24 h/3 h; "1 of 8 done this week. 2 missing overall"; course filter headline
- [x] Iter 1-14 and Dec 11: cache per user; missing_submissions; "Since Tue"; feedback tags; `/` search; campus band; next-up; mark done
