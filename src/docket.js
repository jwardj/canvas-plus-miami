// Docket core: Canvas API access + pure planning logic, no DOM. A classic script (content scripts can't be ES modules), also run by node tests.
(function (root) {
  const DAY = 864e5;
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  // Work due at exactly 00:00:00 belongs to the day that just ended (Canvas's "due midnight"); day bucketing only. ev: an event's midnight starts its day.
  const dueDay = (d, ev) => (ev || d.getHours() || d.getMinutes() || d.getSeconds() || d.getMilliseconds() ? d : new Date(d - 1));
  const isEv = (it) => it?.type === 'calendar_event';
  // Calendar days from a to b (b is a due date, or an event start with ev). Round, not floor: a DST day is 23 or 25 hours long.
  const dayDiff = (b, a, ev) => Math.round((startOfDay(dueDay(b, ev)) - startOfDay(a)) / DAY);
  const byDue = (a, b) => (a.due ?? Infinity) - (b.due ?? Infinity) || a.title.localeCompare(b.title);
  const byClose = (a, b) => (a.lockAt ?? Infinity) - (b.lockAt ?? Infinity) || (num(b.points) || 0) - (num(a.points) || 0) || byDue(a, b);
  // Calendar events can't be late: once one is over (runsUntil: start + 3 h with no end; all-day: its day) it's gone, same as done.
  const past = (it, now) => isEv(it) && !!it.due && (it.allDay ? it.due : runsUntil(it.due, it.end)) < now;
  // Only open assignments, quizzes, discussions and notes are work. Events show in the list but never count or lead; announcements never show.
  const work = (it) => !it.done && !it.blk && tracked(it); // blk: a locked-in block (dayPlan) is a time, not work
  const counted = (l) => l.filter((i) => !i.blk); // the rows a count shows (group heads, All): never a saved block
  // Old (in Missing): open work more than 4 weeks late, or past its lock date ("Closed"). Never next up, not in the headline count. Own to-dos are never late.
  const closed = (it, now) => !!it.lockAt && it.lockAt < now;
  const old = (it, now) => work(it) && !isOwn(it) && (closed(it, now) || (!!it.due && now - it.due > 28 * DAY));
  // Links and paging must stay on this Canvas origin (blocks javascript: and off-site URLs).
  const sameOrigin = (u) => { try { return new URL(u, location.origin).origin === location.origin; } catch { return false; } };
  // Canvas numbers can arrive as strings ("10"); anything non-numeric is null. ptsOf: a list's points, to 2 decimals.
  const num = (v) => (v == null || v === '' || !Number.isFinite(+v) ? null : +v), r2 = (n) => Math.round(n * 100) / 100;
  const pts0 = (i) => num(i.points) || 0, ptsOf = (l) => r2(l.reduce((s, i) => s + pts0(i), 0));
  const pos = (v) => { const n = typeof v === 'number' || typeof v === 'string' ? num(v) : null; return Number.isInteger(n) && n > 0 ? n : null; };
  const isObj = (x) => x && typeof x === 'object', plain = (v) => (isObj(v) && !Array.isArray(v) ? v : {}); // plain: stored maps
  const hex = (c) => (typeof c === 'string' && /^#([0-9a-f]{3}){1,2}$/i.test(c) ? c : null); // a course colour goes into style: #abc or #aabbcc
  function normalize(p, courses = {}, colors = {}) {
    const pl = p.plannable || {}, sub = p.submissions || {}, override = p.planner_override;
    const date = (v) => (v && !isNaN(new Date(v)) ? new Date(v) : null); // unparseable: "No due date"
    const allDay = p.plannable_type === 'calendar_event' && !!pl.all_day; // an assignment's due_at is an exact instant, all_day or not
    let due = date(pl.due_at || pl.todo_date || p.plannable_date);
    // All-day events: Canvas's all_day_date is the local calendar date; the timestamp can land on the wrong day.
    const ymd = allDay && /^(\d{4})-(\d{2})-(\d{2})$/.exec(pl.all_day_date || '');
    if (ymd) due = new Date(ymd[1], ymd[2] - 1, ymd[3]);
    // No all_day_date: Canvas sends midnight in the student's Canvas zone (2026-12-14T05:00:00Z Eastern, 10:00Z Hawaii); +12 h lands mid-day, that UTC date.
    // ponytail: zones east of UTC+12 (UTC+13 sends 11:00Z the day before) land a day early; fine for US students, read pl.start_at's zone if that changes.
    else if (allDay && due) { const u = new Date(+due + 432e5); due = new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()); }
    if (due && allDay) due.setHours(23, 59, 59, 999); // all-day event: due at the end of its day
    const end = allDay ? null : date(pl.end_at); // timed event: stays until it ends
    // Canvas's planner rule: an override wins, else the submission decides; graded but missing (a zero), or a redo requested, is still open.
    const done = override ? !!override.marked_complete
      : !!((!sub.redo_request && (sub.submitted || (sub.graded && !sub.missing))) || sub.excused || (p.plannable_type === 'assessment_request' && pl.workflow_state === 'completed')); // a peer review is done when Canvas says completed
    return {
      id: `${p.plannable_type}:${p.plannable_id}`, type: p.plannable_type, plannableId: p.plannable_id,
      assignmentId: p.plannable_type === 'assignment' ? p.plannable_id : pl.assignment_id ?? null, // Peek reads the assignment when there is one
      title: String(pl.title || pl.name || 'Untitled'), // a numeric name (1) is still text
      // A personal calendar event's context_name is the student's own name: it says Personal instead (groups and the school's Account keep their name).
      course: p.course_id == null && (!p.context_type || p.context_type === 'User') ? 'Personal' : courses[p.course_id]?.code || shortCode(p.context_name) || 'Unknown course',
      courseId: p.course_id ?? null, section: courses[p.course_id]?.section ?? null, // "A" of "ECE 306 A FS26": shown only when two courses share a code
      color: hex(colors[`course_${p.course_id}`]), due, allDay, end,
      location: typeof pl.location_name === 'string' && pl.location_name.trim() ? pl.location_name.trim() : null,
      lockAt: date(pl.lock_at), submittedAt: date(sub.submitted_at), points: num(pl.points_possible),
      // Planner notes link to /api/v1/planner_notes/42: JSON, not a page. No link beats a raw API dump.
      url: p.html_url && sameOrigin(p.html_url) && p.plannable_type !== 'planner_note' && !/^(https?:\/\/[^/]+)?\/api\//.test(p.html_url) ? p.html_url : null,
      missing: !!sub.missing, redo: !!sub.redo_request, excused: !!sub.excused, // redo and excused: Peek's Status says so first
      late: !!sub.late, submitted: !!sub.submitted, graded: !!sub.graded || sub.workflow_state === 'graded',
      got: num(sub.score), // the submission's score, when Canvas sends one: "Graded 18/20"
      newFeedback: sub.has_feedback === true && p.new_activity === true, // new_activity clears once the student views it
      unread: Number.isInteger(pl.unread_count) && pl.unread_count > 0 ? pl.unread_count : 0,
      done, overrideId: override?.id ?? null,
      score: courses[p.course_id]?.score ?? null, grade: courses[p.course_id]?.grade ?? null, span: courses[p.course_id]?.span ?? null, // span: its Canvas start and end (ticks Miami's part of term); the course's current score in Canvas, for Study first
    };
  }
  // Planner items plus missing_submissions (all time), one row per assignment, the planner's winning; entries without a type or id dropped.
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
  // "2 days late" (calendar days once 24 h+ late), under 24 h late in h/min; "in 3 h" / "in 40 min" when due within the next 6 h; '' otherwise.
  function relative(due, now = new Date()) {
    const ms = due - now, m = Math.floor(Math.abs(ms) / 6e4), h = Math.floor(m / 60), d = ms > -DAY ? 0 : -dayDiff(due, now);
    if (ms < 0) return d ? `${d} day${d === 1 ? '' : 's'} late` : h ? `${h} h late` : `${Math.max(1, m)} min late`;
    return ms > 6 * 36e5 ? '' : h ? `in ${h} h` : m ? `in ${m} min` : 'due now';
  }
  // Ordered groups; keep: ticked ids that stay; plans: today's plan leads; .old on Overdue. row (finals().row): a group per day, its exams not rows but open.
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
      const t = isEv(it) && !it.allDay ? +runsUntil(it.due, it.end) : +it.due; // an event still running isn't overdue
      const d = dayDiff(it.due, now, isEv(it));
      if (t < now.getTime() && !isOwn(it)) put('overdue', 'Can still turn in', it);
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
    if (o) { if (!map.has('overdue')) map.set('overdue', { key: 'overdue', label: 'Can still turn in', items: [] }); map.get('overdue').old = o.items.sort(byDue); }
    return order.filter((k) => map.has(k)).map((k) => (map.get(k).items.sort(k === 'overdue' ? byClose : byDue), map.get(k)));
  }
  function days(items, now = new Date(), n = 14) {
    const out = Array.from({ length: n }, (_, i) => ({ date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), items: [], exams: [] }));
    for (const e of examList(items, now, n - 1).exams) out[Math.max(0, dayDiff(e.due, now, isEv(e)))].exams.push(e);
    for (const it of items) if (work(it) && !isExam(it) && it.due >= now && !old(it, now)) out[Math.max(0, dayDiff(it.due, now))]?.items.push(it); // -1: that exact midnight
    out.forEach((d) => d.items.sort(byDue));
    return out;
  }
  // The ids a map day stands for, so its filter shows exactly what the column counts: its work, its exams and their merged quizzes.
  const dayIds = (d) => new Set([...d.items, ...d.exams.flatMap((e) => [e, e.quiz])].filter(Boolean).map((i) => i.id));

  // ---- Plan my week: {id: 'yyyy-mm-dd'} kept in the Canvas page's own localStorage, ids and dates only ----
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const ymdDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const plannable = (it, now = new Date()) => work(it) && !!it.due && !isExam(it) && !old(it, now);
  // Days it can be done on: today through the due day; overdue, today and the next 6. ponytail: capped at 7 days so weekday names stay unique.
  const planDays = (it, now = new Date()) => { const last = it.due < now ? 6 : Math.min(6, Math.max(0, dayDiff(it.due, now)));
    return Array.from({ length: last + 1 }, (_, i) => ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i))); };
  // On load: a listed item keeps its plan only while plannable on a day it can still be done; an unlisted id (partial load) keeps it until that day.
  const prunePlans = (plans, items, now = new Date()) => { const by = new Map(items.map((i) => [i.id, i])), today = ymd(now);
    return Object.fromEntries(Object.entries(isObj(plans) ? plans : {}).filter(([id, d]) => typeof d === 'string'
      && (by.has(id) ? plannable(by.get(id), now) && planDays(by.get(id), now).includes(d) : /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today))); };
  // One plan change applied to what's stored now (raw JSON), not to this tab's copy: another tab may have planned since. day '' deletes.
  const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } }; // stored JSON; d when missing or unreadable
  const planSet = (raw, id, day) => { const p = { ...plain(json(raw, {})) }; if (day) p[id] = day; else delete p[id]; return p; };
  const unplanned = (items, plans, now = new Date()) => items.filter((i) => plannable(i, now) && dayDiff(i.due, now) < 7 && !Object.hasOwn(plans, i.id)).sort(byDue);
  // Exam quizzes and events: exam/midterm, or final/test ending the head ("Unit 3 test"); no practice, review or paperwork; NOTICE: "Exam 1 Ends Dec 5".
  const NOTICE = [/^location\b/i, /\b(?:last\s+day|deadline|conflicts?|forms?(?!\s+\w)|regrades?|bring)\b/i, /\binfo(?:rmation)?\s+(?:about|for|on)\b/i,
    /\b(?:begins?|ends?|period|info(?:rmation)?)$/i,
    /\b(?:exams?|mid-?terms?|finals?|tests?)(?:\s+\d+)?\s+(?:begins?|ends?|period|info(?:rmation)?|location)(?:$|\s+(?:\d+\s+)?(?:section|change)\b)/i,
    /\b(?:exams?|mid-?terms?|finals?|tests?)(?:\s+\d+)?\s+(?:begins?|ends?|period|info(?:rmation)?|location)\s+(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*\d|\d{1,2}[/-]\d|(?:at\s+)?\d{1,2}(?::\d{2})?\s*[ap]\.?m\b)/i];
  const isExam = (it) => { const t = String(it.title ?? ''), head = t.split('(')[0].split(/\s-\s|\b(?:before|after|covers?|covering)\b/i)[0], lead = head.split(/[:,]/)[0].trim();
    return (it.type === 'quiz' || it.type === 'calendar_event')
      && (/\b(exams?|mid-?terms?)\b/i.test(head) || /\b(final|(?<!-)test)\b(?!\s+(?!quiz\b)[a-z])/i.test(head)) // "Self-test", "Pre-test" aren't
      && !/\b(practice|review|prep|solutions?|grades?|makeup|sign[-\s]?ups?|study|mock|feedback|surveys?|wrappers?|corrections?|accommodation\s+requests?|reflections?|(?:pre|self|post)-test|room\s+assignments?|seating(?:\s+charts?)?)\b/i.test(t)
      && !/\b(break|office\s+hours?|help|q\s*&\s*a|sessions?|schedules?|opens|(?:exams?|finals?|mid-?terms?)\s+weeks?|no[-\s]+(?:exams?|class(?:es)?|finals?|mid-?terms?|tests?))\b/i.test(head)
      && !NOTICE.some((re) => re.test(lead)); };
  // The exam tag: "today", "tomorrow", "in 3 days"; '' once past. ev (see dueDay) with end: a running timed event reads "today" until it ends.
  const countdown = (due, now = new Date(), end = null, ev = false) => { if (ev && due && due < now && runsUntil(due, end) > now) return 'today';
    const d = due && !isNaN(due) ? dayDiff(due, now, ev) : -1;
    return d < 0 || due < now ? '' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`; };
  // Study blocks on the map (days()): each final's nearest free day before it (no exam, no open work, no other block); none once a "study" to-do for it comes first.
  const studySlots = (ds, items, code = (e) => e.course, used = new Set()) => ds.flatMap((d, i) => d.exams.filter((e) => /\bfinals?\b/i.test(e.title)).flatMap((e) => { const c = code(e);
    const re = new RegExp(`(?<!\\w)${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\w)`, 'i'); // the whole code, any case: "CHM 1410" isn't CHM 141
    let j = items.some((x) => work(x) && x.due && x.due < e.due && /\bstudy\b/i.test(x.title) && re.test(x.title)) ? -1 : i - 1;
    while (j >= 0 && (ds[j].exams.length || ds[j].items.length || used.has(j))) j--;
    return j < 0 ? [] : (used.add(j), [{ day: ymd(ds[j].date), code: c, e }]); }));
  // An item's countdown: an all-day event never runs past its day (its due is 23:59:59, so no +3 h).
  const examCountdown = (i, now = new Date()) => countdown(i.due, now, i.end, isEv(i) && !i.allDay);
  const runsUntil = (due, end) => (end > due ? end : new Date(+due + 3 * 36e5));
  // titleHead: "Lab 11 report: Common-source" -> "Lab 11 report" ("Read 2:1-3" stays). dropCode: "ECE 306: Final Exam" -> "Final Exam".
  const titleHead = (s) => String(s ?? '').split(/:\s/)[0].trim() || String(s ?? '');
  const dropCode = (s) => String(s ?? '').replace(/^\s*[A-Z]{2,4} ?\d{3}[A-Z]?\s*:\s*/, '') || String(s ?? '');
  const examName = (e) => { const t = dropCode(e.title); return t.replace(/^[\s:,]+/, '').split(/[:,]/)[0].trim() || t; };
  // ---- Finals week: exam week or 2+ finals in 10 days. A quiz and event are one exam: same bare name, due that day or within 12 h of its end.
  const bare = (e) => examName(e).replace(/^\s*[A-Z]{2,4} ?\d{3}[A-Z]?(?=[\s\-–—])/, '').toLowerCase().replace(/\([^)]*\)/g, ' ')
    .replace(/(?:[\s\-–—]+(?:(?:part|pt\.?)\s*\d+|quiz|online))+[\s\-–—]*$/, '').replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '');
  const sameExam = (q, e) => { const a = bare(q), b = bare(e);
    return a === b && (dayDiff(q.due, e.due, true) === 0 || (q.due >= e.due && q.due - (e.end || e.due) <= 12 * 36e5)); };
  const examPairs = (all) => new Map(all.filter((i) => !isEv(i) && i.courseId != null).map((q) => [q, all
    .filter((i) => isEv(i) && i.courseId === q.courseId && sameExam(q, i)).sort((a, b) => Math.abs(q.due - a.due) - Math.abs(q.due - b.due))[0]]).filter(([, e]) => e));
  // An exam event whose quizzes (paired over every item) are all done is over too (a take-home turned in early); one part still open keeps it.
  const live = (items) => { const ps = [...examPairs(items.filter(isExam))], gone = new Set(ps.filter(([q, e]) => q.done && ps.every(([p, x]) => x !== e || p.done)).map(([, e]) => e)); return items.filter((i) => !gone.has(i)); };
  // The one open quiz for exam event e (none when two match, as finals): the big button opens it and the list doesn't repeat it.
  const examQuiz = (items, e, now = new Date()) => { const qs = [...examPairs(items.filter((i) => !i.done && isExam(i) && examCountdown(i, now)))].filter(([, x]) => x === e);
    return qs.length === 1 ? qs[0][0] : null; };
  // Open exams through day n, a quiz and its event merged; finalsN: those toward the 2-finals rule.
  function examList(items, now, n) {
    const all = live(items).filter((i) => !i.done && isExam(i) && examCountdown(i, now) && dayDiff(i.due, now, isEv(i)) <= n).sort(byDue);
    const evOf = examPairs(all);
    // An event two quizzes match ("Part 1", "Part 2") merges neither; toward the 2-finals rule an event and its quizzes are one exam, merged or not.
    const words = new Map(), quizOf = new Map(), twice = new Set();
    for (const [q, e] of evOf) { words.set(e, `${words.get(e) ?? ''} ${q.title}`); if (quizOf.has(e)) twice.add(e); quizOf.set(e, q); }
    const finalsN = all.filter((e) => !evOf.has(e) && /\bfinals?\b/i.test(`${e.title}${words.get(e) ?? ''}`)).length;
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
  const board = (f, items, now = new Date()) => f.row.flatMap((r) => r.exams).map((e) => { const by = e.due > now ? e.due : runsUntil(e.due, e.end);
    const before = items.filter((i) => work(i) && i.due && i.due <= by && e.courseId != null && i.courseId === e.courseId && !isExam(i) && !old(i, now)).sort(byDue);
    return { e, before, pts: ptsOf(before) }; });
  // An exam's time: an event's start ("8 AM"), "open to Sun 9 AM" while it runs, "started 9 AM" with no end (never a guessed close), "all day"; a quiz "due 10 AM".
  const examWhen = (e, now = new Date()) => (!isEv(e) ? `due ${dueDay(e.due) === e.due ? clk(e.due) : 'midnight'}` : e.allDay ? 'all day'
    : e.due < now ? (e.end > e.due ? `open to ${dayAt(e.end, now, true)}` : `started ${dayAt(e.due, now, true)}`) : clk(e.due));

  // ---- Today by the clock, 8 AM-midnight: sit-down exams, deadline ticks, and a block for work due (or planned) today: 30 min per 25 pts (to 3 h) on a 30-min grid
  // from now, soonest deadline first, ending by it, never over an exam or another block. An own to-do with blk = its id (Lock in) holds its block. span: "12–1 PM".
  const blockTitle = (i) => `Work on ${titleHead(dropCode(i.title))}`, half = (ms) => Math.ceil(ms / 18e5) * 18e5;
  function dayPlan(items, now = new Date(), plans = {}) {
    const day = startOfDay(now), from = +day + 8 * 36e5, to = +new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), today = ymd(now), blocks = [];
    const exams = examList(items, now, 0).exams.filter((e) => isEv(e) && !e.allDay && !takeHome(e)), busy = exams.map((e) => [+e.due, +runsUntil(e.due, e.end)]);
    const todo = items.filter((i) => work(i) && !isOwn(i) && !isExam(i) && i.due > now && (i.due <= to || plans[i.id] === today))
      .map((it) => ({ it, own: items.find((o) => isOwn(o) && o.blk === it.id && dayDiff(o.due, now) === 0) })).sort((a, b) => !a.own - !b.own || a.it.due - b.it.due || pts0(b.it) - pts0(a.it));
    for (const { it, own } of todo) { const len = Math.min(6, Math.max(1, Math.ceil(pts0(it) / 25))) * 18e5, by = Math.min(+it.due, to); let s = own ? +own.due : Math.max(from, half(now)), hit;
      while (!own && s + len <= by && (hit = busy.find(([a, z]) => s < z && s + len > a))) s = half(hit[1]);
      if (own || s + len <= by) { blocks.push({ it, own, start: s, end: s + len }); busy.push([s, s + len]); } }
    const ticks = items.filter((i) => work(i) && !isExam(i) && i.due >= from && i.due <= to).sort(byDue);
    return { from, to, exams, ticks, blocks: blocks.sort((a, b) => a.start - b.start) };
  }
  const span = (a, b) => { const x = clk(new Date(a)), y = clk(new Date(b)); return `${x.slice(-2) === y.slice(-2) ? x.replace(/\s*[AP]\.?M\.?$/i, '') : x}–${y}`; };

  const PALETTE = ['#2F6FD0', '#D35F0B', '#2E8540', '#8250DF', '#C2378F', '#008A8A', '#9A7B00', '#7A6A5E']; // course colours: >=3.35:1 on #fff and #1c1a17, 0.1 apart, no red
  const oklab = (h) => { const x = h.length === 4 ? h.replace(/\w/g, '$&$&') : h, [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(x.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const [l, m, s] = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]].map(([p, q, w]) => Math.cbrt(p * r + q * g + w * b));
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  // {id: colour}: Canvas's own, unless one in `canvas` is missing or two sit closer than 0.08 in OKLab; then PALETTE in course id order.
  // A pick (PALETTE only) wins and leaves the automatic pool. Ids not in `canvas` (courses with nothing listed) don't judge; they take a free palette colour.
  function courseColors(ids, canvas = {}, picks = {}) {
    const cs = [...new Set(ids.map(String))].sort((a, b) => a - b || a.localeCompare(b)), got = cs.filter((id) => Object.hasOwn(canvas, id)).map((id) => hex(canvas[id]) && oklab(canvas[id]));
    const mix = got.some((x, i) => !x || got.some((y, j) => j > i && y && Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 0.08));
    const out = Object.fromEntries(cs.map((id) => [id, PALETTE.includes(picks[id]) ? picks[id] : !mix && hex(canvas[id])]).filter((e) => e[1]));
    const free = PALETTE.filter((h) => !Object.values(out).includes(h)), pool = free.length ? free : PALETTE; let n = 0;
    cs.forEach((id) => { out[id] ??= pool[n++ % pool.length]; });
    return out;
  }

  // ---- Study first: exam courses against a B (80), from Canvas's current score. ponytail: a plain 80 line; /courses has no scheme.
  const themeOf = (v) => (v === 'dark' || v === 'system' ? v : 'light'); // docket:theme, per device: anything else is Light, as Canvas is
  // Grades strip: Canvas's current grade per course, its latest graded item ("Problem set 12, 18/20") and how many were graded since the last visit.
  const gradeRows = (cs, items, graded = []) => cs.map((c) => { const l = items.filter((i) => i.courseId === c.id && i.graded && i.got != null && i.points).sort((a, b) => (b.due || 0) - (a.due || 0))[0];
    return { id: c.id, code: c.code, color: c.color, grade: c.grade, pct: c.score == null ? '' : `${(Math.round(c.score * 10) / 10).toFixed(1)}%`,
      last: l ? `${dropCode(l.title)}, ${r2(l.got)}/${r2(l.points)}` : '', fresh: graded.filter((i) => i.courseId === c.id).length }; });
  function studyFirst(items, now = new Date()) {
    const line = 80, per = new Map();
    for (const e of live(items).filter((i) => !i.done && isExam(i) && !past(i, now) && examCountdown(i, now) && dayDiff(i.due, now, isEv(i)) < 14).sort(byDue)) {
      const k = e.courseId ?? e.id, cur = per.get(k);
      if (!cur || (isEv(cur) && !isEv(e) && (dayDiff(e.due, cur.due) === 0 || examName(e).toLowerCase() === examName(cur).toLowerCase()))) per.set(k, e);
    }
    const risk = (e) => (e.score == null ? Infinity : (e.score < line ? 0 : 1e3) + Math.abs(e.score - line));
    return [...per.values()].sort((a, b) => risk(a) - risk(b) || byDue(a, b));
  }
  function perCourse(items, now = new Date(), n = 7, keep = null) {
    const ex = studyFirst(items, now), by = new Map();
    for (const it of items) if (it.courseId != null && it.type !== 'announcement') { if (!by.has(it.courseId)) by.set(it.courseId, { id: it.courseId, code: it.course, items: [] }); by.get(it.courseId).items.push(it); }
    const rank = (c) => { const i = ex.findIndex((e) => e.courseId === c.id); return i < 0 ? ex.length : i; };
    return [...by.values()].map((c) => { const s = c.items.find((i) => i.score != null), left = c.items.filter((i) => work(i) && !old(i, now));
      return { id: c.id, code: c.code, first: c.items[0], score: s?.score ?? null, grade: s?.grade ?? null, exam: ex.find((e) => e.courseId === c.id) || null,
        week: progress(c.items, now, n, keep), late: left.filter((i) => i.due && i.due < now).length, old: c.items.filter((i) => old(i, now)).length, left: left.length, points: ptsOf(left), missing: left.filter((i) => i.missing).length }; })
      .sort((a, b) => rank(a) - rank(b) || a.code.localeCompare(b.code));
  }
  const heaviest = (ds) => { const w = ds.filter((d) => d.items.length >= 2).map((d) => ({ date: d.date, count: d.items.length, points: ptsOf(d.items) }))
    .sort((a, b) => b.points - a.points || b.count - a.count), top = Math.max(0, ...ds.map((d) => ptsOf(d.items)));
    return !w.length || w[0].points < top || (w[1] && w[1].points === w[0].points && w[1].count === w[0].count) ? null : w[0]; };
  // Overdue work Canvas still takes: past due, not locked, not 4+ weeks late. Finals mode counts the same (its list folds no-close-date rows).
  const summary = (items, now = new Date()) => { const week = items.filter((i) => work(i) && i.due && i.due >= now && dayDiff(i.due, now) < 7); // calendar days 0-6, same as groups
    return { overdue: items.filter((i) => work(i) && !isOwn(i) && i.due && i.due < now && !old(i, now)).length, week: week.length, points: ptsOf(week) }; };
  // This week's set: work due by day n-1 Canvas still takes, open or done (done: due or handed in within 7 days, or ticked); missing: any date.
  function progress(items, now = new Date(), n = 7, keep = null) {
    const set = items.filter((i) => i.due && tracked(i) && dayDiff(i.due, now) < n && !old({ ...i, done: false }, now)
      && (!i.done || !!keep?.has(i.id) || dayDiff(i.due, now) > -7 || (i.submittedAt && dayDiff(i.submittedAt, now, true) > -7))).sort(byDue);
    const done = set.filter((i) => i.done);
    return { done: done.length, total: set.length, got: ptsOf(done), pts: ptsOf(set), missing: items.filter((i) => work(i) && i.missing).length, items: set };
  }
  // The bar's fill for one perCourse() entry, 0-100: nothing counted is empty; solid only when all of it is done and nothing is late or old.
  const fill = (c) => (!c.week.total ? 0 : c.week.done < c.week.total || !(c.late || c.old) ? (100 * c.week.done) / c.week.total : 90);
  const nextExam = (items, now = new Date()) => live(items).filter((i) => !i.done && isExam(i) && i.due > now).sort(byDue)[0] || null;
  const late = (i, now) => !isOwn(i) && (i.missing || (!!i.due && i.due < now) || old({ ...i, done: false }, now));
  const views = (items, now = new Date(), exam = null, keep = null) => {
    const k = (i) => +(i.submittedAt || (i.due && (i.due < now ? i.due : startOfDay(now)))), w = (i) => work({ ...i, done: false }) && (!i.done || !!keep?.has(i.id)), od = (i) => old({ ...i, done: false }, now); // open, or ticked since the last load
    return { before: exam ? items.filter((i) => w(i) && i.due && i.due < exam.due && !isExam(i) && !od(i)).sort(byDue) : [],
      missing: items.filter((i) => w(i) && late(i, now)).sort((a, b) => od(a) - od(b) || byClose(a, b)),
      done: items.filter((i) => tracked(i) && (i.done || !!keep?.has(i.id))).sort((a, b) => k(b) - k(a) || byDue(a, b)) }; }; // newest first: handed in, else due (a future due counts as today, under tonight's hand-ins)
  const examsOpen = (items, now = new Date(), ahead = 0) => live(items)
    .filter((i) => isEv(i) && !i.done && !i.allDay && isExam(i) && i.due && i.due - now <= ahead && runsUntil(i.due, i.end) > now)
    .sort((a, b) => runsUntil(a.due, a.end) - runsUntil(b.due, b.end));
  // Do this now, one ranking (never an own to-do): by close, work closing in 24 h and exams within 2 h (.exam: stand-in quiz -> event); then points per hour left. Never old.
  const takeHome = (e) => /take[-\s]?home/i.test(e.title) || runsUntil(e.due, e.end) - e.due > 4 * 36e5; // a sit-down exam is 2-3 h
  const shut = (i, now) => (i.due >= now ? i.due : i.lockAt || new Date(+i.due + 28 * DAY));
  const picks = (items, now = new Date()) => { const at = new Map(), exam = new Map(), key = (i) => at.get(i) ?? shut(i, now);
    const ex = examsOpen(items, now, 2 * 36e5).flatMap((e) => { const q = examQuiz(items, e, now) || (takeHome(e) && e); if (!q) return [];
      if (q !== e) exam.set(q, e); at.set(q, e.due > now ? e.due : runsUntil(e.due, e.end)); return [q]; });
    const w = items.filter((i) => work(i) && !isOwn(i) && i.due && !old(i, now) && !ex.includes(i)), soon = (i) => (i.due >= now || !!i.lockAt) && key(i) - now <= DAY;
    return Object.assign([...w.filter(soon), ...ex].sort((a, b) => key(a) - key(b) || pts0(b) - pts0(a) || byDue(a, b))
      .concat(w.filter((i) => !soon(i) && !isExam(i)).sort((a, b) => pts0(b) / (key(b) - now) - pts0(a) / (key(a) - now) || byDue(a, b))), { exam }); };
  // Why the pick is first: "Due tonight 5 PM, late until 11:59 PM", "Exam starts 10 AM" (e: the event its quiz stands in for), "Was due Dec 12 11:59 PM, no close date".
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
  const clock = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  // "Tue, Dec 15, 12:00 AM" (Peek, tooltips): work due at 00:00 reads "Mon, Dec 14, Midnight"; ev: an event's midnight starts its day; allDay: "All day".
  const fullAt = (d, ev = false, allDay = false) => { const x = dueDay(d, ev); return `${x.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}, ${allDay ? 'All day' : x === d ? clock(d) : 'Midnight'}`; };
  // "9:42 PM" today, "Wed 9:42 PM" within the last 6 days, else "Dec 3, 9:42 PM".
  const stamp = (d, now = new Date()) => { const n = dayDiff(d, now, true);
    return n === 0 ? clock(d) : n > -7 && n < 0 ? `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${clock(d)}` : `${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${clock(d)}`; };
  // Exam meta: "10:00 AM–12:00 PM, Benton 102" (end on another day: "9:00 AM–Sun 9:00 AM"). Only the parts Canvas gave; '' if neither.
  const examWhere = (it) => [it.end && it.due && it.end > it.due ? `${clock(it.due)}–${dayDiff(it.end, it.due, true) ? `${it.end.toLocaleDateString(undefined, { weekday: 'short' })} ` : ''}${clock(it.end)}` : '', it.location || ''].filter(Boolean).join(', ');

  // ---- Own to-dos: "study CHM 141 Sun 7 PM" -> {title, due}, day/time at the end ("at 3 PM", "on Fri" too). No day: today (past: tomorrow); no time: 11:59 PM.
  const TIME = /\s(?:(?:at|by|on)\s)?(?:(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*([ap])\.?m\.?|(noon|midnight))$/i;
  const WDAY = /\s(?:(?:on|by)\s)?(today|tonight|tomorrow|tmrw|sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)$/i;
  const ownParse = (text, now = new Date()) => { const all = String(text ?? '').trim().replace(/\s+/g, ' '); let s = ` ${all}`;
    const take = (re) => { const x = re.exec(s); if (x) s = s.slice(0, x.index); return x; }, t = take(TIME), w = take(WDAY)?.[1].toLowerCase(), tm = t || take(TIME);
    const [add, roll] = !w ? [0, 1] : /^to(day|night)/.test(w) ? [+(w === 'tonight' && /a/i.test(tm?.[3] ?? '')), 0] : /^t(omorrow|mrw)/.test(w) ? [1, 0] : [(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.slice(0, 3)) - now.getDay() + 7) % 7, 7];
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, !tm ? 23 : tm[4] ? (/^n/i.test(tm[4]) ? 12 : 24) : (tm[1] % 12) + (/p/i.test(tm[3]) ? 12 : 0), tm ? +(tm[2] || 0) : 59);
    if (due < now) due.setDate(due.getDate() + roll); return { title: (s.trim() || all).slice(0, 200), due }; };
  // Kept on this device as [{id: 'own-<ms>', title, due: ms}], at most 100, re-checked on read; rendered as Canvas planner notes, never sent to Canvas.
  const ownValid = (l) => (Array.isArray(l) ? l : []).filter((o) => isObj(o) && /^own-\d+$/.test(o.id) && typeof o.title === 'string' && o.title.trim() && Number.isFinite(o.due) && o.due > 0 && o.due < 7.3e12).slice(-100).map((o) => ({ id: o.id, title: o.title.slice(0, 200), due: o.due, ...(typeof o.blk === 'string' && o.blk.length < 99 && { blk: o.blk }) }));
  const ownItems = (l) => ownValid(l).map((o) => Object.assign(normalize({ plannable_type: 'planner_note', plannable_id: o.id, course_id: null, plannable: { title: o.title, todo_date: new Date(o.due).toISOString() } }), o.blk && { blk: o.blk })), isOwn = (it) => /^planner_note:own-\d+$/.test(it?.id);
  // Saves that finished after a load started win over that load's older answer from Canvas.
  const overlay = (items, saved, startedAt) => items.map((i) => (saved[i.id]?.at >= startedAt ? { ...i, done: saved[i.id].done, overrideId: saved[i.id].overrideId } : i));
  const neighbors = (ids, id) => { const i = ids.indexOf(id); return i < 0 ? [] : [...ids.slice(i + 1), ...ids.slice(0, i).reverse()]; };
  const search = (items, q, label = (i) => i.course) => { q = String(q ?? '').trim().toLowerCase(); return q ? items.filter((i) => `${i.title}\n${label(i)}`.toLowerCase().includes(q)) : items; };
  // A tab coming back after 30+ min refetches; sooner, it just repaints against the clock. at=0 means never loaded.
  const stale = (at, t, ms = 30 * 6e4) => +t - at > ms;
  const closeWord = (lock, now = new Date()) => (!lock || dayDiff(lock, now) !== 0 ? '' : dueDay(lock).getHours() >= 17 ? 'tonight' : 'today');
  // ["5 overdue", ", 2 can still be turned in (40 pts), 1 closes tonight."] ([] with none): the count goes red. miss: the Missing tab's list, so 5 is its count; 2: not closed or old.
  const overdueLine = (items, now = new Date(), miss = views(items, now).missing) => { const o = miss.filter((i) => !old({ ...i, done: false }, now)); if (!miss.length) return [];
    const pts = ptsOf(o), w = o.map((i) => closeWord(i.lockAt, now)).filter(Boolean), n = w.length;
    return [`${miss.length} overdue`, `, ${o.length || 'none'} can still be turned in${pts ? ` (${pts} pt${pts === 1 ? '' : 's'})` : ''}${n ? `, ${n} close${n === 1 ? 's' : ''} ${w.includes('today') ? 'today' : 'tonight'}` : ''}.`]; };
  // Headline sentence after the overdue count. where = ' in ECE 306' (already escaped) or ''. Points are numbers from summary.
  const headline = (s, where = '') => (!s.week ? `Nothing due${where} in the next 7 days.`
    : `${s.week} due${where} in the next 7 days${s.points ? `, worth ${s.points} point${s.points === 1 ? '' : 's'}` : ''}.`);
  // "Since you last looked": a snapshot keeps ids, due times, graded and feedback flags only (no titles, events or announcements).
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
  // Reminders: open, unsubmitted work due in the next 8 days as minimal records for the service worker, links absolute; label: the course as listed.
  const absUrl = (u, origin) => { try { return u ? new URL(u, origin).href : null; } catch { return null; } };
  const remindList = (items, now, origin, label = (i) => i.course) => items.filter((i) => work(i) && !i.submitted && i.due && i.due > now && i.due - now <= 8 * DAY)
    .map((i) => ({ id: i.id, title: i.title, course: label(i), url: absUrl(i.url, origin), due: +i.due }));
  // The stored list belongs to one Canvas user: a push from another user (or signed out, uid null) replaces it and forgets sent notices.
  const remindSave = (stored, uid, items) => ({ rlist: items, ruid: uid ?? null, rsent: (stored.ruid ?? null) === (uid ?? null) ? plain(stored.rsent) : {} });
  // Stored reminder records: only well-formed ones, so one bad entry can't throw mid-run (and re-fire the notices before it).
  const remindValid = (list) => (Array.isArray(list) ? list : []).filter((r) => r && typeof r.id === 'string' && typeof r.title === 'string' && typeof r.course === 'string'
    && (r.url == null || typeof r.url === 'string') && Number.isFinite(r.due));
  // Notices due now: one 24 h (only if more than 6 h out) and one 3 h, keyed id@due so a moved due fires again. sent = {key: ms} already shown.
  const reminders = (list, now, sent = {}) => remindValid(list).flatMap((r) => { const ms = r.due - now;
    const w = ms > 0 && ms <= 3 * 36e5 ? 3 : ms > 6 * 36e5 && ms <= 24 * 36e5 ? 24 : 0, key = `${r.id}@${r.due}:${w}`;
    return w && !sent[key] ? [{ key, ...r }] : []; });
  // The worker's next notice: the earliest due - 24 h or due - 3 h after now, as { at, r }, or null (a future 24 h time is 6 h+ out, as reminders()).
  const nextReminder = (list, now) => { let best = null;
    for (const r of list) for (const at of [r.due - 24 * 36e5, r.due - 3 * 36e5]) if (at > now && (!best || at < best.at)) best = { at, r }; return best; };
  // Due text for a notice, on the same day as the list (dueDay): due Sun 00:00 reads "Sat 11:59 PM".
  const dueText = (ms) => { const d = dueDay(new Date(ms)); return `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${clock(d)}`; };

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
    const start = new Date(now - 28 * DAY).toISOString(), end = new Date(+now + 60 * DAY).toISOString(); // the fold's 28 days: late work keeps its planner id
    let partial = false; // missing_submissions failed: the list is honest but incomplete
    const [raw, missing, courses, colors] = await Promise.all([
      getAll(`/api/v1/planner/items?start_date=${start}&end_date=${end}&per_page=100`),
      getAll('/api/v1/users/self/missing_submissions?filter[]=submittable&include[]=planner_overrides&include[]=course&per_page=100').catch(() => ((partial = true), [])),
      getAll('/api/v1/courses?enrollment_state=active&include[]=total_scores&per_page=100').catch(() => []),
      getJSON('/api/v1/users/self/colors').then((r) => r.data?.custom_colors || {}, () => ({})),
    ]);
    // Array with .partial and .spans (every course's Canvas start and end, listed work or not: break mode) the UI reads before D.overlay maps it (JSON drops them).
    const cm = courseMap(courses);
    return Object.assign(merge(raw, missing, cm, colors), { partial, spans: Object.values(cm).map((c) => c.span).filter(Boolean) });
  }
  const scoreOf = (v) => ((typeof v === 'number' || typeof v === 'string') && num(v) >= 0 ? num(v) : null); // no booleans or negatives
  const gradeOf = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
  // GET /courses?include[]=total_scores -> {id: {code, score, grade}}: the student enrollment's computed_current_score, never recomputed; null if none.
  const courseMap = (courses) => Object.fromEntries((Array.isArray(courses) ? courses : []).filter((c) => isObj(c) && c.id != null).map((c) => {
    const ens = (Array.isArray(c.enrollments) ? c.enrollments : []).filter((e) => isObj(e) && /^student/i.test(e.type || ''));
    const en = ens.find((e) => scoreOf(e.computed_current_score) != null) || ens[0] || {}; // cross-listed: the section with a score
    return [c.id, { code: shortCode(c.course_code || c.name), section: section(c.course_code), score: scoreOf(en.computed_current_score), grade: gradeOf(en.computed_current_grade), span: typeof c.start_at === 'string' && typeof c.end_at === 'string' ? [c.start_at, c.end_at] : null }];
  }));
  // A cache's "at": a real time, not in the future (a forged or skewed one would never look stale).
  const okAt = (at, t = Date.now()) => Number.isFinite(at) && at >= 0 && at <= +t;
  // Session cache {uid, at, items, partial}: only its own Canvas user gets it back. Any page script can write there: href, style and API paths re-checked.
  const fixDate = (v) => { const d = new Date(typeof v === 'string' ? v : NaN), y = d.getFullYear(); return y > 2000 && y < 2200 ? d : null; }; // JSON dates are strings; no 1969
  const fixItem = (i) => ({ ...i, due: fixDate(i.due), end: fixDate(i.end), lockAt: fixDate(i.lockAt), submittedAt: fixDate(i.submittedAt), location: i.location == null ? null : String(i.location), points: num(i.points), score: scoreOf(i.score), grade: gradeOf(i.grade),
    title: String(i.title ?? ''), section: i.section == null ? null : String(i.section), type: String(i.type ?? ''), course: String(i.course ?? ''), unread: Number.isInteger(i.unread) && i.unread > 0 ? i.unread : 0, overrideId: pos(i.overrideId), plannableId: pos(i.plannableId), got: num(i.got), // ids go into API paths
    url: typeof i.url === 'string' && sameOrigin(i.url) ? i.url : null, color: hex(i.color) });
  const readCache = (raw, uid, t = Date.now(), fix = fixItem) => { const c = json(raw, null); // stored JSON: unreadable is no cache
    return !isObj(c) || uid == null || uid === '' || String(c.uid) !== String(uid) || !Array.isArray(c.items) || !okAt(c.at, t) ? null : { at: c.at, partial: !!c.partial, items: c.items.filter(isObj).map(fix) }; };
  // The course filter goes by id, never the short code: "ECE 306 A" and "ECE 306 L" are two courses. No id (Personal): by name.
  const courseKey = (i) => (i.courseId != null ? String(i.courseId) : `~${i.course}`);
  function courseOpts(items) {
    const by = new Map(), n = {};
    for (const i of items) if (!by.has(courseKey(i))) by.set(courseKey(i), i);
    for (const i of by.values()) n[i.course] = (n[i.course] || 0) + 1;
    return [...by].map(([key, i]) => ({ key, label: n[i.course] > 1 && i.section ? `${i.course} ${i.section}` : i.course })).sort((a, b) => a.label.localeCompare(b.label));
  }
  // Saved course filter that isn't a current course key with a bar segment (blank, an old short-code string, ~Personal) means All courses.
  const courseFilter = (saved, courses) => (courses.includes(saved) && saved[0] !== '~' ? saved : '');
  const loadError = (e, hasList) => (e.status === 401 ? 'Canvas signed you out. Reload the page and sign in to update this list.'
    : hasList ? `Couldn't update from Canvas (${e.message}). Showing the last saved list.`
      : `Canvas+ couldn't load your Canvas work (${e.message}). Refresh to try again.`);

  // Temporary, for the tester round: "Send feedback" opens the student's own mail app to Josh. Only the version goes in; nothing is sent by Canvas+.
  // ponytail: one hard-coded address; remove (with its two buttons in ui.js) before the public release.
  const FEEDBACK = 'mrwardjo@gmail.com';
  const feedbackMail = (version = 'dev') => `mailto:${FEEDBACK}?subject=${encodeURIComponent(`Canvas+ for Miami feedback (${version})`)}&body=${encodeURIComponent('What worked, what was confusing, what you wish it did:\n\n')}`;

  // ---- Instructors: who to email about a course ----
  const EMAIL = /^[a-z0-9._+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i; // goes into mailto: hrefs, so nothing but address characters
  // A person's @miamioh.edu address from syllabus HTML, only where it names them (hallt, smithj2, thall, first.last) and fits no other staff; none or two: null.
  const fits = (name, local) => {
    const ps = String(name ?? '').toLowerCase().split(/[\s,]+/).map((p) => p.replace(/[^\p{L}]/gu, '')).filter((p) => p.length >= 2), [f, l] = [ps[0], ps.at(-1)];
    return ps.length >= 2 && new RegExp(`^(${l}(${f[0]}[a-z]?)?|${f[0]}\\.?${l}|${f}\\.${l})\\d*$`, 'u').test(local);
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
  const ask = (it, course) => { const to = (r) => (course?.people || []).filter((p) => p.role === r && p.email).map((p) => p.email);
    const opts = [['ta', to('ta')], ['teacher', to('teacher')]].filter(([, l]) => l.length); return isExam(it) ? opts.reverse() : opts; };
  // mailto for a row: subject "ECE 304: Lab 11 report" (title up to its colon), body has the absolute assignment link. Docket sends nothing.
  const askMail = (it, to, origin, url = absUrl(it.url, origin)) => `mailto:${to.join(',')}?subject=${encodeURIComponent(`${it.course}: ${titleHead(it.title)}`.replace(/[\u0000-\u001f\u007f]+/g, ' '))}`
    + `&body=${encodeURIComponent(`About ${it.title}${url ? `\r\n${url}` : ''}\r\n\r\n`)}`;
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
  // The student's private Canvas calendar feed (profile's calendar.ics): only https on this Canvas origin, a /feeds/calendars/*.ics path, nothing else; else null (the feature hides).
  const calFeed = (u, origin) => { try { const x = new URL(u); return x.protocol === 'https:' && x.origin === origin && !x.username && !x.password && !x.search && !x.hash && /^\/feeds\/calendars\/[\w.-]+\.ics$/.test(x.pathname) ? x.href : null; } catch { return null; } };
  const loadFeed = () => getJSON('/api/v1/users/self/profile').then((r) => calFeed(r.data?.calendar?.ics, location.origin)); // read only; Docket never fetches the feed
  // Subscribe links, built only from a checked feed. webcal: Docket's one non-https link.
  const webcal = (f) => f.replace(/^https:/, 'webcal:'), googleCal = (f) => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal(f))}`;
  const outlookCal = (f) => `https://outlook.office.com/calendar/0/addfromweb?url=${encodeURIComponent(f)}&name=Canvas%20deadlines`;
  // "ECE 306 A FS26" -> "ECE 306". Leaves anything it doesn't recognise alone.
  const shortCode = (s) => (s = String(s ?? ''), (s.match(/^[A-Z]{2,4}\s?\d{3}[A-Z]?/) || [s])[0]);
  // "ECE 306 L FS26" -> "L": the section after the short code (1-3 letters or digits), else null.
  const section = (s) => (String(s ?? '').match(/^[A-Z]{2,4}\s?\d{3}[A-Z]?\s+([A-Z0-9]{1,3})\b/) || [])[1] || null;
  const csrf = () => decodeURIComponent((document.cookie.match(/(?:^|;\s*)_csrf_token=([^;]+)/) || [])[1] || '');
  // Mark done / not done in Canvas's own planner, so the checkmark shows up in the Canvas app too.
  async function setDoneCanvas(item, done) {
    const o = item.overrideId, r = await getJSON(`/api/v1/planner/overrides${o ? `/${o}` : ''}`, { method: o ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf() }, body: JSON.stringify({ ...(!o && { plannable_type: item.type, plannable_id: item.plannableId }), marked_complete: done }) });
    return r.data?.id ?? item.overrideId;
  }

  // ---- Peek: the assignment when there is one, else the quiz or discussion. Only numbers go into the path.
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
  // Peek's Status (with detail() d: "Graded, 8.67 of 10 pts") or a Done row's (done: "Graded 18/20", "Marked done"); redo and excused win.
  const statusText = (it, d, now = new Date(), done = false) => { const pts = it.points ?? d?.points, got = done ? it.got : d?.score;
    return it.redo || d?.redo ? 'Redo requested' : it.excused || d?.excused ? 'Excused'
      : it.graded ? `Graded${got == null ? '' : done ? ` ${r2(got)}${pts ? `/${r2(pts)}` : ' pts'}` : `, ${r2(got)}${pts ? ` of ${r2(pts)}` : ''} pts`}`
      : it.submitted || (done && it.submittedAt) ? `Submitted${it.submittedAt ? ` ${stamp(it.submittedAt, now)}` : ''}${done ? ', waiting for grade' : ''}`
      : done ? 'Marked done' : it.missing ? 'Missing' : 'Not submitted'; };
  // Canvas HTML -> safe HTML, no DOM: text escaped, only KEEP tags, no attributes but an a's https href (new tab); MUTE tags lose content.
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

  // "Preview a busy week": the sample week (src/sample.js) as mount's sample source. Reads only S: no network, no storage, nothing sent to Canvas.
  const sampleSource = (S) => ({ load: async (now) => merge(S(now), S.missing(now), courseMap(S.rawCourses), S.colors), detail: async (it) => S.details[it.title] || {},
    people: () => Object.entries(S.users).map(([id, us]) => ({ id: +id, code: S.courses[id].code, section: S.courses[id].section || 'A', people: people(us, S.syllabi[id]) })) });
  // First-run tour (ui.js): per stop, [where, sentence] pairs in order; the first whose CSS matches on screen is the stop's area and copy.
  const TOUR = [[['.brk', 'During break, the top line says when the next term starts.'], ['.work > .sum', "The top line counts what's due this week across your courses."]],
    [['.now', 'Do this now is the one thing to start first, and why it comes first.']], [['.map', 'The next 14 days, one column each; pick a day to see only its work.']],
    [['#dk-view', 'Tick a box to mark it done; that tick is the only thing Docket sends to Canvas.']],
    [['#dk-view .row', 'Click a title to peek at it; Ask TA or Ask professor there starts an email or Canvas message.']],
    [['.grades:has(.sw)', "Grades by course; click a course's colour square to change its colour."], ['.grades', 'Grades by course, with your current letter and percent.']],
    [['.acad', "Miami's next dates, plus the deadlines for the parts of term you tick."]],
    [['.campus', "What's on at Miami this week, with For you picks for your major; Clubs has every club, with Greek life and Sports inside it."]],
    [['[data-act="settings"]', 'Settings has the theme, your deadlines in your own calendar, the busy-week preview and this tour again.']]];
  // The stop at or after i (dir -1: at or before) with an area on screen (has(css)), and its place among those: {i, k, n}; null when none is left.
  function tourStep(has, i, dir = 1) {
    const on = TOUR.map((_, j) => j).filter((j) => TOUR[j].some(([q]) => has(q))), at = dir > 0 ? on.find((j) => j >= i) : on.findLast((j) => j <= i);
    return at == null ? null : { i: at, k: on.indexOf(at) + 1, n: on.length };
  }
  const api = { TOUR, tourStep, sampleSource, counted, dayPlan, blockTitle, span, ownParse, ownValid, ownItems, isOwn, studySlots, picks, reason, fullAt, titleHead, fill, nextExam, views, detailUrl, loadDetail, detail, clean, finalsIn, closeWord, dropCode, examPairs, examQuiz, overdueLine, examCountdown, finals, board, runsUntil, dateOf, examWhen, ymd, ymdDate, plannable, planDays, prunePlans, planSet, perCourse, unplanned, DAY, startOfDay, dueDay, dayDiff, syllabusEmail, people, fixCourse, ask, askMail, feedbackMail, inboxUrl, loadInstructors, normalize, merge, relative, groups, days, isExam, countdown, heaviest, dayIds, summary, headline, progress, examsOpen, dayAt, examName, gradeRows, studyFirst, PALETTE, courseColors, themeOf, courseMap, old, closed, stamp, clock, esc, statusText, r2, ptsOf, examWhere, search, neighbors, stale, overlay, json, snapshot, since, nextLink, shortCode, loadCanvas, setDoneCanvas, userId, calFeed, loadFeed, webcal, googleCal, outlookCal, okAt, readCache, courseFilter, courseKey, courseOpts, section, loadError, remindList, remindSave, remindValid, plain, reminders, nextReminder, dueText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Docket = Object.assign(root.Docket || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
