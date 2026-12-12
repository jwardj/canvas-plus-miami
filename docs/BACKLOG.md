# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One milestone per run. A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue.

## Now (in order)
- [ ] Bet 4, reminders: opt-in, `chrome.permissions.request` for this Canvas host only; 30-min alarm reads planner items, notifies once per item at 24 h and 3 h if unsubmitted; click opens it (M; research 7)
- [ ] Week progress: "6 of 11 done this week" by the headline, excluding 0-point items and events; ticked rows stay struck through until next load (S; research 6, ux12 #1)
- [ ] Bet 5, big weeks: exams flagged with countdown (not "test cases"); runway names the heaviest day ("Tue: 3 things, 90 pts"); runway days link to their group (S/M, ux12 #4, ux7 #3)
- [ ] Bet 6, campus part 2: save events (local); "Add to calendar" .ics; Miami "Dates & deadlines" as events; research the API filter first (M; research 8)

## Next
- [ ] Render header once: render() writes only the body; one persistent `aria-live` region from mount(), written only on change; drop `role=alert`; "N matches" announced (debounced); delete caret save/restore; fixes IME loss, Ctrl+Z, focus loss on tick (M, review12 #1, a11y12 #1 #2, review7 #3, a11y7 #1)
- [ ] Since line correct: new only if due in (snap.at-21d, snap.at+60d); snapshot stores quiz `assignment_id` alias so mark done hits the quiz; titles not cut at "10:30"; second feedback round shows; "moved" date uses the row format with comma; tuples carry their own suffix (M, qa12 #4 + smaller, ui12 note, review12 #4)
- [ ] Points as numbers: coerce in normalize (null otherwise), round to 2 dp, "1 point", drop "worth 0"; `shortCode` keeps section-distinct codes (`MTH 1510` vs `1511`), blank-title fallback (S, review12 #3, qa12 #5, qa #5)
- [ ] Header on one row: "Updated" moves to the `.since`/`.who` line; `.find input` 11em; "Showing 4 of 21" while searching; "Nothing matches" mentions hidden done items (S, ui12 #2, ui11 #1 #3, qa12)
- [ ] `/` only when focus is on body or inside Docket; placeholder "Search (/)" + `aria-keyshortcuts` (S, a11y12 #3, WCAG 2.1.4)
- [ ] Theme: `color-scheme: light` on `:host`, `dark` in dark blocks (white checkboxes); dark search border #fff; dark focus ring Warm White, not yellow; then theme from Canvas body luminance (S, ui12 #1, a11y12 #4, ui6/7)
- [ ] Hierarchy: group `summary` 15px `--ink`; runway scale floor `Math.max(100, ...)`, `.stack` 44px; day tabs underlined, kinds stay chips (S, ui12 #3-#5)
- [ ] Hide an old overdue item locally, "1 hidden" to show again (S/M, ux12 #3)
- [ ] Done state matches Canvas: graded done only if `!missing`; "Redo"/"Late" bad; peer review done; on-paper past due not Overdue unless missing (S, ux6 #1, qa5)
- [ ] Odd API shapes: drop entries without plannable_type/id; `{errors}` body; HTML login page = signed out; graded discussions read `plannable.assignment`; events last to `end_at` (S, qa6/7)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf`; 401 on save takes the refresh path; PUT 404 retries as POST (S, review5 #4, review7 #5)
- [ ] Manifest: drop `*.campusgroups.com`; `use_dynamic_url` on docket.css (S, review12 #5)
- [ ] Screen reader: h3 group headers with counts; checkbox "Done: title, course"; sr separators in `.meta`; reduced motion covers `::before/::after`; runway forced-colors + `.stack` aria-hidden (S, a11y12 #5, a11y7)
- [ ] Failed mount cleanup: mount() registers timers/listeners only after first render, so a fallback leaves nothing running; hide search/course/done controls when the list is empty (S, qa14, ui14)
- [ ] Small: collapsed groups keyed by date; no empty state before first load; events as muted line; long titles 2-line clamp; narrow layout; "Add a to-do" links the Planner (custom notes need Josh: breaks the one-write rule) (S each)

## Later
- [ ] Toolbar popup/badge (M); keyboard j/k/x (S); per-item effort (M); custom Canvas domains (M); nicknames; snooze; `.ics` export; store listing (S each); Gradescope (L)

## Shipped
- [x] Iter 14: never vanish: mounts only on the real dashboard; a crash shows "Docket couldn't load" with Refresh; a failed first load no longer claims a saved list
- [x] Iter 13: if Canvas's missing-work list fails, a note says so; old-course missing work shows its course code, not "Personal"
- [x] Iter 12: stored state can't hide or leak: cached list paints only for the Canvas user who saved it; a saved course that no longer exists reads as All courses
- [x] Iter 11: search box filters every group; `/` jumps, Esc clears
- [x] Iter 10: "New feedback" / "3 new replies" tags; Since line reports feedback
- [x] Iter 9: "Since Tue: 2 new, 1 moved, 1 graded" line with Dismiss
- [x] Iter 8: missing_submissions merged; "2 days late", "in 3 h"
- [x] Iter 1-7 and Dec 11: miamioh.edu look, campus band, midnight = day before, red next-up button, minute tick, same-origin links, per-tab cache, mark done that sticks, DST-safe dates
