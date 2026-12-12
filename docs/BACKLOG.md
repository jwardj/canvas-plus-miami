# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One milestone per run. A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue.

## Now (in order)
- [ ] Filter honesty: with a course filter the headline says "2 due in ENG 313 (9 in all courses)" + "Show all" (S, ux16 #1)
- [ ] Bet 5, big weeks: exams flagged with countdown (not "test cases"); runway names the heaviest day ("Tue: 3 things, 90 pts"); runway days link to their group (S/M, ux12 #4, ux7 #3, ux16 #5)
- [ ] Bet 6, campus part 2: save events (local); "Add to calendar" .ics; Miami "Dates & deadlines" as events; research the API filter first (M; research 8)

## Next
- [ ] Progress counts agree: headline "8 due" counts 0-point work, "1 of 8 done" doesn't; one rule for both; ticked overdue row leaves the red Overdue count; failed refresh still unsticks ticked rows (S, ui18, qa18 #1 #2)
- [ ] Reminder re-check: before firing, bg re-reads the item same-origin (or drops items a fresh load lists as done) so work submitted elsewhere stays quiet (M, qa16 #3)
- [ ] Render header once: render() writes only the body; one persistent `aria-live` region from mount(), written only on change; drop `role=alert`; "N matches" announced (debounced); delete caret save/restore; fixes IME loss, Ctrl+Z, focus loss on tick (M, review12 #1, a11y12 #1 #2, review7 #3, a11y7 #1)
- [ ] Since line correct: new only if due in (snap.at-21d, snap.at+60d); snapshot stores quiz `assignment_id` alias; titles not cut at "10:30"; second feedback round shows; "moved" date uses the row format; `.go-wrap` above `.since`, Dismiss inline (M, qa12 #4, review12 #4, ui16 #2)
- [ ] Points as numbers: coerce in normalize, round 2 dp, "1 point", drop "worth 0"; points appended to `.meta`, drop the gappy column; `shortCode` keeps `MTH 1510` vs `1511`; blank-title fallback (S, review12 #3, qa12 #5, ui16 #5)
- [ ] Header on one row: "Updated" moves to the `.since`/`.who` line; `.find input` 11em; "Showing 4 of 21" while searching; "Nothing matches" mentions hidden done items (S, ui12 #2, ui11, qa12)
- [ ] Keys + theme: `/` only when focus is on body or inside Docket, "Search (/)" + `aria-keyshortcuts`; `color-scheme` per theme; dark search border #fff, focus ring Warm White; then theme from Canvas luminance (S, a11y12 #3 #4, ui12 #1)
- [ ] Calendar events aren't tasks: no checkbox, 400 weight `--ink-2`, out of the count (S, ui16 #4)
- [ ] Runway: weekends same `--band` well, label colour only; 7 days when week two is empty; scale floor `Math.max(100, ...)`; group `summary` 15px `--ink` (S/M, ui16 #3, ui12 #3-#5)
- [ ] Forced colors + names: selected campus filter and next-up use Highlight/outline; campus day buttons "Tomorrow, 2 events"; "(opens in new tab)" on event links (S, a11y16 #2-#4)
- [ ] Hide an old overdue item locally, "1 hidden" to show again (S/M, ux12 #3)
- [ ] Done state matches Canvas: graded done only if `!missing`; "Redo"/"Late" bad; peer review done; on-paper past due not Overdue unless missing (S, ux6 #1, qa5)
- [ ] Odd API shapes: drop entries without plannable_type/id; `{errors}` body; HTML login page = signed out; graded discussions read `plannable.assignment`; events last to `end_at` (S, qa6/7)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf`; 401 on save refreshes; PUT 404 retries as POST (S, review5 #4, review7 #5)
- [ ] Manifest: drop `*.campusgroups.com`; `use_dynamic_url` on docket.css (S, review12 #5)
- [ ] Screen reader: h3 group headers with counts; checkbox "Done: title, course"; sr separators in `.meta`; reduced motion covers `::before/::after`; runway forced-colors + `.stack` aria-hidden (S, a11y12 #5, a11y7)
- [ ] Failed mount cleanup: timers/listeners only after first render; hide search/course/done controls when the list is empty (S, qa14, ui14)
- [ ] Small: collapsed groups keyed by date; no empty state before first load; long titles 2-line clamp; narrow layout; planner_note items show + "+ To-do" links the Planner (custom notes need Josh: breaks the one-write rule) (S each, ux16 #4)

## Later
- [ ] Toolbar popup/badge (M); keyboard j/k/x (S); per-item effort (M); custom Canvas domains (M); nicknames; snooze; store listing (S each); Gradescope (L)

## Shipped
- [x] Iter 18: "1 of 8 done this week. 2 missing overall" under the headline; ticked rows stay struck through in place until the next load
- [x] Iter 17: reminder switch moved out of the header to a line above campus, says "Next: Today 9:00 AM, Quiz 9" or why it failed
- [x] Iter 16: reminders open the item, belong to one Canvas user, cover 8 days, clean opt-out
- [x] Iter 15: opt-in "Remind me": desktop notice 24 h and 3 h before unsubmitted work is due (review16: click opens nothing on real Canvas, list not tied to user; fixing in iter 16)
- [x] Iter 12-14: cached list only for the user who saved it; failed missing-work fetch shows a note; mounts only on the real dashboard, crash shows "Docket couldn't load"
- [x] Iter 8-11: missing_submissions merged, "2 days late"; "Since Tue" line; feedback/reply tags; search with `/`
- [x] Iter 1-7 and Dec 11: miamioh.edu look, campus band, midnight = day before, next-up button, mark done that sticks, DST-safe dates
