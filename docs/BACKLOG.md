# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One whole item per run (Josh, Dec 12: "sweeping improvements"). A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue. Canvas's 2026 dashboard already shows one list, grades and a People widget (ux30 #1): every feature must add context (which assignment) or a decision (what next).

## Now (in order)
- [ ] **Email your professors and TAs** (L, Josh Dec 12; shaped by ux30 #3). Per active course, same-origin `/api/v1/courses/:id/users?enrollment_type[]=teacher&enrollment_type[]=ta&include[]=email`. No `email`: `@miamioh.edu` addresses from the syllabus (`/api/v1/courses/:id?include[]=syllabus_body`) matched by name, else only "Message in Canvas" (`/conversations?context_id=course_<id>&user_id=<uid>&user_name=<name>`). "Your instructors" block in the right column, collapsed to one line per course so campus stays above the fold; open: professor then TAs, each with Email (`mailto:`), Copy (equal weight; says "Copied"), Message in Canvas. Rows get "Ask" on hover/focus (not a visible link on all rows, no new tab stops per row): pick TA or Professor, default TAs for homework/labs, Professor for exams; subject "ECE 304: Lab 11 report", body has the assignment link. Cached per Canvas user. Docket sends nothing; no new Canvas write.
- [ ] **Finals week, cleaned up** (M/L, ux30 #4 #5 #6). Exam rows say where and until when ("10:00 AM–12:00 PM, Benton 102" from `end_at`/`location_name`); when an exam is today the main button opens the exam, not the next assignment; done rows say "Submitted 9:42 PM" (`submitted_at`); overdue older than 4 weeks and `lock_at`-past "Closed" items fold into one collapsed line ("3 old or closed"), never next-up.
- [ ] **What to study first** (L, ux20 #2, ux30 #2). Not a grade calculator (VISION non-goal): on each final's row and in the headline, "ECE 287 Final: 74% for a B", finals ordered by stakes. Canvas `current_score` from `/api/v1/courses?include[]=total_scores`, never recomputed; target letter switchable; "Can't tell" for dropped-lowest, ungraded work, extra credit; hidden where the course hides totals; if 100% can't reach it, say so kindly. Ride along: exam false positives ("Midterm break", "No exam", sign-ups; qa28 #4).

## Next
- [ ] Date trust (qa30): midnight calendar events show a day early, `dueDay` skips `calendar_event` (#1); a multi-day exam already running drops from the headline, countdown "today" when end > now (#2); campus .ics TZID other than New_York converted or dropped (#3); bad cached `due` = No due date (#6) (S)
- [ ] Odd API shapes: `/courses` `[null]` filtered; HTML login page = signed out, not "Unexpected token"; `{errors}` planner body; drop entries without plannable_type/id (S, qa30 #4 #5, qa24)
- [ ] Focus and scroll survive re-render: save/restore `.campus` scrollTop, scrollIntoView nearest; "Show all N" focuses first new event; fixed "Save X" name + aria-pressed; one persistent `role=status`, no re-announced alerts (S, a11y30 #1 #2 #5, a11y28 #1 #2 #3, review28 #3)
- [ ] Campus column tidy: side thumbnail grid 64px 1fr 112px (cap 140px), no club tile (delete `.ph.tile`), campus h3 19px; day tabs one strip, kind chips as text; dark `--band #2b2824`; chip borders `--ink-2`; skip link to campus; photos don't reload each render; saved copy keeps photo (M, ui30 #1-#5, a11y30 #3 #4 #6, review30 #1-#3)
- [ ] Code tidy: drop `*.campusgroups.com` (verify .ics); full Miami dates list from load() + notDates against all; one cache-write helper; fromCache/fromSaved overlap; `progress()` shadows `work`; failed-mount timers (S, review30 #4-#6, review28 #6, review20)
- [ ] Progress counts agree: one rule for "8 due" and "1 of 8 done"; work done earlier this week; ticked overdue leaves Overdue; calendar events not tasks (no checkbox, out of count) (S, qa20 #2, qa18, ux24 #5)
- [ ] Header: "Updated …" into `.prog`; drop `.g-overdue` summary; narrow header search on its own row under 640px; Since line plain, Dismiss text button, `.ics` nowrap (S/M, ui30 #6, ui28 #2 #3, ui24)
- [ ] Row hierarchy: `.course` 400 `--ink`; `.next .title` `--mark` both themes; Save pressed `--ink` 700 (S, ui28 #1 #4 #5 #6)
- [ ] Announcements in the Since line, linked, max 7 days, out of counts (S/M, ux28 #1)
- [ ] Dark + forced colors: `color-scheme` on :host; today ring `#fde778`; runway bars 3:1; forced-colors block; `.go` focus ring; reduced motion `*, ::before, ::after` (S, ui24 #1, a11y28 #4-#6, a11y30 #6)
- [ ] Done state matches Canvas: graded done only if `!missing` (check graded-0); "Redo"/"Late"; `unlock_at` "Opens Wed" (S/M, ux28 #3, qa30 unfiled)
- [ ] Per-course progress and status filter: "ECE 304 (3 left)", "2 missing" filters (S, ux28 #2, ux24 #2)
- [ ] Shorter panel: "Coming up" capped at 4 + "Show all N"; remembered collapse; "Skip Docket" link (M, ux24 #4, a11y20 #3)
- [ ] Campus details: multi-day .ics spans days; "(opens in new tab)"; "Today, 3 events"; club events without ORGANIZER (S, qa26, qa29, a11y24, a11y30 #5)
- [ ] Long text + narrow: headline exam phrase cut at ~40 chars; titles 2-line clamp (S, qa24 #5, ux24 #3)
- [ ] Test the one write: stubbed PUT/POST; empty csrf() = "Reload Canvas and try again" (S, review28 #5)
- [ ] Runway quieter: `.stack` 40px; weekend wells outlined; empty days aria-hidden (S, ui20 #4, qa22)
- [ ] Own to-dos: "+ To-do" saved locally, "Repeat weekly" (M, ux28 #4)

## Later
- [ ] shortCode separates lecture and lab (verify, qa30); item preview (M); "Later 3, through Jan 14" (S); reminder copy (S/M); toolbar badge; j/k/x; custom domains; snooze; store listing; Gradescope (L)

## Shipped
- [x] Iter 29: two columns on a computer (campus right, sticky), Localist photo cards
- [x] Iter 28: trust sweep 3: all-day events on their day in any US zone; running exam stays; notes never open raw JSON
- [x] Iter 21-27: .ics add to calendar; exam tag + countdown; heaviest line; campus Eastern times; saved events; Miami dates
- [x] Iter 1-20: cache per user; missing_submissions; Since line; feedback tags; `/` search; campus; next-up; mark done; reminders; progress
