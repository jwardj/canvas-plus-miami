# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state, data leaving origin, another user's data) go first.

## Next
- [ ] Signed out means gone: cache key per Canvas user id (none found = no cached paint); a 401 on save takes the refresh() 401 path; re-check url origin + hex color when reading cache (S, review5 #1-#3, review6 #4)
- [ ] Open tab stays fresh: tick refreshes when visible and stale; select guard only for 15 s after a pick, not while focused; pure `tickAction(state, t, hidden, pickAt)` + test (S, review6 #1 #2)
- [ ] Done state matches Canvas: graded counts as done only if `!missing` (0 grade must not hide missing work; verify first); "Redo" tag, "Late" as bad; completed peer review done; on-paper past due not Overdue unless `missing` (S, ux6 #1, qa5 #2 #4, ux5 #3)
- [ ] Events last until `end_at` (exam 10-12 stays till 12; multi-day all-day); all-day with no `all_day_date` uses UTC date parts; planner-note `/api/` url null (S, qa6 #4 #5, qa5 #3 #5)
- [ ] Tick doesn't wreck the page: skip innerHTML when unchanged, skip while `:active`; one live region made in mount() for "Updated", "Marked X done", errors; drop role=alert; clear save error on next save (S, review6 #3 #5, a11y6 #2, a11y #1)
- [ ] Stale or whitespace course filter hides everything: reset to All; option `value` attr (S, qa #1)
- [ ] No empty state until the first load succeeds; copy "Nothing open in your courses." (S, qa #2, ui5 #5)
- [ ] Odd API shapes: `Array.isArray(r.data)`; `{errors}` body; null entry; HTML login page reads as signed out (S, qa #3, qa6)
- [ ] Wrong labels/numbers: `shortCode` `\d{3,4}`, 2 dp, "1 point", blank-title fallback (S, qa #5)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf` (S, review5 #4). PUT 404 retries once as POST; fold `saved` into `saving` (S)
- [ ] **Big red button** (Josh's ask, 6 runs waiting): solid red `<a class="go">Open <next title></a>` under the summary; hidden when no next or no url (S, ui6 #1)
- [ ] Follow Canvas, not the OS: theme from Canvas body luminance; `color-scheme` on `:host` and dark rules (white checkboxes in dark); 1px `--rule` edge, radius 6px; `.error` no tint; `header select { max-width: 14em }` (S, ui6 #2 #4 #5)
- [ ] Shorter list, runway agrees: "Rest of this week" group (days 3-7); days 8-14 dashed-edge bars; delete `.wknd .stack` (no weekend holes) (S, ui6 #3 #4, ux6 #4)
- [ ] Next-up not color-only: sr ", next up"; forced-colors `Mark`/`MarkText` (S, a11y5 #2)
- [ ] Runway a11y: forced-colors bars + today outline; dark today ring `--bad` (2.87:1 now), 1px bar edge; `.stack` aria-hidden (S, a11y6 #3)
- [ ] Headers read "Sunday, Dec 13, 1 item"; checkbox name "Done: title, course"; reduced motion `*, ::before, ::after`; summary `data-act` so header focus survives tick; with Show done on, focus falls back to `key.near` (S, a11y6 #1 #4 #5)
- [ ] Overdue never drops off: merge `/users/self/missing_submissions`, dedupe (M, ux6 #2; TfC loadMissingAssignments.ts). Summary: drop "worth N points"; "2 overdue, 1 missing" (S, ui6 #5)
- [ ] Undo in place: ticked row stays struck through until next load; later a per-day "2 done" line replaces Show done (S then M, ux6 #3, ux5 #2)
- [ ] Feedback and Replies tags from `new_activity`, `has_feedback`, `unread_count` (S, ux5 #1). Personal to-dos: link "Add a to-do in Canvas" to the Planner; no second store (S, ux5 #4)
- [ ] Mount only when `#dashboard` exists (S). Long titles 2-line clamp (S). Countdown "in 3 h" within 24 h (S). Points in meta line under 640px (S, ux6 #5)
- [ ] Tidy: one `when()` branch, one cache `save()`, ponytail note on the localStorage migration (S, review5 #5). `.gitattributes` LF (S)
- [ ] Toolbar badge: counts only (M). Harden normalize: `sub_assignment`, wiki `todo_date` (M). Keyboard j/k, x, Enter (S). Runway days clickable (M)

## Later
- [ ] Toolbar popup (M); per-item effort "about N hours this week" (M); custom Canvas domains (M); course nicknames; hide/snooze locally; `.ics` export; icons + store listing (S each); Gradescope (L, research first)

## Shipped
- [x] Iter 6: next-up skips past-due work; course labels survive null or missing courses
- [x] Iter 5: keeps up with the clock: re-render each minute; on tab visible, refresh if last load > 30 min, else re-render
- [x] Iter 4: stays on this origin and login: same-origin links only, hex colors, paging stays home, cache per tab and wiped on 401
- [x] Iter 3: mark done you can trust: one save per item, tick survives refresh, focus by id to the next title link; no scroll jump
- [x] Iter 2: dates you can trust: DST-safe groups and runway, `all_day_date`, "next 7 days" matches the list, bad dates to "No due date"
- [x] Iter 1: announcements and calendar events never Overdue or counted as due; all-day events show "All day"
- [x] Iter 0 + Miami: grouped list, 14-day runway, highlighter, course filter, show done, mark done syncs, cached paint, light + dark; palette, red band
