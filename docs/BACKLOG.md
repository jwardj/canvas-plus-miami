# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state, data leaving origin, another user's data) go first.

## Next
- [ ] Signed out means gone: cache key per Canvas user id (none = no cached paint); 401 on save takes the refresh() 401 path; re-check url origin + hex color when reading cache (S, review5 #1-#3, review6 #4, review7 #1 #2)
- [ ] Tick doesn't wreck the page: "Updated N min ago" in its own text node; skip body innerHTML when unchanged (drops select guard and `:active`); refresh when visible and stale; one live region from mount(); summary `data-act` keeps header focus; drop role=alert; clear save error on next save (S, review7 #3 merges review6 #1-#3 #5, a11y7 #1)
- [ ] Done state matches Canvas: graded counts done only if `!missing` (verify first); "Redo", "Late" as bad; completed peer review done; on-paper past due not Overdue unless `missing` (S, ux6 #1, qa5 #2 #4, ux5 #3)
- [ ] Graded discussions: points and due from `plannable.assignment` when top-level is null (verify on live Canvas) (S, qa7 #2)
- [ ] Events last until `end_at`; all-day with no `all_day_date` uses UTC date parts; planner-note `/api/` url null (S, qa6 #4 #5, qa5 #3 #5)
- [ ] Collapsed groups keyed by local date, not "today"/"d2", so midnight doesn't open/close the wrong day (S, qa7 #3)
- [ ] Course filter: sessionStorage; options built from shown items; stale/whitespace value resets to All; `value` attr (S, qa #1, qa7 #4, review7 #4)
- [ ] Odd API shapes: drop entries missing plannable_type/id (no `undefined:undefined`); `Array.isArray(r.data)`; `{errors}` body; HTML login page = signed out (S, qa #3, qa6, qa7 #5)
- [ ] No empty state until the first load succeeds; copy "Nothing open in your courses." (S, qa #2, ui5 #5)
- [ ] Wrong labels/numbers: `shortCode` `\d{3,4}`, 2 dp, "1 point", blank-title fallback (S, qa #5)
- [ ] Test the one write: stubbed-fetch test for `setDoneCanvas`/`csrf`; integer-check cached `overrideId`; readable 422 (missing csrf); PUT 404 retries once as POST (S, review5 #4, review7 #5)
- [ ] Say how close or late: overdue "2 days late", within 24 h "in 3 h", absolute date in `title` (S, ux7 #1; Better Canvas formatTodoDate)
- [ ] Follow Canvas, not the OS: theme from Canvas body luminance; `color-scheme` on `:host` + dark rules; 1px `--rule` edge, radius 6px; `.error` no tint; `header select{max-width:14em}`; then `.g-overdue summary` to `--ink-2` (S, ui6 #2 #4 #5, ui7 #2 + note)
- [ ] Shorter list: "Rest of this week" group (days 3-7); tighter rows (`summary` 8px/2px, `.row` 5px); `.docket{max-width:760px}`; days 8-14 dashed; delete `.wknd .stack`; narrow: `.sum{text-wrap:balance}`, controls full-width under 640px, points in meta line (S, ui7 #3-#5, ux7 #4, ux6 #4 #5)
- [ ] Runway days are links that open and scroll to their group (S, ux7 #3)
- [ ] Calendar events as a muted line, no checkbox (S, ux7 #5; Better Canvas To Do excludes events)
- [ ] Screen reader: headers are h3, "Sunday, Dec 13, 1 item"; checkbox name fixed "Done: title, course"; sr ", next up" + forced-colors `Mark`; reduced motion `*, ::before, ::after` and 0 ms hide delay (S, a11y7 #2 #4 #5)
- [ ] Runway a11y: forced-colors bars + today outline; dark today ring `--bad` (2.87:1), 1px bar edge (fallback bars 2.73-3.07:1); `.stack` aria-hidden (S, a11y7 #3)
- [ ] Overdue never drops off: merge `/users/self/missing_submissions`, dedupe (M, ux6 #2; TfC). Summary "2 overdue, 1 missing", drop "worth N points" (S)
- [ ] Undo in place: ticked row stays struck through until next load; later per-day "2 done" replaces Show done (S then M, ux6 #3, ux5 #2)
- [ ] Feedback/Replies tags from `new_activity`, `has_feedback`, `unread_count` (S). "Add a to-do in Canvas" links the Planner (S, ux5 #1 #4)
- [ ] Mount only when `#dashboard` exists (S). Long titles 2-line clamp (S). Tidy: one `when()` branch, one cache `save()`, `.gitattributes` LF (S). Toolbar badge: counts only (M). Harden normalize: `sub_assignment`, wiki `todo_date` (M). Keyboard j/k, x, Enter (S)

## Later
- [ ] Toolbar popup (M); per-item effort (M); custom Canvas domains (M); course nicknames; hide/snooze; `.ics` export; icons + store listing (S each); Gradescope (L, research first)

## Shipped
- [x] Iter 7: due 00:00 counts as the day before ("Midnight"); big red "Open <next title>" button under the summary
- [x] Iter 6: next-up skips past-due work; course labels survive null or missing courses
- [x] Iter 5: keeps up with the clock: re-render each minute; on tab visible, refresh if last load > 30 min, else re-render
- [x] Iter 4: stays on this origin and login: same-origin links only, hex colors, paging stays home, cache per tab and wiped on 401
- [x] Iter 3: mark done you can trust: one save per item, tick survives refresh, focus by id to the next title link; no scroll jump
- [x] Iter 2: dates you can trust: DST-safe groups and runway, `all_day_date`, "next 7 days" matches the list, bad dates to "No due date"
- [x] Iter 1 and earlier: announcements/events never Overdue; Miami palette; grouped list, runway, highlighter, filter, show done, mark done syncs
