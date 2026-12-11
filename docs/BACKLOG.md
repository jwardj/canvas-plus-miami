# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size.

## Next
- [ ] Old missing work: also read `/api/v1/users/self/missing_submissions` so missing items older than 3 weeks stay visible (M)
- [ ] Harden `normalize` for real data shapes: `sub_assignment`, all-day events, wiki pages with `todo_date`, ungraded discussions, announcements, items with no course (M)
- [ ] Relative timing: "2 days late" on overdue items, "in 6 h" for today (S)
- [ ] Keyboard: j/k to move between rows, x to toggle done, Enter to open; add a visible shortcut hint (S)
- [ ] Clicking a runway day scrolls the list to that day and highlights it (S)
- [ ] Toolbar button + popup with the same list on any page, not just the dashboard (M)

## Later
- [ ] Per-item effort (S/M/L, saved locally) feeding "about N hours of work this week" (M)
- [ ] Course nicknames from `/api/v1/users/self/course_nicknames` (S)
- [ ] Hide or snooze an item locally (S)
- [ ] Export open items as `.ics` (S)
- [ ] Extension icons + store listing copy (S)
- [ ] Custom Canvas domains via optional host permissions (M)
- [ ] Gradescope items (L, research first)

## Shipped
- [x] Iteration 0: one list grouped by overdue / today / tomorrow / weekday / later; 14-day runway; highlighter on next-up; course filter; show done; mark done syncs to Canvas; cached instant paint; light + dark
