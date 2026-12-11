# Docket: vision

**Who:** a college student with 4 to 6 courses who opens Canvas on a laptop between classes. Heavy weeks (labs, problem sets, finals) are the normal case, not the edge case.

**The job:** in under 3 seconds, answer three questions: *Is anything overdue? What do I do next? How bad are the next two weeks?* Then let them act: open it, or mark it done.

**Why Canvas isn't enough:** the To Do sidebar is short and mixes in noise. The Planner is day-by-day and makes you scroll to see the week. Neither shows how heavy each day is. Overdue work drops off quickly.

## Scorecard

Owned by product-manager, with evidence from ux-researcher. Use ✓, ~ or ✗, and add a footnote with the source for every competitor claim. Never guess.

| Criterion | Canvas To Do | Canvas Planner | Tasks for Canvas | Better Canvas | Docket |
|---|---|---|---|---|---|
| Every course in one list, overdue included | ~ | ~ | ? | ? | ✓ (3-week lookback) |
| "What's next" answerable at a glance | ✗ | ~ | ? | ? | ✓ highlighter |
| Two-week workload at a glance | ✗ | ✗ | ? | ? | ✓ runway |
| Mark done syncs back to Canvas | ✓ | ✓ | ? | ? | ✓ planner overrides |
| Instant paint (cached) | ✗ | ✗ | ? | ? | ✓ |
| Fully usable by keyboard | ? | ? | ? | ? | ~ |
| WCAG AA contrast, screen-reader labels | ? | ? | ? | ? | ~ |
| Dark mode | ✗ | ✗ | ? | ✓ | ✓ |
| Filter by course | ✗ | ✗ | ? | ? | ✓ |
| Zero setup (no token, no account) | ✓ | ✓ | ✓ | ✓ | ✓ |

## Non-goals

Grade or GPA calculators, themes, social features, and AI summaries. Others do these. They don't help someone decide what to do next.

## Lines we don't cross

- Student data never leaves the Canvas page: no servers, no analytics, no third-party requests.
- The only thing Docket writes to Canvas is the planner "mark done" override.
