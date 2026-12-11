# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state) go first.

## Next
- [ ] Stale or whitespace course filter hides everything: reset to All when not a current course; option `value` attr (S, qa #1)
- [ ] Failed first load says only the error, never "You're clear"; null colors response doesn't break the load (S, qa)
- [ ] Mark done: disable checkbox while saving; re-find item by id after await; no refresh mid-write (S, review #2)
- [ ] Old missing work: merge `/users/self/missing_submissions` into Overdue, dedupe by id (M, ux #1; TfC "Unfinished")
- [ ] `nextUp` = first open item due >= now; "Next up" sr text (S, a11y #3)
- [ ] **Big red button**: one Miami Red button "Open <next-up title>" (S, Josh's ask); replaces the points total in the headline with the next deadline (ux #3)
- [ ] Cache in sessionStorage or keyed by user; cleared on 401 (S, review #3)
- [ ] Sanitize Canvas `url` (/^https?:/ same origin) and `color` (hex only) in normalize (S, review #4)
- [ ] One live region made once in mount(); announces "Marked X done"; Undo ~5 s in place (S, a11y #1)
- [ ] Focus survives every re-render, matched by data-act/data-id (S, a11y #2)
- [ ] Progress: shade done part of runway bars; "3 of 8 done" in headline (S/M, ux #2; TfC progress rings)
- [ ] Merge days 3-7 into "This week"; Later header shows date range + soonest item (M, ui #1, ux #5)
- [ ] Dark contrast: today ring #f4a0aa, 1px edge on bars; runway sr text per day, aria-hidden bars (S/M, a11y #4-5)
- [ ] Panel edge: 1px rule border, 6px radius; drop .error/.stack tints; weekend tiles kept; divider before day 8 (S, ui #2-4)
- [ ] Narrow: controls full width, `text-wrap: balance` on summary (S, ui #5)
- [ ] Miami pass part 2: every surface on palette and AA in both themes (S)
- [ ] Harden normalize: `sub_assignment`, wiki `todo_date`, ungraded discussions; round points to 2 dp (M)
- [ ] Personal to-dos in chrome.storage.sync (M, ux #4; TfC custom tasks, Planner "Add To Do")
- [ ] Empty copy "Nothing open in your courses."; reduced motion covers `::before` (S)
- [ ] .gitattributes LF + renormalize, separate commit (S, review #5)
- [ ] Keyboard: j/k, x, Enter, with a visible hint (S)

## Later
- [ ] Toolbar popup with the same list on any page (M)
- [ ] Per-item effort feeding "about N hours this week" (M)
- [ ] Course nicknames; hide/snooze locally; `.ics` export (S each)
- [ ] Extension icons + store listing; custom Canvas domains (S, M)
- [ ] Gradescope items (L, research first)

## Shipped
- [x] Iter 2: dates you can trust: DST-safe day groups and runway, all-day events use `all_day_date`, "next 7 days" matches the list, bad dates go to "No due date" (qa #2-5, review #1)
- [x] Iter 1: announcements and calendar events never show as Overdue; events never count as due work; all-day events show "All day"
- [x] Miami direction: palette, red band, "data stays in this tab" line
- [x] Iter 0: grouped list, 14-day runway, highlighter, course filter, show done, mark done syncs to Canvas, cached paint, light + dark
