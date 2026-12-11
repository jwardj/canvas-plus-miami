# Iteration log

Newest at the bottom. One entry per run, written by the orchestrator.

## Iteration 0: foundation (2026-12-11, set up interactively)
- Why: starting point for the weekend agent team.
- Shipped: MV3 extension that injects Docket into the Canvas dashboard; same-origin Canvas API (planner items, courses, colors); planner-override sync for mark done; dev page with fixtures; 6 node tests; headless screenshot script.
- Checks: tests 6/6. Light, dark and narrow screenshots reviewed by hand.
- Screens: docs/screens/iter-00-light.png, iter-00-dark.png
- Next candidates: old missing work; harden normalize for real data shapes.

## Iteration 1: announcements and calendar events never show as Overdue (2026-12-11 11:20)
- Why: qa-expert #1 (trust bug: an announcement, a past lecture and an all-day event all landed in Overdue, "3 overdue."). Picked over the odd-N UX lean because wrong overdue state breaks trust. Verify round: ui-designer and qa-expert both flagged that events counted as "due" in the summary and runway, and that past events sat under Done with a checkbox that did nothing visible.
- Shipped: announcements no longer appear at all; a lecture that already happened is never "overdue" and just drops off; all-day events (like a reading day) show "All day" and stay in their own day until it ends; events show in the list but no longer count toward "N due in the next 7 days", the runway, or next up.
- Checks: tests 7/7 (also 7/7 under TZ=Pacific/Auckland per qa); slop score 2→2; no UI chrome added, a11y unchanged.
- Screens: docs/screens/iter-01-light.png
- Decided without Josh: past calendar events are dropped entirely (not shown under Done); events keep their mark-done checkbox (Canvas planner allows it); role agents ran as general-purpose agents told to read their role file rather than pasting the text; I folded the builder's `open`/`work` helpers into one `work` predicate and restored LF line endings the builder's edit tool had turned into CRLF. Not verified on live Canvas: all-day end-of-day uses the browser's timezone, which can shift a day if it differs from the Canvas profile timezone.
- Next candidates: failed first load shows only the error, never "You're clear" (S); next-up highlights the first item due from now, not overdue work (S).

## Miami direction (set interactively by Josh, 2026-12-11 10:48)
- Why: Josh asked for Docket to feel like Miami, using One Stop Planner (Unofficial) as the reference; he liked that it looked integrated and not like AI slop, and asked for a big red button.
- Shipped: official Miami palette (Miami Red band, Warm White panel, Black text, Medium Tan rules, Accent Red for overdue, Slate Blue focus, Corn Yellow highlighter); "Unofficial student tool. Your Canvas data stays in this tab." in the band; today marked in red on the runway.
- Checks: tests 7/7; light and dark screenshots reviewed.
- Screens: docs/screens/miami-light.png, docs/screens/miami-dark.png
- Next candidates: big red button for next-up; Miami pass part 2 (palette and AA audit of every surface).
