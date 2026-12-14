// Docket core: Canvas API access + pure planning logic. No DOM in here.
// Loaded as a classic script (content scripts can't be ES modules) and by node for tests.
(function (root) {
  const DAY = 864e5;

  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  // Work due at exactly 00:00:00 belongs to the day that just ended (Canvas's "due midnight"). Day bucketing only;
  // overdue still compares the real instant. ev: a calendar event starts at its time, so midnight is the new day.
  const dueDay = (d, ev) => (ev || d.getHours() || d.getMinutes() || d.getSeconds() || d.getMilliseconds() ? d : new Date(d - 1));
  const isEv = (it) => it?.type === 'calendar_event';
  // Calendar days from a to b (b is a due date, or an event start with ev). Round, not floor: a DST day is 23 or 25 hours long.
  const dayDiff = (b, a, ev) => Math.round((startOfDay(dueDay(b, ev)) - startOfDay(a)) / DAY);
  const byDue = (a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || a.title.localeCompare(b.title);
  // Overdue, still accepted: soonest lock date first (none last), then most points.
  const byClose = (a, b) => (a.lockAt ?? Infinity) - (b.lockAt ?? Infinity) || (num(b.points) || 0) - (num(a.points) || 0) || byDue(a, b);
  // Calendar events can't be late: once one has ended (or started, with no end) it's over, same as done.
  const past = (it, now) => it.type === 'calendar_event' && (it.end || it.due) && (it.end || it.due) < now;
  // Only open assignments, quizzes, discussions and notes are work. Events show in the list but never
  // count, never fill the runway and are never next up; announcements never show at all.
  const work = (it) => !it.done && it.type !== 'calendar_event' && it.type !== 'announcement';
  // Links and paging must stay on this Canvas origin (blocks javascript: and off-site URLs).
  // Folded at the end of Overdue: open work more than 4 weeks late, or past its lock date ("Closed"). Never next up, not in the headline count.
  const closed = (it, now) => !!it.lockAt && it.lockAt < now;
  const old = (it, now) => work(it) && (closed(it, now) || (!!it.due && now - it.due > 28 * DAY));
  const sameOrigin = (u) => { try { return new URL(u, location.origin).origin === location.origin; } catch { return false; } };

  // Canvas numbers can arrive as strings ("10"); anything non-numeric is null.
  const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v), r2 = (n) => Math.round(n * 100) / 100; // r2: Peek's score and points
  // ids (API paths, cached overrides): positive integers only, from a number or a string.
  const pos = (v) => { const n = typeof v === 'number' || typeof v === 'string' ? num(v) : null; return Number.isInteger(n) && n > 0 ? n : null; };
  const isObj = (x) => x && typeof x === 'object';

  // Canvas planner item -> the flat shape the UI renders.
  function normalize(p, courses = {}, colors = {}) {
    const pl = p.plannable || {};
    const sub = p.submissions || {};
    const allDay = p.plannable_type === 'calendar_event' && !!pl.all_day; // an assignment's due_at is an exact instant, all_day or not
    let due = pl.due_at || pl.todo_date || p.plannable_date;
    due = due ? new Date(due) : null;
    // All-day events: Canvas's all_day_date is the local calendar date; the timestamp can land on the wrong day.
    const ymd = allDay && /^(\d{4})-(\d{2})-(\d{2})$/.exec(pl.all_day_date || '');
    if (ymd) due = new Date(ymd[1], ymd[2] - 1, ymd[3]);
    // No all_day_date: Canvas sends midnight in the student's Canvas zone (2026-12-14T05:00:00Z). +12 h lands mid-day,
    // so its UTC date is that day for any zone within 12 h of UTC; the laptop's zone never moves it.
    else if (allDay && due && !isNaN(due)) { const u = new Date(+due + 432e5); due = new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); }
    if (due && isNaN(due)) due = null; // unparseable date files under "No due date"
    if (due && allDay) due.setHours(23, 59, 59, 999); // all-day event: due at the end of its day
    const end = !allDay && pl.end_at && !isNaN(new Date(pl.end_at)) ? new Date(pl.end_at) : null; // timed event: stays until it ends
    const override = p.planner_override;
    // Same rule as Canvas's planner: an explicit override wins, otherwise the submission decides.
    // Graded but missing (a zero for nothing turned in) is still open, and so is anything with a redo requested.
    const done = override ? !!override.marked_complete
      : !!((!sub.redo_request && (sub.submitted || (sub.graded && !sub.missing))) || sub.excused || (p.plannable_type === 'assessment_request' && pl.workflow_state === 'completed')); // a peer review is done when Canvas says completed
    const date = (v) => (v && !isNaN(new Date(v)) ? new Date(v) : null);
    const color = colors[`course_${p.course_id}`];
    return {
      id: `${p.plannable_type}:${p.plannable_id}`,
      type: p.plannable_type,
      plannableId: p.plannable_id,
      assignmentId: p.plannable_type === 'assignment' ? p.plannable_id : pl.assignment_id ?? null, // Peek reads the assignment when there is one
      title: pl.title || pl.name || 'Untitled',
      // A personal calendar event's context_name is the student's own name: it says Personal instead (groups keep their name).
      course: p.course_id == null && p.context_type !== 'Group' ? 'Personal' : courses[p.course_id]?.code || shortCode(p.context_name) || 'Unknown course',
      courseId: p.course_id ?? null,
      section: courses[p.course_id]?.section ?? null, // "A" of "ECE 306 A FS26": shown only when two courses share a code
      color: /^#[0-9a-f]{3,8}$/i.test(color) ? color : null,
      due,
      allDay,
      end,
      location: typeof pl.location_name === 'string' && pl.location_name.trim() ? pl.location_name.trim() : null,
      lockAt: date(pl.lock_at),
      submittedAt: date(sub.submitted_at),
      points: num(pl.points_possible),
      // Planner notes link to /api/v1/planner_notes/42: JSON, not a page. No link beats a raw API dump.
      url: p.html_url && sameOrigin(p.html_url) && p.plannable_type !== 'planner_note' && !/^(https?:\/\/[^/]+)?\/api\//.test(p.html_url) ? p.html_url : null,
      missing: !!sub.missing, redo: !!sub.redo_request, excused: !!sub.excused, // redo and excused: Peek's Status says so first
      late: !!sub.late,
      submitted: !!sub.submitted,
      graded: !!sub.graded || sub.workflow_state === 'graded',
      got: num(sub.score), // the submission's score, when Canvas sends one: "Graded 18/20"
      // Canvas sets new_activity until the student views the item, so this clears itself.
      newFeedback: sub.has_feedback === true && p.new_activity === true,
      unread: Number.isInteger(pl.unread_count) && pl.unread_count > 0 ? pl.unread_count : 0,
      done,
      overrideId: override?.id ?? null,
      score: courses[p.course_id]?.score ?? null, // the course's current score in Canvas, for Study first
      grade: courses[p.course_id]?.grade ?? null,
    };
  }

  // Planner items plus GET /users/self/missing_submissions (Assignment objects, all time), one row per assignment.
  // a.course (include[]=course) names a course that isn't in the active map.
  // A planner entry with no plannable_type or plannable_id is dropped: it would be an "Untitled" row with a shared id.
  // Planner wins: an assignment it already lists (directly, or a quiz/discussion via plannable.assignment_id) is skipped.
  function merge(raw, missing = [], courses = {}, colors = {}) {
    const seen = new Set();
    raw = raw.filter((p) => isObj(p) && p.plannable_type && p.plannable_id != null); missing = missing.filter(isObj); // a null or junk entry is skipped, never fatal
    for (const p of raw) { const id = p.plannable_type === 'assignment' ? p.plannable_id : p.plannable?.assignment_id; if (id != null) seen.add(String(id)); }
    const extra = missing.filter((a) => a?.id != null && !seen.has(String(a.id)) && seen.add(String(a.id))).map((a) => normalize({
      plannable_type: 'assignment', plannable_id: a.id, course_id: a.course_id, context_name: a.course?.course_code || a.course?.name, html_url: a.html_url, planner_override: a.planner_override || null,
      plannable: { title: a.name, due_at: a.due_at, points_possible: a.points_possible, lock_at: a.lock_at }, submissions: { missing: true },
    }, courses, colors));
    return raw.map((p) => normalize(p, courses, colors)).concat(extra);
  }

  // "2 days late" once due has passed (calendar days once 24 h+ late, so due Wed reads 2 days late on Fri, whatever the hour);
  // under 24 h late in h/min; "in 3 h" / "in 40 min" when due within the next 6 h (further out, the clock time says more); '' otherwise.
  function relative(due, now = new Date()) {
    const ms = due - now, m = Math.floor(Math.abs(ms) / 6e4), h = Math.floor(m / 60), d = ms > -DAY ? 0 : -dayDiff(due, now);
    if (ms < 0) return d ? `${d} day${d === 1 ? '' : 's'} late` : h ? `${h} h late` : `${Math.max(1, m)} min late`;
    if (ms > 6 * 36e5) return '';
    return h ? `in ${h} h` : m ? `in ${m} min` : 'due now';
  }

  // Ordered, non-empty groups for the list. Days 2-6 get their own weekday group.
  // keep: ids ticked done since the last load; they stay in their date group (struck through) until the next load. Other done work is left out.
  // plans: work planned for today leads in its own group, moved out of its date group. Overdue work stays in Overdue (its row says "Do today"),
  // so the headline's overdue count always matches the group.
  // row: finals mode (finals().row): one group per row day, keyed 'yyyy-mm-dd' with .day = the row entry, even when empty, in place of
  // Today, Tomorrow and Coming up; work after the last exam day but within 7 days gets its own day group (no exams), later work is Later.
  // Every overdue item the headline counts is a row in Overdue; .old holds old or closed work only.
  // With row, an exam a row day lists (an unpaired quiz, an event, a merged quiz) shows once, in that day's heading, not as a row; open: the
  // running exam's own quiz id, which keeps its tickable row. A merged quiz files on its block's day (as finals().row), not its due day.
  function groups(items, now = new Date(), { keep = null, plans = {}, row = null, open = null } = {}) {
    const map = new Map(), today = ymd(now), qday = new Map((row || []).flatMap((r) => r.exams.filter((e) => e.quiz).map((e) => [e.quiz.id, r.day])));
    const head = new Set([...qday.keys(), ...(row || []).flatMap((r) => r.exams.map((e) => e.id))]);
    const put = (key, label, it) => { if (!map.has(key)) map.set(key, { key, label, items: [] }); map.get(key).items.push(it); };
    const more = row ? Array.from({ length: Math.max(0, 7 - row.length) }, (_, n) => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + row.length + n))) : [];
    const order = ['planned', 'overdue', ...(row ? [...row.map((r) => r.day), ...more] : ['today', 'tomorrow', 'week']), 'later', 'undated'];
    for (const it of items) {
      if (it.type === 'announcement' || past(it, now)) continue;
      if (it.done && !keep?.has(it.id)) continue;
      if (old({ ...it, done: false }, now)) { put('old', '', it); continue; } // a ticked folded row stays in the fold
      if (!it.due) { put('undated', 'No due date', it); continue; }
      const t = +(it.end || it.due); // an event still running isn't overdue
      const d = dayDiff(it.due, now, isEv(it));
      if (t < now.getTime()) put('overdue', 'Overdue', it);
      else if (Object.hasOwn(plans, it.id) && plans[it.id] === today && !isEv(it)) put('planned', 'Planned for today', it);
      else if (row && head.has(it.id) && it.id !== open) continue;
      else if (row) put(qday.get(it.id) ?? (d < row.length ? row[Math.max(0, d)].day : more[d - row.length] ?? 'later'), 'Later', it); // a day's label is never shown
      else if (d <= 0) put('today', 'Today', it); // -1 only when now is that exact midnight
      else if (d === 1) put('tomorrow', 'Tomorrow', it);
      else if (d < 7) put('week', 'Coming up', it); // days 2-6 in one group: the runway already shows each day
      else put('later', 'Later', it);
    }
    for (const r of row || []) { if (!map.has(r.day)) map.set(r.day, { key: r.day, label: '', items: [] }); map.get(r.day).day = r; }
    for (const k of more) if (map.has(k)) map.get(k).day = { day: k, exams: [], due: [] }; // past the last exam: only days with work
    const o = map.get('old'); // rides on the Overdue group as .old (created empty if nothing else is overdue)
    if (o) { if (!map.has('overdue')) map.set('overdue', { key: 'overdue', label: 'Overdue', items: [] }); map.get('overdue').old = o.items.sort(byDue); }
    return order.filter((k) => map.has(k)).map((k) => (map.get(k).items.sort(k === 'overdue' ? byClose : byDue), map.get(k)));
  }

  // One entry per day for the finals map: open work (no exams) and the exams (examList's blocks; a running one on day 0).
  function days(items, now = new Date(), n = 14) {
    const out = Array.from({ length: n }, (_, i) => ({ date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), items: [], exams: [] }));
    for (const e of examList(items, now, n - 1).exams) out[Math.max(0, dayDiff(e.due, now, isEv(e)))].exams.push(e);
    for (const it of items) {
      if (!work(it) || isExam(it) || !it.due || it.due < now || old(it, now)) continue;
      const i = Math.max(0, dayDiff(it.due, now)); // -1 only when now is that exact midnight, same as groups
      if (i >= 0 && i < n) out[i].items.push(it);
    }
    out.forEach((d) => d.items.sort(byDue));
    return out;
  }
  // The ids a map day stands for, so its filter shows exactly what the column counts: its work, its exams and their merged quizzes.
  const dayIds = (d) => new Set([...d.items, ...d.exams.flatMap((e) => [e, e.quiz])].filter(Boolean).map((i) => i.id));

  // ---- Plan my week: {id: 'yyyy-mm-dd'} kept in the Canvas page's own localStorage, ids and dates only ----
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ymdDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  // Open, dated work that isn't an exam or folded away: the rows that get "Do on".
  const plannable = (it, now = new Date()) => work(it) && !!it.due && !isExam(it) && !old(it, now);
  // Days it can be done on: today through the due day; overdue, today and the next 6. ponytail: capped at 7 days so weekday names stay unique.
  const planDays = (it, now = new Date()) => { const last = it.due < now ? 6 : Math.min(6, Math.max(0, dayDiff(it.due, now)));
    return Array.from({ length: last + 1 }, (_, i) => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i))); };
  // On load: a listed item keeps its plan only while plannable on a day it can still be done (done items and past days drop).
  // An id not in the list (a partial load, another course) keeps its plan until that day is past.
  const prunePlans = (plans, items, now = new Date()) => { const by = new Map(items.map((i) => [i.id, i])), today = ymd(now);
    return Object.fromEntries(Object.entries(isObj(plans) ? plans : {}).filter(([id, d]) => typeof d === 'string'
      && (by.has(id) ? plannable(by.get(id), now) && planDays(by.get(id), now).includes(d) : /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today))); };
  // One plan change applied to what's stored now (raw JSON), not to this tab's copy: another tab may have planned since. day '' deletes.
  const planSet = (raw, id, day) => { let p = {}; try { p = JSON.parse(raw || '{}'); } catch { /* unreadable: start empty */ }
    p = isObj(p) && !Array.isArray(p) ? { ...p } : {}; if (day) p[id] = day; else delete p[id]; return p; };
  // "Plan the rest": open work due in the next 7 days (overdue included) with no plan, soonest first.
  const unplanned = (items, plans, now = new Date()) => items.filter((i) => plannable(i, now) && dayDiff(i.due, now) < 7 && !Object.hasOwn(plans, i.id)).sort(byDue);
  // Planned work per day for the runway, n days from today: [{items, points}].
  const planLoad = (items, plans, now = new Date(), n = 14) => { const out = Array.from({ length: n }, () => ({ items: [], points: 0 }));
    for (const it of items) { const p = Object.hasOwn(plans, it.id) && plans[it.id], i = p && work(it) ? Math.round((ymdDate(p) - startOfDay(now)) / DAY) : -1;
      if (i >= 0 && i < n) { out[i].items.push(it); out[i].points = Math.round((out[i].points + (num(it.points) || 0)) * 100) / 100; } }
    return out; };
  // The first over-full day: 4+ planned items or 100+ planned points. {i, count, points} or null.
  const overloaded = (load) => { const i = load.findIndex((d) => d.items.length >= 4 || d.points >= 100); return i < 0 ? null : { i, count: load[i].items.length, points: load[i].points }; };

  // Exams: only quizzes and calendar events (a discussion or assignment named "Final ..." is coursework about the exam).
  // exam(s) and midterm(s) always count; final and test only when no word follows them, so "Unit 3 test", "Test 2" and
  // "ECE 287 Final, Benton 102" count but "test cases", "testbench" and "Final project report" don't.
  // Practice, review sessions, solutions, grade posts and paperwork around it aren't the exam: "Exam review session",
  // "Midterm grades posted", "Midterm Course Feedback", "Exam Wrapper", "Exam 2 Corrections", "Exam Accommodation Request".
  // Office hours, help and Q&A sessions, schedules and "window opens" notices aren't the exam either.
  // The exam word must sit in the title's head, before any "(", " - ", "before", "after", "covers" or "covering":
  // "Quiz 4 (covers midterm material)" and "Academic Integrity Quiz (required before Exam 1)" aren't exams; "Final Quiz" is.
  // Breaks, "no ...", sessions, help, Q&A, schedules and "opens" only count in the head too, so "Exam 1 (no break, 75 min)",
  // "Midterm Exam (Session A)" and "Final Exam (help sheet allowed)" are still the exam.
  const isExam = (it) => { const t = String(it.title ?? ''), head = t.split('(')[0].split(/\s-\s|\b(?:before|after|covers?|covering)\b/i)[0];
    return (it.type === 'quiz' || it.type === 'calendar_event')
      && (/\b(exams?|mid-?terms?)\b/i.test(head) || /\b(final|(?<!-)test)\b(?!\s+(?!quiz\b)[a-z])/i.test(head)) // "Self-test", "Pre-test" aren't
      && !/\b(practice|review|prep|solutions?|grades?|makeup|sign[-\s]?ups?|study|mock|feedback|surveys?|wrappers?|corrections?|accommodation\s+requests?|reflections?|(?:pre|self|post)-test|room\s+assignments?|seating(?:\s+charts?)?)\b/i.test(t)
      && !/\b(break|office\s+hours?|help|q\s*&\s*a|sessions?|schedules?|opens|(?:exams?|finals?|mid-?terms?)\s+weeks?|no[-\s]+(?:exams?|class(?:es)?|finals?|mid-?terms?|tests?))\b/i.test(head)
      // Notices: "Location of..."; begin/end/period/info ending the head; or begin/end/period/info/location after the exam word (+ a number) before head end, a date, time, "change" or "section" ("Exam 1 Ends Dec 5", not "Final Exam Period 4").
      && !/^location\b|\b(?:last\s+day|deadline|conflicts?|forms?(?!\s+\w)|regrades?|bring)\b|\binfo(?:rmation)?\s+(?:about|for|on)\b|\b(?:begins?|ends?|period|info(?:rmation)?)$|\b(?:exams?|mid-?terms?|finals?|tests?)(?:\s+\d+)?\s+(?:begins?|ends?|period|info(?:rmation)?|location)(?:$|\s+(?:(?:\d+\s+)?(?:section|change)\b|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d|\d{1,2}[/-]\d|(?:at\s+)?\d{1,2}(?::\d{2})?\s*[ap]\.?m\b))/i.test(head.split(/[:,]/)[0].trim()); };
  // Countdown in words for the exam tag: "today", "tomorrow", "in 3 days"; '' once it's past.
  // end: a timed event still running reads "today" until it ends, even one that started days ago. ev: see dueDay.
  const countdown = (due, now = new Date(), end = null, ev = false) => {
    if (ev && due && due < now && runsUntil(due, end) > now) return 'today';
    const d = due && !isNaN(due) ? dayDiff(due, now, ev) : -1;
    return d < 0 || due < now ? '' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;
  };
  // An item's countdown: an all-day event never runs past its day (its due is 23:59:59, so no +3 h).
  const examCountdown = (i, now = new Date()) => countdown(i.due, now, i.end, isEv(i) && !i.allDay);

  // When a started event is over: its end, or start + 3 h when Canvas gave no end (or end = start).
  const runsUntil = (due, end) => (end > due ? end : new Date(+due + 3 * 36e5));

  // "ECE 306: Final Exam" -> "Final Exam": a leading course code and colon (uppercase only, so "Quiz 101: ..." stays).
  const dropCode = (s) => String(s ?? '').replace(/^\s*[A-Z]{2,4} ?\d{3}[A-Z]?\s*:\s*/, '') || String(s ?? '');
  const examName = (e) => { const t = dropCode(e.title); return t.replace(/^[\s:,]+/, '').split(/[:,]/)[0].trim() || t; };
  // ---- Finals week: in Miami's exam week (campus examWeek) or with 2+ finals in the next 10 days, the finals board replaces the week bar ----
  // Exams: open, not over, through day 10. A quiz and a calendar event for the same exam (same course; same day or same name, as
  // studyFirst) are one exam: the event's time, end and room, the quiz's link. Midterms show, but only titles saying final count toward 2.
  // row: one entry per day from today to the last exam day ('yyyy-mm-dd'), its exams (a running window under today) and the
  // work due that day, done or not (no exams or events). null when finals mode is off.
  // Quiz q is event e's exam: the same name once a course code, "(...)", and a trailing "part N", "pt N", "quiz" or "online" are dropped
  // ("Exam 1" never joins "Exam 10", "Final" never "Lab Final"), and q due on e's calendar day
  // (a quiz due 00:00 counts on that day) or from e's start to 12 h after it ends. "Final Exam" never joins "Lab Practical Exam".
  const bare = (e) => examName(e).replace(/^\s*[A-Z]{2,4} ?\d{3}[A-Z]?(?=[\s\-–—])/, '').toLowerCase().replace(/\([^)]*\)/g, ' ')
    .replace(/(?:[\s\-–—]+(?:(?:part|pt\.?)\s*\d+|quiz|online))+[\s\-–—]*$/, '').replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '');
  const sameExam = (q, e) => { const a = bare(q), b = bare(e);
    return a === b && (dayDiff(q.due, e.due, true) === 0 || (q.due >= e.due && q.due - (e.end || e.due) <= 12 * 36e5)); };
  // quiz -> the nearest event it belongs to (same course, sameExam): a quiz merges into one event at most.
  const examPairs = (all) => { const evOf = new Map();
    for (const q of all.filter((i) => !isEv(i) && i.courseId != null)) {
      const e = all.filter((i) => isEv(i) && i.courseId === q.courseId && sameExam(q, i)).sort((a, b) => Math.abs(q.due - a.due) - Math.abs(q.due - b.due))[0];
      if (e) evOf.set(q, e);
    }
    return evOf; };
  // An exam event whose quizzes (paired over every item, done or not) are all done is over too: a take-home turned in early never leads.
  // One part done and one open ("Final Exam Part 1", "Part 2") keeps the event: its time and room still hold.
  const live = (items) => { const ps = [...examPairs(items.filter(isExam))], gone = new Set(ps.filter(([q, e]) => q.done && ps.every(([p, x]) => x !== e || p.done)).map(([, e]) => e)); return items.filter((i) => !gone.has(i)); };
  // The one open quiz for exam event e (none when two match, as finals): the big button opens it and the list doesn't repeat it.
  const examQuiz = (items, e, now = new Date()) => { const qs = [...examPairs(items.filter((i) => !i.done && isExam(i) && examCountdown(i, now)))].filter(([, x]) => x === e);
    return qs.length === 1 ? qs[0][0] : null; };
  // Open exams through day n, a quiz and its event merged; finalsN: those toward the 2-finals rule.
  function examList(items, now, n) {
    const all = live(items).filter((i) => !i.done && isExam(i) && examCountdown(i, now) && dayDiff(i.due, now, isEv(i)) <= n).sort(byDue);
    const evOf = examPairs(all);
    // An event two quizzes match ("Final Exam Part 1", "Part 2") merges neither: every part keeps its own block.
    // Toward the 2-finals rule an event and every quiz it matched are one exam, merged or not.
    const words = new Map(), paired = new Set(evOf.keys());
    for (const [q, e] of evOf) words.set(e, `${words.get(e) ?? ''} ${q.title}`);
    const finalsN = all.filter((e) => !paired.has(e) && /\bfinals?\b/i.test(`${e.title}${words.get(e) ?? ''}`)).length;
    const quizOf = new Map(), twice = new Set();
    for (const [q, e] of evOf) { if (quizOf.has(e)) twice.add(e); quizOf.set(e, q); }
    for (const [q, e] of evOf) if (twice.has(e)) { evOf.delete(q); quizOf.delete(e); }
    return { finalsN, exams: all.filter((e) => !evOf.has(e)).map((e) => { const q = quizOf.get(e); return q ? { ...e, url: q.url || e.url, quiz: q } : e; }) };
  }
  function finals(items, now = new Date(), { examWeek = false } = {}) {
    const { exams, finalsN } = examList(items, now, 10);
    if (!exams.length || (!examWeek && finalsN < 2)) return null;
    const day = (e) => ymd(e.due < now ? now : dueDay(e.due, isEv(e)));
    const last = Math.max(...exams.map((e) => (e.due < now ? dayDiff(runsUntil(e.due, e.end), now, true) : dayDiff(e.due, now, isEv(e))))); // a running take-home: its close
    const row = Array.from({ length: last + 1 }, (_, n) => { const d = startOfDay(now); d.setDate(d.getDate() + n); const k = ymd(d);
      return { day: k, exams: exams.filter((e) => day(e) === k), due: items.filter((i) => tracked(i) && i.due && !isExam(i) && !old(i, now) && ymd(dueDay(i.due)) === k).sort(byDue) }; });
    return { count: exams.length, row };
  }
  // Finals mode is decided on every course; a course filter only narrows the row's exams and work (null stays null).
  const finalsIn = (f, keep) => f && { ...f, row: f.row.map((r) => ({ ...r, exams: r.exams.filter(keep), due: r.due.filter(keep) })) };
  // Before each exam (f: anything with row[].exams, as days() or finals()): its course's open work due before it starts (before it closes, once running),
  // overdue included, old or closed not. Exams (a merged quiz too) are never "before it". pts: their points.
  const board = (f, items, now = new Date()) => f.row.flatMap((r) => r.exams).map((e) => { const by = e.due > now ? e.due : runsUntil(e.due, e.end);
    const before = items.filter((i) => work(i) && i.due && i.due <= by && e.courseId != null && i.courseId === e.courseId && !isExam(i) && !old(i, now)).sort(byDue);
    return { e, before, pts: r2(before.reduce((s, i) => s + (num(i.points) || 0), 0)) }; });
  // An exam's time: an event's start ("8 AM"), "open to Sun 9 AM" while its window runs, "started 9 AM" once started with no end from Canvas
  // (never a guessed close), "all day"; a quiz alone is "due 10 AM", never "starts".
  const examWhen = (e, now = new Date()) => (!isEv(e) ? `due ${dueDay(e.due) === e.due ? clk(e.due) : 'midnight'}` : e.allDay ? 'all day'
    : e.due < now ? (e.end > e.due ? `open to ${dayAt(e.end, now, true)}` : `started ${dayAt(e.due, now, true)}`) : clk(e.due));

  // ---- Study first: where each upcoming exam's course stands against a target letter, from Canvas's own current score ----
  // Never a grade calculator: Canvas doesn't say what the final is worth, so Docket never says what it needs.
  // ponytail: plain 90/80/70/60 lines; Canvas doesn't expose the course's grading scheme on /courses.
  const LINES = { A: 90, B: 80, C: 70, D: 60 };
  const TARGETS = ['A', 'B', 'C'];
  const target = (v) => (TARGETS.includes(v) ? v : 'B');
  const pct = (n) => (Math.round(n * 10) / 10).toFixed(1);
  // Below the line, never round toward it: 89.96 for an A is "Now 89.9%, 0.1 short", not "Now 90.0%" or "0.0 short".
  const pctUp = (n) => (Math.ceil(n * 10 - 1e-6) / 10).toFixed(1);
  const pctDown = (n) => (Math.floor(n * 10 + 1e-6) / 10).toFixed(1);
  // score null (no score, or the course hides totals) -> "Can't tell from Canvas". short: the row version, no "Now ...".
  function standing(score, grade, aim, short = false) {
    aim = target(aim);
    if (score == null) return "Can't tell from Canvas";
    const gap = score - LINES[aim], now = `Now ${scoreText(score, grade, aim)}`;
    const lower = Object.keys(LINES)[Object.keys(LINES).indexOf(aim) + 1], an = aim === 'A' ? 'an' : 'a';
    const rest = gap < -20 ? (short ? `${an} ${aim} is a long way off` : `${aim === 'A' ? 'An' : 'A'} ${aim} is a long way off from here; the ${lower} line is ${pct(LINES[lower] - score)} away`)
      : gap >= 0 && gap < 0.05 ? `right on the ${aim} line` : gap > 0 ? `${pct(gap)} above ${an} ${aim}` : `${pctUp(-gap)} short of ${an} ${aim}`;
    return short ? rest : gap < -20 ? `${now}. ${rest}` : `${now}, ${rest}`;
  }
  // "78.6% (C+)", never rounded up to the line; gradeLine adds the short standing: "78.6% (C+), 1.4 short of a B" ('' with no score).
  const scoreText = (score, grade, aim) => `${score < LINES[target(aim)] ? pctDown(score) : pct(score)}%${grade ? ` (${grade})` : ''}`;
  const gradeLine = (score, grade, aim) => (score == null ? '' : `${scoreText(score, grade, aim)}, ${standing(score, grade, aim, true)}`);
  // Open exams in the next 14 days, one per course: the soonest, except a quiz replaces a calendar event for the same exam
  // (same day or same name). Courses under the target
  // line come first, then those above it, each closest to the line first; no score goes last. Personal events have no course: one row each.
  function studyFirst(items, now = new Date(), aim = 'B') {
    const line = LINES[target(aim)], per = new Map();
    for (const e of live(items).filter((i) => !i.done && isExam(i) && !past(i, now) && examCountdown(i, now) && dayDiff(i.due, now, isEv(i)) < 14).sort(byDue)) {
      const k = e.courseId ?? e.id, cur = per.get(k);
      if (!cur || (isEv(cur) && !isEv(e) && (dayDiff(e.due, cur.due) === 0 || examName(e).toLowerCase() === examName(cur).toLowerCase()))) per.set(k, e);
    }
    const risk = (e) => (e.score == null ? Infinity : (e.score < line ? 0 : 1e3) + Math.abs(e.score - line));
    return [...per.values()].sort((a, b) => risk(a) - risk(b) || byDue(a, b));
  }

  // Your courses: one entry per course in the list (Personal has no course). Courses with an exam in the next 14 days come first,
  // in Study first's order, then the rest by code. left = open work not folded away (points, missing and late among those); week = progress(), n days.
  function perCourse(items, now = new Date(), aim = 'B', n = 7, keep = null) {
    const ex = studyFirst(items, now, aim), by = new Map();
    for (const it of items) if (it.courseId != null && it.type !== 'announcement') { if (!by.has(it.courseId)) by.set(it.courseId, { id: it.courseId, code: it.course, items: [] }); by.get(it.courseId).items.push(it); }
    const rank = (c) => { const i = ex.findIndex((e) => e.courseId === c.id); return i < 0 ? ex.length : i; };
    return [...by.values()].map((c) => { const s = c.items.find((i) => i.score != null), left = c.items.filter((i) => work(i) && !old(i, now));
      return { id: c.id, code: c.code, first: c.items[0], score: s?.score ?? null, grade: s?.grade ?? null, exam: ex.find((e) => e.courseId === c.id) || null,
        week: progress(c.items, now, n, keep), late: left.filter((i) => i.due && i.due < now).length, old: c.items.filter((i) => old(i, now)).length, left: left.length, points: Math.round(left.reduce((n, i) => n + (num(i.points) || 0), 0) * 100) / 100, missing: left.filter((i) => i.missing).length }; })
      .sort((a, b) => rank(a) - rank(b) || a.code.localeCompare(b.code));
  }

  // Heaviest day on the map, from days(): among days with 2+ open items, the most points (then most items).
  // null unless one day stands out: fewer than 2 items everywhere, a tie for the top, or a single item outweighing it means no mark.
  function heaviest(ds) {
    const w = ds.filter((d) => d.items.length >= 2)
      .map((d) => ({ date: d.date, count: d.items.length, points: Math.round(d.items.reduce((s, i) => s + (num(i.points) || 0), 0) * 100) / 100 }))
      .sort((a, b) => b.points - a.points || b.count - a.count);
    const top = Math.max(0, ...ds.map((d) => d.items.reduce((s, i) => s + (num(i.points) || 0), 0)));
    return !w.length || w[0].points < top || (w[1] && w[1].points === w[0].points && w[1].count === w[0].count) ? null : w[0];
  }

  // Overdue work Canvas still takes: past due, not locked, not 4+ weeks late. Finals mode counts the same (its list folds no-close-date rows).
  const overdueOf = (items, now) => items.filter((i) => work(i) && i.due && i.due < now && !old(i, now));
  const summary = (items, now = new Date()) => { const week = items.filter((i) => work(i) && i.due && i.due >= now && dayDiff(i.due, now) < 7); // calendar days 0-6, same as groups
    return { overdue: overdueOf(items, now).length, week: week.length, points: r2(week.reduce((s, i) => s + (num(i.points) || 0), 0)) }; };

  // This week's set: work due by day n-1 (n = 7 is summary's week; finals mode passes the days to the last exam) that Canvas still takes,
  // open or done under one rule (overdueOf's, so late work is never hidden), done counting if due or handed in within 7 days or ticked this session
  // (keep: ids, so ticking never drops it). The old/closed fold is never in it. items: the set by due, for the bar and "Done this week"; pts and got: points in the set and done;
  // missing = open items Canvas flags missing, any date.
  function progress(items, now = new Date(), n = 7, keep = null) {
    const set = items.filter((i) => i.due && tracked(i) && dayDiff(i.due, now) < n && !old({ ...i, done: false }, now)
      && (!i.done || !!keep?.has(i.id) || dayDiff(i.due, now) > -7 || (i.submittedAt && dayDiff(i.submittedAt, now, true) > -7))).sort(byDue);
    const pts = (l) => r2(l.reduce((s, i) => s + (num(i.points) || 0), 0)), done = set.filter((i) => i.done);
    return { done: done.length, total: set.length, got: pts(done), pts: pts(set), missing: items.filter((i) => work(i) && i.missing).length, items: set };
  }
  // The bar's fill for one perCourse() entry, 0-100: nothing counted is empty; solid only when all of it is done and nothing is late or old.
  const fill = (c) => (!c.week.total ? 0 : c.week.done < c.week.total || !(c.late || c.old) ? (100 * c.week.done) / c.week.total : 90);
  // A "Done this week" row: "Redo requested", "Graded 18/20", "Submitted Tue 11:42 PM, waiting for grade", "Excused", or "Marked done" (ticked, nothing submitted).
  const doneText = (i, now = new Date()) => (i.redo ? 'Redo requested' : i.excused ? 'Excused' : i.graded ? `Graded${i.got != null ? ` ${r2(i.got)}${i.points ? `/${r2(i.points)}` : ' pts'}` : ''}`
    : i.submitted || i.submittedAt ? `Submitted${i.submittedAt ? ` ${stamp(i.submittedAt, now)}` : ''}, waiting for grade` : 'Marked done');

  // Views under the big button. items: course-filtered, searched; exam: nextExam(); keep: as groups(). before: open work (no exams, nothing old) due before exam starts; missing: overdue, missing, old or closed (dated or not), old last;
  // done: every done item (any date, undated too) plus rows ticked or unticked since the last load, newest first.
  const nextExam = (items, now = new Date()) => live(items).filter((i) => !i.done && isExam(i) && i.due > now).sort(byDue)[0] || null;
  // A day stop's time: due, else when it closes; a started exam with no end from Canvas stays at its start (never the +3 h guess).
  const stopAt = (i, now) => (i.due >= now ? i.due : !isEv(i) ? i.lockAt : i.end > i.due ? i.end : i.due);
  // The next 24 hours' stops by clock (open work by its due, overdue work by its close, a running exam by its close, a later one by its start),
  // to the same time tomorrow (+24 h, so a DST night is still 24 h); an exam event never beside its own open quiz.
  const next24 = (items, now = new Date()) => { const end = new Date(+now + DAY), at = (i) => stopAt(i, now);
    const tn = (i) => i.due && (work(i) ? !old(i, now) && at(i) >= now : !i.done && isEv(i) && isExam(i) && !!examCountdown(i, now)) && at(i) <= end;
    const paired = new Set([...examPairs(items.filter((i) => !i.done && isExam(i)))].filter(([q]) => tn(q)).map(([, e]) => e));
    return live(items).filter((i) => !paired.has(i) && tn(i)).sort((x, y) => at(x) - at(y) || byDue(x, y)); };
  const views = (items, now = new Date(), exam = null, keep = null) => {
    const k = (i) => +(i.submittedAt || (i.due && (i.due < now ? i.due : startOfDay(now)))), w = (i) => work({ ...i, done: false }) && (!i.done || !!keep?.has(i.id)), od = (i) => old({ ...i, done: false }, now); // open, or ticked since the last load
    return { before: exam ? items.filter((i) => w(i) && i.due && i.due < exam.due && !isExam(i) && !od(i)).sort(byDue) : [],
      missing: items.filter((i) => w(i) && (i.missing || (i.due && i.due < now) || od(i))).sort((a, b) => od(a) - od(b) || byClose(a, b)),
      done: items.filter((i) => tracked(i) && (i.done || !!keep?.has(i.id))).sort((a, b) => k(b) - k(a) || byDue(a, b)) }; }; // newest first: handed in, else due (a future due counts as today, under tonight's hand-ins)
  // Timed exam events running now (a take-home window, or one that started with no end from Canvas), or starting within `ahead` ms; soonest to close first.
  const examsOpen = (items, now = new Date(), ahead = 0) => live(items)
    .filter((i) => isEv(i) && !i.done && !i.allDay && isExam(i) && i.due && i.due - now <= ahead && runsUntil(i.due, i.end) > now)
    .sort((a, b) => runsUntil(a.due, a.end) - runsUntil(b.due, b.end));
  // Do this now: one ranking; [0] drives the headline clause, the card, the red button and the Corn Yellow mark. (1) Open work whose hard close is
  // in the next 24 h: work not yet due by its due, overdue work by its lock (overdue with no lock is never soon). (2) An exam running or
  // starting within 2 h, its one open quiz standing in so Open and Mark done reach it (.exam: stand-in quiz -> its event). (1) and (2) go soonest
  // first (an exam by its start, else its close), then most points. (3) The rest by points per hour left to its close (overdue, no lock: the
  // 28-day fold). Old, closed and undated work never ranks, nor an exam quiz due more than 24 h out (Study first has those).
  const shut = (i, now) => (i.due >= now ? i.due : i.lockAt || new Date(+i.due + 28 * DAY));
  const picks = (items, now = new Date()) => { const pts = (i) => num(i.points) || 0, at = new Map(), exam = new Map();
    const ex = examsOpen(items, now, 2 * 36e5).map((e) => { const q = examQuiz(items, e, now) || e; if (q !== e) exam.set(q, e); at.set(q, e.due > now ? e.due : runsUntil(e.due, e.end)); return q; });
    const w = items.filter((i) => work(i) && i.due && !old(i, now) && !ex.includes(i)), key = (i) => at.get(i) ?? shut(i, now), soon = (i) => (i.due >= now || !!i.lockAt) && key(i) - now <= DAY;
    return Object.assign([...w.filter(soon), ...ex].sort((a, b) => key(a) - key(b) || pts(b) - pts(a) || byDue(a, b))
      .concat(w.filter((i) => !soon(i) && !isExam(i)).sort((a, b) => pts(b) / (key(b) - now) - pts(a) / (key(a) - now) || byDue(a, b))), { exam }); };
  // Why the pick is first: "Due tonight 11:59 PM", "Due tonight 5 PM, late until 11:59 PM", "Closes tonight 11:59 PM, no late turn-in" (lock = due),
  // "Exam open to Mon 9 AM", "Exam started 9 AM", "Exam starts 10 AM" (an event, or e: the event its quiz stands in for), "Exam due Mon 9 AM" (a quiz);
  // overdue work says it's late: "Late window closes tonight 11:59 PM", "Was due Dec 12 11:59 PM, no close date" (the 28-day fold is never a due time).
  const reason = (i, now = new Date(), e = isEv(i) && i) => { if (e) return `Exam ${e.due > now ? 'starts ' : ''}${examWhen(e, now)}`;
    const at = (d) => `${closeWord(d, now) ? `${closeWord(d, now)} ` : ''}${dayAt(d, now)}`;
    if (i.due < now) return i.lockAt ? `Late window closes ${at(i.lockAt)}` : `Was due ${dayAt(i.due, now)}, no close date`;
    return isExam(i) ? `Exam due ${at(i.due)}` : !i.lockAt ? `Due ${at(i.due)}` : +i.lockAt === +i.due ? `Closes ${at(i.due)}, no late turn-in` : `Due ${at(i.due)}, late until ${dayAt(i.lockAt, now)}`; };
  // dateOf: every date in the exam schedule reads "Mon Dec 21".
  const dateOf = (d) => `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  // "5 PM" today, "Sun 9 AM" within 6 days, else "Dec 22 9 AM". Work due at 00:00 reads "midnight" on the day it ends (dueDay).
  const clk = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', ...(d.getMinutes() ? { minute: '2-digit' } : {}) });
  const dayAt = (d, now = new Date(), ev = false) => { const x = dueDay(d, ev), n = dayDiff(d, now, ev), c = x === d ? clk(d) : 'midnight';
    return n === 0 ? c : `${x.toLocaleDateString(undefined, n > 0 && n < 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' })} ${c}`; };
  // "9:42 PM" today, "Wed 9:42 PM" within the last 6 days, else "Dec 3, 9:42 PM".
  const clock = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const stamp = (d, now = new Date()) => { const n = dayDiff(d, now, true);
    return n === 0 ? clock(d) : n > -7 && n < 0 ? `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${clock(d)}` : `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${clock(d)}`; };
  // Exam meta: "10:00 AM–12:00 PM, Benton 102" (end on another day: "9:00 AM–Sun 9:00 AM"). Only the parts Canvas gave; '' if neither.
  const examWhere = (it) => [it.end && it.due && it.end > it.due ? `${clock(it.due)}–${dayDiff(it.end, it.due, true) ? `${it.end.toLocaleDateString(undefined, { weekday: 'short' })} ` : ''}${clock(it.end)}` : '', it.location || ''].filter(Boolean).join(', ');

  // Saves that finished after a load started win over that load's older answer from Canvas.
  const overlay = (items, saved, startedAt) => items.map((i) => (saved[i.id]?.at >= startedAt ? { ...i, done: saved[i.id].done, overrideId: saved[i.id].overrideId } : i));

  // Where focus goes when row `id` leaves the list: the rows after it, then the ones before, nearest first.
  const neighbors = (ids, id) => { const i = ids.indexOf(id); return i < 0 ? [] : [...ids.slice(i + 1), ...ids.slice(0, i).reverse()]; };

  // Search box: case-insensitive substring of title or the course as shown (label: "ECE 306 L" on a code collision). Blank query keeps everything.
  const search = (items, q, label = (i) => i.course) => { q = String(q ?? '').trim().toLowerCase(); return q ? items.filter((i) => `${i.title}\n${label(i)}`.toLowerCase().includes(q)) : items; };

  // A tab coming back after 30+ min refetches; sooner, it just repaints against the clock. at=0 means never loaded.
  const stale = (at, t, ms = 30 * 6e4) => +t - at > ms;

  // A lock date today: "tonight" from 5 PM (midnight counts as tonight), else "today"; '' on any other day.
  const closeWord = (lock, now = new Date()) => (!lock || dayDiff(lock, now) !== 0 ? '' : dueDay(lock).getHours() >= 17 ? 'tonight' : 'today');
  // ["2 overdue", " you can still turn in (40 pts), 1 closes tonight."] ([] with none): the count goes red, the rest doesn't. Closed and old work never count.
  const overdueLine = (items, now = new Date()) => { const o = overdueOf(items, now); if (!o.length) return [];
    const pts = Math.round(o.reduce((s, i) => s + (num(i.points) || 0), 0) * 100) / 100, w = o.map((i) => closeWord(i.lockAt, now)).filter(Boolean), n = w.length;
    return [`${o.length} overdue`, ` you can still turn in${pts ? ` (${pts} pt${pts === 1 ? '' : 's'})` : ''}${n ? `, ${n} close${n === 1 ? 's' : ''} ${w.includes('today') ? 'today' : 'tonight'}` : ''}.`]; };
  // Headline sentence after the overdue count. where = ' in ECE 306' (already escaped) or ''. Points are numbers from summary.
  const headline = (s, where = '') => (!s.week ? `Nothing due${where} in the next 7 days.`
    : `${s.week} due${where} in the next 7 days${s.points ? `, worth ${s.points} point${s.points === 1 ? '' : 's'}` : ''}.`);

  // "Since you last looked": a snapshot keeps only ids, due timestamps, graded and new-feedback flags (no titles). Events and
  // announcements aren't tracked. Diff: new = not in the snapshot and open; graded = graded now, not then;
  // moved = open and due changed with both set. Items gone since the snapshot are ignored.
  // feedback = Canvas's new-feedback flag set now but not in the snapshot, done or not; new and just-graded items carry it inline instead.
  const tracked = (it) => it.type !== 'calendar_event' && it.type !== 'announcement';
  const snapshot = (items, at) => ({ at: +at, items: Object.fromEntries(items.filter(tracked).map((i) => [i.id, { due: Number.isFinite(+i.due) && i.due ? +i.due : null, graded: !!i.graded, fb: !!i.newFeedback }])) });
  // Work in the old-or-closed fold is never new: a quiz crossing 28 days late comes back as assignment:<id>.
  function since(items, snap, now = new Date()) {
    const out = { new: [], moved: [], graded: [], feedback: [] };
    for (const it of items.filter(tracked).sort(byDue)) {
      const was = snap.items[it.id];
      if (it.newFeedback && was && !was.fb && !(it.graded && !was.graded)) out.feedback.push(it); // new and just-graded items say it inline
      if (!was) { if (!it.done && !old(it, now)) out.new.push(it); }
      else if (it.graded && !was.graded) out.graded.push(it);
      else if (!it.done && it.due && was.due != null && +it.due !== was.due) out.moved.push(it);
    }
    return out;
  }

  // Reminders: open, unsubmitted work due in the next 8 days, as minimal records for the service worker (no done/event/announcement).
  // Canvas links can be relative (/courses/1/assignments/1): made absolute against the Canvas origin so the worker can open them.
  const absUrl = (u, origin) => { try { return u ? new URL(u, origin).href : null; } catch { return null; } };
  // label: the course as the picker shows it ("ECE 306 L" on a code collision).
  const remindList = (items, now, origin, label = (i) => i.course) => items.filter((i) => work(i) && !i.submitted && i.due && i.due > now && i.due - now <= 8 * DAY)
    .map((i) => ({ id: i.id, title: i.title, course: label(i), url: absUrl(i.url, origin), due: +i.due }));
  // The stored list belongs to one Canvas user: a push from another user (or signed out, uid null) replaces it and forgets sent notices.
  // Stored values can be anything (an old version, a bad write): only a plain object counts as a sent-notices map.
  const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const remindSave = (stored, uid, items) => ({ rlist: items, ruid: uid ?? null, rsent: (stored.ruid ?? null) === (uid ?? null) ? plain(stored.rsent) : {} });
  // Stored reminder records: only well-formed ones, so one bad entry can't throw mid-run (and re-fire the notices before it).
  const remindValid = (list) => (Array.isArray(list) ? list : []).filter((r) => r && typeof r.id === 'string' && typeof r.title === 'string' && typeof r.course === 'string'
    && (r.url == null || typeof r.url === 'string') && Number.isFinite(r.due));
  // Which notices are due now: one 24 h notice, one 3 h notice, keyed by id@due so a moved due date fires again.
  // The 24 h notice only fires more than 6 h out, so work first seen late gets just the 3 h one. sent = {key: ms} already shown.
  function reminders(list, now, sent = {}) {
    const out = [];
    for (const r of remindValid(list)) {
      const ms = r.due - now, k = (w) => `${r.id}@${r.due}:${w}`;
      if (ms > 0 && ms <= 3 * 36e5) { if (!sent[k(3)]) out.push({ key: k(3), ...r }); }
      else if (ms > 6 * 36e5 && ms <= 24 * 36e5 && !sent[k(24)]) out.push({ key: k(24), ...r });
    }
    return out;
  }
  // The next notice the worker will show: earliest due - 24 h or due - 3 h strictly after now, as { at, r }; null if none.
  // (A 24 h time in the future is always more than 6 h before due, so it matches reminders().)
  const nextReminder = (list, now) => { let best = null;
    for (const r of list) for (const at of [r.due - 24 * 36e5, r.due - 3 * 36e5]) if (at > now && (!best || at < best.at)) best = { at, r }; return best; };
  // Due text for a notice, on the same day as the list (dueDay): due Sun 00:00 reads "Sat 11:59 PM".
  const dueText = (ms) => { const d = dueDay(new Date(ms)); return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`; };

  // ---- Canvas API (same-origin: runs inside the logged-in Canvas tab) ----

  const nextLink = (h) => (h && h.match(/<([^>]+)>;\s*rel="next"/) || [])[1] || null;

  async function getJSON(url, init = {}) {
    const res = await fetch(url, { credentials: 'same-origin', ...init, headers: { Accept: 'application/json', ...init.headers } });
    if (!res.ok) throw Object.assign(new Error(`Canvas answered ${res.status}`), { status: res.status });
    const text = await res.text();
    return { data: text ? JSON.parse(text.replace(/^while\(1\);/, '')) : null, next: nextLink(res.headers.get('Link')) };
  }

  // ponytail: sequential paging; 100/page means 1-2 pages for a normal semester.
  const getAll = async (url) => { let out = []; while (url) { const r = await getJSON(url); out = out.concat(r.data); url = r.next && sameOrigin(r.next) ? r.next : null; } return out; };

  async function loadCanvas(now = new Date()) {
    const start = new Date(now - 28 * DAY).toISOString(); // same cutoff as the old fold: very late work keeps its planner id (quiz:45, not assignment:N)
    const end = new Date(+now + 60 * DAY).toISOString();
    let partial = false; // missing_submissions failed: the list is honest but incomplete
    const [raw, missing, courses, colors] = await Promise.all([
      getAll(`/api/v1/planner/items?start_date=${start}&end_date=${end}&per_page=100`),
      getAll('/api/v1/users/self/missing_submissions?filter[]=submittable&include[]=planner_overrides&include[]=course&per_page=100').catch(() => ((partial = true), [])),
      getAll('/api/v1/courses?enrollment_state=active&include[]=total_scores&per_page=100').catch(() => []),
      getJSON('/api/v1/users/self/colors').then((r) => r.data?.custom_colors || {}, () => ({})),
    ]);
    const byId = courseMap(courses);
    // Array with a .partial flag: the UI reads it before D.overlay maps the array (and JSON drops it).
    return Object.assign(merge(raw, missing, byId, colors), { partial });
  }

  const scoreOf = (v) => ((typeof v === 'number' || typeof v === 'string') && num(v) >= 0 ? num(v) : null); // no booleans or negatives
  const gradeOf = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  // GET /courses?include[]=total_scores -> {id: {code, score, grade}}. Score is the student enrollment's computed_current_score,
  // never recomputed; null when Canvas gives none (a course that hides totals leaves the fields out). Junk entries are skipped.
  const courseMap = (courses) => Object.fromEntries((Array.isArray(courses) ? courses : []).filter((c) => isObj(c) && c.id != null).map((c) => {
    const ens = (Array.isArray(c.enrollments) ? c.enrollments : []).filter((e) => isObj(e) && /^student/i.test(e.type || ''));
    const en = ens.find((e) => scoreOf(e.computed_current_score) != null) || ens[0] || {}; // cross-listed: the section with a score
    return [c.id, { code: shortCode(c.course_code || c.name), section: section(c.course_code), score: scoreOf(en.computed_current_score), grade: gradeOf(en.computed_current_grade) }];
  }));

  // A cache's "at": a real time, not in the future (a forged or skewed one would never look stale).
  const okAt = (at, t = Date.now()) => Number.isFinite(at) && at >= 0 && at <= +t;
  // Session cache {uid, at, items, partial}: only the Canvas user who wrote it gets it back. No id, other id, bad at or bad JSON -> null.
  // sessionStorage is writable by any script on the page: re-check what goes into href, style and API paths.
  const fixDate = (v) => { const d = new Date(typeof v === 'string' ? v : NaN), y = d.getFullYear(); return y > 2000 && y < 2200 ? d : null; }; // JSON dates are strings; no 1969
  const fixItem = (i) => ({ ...i, due: fixDate(i.due), end: fixDate(i.end), lockAt: fixDate(i.lockAt), submittedAt: fixDate(i.submittedAt), location: i.location == null ? null : String(i.location), points: num(i.points), score: scoreOf(i.score), grade: gradeOf(i.grade),
    title: String(i.title ?? ''), section: i.section == null ? null : String(i.section), type: String(i.type ?? ''), course: String(i.course ?? ''), unread: Number.isInteger(i.unread) && i.unread > 0 ? i.unread : 0, overrideId: pos(i.overrideId), plannableId: pos(i.plannableId), got: num(i.got), // ids go into API paths
    url: typeof i.url === 'string' && sameOrigin(i.url) ? i.url : null, color: /^#[0-9a-f]{3,8}$/i.test(i.color) ? i.color : null });
  // fix: revives one cached entry (work items by default; fixCourse for the instructor list).
  function readCache(raw, uid, t = Date.now(), fix = fixItem) {
    try {
      const c = JSON.parse(raw);
      if (uid == null || uid === '' || String(c.uid) !== String(uid) || !Array.isArray(c.items) || !okAt(c.at, t)) return null;
      return { at: c.at, partial: !!c.partial, items: c.items.filter(isObj).map(fix) };
    } catch { return null; }
  }
  // The course filter goes by id, never the short code: "ECE 306 A" and "ECE 306 L" are two courses. No id (Personal): by name.
  const courseKey = (i) => (i.courseId != null ? String(i.courseId) : `~${i.course}`);
  // Course picker: one option per course, by label. Two courses sharing a code get their section ("ECE 306 A", "ECE 306 L").
  function courseOpts(items) {
    const by = new Map(), n = {};
    for (const i of items) if (!by.has(courseKey(i))) by.set(courseKey(i), i);
    for (const i of by.values()) n[i.course] = (n[i.course] || 0) + 1;
    return [...by].map(([key, i]) => ({ key, label: n[i.course] > 1 && i.section ? `${i.course} ${i.section}` : i.course })).sort((a, b) => a.label.localeCompare(b.label));
  }
  // Saved course filter that isn't a current course key with a bar segment (blank, an old short-code string, ~Personal) means All courses.
  const courseFilter = (saved, courses) => (courses.includes(saved) && saved[0] !== '~' ? saved : ''); // ~Personal: no bar segment to show it

  // What refresh() says when a Canvas load fails. "Last saved list" only when one is actually on screen.
  const loadError = (e, hasList) => (e.status === 401 ? 'Canvas signed you out. Reload the page and sign in to update this list.'
    : hasList ? `Couldn't update from Canvas (${e.message}). Showing the last saved list.`
      : `Docket couldn't load your Canvas work (${e.message}). Refresh to try again.`);

  // ---- Instructors: who to email about a course ----
  const EMAIL = /^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i; // goes into mailto: hrefs, so nothing but address characters
  // A person's @miamioh.edu address from syllabus HTML, only where the address itself names them: Miami ids are the last name,
  // then first initial, optional middle initial, digits (hallt, leesa, smithj2), or first initial + last name (thall), or first.last.
  // others: the course's other staff; an address that fits one of them too is dropped. No match, or two, means null: never a guess.
  const fits = (name, local) => {
    const ps = String(name ?? '').toLowerCase().split(/[\s,]+/).map((p) => p.replace(/[^\p{L}]/gu, '')).filter((p) => p.length >= 2);
    if (ps.length < 2) return false;
    const [f, l] = [ps[0], ps.at(-1)];
    return new RegExp(`^(${l}(${f[0]}[a-z]?)?|${f[0]}\\.?${l}|${f}\\.${l})\\d*$`, 'u').test(local);
  };
  function syllabusEmail(name, html, others = []) {
    const hits = [...new Set([...String(html ?? '').matchAll(/[a-z0-9._+-]+@miamioh\.edu\b/gi)].map((m) => m[0].toLowerCase()))]
      .filter((a) => fits(name, a.split('@')[0]) && !others.some((o) => fits(o, a.split('@')[0])));
    return hits.length === 1 ? hits[0] : null;
  }
  // Canvas users (include[]=email, include[]=enrollments) -> [{id, name, role: 'teacher'|'ta', email|null}], professors first.
  function people(users = [], syllabus = '') {
    const us = (Array.isArray(users) ? users : []).filter((u) => isObj(u) && num(u.id) != null);
    return us.map((u) => {
      const types = (u.enrollments || []).map((e) => e?.type);
      const name = String(u.name ?? u.short_name ?? '').trim() || 'Instructor';
      return { id: num(u.id), name, role: types.includes('TaEnrollment') && !types.includes('TeacherEnrollment') ? 'ta' : 'teacher',
        email: EMAIL.test(u.email || '') ? u.email.toLowerCase() : syllabusEmail(name, syllabus, us.filter((o) => o !== u).map((o) => o.name)) };
    }).sort((a, b) => (a.role === 'ta') - (b.role === 'ta'));
  }
  const fixCourse = (c) => ({ id: num(c.id), code: String(c.code ?? ''), ...(c.section ? { section: String(c.section) } : {}), people: (Array.isArray(c.people) ? c.people : []).filter((p) => isObj(p) && num(p.id) != null)
    .map((p) => ({ id: num(p.id), name: String(p.name ?? ''), role: p.role === 'ta' ? 'ta' : 'teacher', email: EMAIL.test(p.email || '') ? p.email : null })) });
  // "Ask" on a row: [[role, addresses]] for roles with an address, the default first (professor for exams, TAs otherwise).
  function ask(it, course) {
    const to = (r) => (course?.people || []).filter((p) => p.role === r && p.email).map((p) => p.email);
    const opts = [['ta', to('ta')], ['teacher', to('teacher')]].filter(([, l]) => l.length);
    return isExam(it) ? opts.reverse() : opts;
  }
  // mailto for a row: subject "ECE 304: Lab 11 report" (title up to its colon), body has the absolute assignment link. Docket sends nothing.
  const askMail = (it, to, origin) => {
    const url = absUrl(it.url, origin), short = it.title.split(':')[0].trim() || it.title;
    return `mailto:${to.join(',')}?subject=${encodeURIComponent(`${it.course}: ${short}`.replace(/[\u0000-\u001f\u007f]+/g, ' '))}&body=${encodeURIComponent(`About ${it.title}${url ? `\r\n${url}` : ''}\r\n\r\n`)}`;
  };
  // Message in Canvas: Canvas's compose page, addressed to one person.
  const inboxUrl = (courseId, p) => `/conversations?context_id=${encodeURIComponent(`course_${courseId}`)}&user_id=${encodeURIComponent(p.id)}&user_name=${encodeURIComponent(p.name)}`;
  async function loadInstructors() {
    const courses = (await getAll('/api/v1/courses?enrollment_state=active&per_page=100')).filter((c) => isObj(c) && num(c.id) != null);
    const out = await Promise.all(courses.map(async (c) => {
      const users = await getAll(`/api/v1/courses/${num(c.id)}/users?enrollment_type[]=teacher&enrollment_type[]=ta&include[]=email&include[]=enrollments&per_page=100`).catch(() => []);
      const syl = users.some((u) => !EMAIL.test(u?.email || '')) ? await getJSON(`/api/v1/courses/${num(c.id)}?include[]=syllabus_body`).then((r) => r.data?.syllabus_body || '', () => '') : '';
      return { id: num(c.id), code: shortCode(c.course_code || c.name), section: section(c.course_code), people: people(users, syl) };
    }));
    return out.filter((c) => c.people.length).sort((a, b) => a.code.localeCompare(b.code));
  }

  const userId = () => getJSON('/api/v1/users/self').then((r) => r.data?.id ?? null);

  // "ECE 306 A FS26" -> "ECE 306". Leaves anything it doesn't recognise alone.
  const shortCode = (s) => (s = String(s ?? ''), (s.match(/^[A-Z]{2,4}\s?\d{3}[A-Z]?/) || [s])[0]);
  // "ECE 306 L FS26" -> "L": the section after the short code (1-3 letters or digits), else null.
  const section = (s) => (String(s ?? '').match(/^[A-Z]{2,4}\s?\d{3}[A-Z]?\s+([A-Z0-9]{1,3})\b/) || [])[1] || null;

  const csrf = () => decodeURIComponent((document.cookie.match(/(?:^|;\s*)_csrf_token=([^;]+)/) || [])[1] || '');

  // Mark done / not done in Canvas's own planner, so the checkmark shows up in the Canvas app too.
  async function setDoneCanvas(item, done) {
    const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf() };
    const r = item.overrideId
      ? await getJSON(`/api/v1/planner/overrides/${item.overrideId}`, { method: 'PUT', headers, body: JSON.stringify({ marked_complete: done }) })
      : await getJSON('/api/v1/planner/overrides', { method: 'POST', headers, body: JSON.stringify({ plannable_type: item.type, plannable_id: item.plannableId, marked_complete: done }) });
    return r.data?.id ?? item.overrideId;
  }

  // ---- Peek: one item's details, read when its panel opens ----
  // The assignment when there is one (a quiz or discussion's assignment_id), else the quiz or discussion. Only numbers go into the path.
  const detailUrl = (it) => { const c = pos(it.courseId), a = pos(it.assignmentId), p = pos(it.plannableId);
    return c == null ? null : a != null ? `/api/v1/courses/${c}/assignments/${a}?include[]=submission`
      : p == null ? null : it.type === 'quiz' ? `/api/v1/courses/${c}/quizzes/${p}` : it.type === 'discussion_topic' ? `/api/v1/courses/${c}/discussion_topics/${p}` : null; };
  const loadDetail = async (it) => { const u = detailUrl(it); if (!u) throw new Error('no details'); return (await getJSON(u)).data; };
  const SUBMIT = { online_upload: 'File upload', online_text_entry: 'Text entry', online_url: 'Website link', media_recording: 'Media recording', student_annotation: 'Annotation',
    online_quiz: 'Quiz in Canvas', discussion_topic: 'Discussion post', external_tool: 'External tool', on_paper: 'On paper', none: 'Nothing to submit in Canvas' };
  const arr = (...l) => l.find(Array.isArray) || [];
  // Assignment, quiz or discussion JSON -> {html (raw: clean() it), types, files, rubric [{text, points}], points, score}. Junk is skipped.
  function detail(raw, it = {}) {
    const r = isObj(raw) ? raw : {}, a = isObj(r.assignment) ? r.assignment : {}, sub = isObj(r.submission) ? r.submission : {};
    return { html: String(r.description ?? r.message ?? a.description ?? ''),
      types: [...new Set(arr(r.submission_types, a.submission_types, it.type === 'quiz' ? ['online_quiz'] : null).map((t) => SUBMIT[t]).filter(Boolean))],
      files: arr(r.attachments).filter(isObj).map((f) => String(f.display_name || f.filename || '').trim()).filter(Boolean),
      rubric: arr(r.rubric, a.rubric).filter(isObj).map((c) => ({ text: String(c.description ?? '').trim(), points: num(c.points) })).filter((c) => c.text),
      points: num(r.points_possible ?? a.points_possible), score: num(sub.score), redo: sub.redo_request === true, excused: sub.excused === true };
  }
  // Peek's Status, it plus detail() d when read: redo and excused win over graded and submitted; score and points to 2 decimals.
  const statusText = (it, d, now = new Date()) => { const pts = it.points ?? d?.points; return it.redo || d?.redo ? 'Redo requested' : it.excused || d?.excused ? 'Excused' : it.graded ? `Graded${d?.score != null ? `, ${r2(d.score)}${pts ? ` of ${r2(pts)}` : ''} pts` : ''}`
      : it.submitted ? `Submitted${it.submittedAt ? ` ${stamp(it.submittedAt, now)}` : ''}` : it.missing ? 'Missing' : 'Not submitted'; };
  // Canvas instructions HTML -> safe HTML, without a DOM: text is escaped (complete character references pass, they decode to text only),
  // only these tags come back, with no attributes; a keeps an https href (resolved against base), opening in a new tab.
  // script/style/iframe/noscript/template lose their content; every other tag, comment or stray "<" is dropped or escaped.
  const KEEP = new Set(['p', 'br', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'h3', 'h4', 'h5', 'h6', 'a']), MUTE = new Set(['script', 'style', 'iframe', 'noscript', 'template']);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const escText = (s) => esc(s).replace(/&amp;(?=(?:[a-z][a-z0-9]{1,31}|#\d{1,7}|#x[0-9a-f]{1,6});)/gi, '&');
  const safeHref = (attrs, base) => { const m = [...attrs.matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].find((x) => x[1].toLowerCase() === 'href');
    try { const u = m && new URL((m[2] ?? m[3] ?? m[4] ?? '').replace(/&amp;/gi, '&').trim(), base); return u && u.protocol === 'https:' ? u.href : null; } catch { return null; } };
  function clean(html, base) {
    const s = String(html ?? ''), out = [], open = [], re = /<!--[\s\S]*?(?:--!?>|$)|<[!?][^>]*>?|<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
    let i = 0, m;
    while ((m = re.exec(s))) {
      out.push(escText(s.slice(i, m.index))); i = re.lastIndex;
      const close = m[1], tag = m[2]?.toLowerCase();
      if (!tag) continue; // comment, doctype, <?...>
      if (!close && MUTE.has(tag)) { const j = s.slice(i).search(new RegExp(`</${tag}[\\s/>]`, 'i')); i = j < 0 ? s.length : i + j; re.lastIndex = i; continue; }
      if (!KEEP.has(tag)) { if (close && /^(div|h1|h2|tr|table|blockquote|pre)$/.test(tag)) out.push('<br>'); continue; } // block text keeps its break
      if (close) { const k = open.lastIndexOf(tag); while (k >= 0 && open.length > k) out.push(`</${open.pop()}>`); continue; }
      if (tag === 'br') { out.push('<br>'); continue; }
      const href = tag === 'a' && safeHref(m[3], base);
      if (tag === 'a' && !href) continue;
      out.push(href ? `<a href="${esc(href)}" rel="noopener noreferrer" target="_blank">` : `<${tag}>`); open.push(tag);
    }
    out.push(escText(s.slice(i)));
    while (open.length) out.push(`</${open.pop()}>`);
    return out.join('');
  }

  const api = { picks, reason, next24, stopAt, fill, nextExam, views, detailUrl, loadDetail, detail, clean, finalsIn, closeWord, dropCode, examPairs, examQuiz, overdueLine, examCountdown, finals, board, runsUntil, dateOf, examWhen, ymd, ymdDate, plannable, planDays, prunePlans, planSet, perCourse, unplanned, planLoad, overloaded, DAY, startOfDay, dueDay, dayDiff, syllabusEmail, people, fixCourse, ask, askMail, inboxUrl, loadInstructors, normalize, merge, relative, groups, days, isExam, countdown, heaviest, dayIds, summary, headline, progress, doneText, examsOpen, dayAt, examName, standing, scoreText, gradeLine, studyFirst, target, courseMap, old, closed, stamp, clock, esc, statusText, r2, examWhere, search, neighbors, stale, overlay, snapshot, since, nextLink, shortCode, loadCanvas, setDoneCanvas, userId, okAt, readCache, courseFilter, courseKey, courseOpts, section, loadError, remindList, remindSave, remindValid, plain, reminders, nextReminder, dueText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Docket = Object.assign(root.Docket || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
