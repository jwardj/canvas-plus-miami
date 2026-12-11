# Docket design rules

Docket lives inside Canvas, so it should read as a calm, precise tool sitting on top of a busy page. **Spend boldness in one place:** the yellow highlighter on the next thing to do. Everything else stays quiet.

## Tokens (source of truth: `src/docket.css`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | #f3f5f7 | #18212b | panel |
| `--ink` | #14212e | #e6ecf1 | text |
| `--ink-2` | #566472 | #9aa8b5 | secondary text |
| `--rule` | #dce1e6 | #2b3743 | dividers, control borders |
| `--mark` | #ffe45c | #5f5418 | highlighter, next-up only |
| `--bad` | #b3261e | #ff8a80 | overdue, missing, errors |

Course colors come from the student's own Canvas color choices, and appear only as thin rules and runway bars.

**Type:** the system stack (Segoe UI Variable on Windows). Tabular numerals for times and points. The summary sentence is the largest text, and sentence case is used everywhere.

## Banned (these are the slop tells; reviewers score against this list)

- Decorative gradients, glassmorphism, glows, purple-to-blue anything
- Rows turned into identical rounded cards with matching soft shadows, or cards nested in cards
- Hover-lift or scale on every row; fade-in or slide-up entrance animations
- ALL-CAPS tracked labels, eyebrow text above headings, `A · B · C` meta strings, `→` appended to buttons
- Emoji as icons; icon-only buttons without labels
- Monospace for data labels; cream + serif + terracotta; near-black + acid green
- Marketing copy ("Stay on top of your tasks!"), exclamation marks, vague errors ("Something went wrong")
- Numbers without meaning, like big stat tiles that don't change any decision

## Floor (non-negotiable)

- WCAG 2.2 AA contrast for all text, in both themes
- Visible focus on every control, everything reachable by keyboard, logical tab order
- Respects `prefers-reduced-motion`; motion only answers a user action
- Works at 500px wide and inside Canvas's layout without horizontal scroll
- Every Canvas-provided string is escaped

## Copy voice

Plain verbs, specific numbers, no filler. Errors say what happened and what to do next ("Canvas signed you out. Reload the page and sign in to update this list."). An empty state is a fact, not a celebration.
