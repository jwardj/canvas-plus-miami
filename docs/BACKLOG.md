# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state, data leaving origin, another user's data) go first.

## Next
- [ ] **Iter 5 goal.** List keeps up with the clock: re-render each minute; on tab visible, refresh if last load > 30 min, else re-render (S, qa5 #1)
- [ ] Signed out means gone: cache key per Canvas user id (none found = no cached paint); a 401 on save takes the refresh() 401 path; re-check url origin + hex color at render (S, review5 #1 #2 #3)
- [ ] Done state matches Canvas: "Redo" tag (`redo_request`), "Late" as bad; completed peer review is done (check canvas-lms isComplete first); on-paper work past due not Overdue unless `missing` (S, qa5 #2 #4, ux5 #3)
- [ ] Events last until `end_at` (exam 10-12 stays till 12; multi-day all-day); planner-note `/api/` url becomes null (S, qa5 #3 #5)
- [ ] Stale or whitespace course filter hides everything: reset to All; option `value` attr (S, qa #1)
- [ ] No empty state until the first load succeeds; copy "Nothing open in your courses." (S, qa #2, ui5 #5)
- [ ] Odd API shapes: `Array.isArray(r.data)`; `{errors}` body; HTML login page reads as signed out (S, qa #3)
- [ ] Wrong labels/numbers: `shortCode` `\d{3,4}`, unknown course not "Personal", 2 dp, "1 point", blank-title fallback (S, qa #5)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf` (S, review5 #4). PUT 404 retries once as POST; fold `saved` into `saving` (S)
- [ ] **Big red button** (Josh's ask, 5 runs waiting): solid red "Open <next-up title>" under the summary; `nextUp` = first open item due >= now; hidden when none (S, ui5 #2)
- [ ] Follow Canvas, not the OS: theme from Canvas body luminance, drop prefers-color-scheme; 1px `--rule` edge, radius 6px; `.error` no tint (S, ui5 #1 #5)
- [ ] Shorter list, runway agrees: "Rest of this week" group, tighter padding; keep the 14-day runway (VISION job) but days 8-14 show as "Next week" in the list, never a hidden tallest bar; no weekend holes (S, ui5 #3 #4)
- [ ] One live region made in mount() for "Updated", "Marked X done", errors; drop role=alert; clear save error on next save (S, a11y #1, a11y5 #1)
- [ ] Next-up not color-only: sr ", next up"; forced-colors `Mark`/`MarkText` (S, a11y5 #2)
- [ ] Runway a11y: forced-colors bars + today outline; dark today ring `--bad`, 1px bar edge; `.stack` aria-hidden (S, a11y5 #3)
- [ ] Headers read "Sunday, Dec 13, 1 item"; checkbox name "Done: title, course"; reduced motion `*, ::before, ::after`; header focus survives refresh (S, a11y5 #4 #5)
- [ ] Summary means something: drop "worth N points"; "2 overdue, 1 missing" (no middot); lookback 28 days (S, ui5 #5, ux5 #5). Later: `missing_submissions` merge (M)
- [ ] Feedback and Replies tags from `new_activity`, `has_feedback`, `unread_count` (S, ux5 #1)
- [ ] Per-day collapsed "2 done" line replaces Show done: undo in place, progress shown, feedback tags (M, ux5 #2; Planner CompletedItemsFacade)
- [ ] Personal to-dos: link "Add a to-do in Canvas" to the Planner; no second store (S, ux5 #4)
- [ ] Mount only when `#dashboard` exists (S). Long titles 2-line clamp (S). Countdown "in 3 h" within 24 h (S)
- [ ] Tidy: one `when()` branch, one cache `save()`, ponytail note on the localStorage migration (S, review5 #5). `.gitattributes` LF (S)
- [ ] Toolbar badge: counts only, no titles leave the tab (M). Harden normalize: `sub_assignment`, wiki `todo_date` (M). Keyboard j/k, x, Enter (S). Runway days clickable (M)

## Later
- [ ] Toolbar popup (M); per-item effort "about N hours this week" (M); custom Canvas domains (M); course nicknames; hide/snooze locally; `.ics` export; icons + store listing (S each); Gradescope (L, research first)

## Shipped
- [x] Iter 4: stays on this origin and login: same-origin links only, hex colors, paging stays home, cache per tab and wiped on 401
- [x] Iter 3: mark done you can trust: one save per item, tick survives refresh, focus by id to the next title link; no scroll jump
- [x] Iter 2: dates you can trust: DST-safe groups and runway, `all_day_date`, "next 7 days" matches the list, bad dates to "No due date"
- [x] Iter 1: announcements and calendar events never Overdue or counted as due; all-day events show "All day"
- [x] Miami direction: palette, red band, "data stays in this tab" line
- [x] Iter 0: grouped list, 14-day runway, highlighter, course filter, show done, mark done syncs, cached paint, light + dark
