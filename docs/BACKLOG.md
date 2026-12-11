# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state) go first.

## Next
- [ ] Stale or whitespace course filter hides everything: reset to All when not a current course; option `value` attr (S, review #1)
- [ ] Wrong course labels: `shortCode` regex `\d{3,4}`; run `context_name` through `shortCode` too (S, qa #3)
- [ ] Failed first load says only the error, never "You're clear"; `r.data?.custom_colors || {}` so empty colors don't break the load (S, review #5)
- [ ] Same origin only: `url` same-origin or null, `color` hex only, pagination stops at an off-origin Link `next`; one test each (S, review #3, #5)
- [ ] Cache in sessionStorage, removed on 401 (S, review #4)
- [ ] **Big red button** "Open <next-up title>"; `nextUp` = first open item due >= now; sr "Next up:"; checkbox name "Done: title, course" (S, ui #1, a11y #4)
- [ ] Done rows stay struck through in place until next load (Undo = click again); one live region made in mount() for updates, errors, "Marked X done"; drop role=alert (S, ux #3, a11y #2)
- [ ] Runway trust: clip `.stack`, bars shrink; timed events as red-outline marker; same tile on every day; bar height labeled or uniform (S/M, qa #2, ux #1, ui #2)
- [ ] Runway a11y: dark today ring #f4a0aa, 1px inset edge on bars; sr "N due" per day, stack aria-hidden (S, a11y #3, #5)
- [ ] Round points to 2 dp in normalize and summary (S, qa #4)
- [ ] Long titles: `title` attr, 2-line clamp instead of ellipsis (S, qa #5)
- [ ] Countdown for items due within 24 h: "5:00 PM, in 3 h" (S, ux #2; Better Canvas dueSoon)
- [ ] Old missing work: merge `/users/self/missing_submissions` into Overdue, dedupe by id (M; TfC "Unfinished")
- [ ] Highlighter: same band in dark, black text, no pill (ui #3). Group headers: Today/Tomorrow 14px ink; count only when >= 2 (always on collapsed groups); tighter padding (S, ui #4)
- [ ] Runway days clickable to their group; Later header shows soonest item; days 3-7 as "This week" (M, ux #1, ui)
- [ ] Header: controls flush-left when wrapped, "Updated" in subtitle, 4px radius; Miami pass part 2, AA on every surface (S, ui #5)
- [ ] Progress: shade done part of runway bars; "3 of 8 done" in headline (S/M; TfC progress rings)
- [ ] Toolbar badge: overdue + due-in-24-h counts only, `chrome.action.setBadgeText`, no titles leave the tab (M, ux #4; Better Canvas reminders)
- [ ] Harden normalize: `sub_assignment`, wiki `todo_date`, ungraded discussions (M)
- [ ] Personal to-dos in chrome.storage.sync (M; TfC custom tasks, Planner "Add To Do")
- [ ] Empty copy "Nothing open in your courses."; reduced motion covers `*, ::before, ::after` (S, a11y #5)
- [ ] Focus on a group header survives a refresh (`details[data-key]`); hover rules skip `[aria-disabled]` buttons (S, iter 3 verify)
- [ ] .gitattributes LF + renormalize, separate commit (S). Keyboard: j/k, x, Enter, with a visible hint (S)

## Later
- [ ] Toolbar popup with the full list (M); per-item effort for "about N hours this week" (M)
- [ ] Course nicknames; hide/snooze locally; `.ics` export; icons + store listing (S each); custom Canvas domains (M); Gradescope (L, research first)

## Shipped
- [x] Iter 3: mark done you can trust: one save per item, a tick survives a refresh, focus goes by id to the next title link, never another checkbox; no scroll jump
- [x] Iter 2: dates you can trust: DST-safe day groups and runway, all-day events use `all_day_date`, "next 7 days" matches the list, bad dates go to "No due date"
- [x] Iter 1: announcements and calendar events never show as Overdue; events never count as due work; all-day events show "All day"
- [x] Miami direction: palette, red band, "data stays in this tab" line
- [x] Iter 0: grouped list, 14-day runway, highlighter, course filter, show done, mark done syncs to Canvas, cached paint, light + dark
