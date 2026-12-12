# Docket design rules

Docket should feel like **Miami's own websites** (miamioh.edu, events.miamioh.edu): Miami's brand colors (source: [miamioh.edu/brand/style](https://miamioh.edu/brand/style/)), Georgia headlines over a plain sans, square corners, white panels with Light Tan bands, and solid red buttons. It sits calmly on top of a busy Canvas page. Josh, Dec 11: "everything needs to look a lot cleaner and like Miami's websites."

What miamioh.edu actually does (read from its CSS and screenshots, Dec 11): `--font-serif: Georgia`, `--font-sans: proxima-nova, Arial`; border-radius 0 almost everywhere; a Miami Red header band with a darker utility strip; section bands in Light Tan #EDECE2; solid red buttons with a 2px red outline offset down and right; event titles in Miami Red bold sans on the events calendar; selected tabs underlined or solid red. The reference point Josh liked is *One Stop Planner (Unofficial)*, a Miami student's Chrome extension. It has a Miami Red header band with white text, a plain "unofficial, your data stays on this device" line, white panels, red primary buttons with outlined secondary ones, and nothing that reads as AI slop. His one ask for it was **a big red button for the main action**.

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
| Light Tan | #EDECE2 | `--band` | The campus band, runway wells (as Miami's section bands) |
| Corn Yellow | #FDE778 | `--mark` | Next-up highlighter **only** (tertiary: "for emphasis, sparingly") |
| Accent Red | #AD102A | `--bad` | Overdue, missing, errors |
| Slate Blue | #3E5468 | `--focus` | Focus ring |
| Dark Tan | #70685C | | Available for the dark theme |

Miami's rules, followed here:
- Red and white dominate.
- Never use secondary colors as if they were primary.
- No tints or shades of brand colors.
- Every text/background pair must pass WCAG 2.1 AA. Use Miami's accessible-pairs table; for example, Black on Corn Yellow passes, but white on Corn Yellow does not.

Dark theme has no brand spec. It's a warm dark (#1C1A17) with Warm White text and Medium Tan secondary text. The red band stays as is, and a lighter red (#F4A0AA) is used for overdue text so it stays legible.

**Trademark line:** no Miami logos, beveled M, RedHawk marks, mottos, or "Miami University" wordmark, and keep the word *Unofficial* visible. Docket should feel like Miami without pretending to be an official Miami product.

Course colors come from the student's own Canvas choices, and appear only as thin rules and runway bars.

**Type:** headlines (the summary sentence, "On campus this week", the Docket name) in **Georgia**, which is miamioh.edu's own serif. Body in Miami's web sans stack: `proxima-nova` if installed, else **Lato** (Canvas already loads it, and it's close), then Segoe UI and Arial. Tabular numerals for times and points. The summary sentence is the largest text. Sentence case everywhere: no all-caps labels, even though Miami's site uses some.

**Shape:** square corners on everything (Miami uses radius 0). The big red button carries Miami's offset outline; nothing else does. Selected filters and day tabs are solid Miami Red with white text. Event titles are Miami Red bold, as on events.miamioh.edu (Warm White in dark theme).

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
