# Docket design rules

Docket should feel like **Miami**: it uses Miami University's own brand colors (source: [miamioh.edu/brand/style](https://miamioh.edu/brand/style/)) and sits calmly on top of a busy Canvas page. The reference point Josh liked is *One Stop Planner (Unofficial)*, a Miami student's Chrome extension. It has a Miami Red header band with white text, a plain "unofficial, your data stays on this device" line, white panels, red primary buttons with outlined secondary ones, and nothing that reads as AI slop. His one ask for it was **a big red button for the main action**.

**Spend boldness in one place.** The red band says "Miami". Corn Yellow marks the next thing to do. Everything else stays quiet.

## Miami palette (official hexes; source of truth in code: `src/docket.css`)

| Brand name | Hex | Docket token | Use |
|---|---|---|---|
| Miami Red | #C41230 | `--red` | Header band, the one primary button, today marker |
| White | #FFFFFF | | Text and controls on the red band |
| Warm White (web only) | #FAF9F7 | `--bg` | Panel |
| Black | #000000 | `--ink` | Text only |
| Medium Gray | #666666 | `--ink-2` | Secondary text |
| Medium Tan | #CCC9B8 | `--rule` | Dividers, control borders |
| Corn Yellow | #FDE778 | `--mark` | Next-up highlighter **only** (tertiary: "for emphasis, sparingly") |
| Accent Red | #AD102A | `--bad` | Overdue, missing, errors |
| Slate Blue | #3E5468 | `--focus` | Focus ring |
| Light Tan / Dark Tan | #EDECE2 / #70685C | | Available for quiet fills or the dark theme |

Miami's rules, followed here:
- Red and white dominate.
- Never use secondary colors as if they were primary.
- No tints or shades of brand colors.
- Every text/background pair must pass WCAG 2.1 AA. Use Miami's accessible-pairs table; for example, Black on Corn Yellow passes, but white on Corn Yellow does not.

Dark theme has no brand spec. It's a warm dark (#1C1A17) with Warm White text and Medium Tan secondary text. The red band stays as is, and a lighter red (#F4A0AA) is used for overdue text so it stays legible.

**Trademark line:** no Miami logos, beveled M, RedHawk marks, mottos, or "Miami University" wordmark, and keep the word *Unofficial* visible. Docket should feel like Miami without pretending to be an official Miami product.

Course colors come from the student's own Canvas choices, and appear only as thin rules and runway bars.

**Type:** Miami's web fonts (Gotham, Proxima Nova) are licensed, so Docket uses the system stack (Segoe UI Variable on Windows), the same as One Stop Planner. Tabular numerals for times and points. The summary sentence is the largest text, and sentence case is used everywhere: no all-caps labels, even though Miami print uses them.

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
