# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state, data leaving origin, another user's data) go first.

## Next
- [ ] Stale or whitespace course filter hides everything: reset to All when not a current course; option `value` attr (S, qa #1)
- [ ] No "You're clear" / "Nothing due" until the first load succeeds: show only the loading line or the error (S, qa #2)
- [ ] Odd API shapes: `Array.isArray(r.data)` in getAll; `{errors}` body is not an item; HTML login page gives "Signed out of Canvas", not a JSON error (S, qa #3)
- [ ] Wrong labels/numbers: `shortCode` `\d{3,4}`, `context_name` through it; unknown course_id not "Personal"; points 2 dp; "1 point", no "worth 0 points"; blank title gets fallback text (S, qa #5)
- [ ] One live region made in mount() for "Updated", "Marked X done", errors; drop role=alert (S, a11y #1)
- [ ] Mark done: on PUT 404 (deleted override) retry once as POST (S, review #6). No new state; fold `saved` into `saving` (S, review #7)
- [ ] Lookback 28 days to match Canvas To Do, one test (S, ux #2). Later: merge `/users/self/missing_submissions` into Overdue, dedupe (M)
- [ ] Next week visible: runway and list cover the same days; open "Later" or label it "Next week (Dec 18-24)" when it holds days 8-14; weekend tiles filled (S, ux #1, ui #3)
- [ ] **Big red button**: Refresh as the one solid white-on-red primary, or "Open <next-up>"; `nextUp` = first open item due >= now (S, ui #1)
- [ ] Shorter list: tighter summary/row padding, day groups after Tomorrow collapsed (S, ui #2)
- [ ] Runway a11y + trust: dark today ring inset `--bad`, 1px edge on dark bars, `.stack` aria-hidden, sr "N due"; clip `.stack`, uniform bar meaning (S/M, a11y #2, qa)
- [ ] Dark mode: `color-scheme` on `:host` and dark blocks; `.error` no tint; radius 4px; `.sum` balance, controls flush-left when wrapped (S, ui #4 #5)
- [ ] Checkbox name "Done: title, course" (stable); group-header focus survives refresh via `details[data-key] > summary`; reduced motion `*, ::before, ::after` (S, a11y #3 #4 #5)
- [ ] "Missing" explained: "Overdue 2 · 1 missing" or sr text (S, ux #4). Points on the meta line below 640px (S, ux #3)
- [ ] Mount only when `#dashboard` exists (non-Canvas *.instructure.com) (S, review #4)
- [ ] Long titles: `title` attr, 2-line clamp (S). Countdown "5:00 PM, in 3 h" within 24 h (S)
- [ ] Done rows stay struck through in place until next load, click again to undo (S)
- [ ] Progress: shade done part of runway bars; "3 of 8 done" (S/M; TfC rings)
- [ ] Toolbar badge: overdue + due-in-24-h counts, no titles leave the tab (M)
- [ ] Harden normalize: `sub_assignment`, wiki `todo_date`, ungraded discussions (M)
- [ ] Personal to-dos in chrome.storage.sync (M). Collapsed "New feedback (N)" group, links only (M, ux #5)
- [ ] .gitattributes LF + renormalize (S). Keyboard j/k, x, Enter with a hint (S). Runway days clickable (M)

## Later
- [ ] Toolbar popup (M); per-item effort for "about N hours this week" (M); custom Canvas domains (M)
- [ ] Course nicknames; hide/snooze locally; `.ics` export; icons + store listing (S each); Gradescope (L, research first)

## Shipped
- [x] Iter 4: stays on this origin and login: same-origin links only, hex colors, paging stays home, cache per tab and wiped on sign-out
- [x] Iter 3: mark done you can trust: one save per item, tick survives refresh, focus by id to the next title link; no scroll jump
- [x] Iter 2: dates you can trust: DST-safe groups and runway, `all_day_date`, "next 7 days" matches the list, bad dates to "No due date"
- [x] Iter 1: announcements and calendar events never Overdue or counted as due; all-day events show "All day"
- [x] Miami direction: palette, red band, "data stays in this tab" line
- [x] Iter 0: grouped list, 14-day runway, highlighter, course filter, show done, mark done syncs, cached paint, light + dark
