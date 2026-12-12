# Backlog

Owned by product-manager. Keep it under 40 lines. Ordered by value; S/M/L = size. `## Now` is Josh's bar (Dec 11): 2 to 4 times better than Canvas (`docs/RESEARCH.md`). One milestone per run. A trust bug in shipped work (wrong date, missing item, wrong done state, data leaving origin, another user's data) jumps the queue.

## Now (in order; Josh, Dec 12: "sweeping improvements iteration over iteration", one whole item per run)
- [ ] **Email your professors and TAs** (L, Josh: "an easy way to email professors... maybe better, includes TAs"). Per active course, same-origin `/api/v1/courses/:id/users?enrollment_type[]=teacher&enrollment_type[]=ta&include[]=email&include[]=avatar_url`. Students often can't see `email`: when it's missing, take `@miamioh.edu` addresses from the syllabus (`/api/v1/courses/:id?include[]=syllabus_body`) matched to a teacher/TA by name, else offer only "Message in Canvas" (`/conversations?context_id=course_<id>&user_id=<uid>&user_name=<name>`). A "Your instructors" block at the top of the right column: each course, professor then TAs, each with Email (`mailto:`, subject "ECE 304: "), Copy (says "Copied"), Message in Canvas. Every assignment row gets "Ask": one email to that course's professor and TAs, subject "ECE 304: Lab 11 report", body with the assignment link. Cached per Canvas user like the work list. Docket sends nothing itself; no new Canvas write. Ride along: focus survives re-render (a11y28 #1, review28 #3).
- [ ] **Grades and what you need on the final** (L, finals week; ux20 #2). Current grade per course from `/api/v1/courses?include[]=total_scores` (same-origin), hidden where the course hides totals. For a course with a final in the list: "You need 74% on the final for a B", from `assignment_groups` weights and the final's points, with the target letter switchable; says plainly when it can't tell (no weights, ungraded work). Ride along: exam false positives, "Midterm break", "No exam", "sign up", proctoring sign-ups (qa28 #4).

## Next
- [ ] Code tidy before more features: drop `*.campusgroups.com`; one cache-write helper; fromCache/fromSaved overlap; `use_dynamic_url`; `progress()` shadows `work`; failed-mount timers (S, review28 #6, review20 #3 #4, qa14)
- [ ] Progress counts agree: one rule for "8 due" and "1 of 8 done"; count work done earlier this week ("0 of 3"); ticked overdue leaves the Overdue count; failed refresh unsticks ticked rows (S, qa20 #2, qa18 #1 #2)
- [ ] One status region: persistent `role=status` beside .app, text set only on change; drop `role=alert`/`aria-live` from rendered nodes (errors re-announced every minute); "N matches" announced (S, a11y28 #2, a11y20 #2)
- [ ] Calendar events aren't tasks: no checkbox ("Reading day"), 400 weight `--ink-2`, out of the count (S, ux24 #5, ui16 #4)
- [ ] Odd API shapes: drop entries without plannable_type/id; `{errors}` bodies; empty/null `/courses`; HTML login page = signed out (S, qa24, qa20 #6)
- [ ] Header and main action: "Updated …" into `.prog` (fixes 920px stair-step, grid auto 1fr); render `.sum`, `.prog`, `.go`, then `.since`; drop `.g-overdue` red summary; group summary 14px `--ink`; wraps at 500px (S/M, ui28 #2, ui24 #2 #3 #4, review12 #1)
- [ ] Row hierarchy: `.course` 400 `--ink`; `.next .title` solid `--mark` highlight in both themes; Miami dates two-column grid; Save pressed = `--ink` 700, `.ics` underline `--rule` (S, ui28 #1 #4 #5 #6)
- [ ] Since line correct and plain: no nested parentheses, Dismiss as a text button; titles not cut at first colon; new only if due in (snap.at-21d, snap.at+60d); quiz `assignment_id` alias; second feedback round (M, ui28 #3, qa20 #4, qa12 #4)
- [ ] Announcements in the Since line: "1 announcement (ECE 304: Lab 11 room change)", since last visit, max 7 days, linked, out of counts (S/M, ux28 #1)
- [ ] Dark theme: `color-scheme` on :host; header search colors; today ring `#fde778`; campus filter borders; `/` only from body (S, ui24 #1, a11y24 #2 #3)
- [ ] Screen reader + forced colors: fixed "Save: title" name, aria-pressed carries state; runway bars inset `--ink-2` edge in dark (2.5:1); forced-colors block for bars, today, next-up; `.go` focus ring; h3 group headers; reduced motion `::before` (S, a11y28 #3 #4 #5 #6, a11y20 #5)
- [ ] Done state matches Canvas: graded done only if `!missing`; "Redo"/"Late" bad; peer review done; `lock_at` past = "Closed", `unlock_at` future = "Opens Wed", neither next-up (verify on live Canvas) (S/M, ux28 #3, ux6 #1, qa5)
- [ ] Per-course progress and status filter: course option "ECE 304 (3 left)", filtered headline "1 of 4 done"; "2 missing" / "1 of 9 done" filter the list (S, ux28 #2, ux24 #2)
- [ ] Shorter panel: "Coming up" capped at 4 + "Show all N"; remembered collapse; "Skip Docket" link (49 tab stops); hide an old overdue item locally, "1 hidden" (M, ux24 #4, a11y20 #3, ux20 #3)
- [ ] Campus photos follow-up: club .ics events with no ORGANIZER get no tile; test `okAt` with a 30 s old and 1 s future `at`; only the 3 shown Miami dates are de-duped (decide); check image fallback + sticky scroll on live Canvas (S, qa29)
- [ ] Campus details: multi-day .ics spans all days; "(opens in new tab)"; day chips "Today, 3 events"; .ics built on click; saved all-day copy keeps its day in another zone (S, qa26 #2, qa24 #4, a11y24 #4 #5, review28 #4)
- [ ] Long text + narrow: exam phrase in headline wraps/cuts at ~40 chars; titles 2-line clamp + `title`; under 640px points into meta line (S, qa24 #5, qa20 #5, ux24 #3)
- [ ] Test the one write: stubbed-fetch tests for PUT and POST; empty csrf() throws "Reload Canvas and try again" (not "422"); 401 on save (S, review28 #5, review7 #5)
- [ ] Runway quieter: `.stack` 40px; weekend wells outlined; 7 days when week two is empty; empty days aria-hidden; day focus keyed by date (S, ui20 #4, ui22, qa22)
- [ ] Own to-dos: "+ To-do" saved locally in planner-note shape, "Repeat weekly"; posting to Canvas needs Josh (second write) (M, ux28 #4, ux24 #1)

## Later
- [ ] Grade weight from `assignment_groups` (M); item preview (M); "Later 3, through Jan 14" past 14 days (S, ux28 #5); reminder copy "Next reminder today at 9:00 AM" + same-origin re-check (S/M, ui20 #5, qa16 #3); toolbar badge (M); j/k/x (S); custom domains (M); snooze; store listing; Gradescope (L)

## Shipped
- [x] Iter 29: two columns on a computer (campus on the right, sticky), Localist photo cards, club name tiles; Miami dates de-duped at render; cache `at` checked
- [x] Iter 28: trust sweep 3: all-day events on their Canvas day in any US zone; a running exam stays until it ends; planner notes never open raw API JSON; no "You're clear" when overdue work failed to load
- [x] Iter 25-27: campus times in Eastern on any laptop; save campus events + "Saved" filter; "Miami dates" from the Provost calendar
- [x] Iter 24: trust sweep 2: saved data checked; 12:00 AM campus events keep their time; surveys and wrappers aren't exams
- [x] Iter 21-23: "Add to calendar" .ics; "Exam" tag + countdown + headline; "Heaviest" line; runway days jump to their items
- [x] Iter 1-20: cache per user; missing_submissions; "Since Tue"; feedback tags; `/` search; campus band; next-up; mark done; reminders; progress line
