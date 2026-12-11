# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. Trust bugs (wrong date, missing item, wrong done state) go first.

## Next
- [ ] **Big red button** (Josh's own ask, from his One Stop Planner feedback): one Miami Red primary button that opens the next-up item, labeled with what it opens (e.g. "Open Homework 11"). It's the only filled red button in the UI. (S)
- [ ] Miami pass, part 2: check that every remaining surface (runway, tags, empty/error/loading states, focus) uses only the Miami palette in docs/DESIGN.md and passes AA in both themes (S)
- [ ] Failed first load says only the error, never "You're clear" (S, qa #3)
- [ ] `nextUp` highlights the first open item due >= now, not overdue work; add "Next up" sr text (S, ux #1, a11y #3)
- [ ] Mark done: disable the checkbox while the write is pending; no refresh mid-write (S, review #2)
- [ ] Old missing work: merge `/api/v1/users/self/missing_submissions` into Overdue, dedupe by id (M, ux #4)
- [ ] DST-safe day buckets: Math.round + calendar-date columns; pinned-TZ test (S, qa #2, review #1)
- [ ] Mark done keeps the row in place with "Undo" ~5 s; persistent aria-live announces it (S, ux #2, a11y #2)
- [ ] Focus survives every re-render (refresh, course select, Show done) (S, a11y #1)
- [ ] Relative timing: "2 days late" (ink-2, not red), "in 6 h"; clock time in title (S, ux #5, ui #2)
- [ ] Runway days are buttons that open/scroll to their group; weekends keep a lighter track; scale over shown days only (S, ux #3, ui #3)
- [ ] Sanitize Canvas `color` (hex only) and `url` (same origin) in normalize (S, review #3)
- [ ] Cache keyed by user; cleared on 401 (S/M, review #4)
- [ ] Harden `normalize` for the rest: `sub_assignment`, wiki `todo_date`, ungraded discussions (M)
- [ ] Merge day 2-6 groups into "This week"; counts only where useful (M, ui #1)
- [ ] Contrast: dark runway bars >= 3:1, control borders in ink-2; sr text per runway day (S, a11y #4)
- [ ] Checkbox label = title only; reduced motion covers `::before` (S, a11y #5)
- [ ] Course filter keyed by courseId (S, review #5)
- [ ] Narrow layout: controls full width, points in meta, short past dates (S, ui #4)
- [ ] Round points to 2 decimals; tolerate null colors response (S, qa #4-5)
- [ ] Empty state copy: "Nothing open in your courses." (S, ui)
- [ ] Keyboard: j/k, x, Enter, with a visible hint (S)

## Later
- [ ] Toolbar button + popup with the same list on any page (M)
- [ ] Fit the Canvas dashboard: 4px radius, 1px border, no max-width (S, ui #5)
- [ ] Personal to-dos, local-only (M; Planner has "Add To Do")
- [ ] Per-item effort feeding "about N hours this week" (M)
- [ ] Course nicknames; hide/snooze locally; `.ics` export (S each)
- [ ] Extension icons + store listing; custom Canvas domains (S, M)
- [ ] Gradescope items (L, research first)

## Shipped
- [x] Iter 1: announcements and calendar events never show as Overdue; events never count as due work; all-day events show "All day" (qa #1)
- [x] Iteration 0: grouped list, 14-day runway, highlighter, course filter, show done, mark done syncs to Canvas, cached paint, light + dark
