# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One milestone per run. A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue.

## Now (in order)
- [ ] Iter 20, trust sweep: reminders off leaves no list/alarm (bg `check()` cleans up; push race); saved list re-validated (url same-origin, hex color) and points coerced to numbers (rounded, "1 point", no "worth 0"); one null planner entry no longer blanks the list; first load says "Loading your Canvas work…", never "Nothing due" (M, review20 #1 #2, qa20 #1 #3 #6, review12 #3)
- [ ] Bet 5, big weeks: "Exam" tag + countdown for quiz/event titled final/midterm/exam/test (not discussions, not "test cases"); runway names the heaviest day ("Mon 21: 2 things, 90 pts"); runway days jump to their group (S/M, ux20 #1 #5, ux12 #4, ux16 #5)
- [ ] Bet 6, campus part 2: save events (local); "Add to calendar" .ics; Miami "Dates & deadlines" as events; research the API filter first (M; research 8)

## Next
- [ ] Progress counts agree: one rule for "8 due" and "1 of 8 done"; count work already done this week (Thu: 5 done Mon-Wed shows "0 of 3"); ticked overdue row leaves the Overdue count; failed refresh unsticks ticked rows (S, qa20 #2, ui18, qa18 #1 #2)
- [ ] Focus survives re-render: `data-act` on group `<summary>` and Since links; skip IME/typing on the 60 s tick (S, a11y20 #1, review20 #5)
- [ ] Render header once: body-only render(); one persistent `aria-live` region written on change; drop `role=alert`; "N matches" announced; delete caret save/restore (M, a11y20 #2, review12 #1, a11y12 #1 #2)
- [ ] Since line correct: titles not cut at first colon ("Week 3, Week 3"); new only if due in (snap.at-21d, snap.at+60d); quiz `assignment_id` alias; second feedback round; `.since` below `.go-wrap` so the button follows the headline (M, qa20 #4, ui20 #1, qa12 #4, review12 #4)
- [ ] Header on one row: "Updated" into the `.prog` line, out of `.controls`; nowrap above 900px; "Showing 4 of 21" while searching (S, ui20 #2, ux20, ui12 #2)
- [ ] Dark theme: `color-scheme: dark`; header search white fill/#fff border (2.87:1 now); next-up focus ring `--ink`; `/` only from body or Docket + `aria-keyshortcuts` (S, ui20 #3, a11y20 #4, a11y12 #3)
- [ ] Reminder copy: "Next reminder today at 9:00 AM: Quiz 9" (reads as due today now) (S, ui20 #5)
- [ ] Calendar events aren't tasks: no checkbox ("Reading day"), 400 weight `--ink-2`, out of the count (S, ux20, ui16 #4)
- [ ] Runway quieter: `.stack` 40px; weekend wells outlined only; 7 days when week two is empty; scale floor (S, ui20 #4, ui16 #3)
- [ ] Shorter panel: "Coming up" capped at 4 + "Show all N"; skip link "Skip Docket" (49 tab stops) (M, ui20 #5, a11y20 #3)
- [ ] Hide an old overdue item locally, "1 hidden" to show again (S/M, ux20 #3, ux12 #3)
- [ ] Grade weight, not points: "about 8% of grade" from `assignment_groups` group_weight; drop "worth N points" (M, ux20 #2)
- [ ] Reminder re-check: bg re-reads the item same-origin before firing so work submitted elsewhere stays quiet (M, qa16 #3)
- [ ] Done state matches Canvas: graded done only if `!missing`; "Redo"/"Late" bad; peer review done (S, ux6 #1, qa5)
- [ ] Odd API shapes: drop entries without plannable_type/id; `{errors}` body; HTML login page = signed out; "Unknown course" not "Personal" for unknown course_id (S, qa20 #6, qa6/7)
- [ ] Screen reader + forced colors: h3 group headers with counts; "Done: title, course"; reduced motion `*, ::before, ::after`; selected filter/next-up use Highlight; disabled Refresh 2.88:1 (S, a11y20 #5, a11y16, a11y12 #5)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf`; 401 on save; PUT 404 retries as POST (S, review5 #4, review7 #5)
- [ ] Code tidy: drop `*.campusgroups.com`; `use_dynamic_url` on docket.css; `progress()` local `work` shadows module `work`; one cache-write helper; failed-mount timers (S, review20 #3 #4, qa14)
- [ ] Small: long titles get `title` tooltip / 2-line clamp; collapsed groups keyed by date; narrow layout; planner_note "+ To-do" (S each, qa20 #5, ux16 #4)

## Later
- [ ] Item preview disclosure (first 200 chars, DOMParser) (M, ux20 #4); toolbar badge (M); j/k/x (S); custom Canvas domains (M); snooze; store listing; Gradescope (L)

## Shipped
- [x] Iter 19: course filter headline "2 due in ENG 313 ... (8 in all courses) Show all"
- [x] Iter 18: "1 of 8 done this week. 2 missing overall"; ticked rows stay struck through until the next load
- [x] Iter 15-17: opt-in desktop reminders 24 h/3 h, open the item, tied to the Canvas user, 8 days, status line above campus
- [x] Iter 12-14: cache per user; missing-work failure note; dashboard-only mount, "Docket couldn't load"
- [x] Iter 1-11 and Dec 11: missing_submissions "2 days late"; "Since Tue"; feedback tags; `/` search; campus band; next-up; mark done; DST-safe dates
