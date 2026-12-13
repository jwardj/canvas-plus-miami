// Docket UI: renders into a shadow root so Canvas's CSS can't touch it (and ours can't leak out).
(function (root) {
  const D = root.Docket;
  const { esc, clock } = D; // one escaper and one clock, shared with docket.js
  const TYPE = { quiz: 'Quiz', discussion_topic: 'Discussion', wiki_page: 'Page', calendar_event: 'Event', planner_note: 'Note', assessment_request: 'Peer review' };
  const FALLBACK = ['#2F6FB3', '#7A4FA0', '#2E8A6A', '#B5651D', '#A3366B', '#4F6B7A'];

  // ev: a calendar event's midnight is the start of its day (12:00 AM), not the end of the one before.
  const time = (d, ev) => (D.dueDay(d, ev) === d ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Midnight');
  const date = (d, ev) => D.dueDay(d, ev).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); // midnight: the day it ends
  const wday = (d, ev) => D.dueDay(d, ev).toLocaleDateString(undefined, { weekday: 'short' });
  function when(it, group) {
    if (!it.due) return '';
    const ev = it.type === 'calendar_event';
    if (group === 'week') return `${wday(it.due, ev)}, ${it.allDay ? 'All day' : time(it.due, ev)}`;
    if (it.allDay) return group === 'later' || group === 'overdue' || group === 'done' ? `${date(it.due, ev)}, All day` : 'All day';
    if (group === 'later' || group === 'overdue' || group === 'done') return `${date(it.due, ev)}, ${time(it.due, ev)}`;
    return time(it.due, ev);
  }
  // Overdue work Canvas still takes says when it closes ("closes Sun 11:59 PM", "no close date"); old or closed work (in Missing) says how late.
  // Open work due within 6 h counts down. The absolute date (and how late) goes in title and screen-reader text.
  function whenSpan(it, group, t) {
    const open = it.due && group === 'overdue' && !it.done && it.type !== 'calendar_event' && !D.old(it, t), cw = open && D.closeWord(it.lockAt, t);
    const cls = `when${group === 'overdue' && (!open || cw) ? ' bad' : ''}`; // still accepted: red only when it closes today
    const rel = open ? (it.lockAt ? `closes ${cw ? `${cw} ` : ''}${D.dayAt(it.lockAt, t)}` : 'no close date')
      : it.due && !it.allDay && !it.done && it.type !== 'calendar_event' && (group === 'overdue' || it.due >= t) ? D.relative(it.due, t) : '';
    const full = it.due && `${open ? `${D.relative(it.due, t)}, due ` : ''}${date(it.due)}, ${time(it.due)}`;
    return rel ? `<span class="${cls}" title="${esc(full)}">${esc(rel)}<span class="sr">, ${esc(full)}</span></span>` : `<span class="${cls}">${esc(when(it, group))}</span>`;
  }
  const ago = (ms, m = Math.round(ms / 6e4)) => (m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`);

  function mount(host, opts) {
    const { load, setDone = async () => null, css, cacheKey = 'docket:v1', now = () => new Date(), campus = null, user = null, remind = null, people = null, detail = null } = opts;
    const C = root.Campus;
    const shadow = host.attachShadow({ mode: 'open' });
    // link added once: no restyle flash per render. The status span lives outside .app so re-renders never replace it (and re-announce).
    shadow.innerHTML = `<link rel="stylesheet" href="${esc(css)}"><div class="app"></div><span class="sr" role="status" aria-live="polite"></span>`;
    const app = shadow.querySelector('.app'), say = (m) => { shadow.querySelector('[role="status"]').textContent = m; };
    const state = { open: {}, items: [], course: localStorage.getItem('docket:course') || '', at: 0, error: '', loading: true, saving: {}, saved: {},
      cev: [], cdates: [], cat: 0, cerr: '', cpartial: '', mpartial: false, cloading: false, cday: null, kind: localStorage.getItem('docket:kind') || '', call: false, q: '', remind: false, keep: new Set(), badPh: new Set(), people: [], pat: 0, popen: {}, copied: '', target: D.target(localStorage.getItem('docket:target')), plans: {}, planKey: null, walk: null, weekAll: false, peek: null, view: 'all', skip: [] }; // skip: "Not now" ids this session, in the order skipped
    let det = new Map(); // Peek: item id -> null (loading), {d} or {err}; a new map on every load and sign-out
    // Reads one item's details into the map current when it starts, so an answer that lands after a refresh never fills the new map.
    const fetchDet = (it) => { const m = det; if (!detail || !D.detailUrl(it) || m.has(it.id)) return;
      m.set(it.id, null); detail(it).then((d) => m.set(it.id, { d }), () => m.set(it.id, { err: true })).then(() => m === det && state.peek === it.id && render()); };
    const colorOf = (it) => it.color || FALLBACK[Math.abs(String(it.courseId ?? it.course).split('').reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % FALLBACK.length];

    localStorage.removeItem('docket:v1'); // the item cache used to live here; it now ends with the tab
    // Stale-while-revalidate, but only for the same Canvas user: the cache waits for user() and is dropped on any mismatch.
    const raw = sessionStorage.getItem(cacheKey), praw = people && sessionStorage.getItem('docket:people');
    if (raw || praw) (user ? user().catch(() => null) : Promise.resolve(null)).then((id) => {
      const pc = !state.pat && praw && D.readCache(praw, id, +now(), D.fixCourse); // instructors: same per-user rule as the work list
      if (pc) { state.people = pc.items; state.pat = pc.at; state.puid = id; render(); }
      if (!raw || state.at || sessionStorage.getItem(cacheKey) !== raw) return; // a load (or sign-out) already landed or replaced it
      const c = D.readCache(raw, id, +now());
      if (!c) return sessionStorage.removeItem(cacheKey);
      state.uid = id; state.items = c.items; state.at = c.at; state.mpartial = c.partial; loadPlans();
      if (state.loadErr) state.error = D.loadError(state.loadErr, true); // the load failed first: now a saved list is on screen
      render();
    });
    // Reminders are off until the stored choice says otherwise; the service worker gets only remindList records.
    // Every push carries the Canvas user id: the worker never fires another user's list. Signed out pushes an empty list.
    // Course labels as the picker shows them: "ECE 306 L" when two courses share a code, instructor-only courses included.
    const courseLabels = () => new Map(D.courseOpts(state.items.concat(state.people.map((c) => ({ courseId: c.id, course: c.code, section: c.section ?? null })))).map((c) => [c.key, c.label]));
    const pushRemind = () => { if (!remind || !state.remind || !state.uid) return; const l = courseLabels();
      remind.push(D.remindList(state.items, now(), location.origin, (i) => l.get(D.courseKey(i)) ?? i.course), state.uid); };
    remind?.get().then((on) => { state.remind = !!on; render(); }, () => {});
    state.sev = C ? C.fromSaved(localStorage.getItem('docket:saved-ev'), now()) : []; // saved campus events, pruned on load
    const keepSaved = () => localStorage.setItem('docket:saved-ev', JSON.stringify(state.sev));
    if (C) keepSaved();
    if (state.kind === 'saved' && !state.sev.length) state.kind = ''; // nothing left to show under "Saved"
    try { const c = JSON.parse(sessionStorage.getItem('docket:campus') || 'null'), evs = C?.fromCache(c?.events); if (evs && D.okAt(c.at, +now())) Object.assign(state, { cev: evs, cdates: C.fromCache(c.dates) || [], cat: c.at, cpartial: c.partial }); } catch { /* refetch */ }

    // Campus events: public Miami calendars, refreshed at most hourly (they change slowly).
    async function refreshCampus(force) {
      if (!campus || state.cloading || (!force && state.cat && +now() - state.cat < 36e5)) return;
      state.cloading = true; state.cerr = ''; render();
      try {
        const r = await campus();
        Object.assign(state, { cev: r.events || [], cdates: r.dates || [], cat: +now(), cpartial: r.partial || '' });
        sessionStorage.setItem('docket:campus', JSON.stringify({ at: state.cat, events: state.cev, dates: state.cdates, partial: state.cpartial }));
      } catch (e) {
        state.cerr = `Couldn't load campus events (${e.message}). Your coursework above is not affected.`;
      }
      state.cloading = false; render();
    }

    // Instructors: refetched after a load at most every 6 h per user. A failure keeps what's shown and says nothing.
    async function refreshPeople() {
      if (!people || !state.uid || (state.puid === state.uid && +now() - state.pat < 6 * 36e5)) return;
      try {
        state.people = await people(); state.pat = +now(); state.puid = state.uid;
        sessionStorage.setItem('docket:people', JSON.stringify({ uid: state.uid, at: state.pat, items: state.people }));
        render();
      } catch { /* quiet: the work list never depends on this */ }
    }

    async function refresh() {
      state.loading = true; state.error = ''; state.loadErr = null; render();
      try {
        const started = Date.now();
        const got = await load(now()); det = new Map(); // Peek re-reads details from the fresh load
        for (const id of state.keep) if (!(state.saved[id]?.at >= started)) state.keep.delete(id); // a tick saved mid-load stays struck through
        state.items = D.overlay(got, state.saved, started); state.saved = {}; state.mpartial = !!got.partial;
        state.at = +now(); // same clock as render, so "Updated N min ago" and staleness agree
        const pk = state.peek && state.items.find((i) => i.id === state.peek); if (pk) fetchDet(pk); // the open Peek reads again
        state.uid = user ? await user().catch(() => null) : null; // read every load: another login in this tab gets its own cache
        loadPlans();
        sessionStorage.setItem(cacheKey, JSON.stringify({ uid: state.uid, at: state.at, items: state.items, partial: state.mpartial }));
        await seenBaseline().catch(() => {}); // storage full or blocked: just no "since" line
        pushRemind();
        refreshPeople();
      } catch (e) {
        if (e.status === 401) { det = new Map(); sessionStorage.removeItem(cacheKey); sessionStorage.removeItem('docket:people'); state.people = []; state.pat = 0; state.items = []; state.at = 0; state.uid = null; loadPlans(); if (state.remind) remind?.push([], null); } // signed out: drop the old login's list and reminders
        state.loadErr = e; state.error = D.loadError(e, state.items.length > 0);
      }
      state.loading = false; render();
    }

    // Baseline: written on the first ever load (or when the stored one is unreadable), then advanced only by Dismiss.
    // The user id is read every load, so another login in this tab never diffs against someone else's snapshot.
    async function seenBaseline() {
      state.seen = null;
      const id = state.uid;
      if (id == null || id === '') return; // no Canvas user id: no snapshot, no line
      state.seenKey = `docket:seen:${id}`;
      let s = null;
      try { s = JSON.parse(localStorage.getItem(state.seenKey) || 'null'); } catch { /* unreadable: reset below */ }
      if (!s || !Number.isFinite(s.at) || s.at > +now() || !s.items || typeof s.items !== 'object') seenReset(); else state.seen = s;
    }
    // Plans: {id: 'yyyy-mm-dd'} per Canvas user in this page's localStorage; pruned (and saved) on every load. No user id: none kept.
    function loadPlans() {
      state.planKey = state.uid == null || state.uid === '' ? null : `docket:plan:${state.uid}`;
      let p = {};
      try { p = state.planKey ? JSON.parse(localStorage.getItem(state.planKey) || '{}') : {}; } catch { /* unreadable: start empty */ }
      state.plans = D.prunePlans(p, state.items, now());
      try { if (state.planKey) localStorage.setItem(state.planKey, JSON.stringify(state.plans)); } catch { /* storage full: plans last this page */ }
    }
    // One change at a time, applied to what's stored now, so a stale tab never overwrites another tab's plans.
    const savePlans = (id, day) => { if (!state.planKey) return;
      try { state.plans = D.planSet(localStorage.getItem(state.planKey), id, day); localStorage.setItem(state.planKey, JSON.stringify(state.plans)); } catch { /* storage full: plans last this page */ } };
    // "Today", "Tomorrow" ("today" in a row: "Do today"), else the weekday ("Tue"); planDays never reaches a week out.
    const dayLabel = (s, t, low) => { const d = D.ymdDate(s), i = Math.round((d - D.startOfDay(t)) / D.DAY), w = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : wdFmt.format(d); return low && i < 2 ? w.toLowerCase() : w; };
    function seenReset() { state.seen = D.snapshot(state.items, now()); localStorage.setItem(state.seenKey, JSON.stringify(state.seen)); }

    // "Since Tue: 2 new (A, B), 1 moved (Lab 11 report is now Tue, Dec 15 11:59 PM), 1 graded (C with feedback), 1 new feedback (D)". Every title links to its item.
    // Uses every item, not the course filter, so Dismiss never clears changes the student couldn't see.
    // Since folds to one line; open or closed is remembered (docket:open-since).
    const opened = (k) => (localStorage.getItem(`docket:open-${k}`) === '1' ? 'open' : '');
    const short = (it) => { const t = D.dropCode(it.title), x = esc(t.split(':')[0] || t); return it.url ? `<a href="${esc(it.url)}">${x}</a>` : x; }; // "Lab 11 report: ..." -> "Lab 11 report"
    // "today", "tomorrow", a weekday this week, else the date.
    const dayWord = (e, t) => { const ev = e.type === 'calendar_event', c = D.examCountdown(e, t); return c === 'today' || c === 'tomorrow' ? c : D.dayDiff(e.due, t, ev) < 7 ? wday(e.due, ev) : date(e.due, ev); };
    function sinceHtml(t) {
      if (!state.seen) return '';
      const ch = D.since(state.items, state.seen, t);
      if (!ch.new.length && !ch.moved.length && !ch.graded.length && !ch.feedback.length) return '';
      const part = (l, word) => `${l.length} ${word} (${l.map((it) => short(it) + (word === 'moved' ? esc(` is now ${date(it.due)} ${time(it.due)}`) : (word === 'graded' || word === 'new') && it.newFeedback ? ' with feedback' : '')).join(', ')})`;
      const kinds = [[ch.new, 'new'], [ch.moved, 'moved'], [ch.graded, 'graded'], [ch.feedback, 'new feedback']].filter(([l]) => l.length);
      const at = new Date(state.seen.at);
      const label = +D.startOfDay(at) === +D.startOfDay(t) ? clock(at)
        : at.toLocaleDateString(undefined, t - at < 6 * D.DAY ? { weekday: 'short' } : { month: 'short', day: 'numeric' });
      return `<div class="since"><details data-fold="since" ${opened('since')}><summary>${esc(`Since ${label}: ${kinds.map(([l, w]) => `${l.length} ${w}`).join(', ')}`)}</summary>
        <p>${kinds.map(([l, w]) => part(l, w)).join(', ')}</p></details><button type="button" data-act="dismiss" aria-label="${esc(`Dismiss changes since ${label}`)}">Dismiss</button></div>`;
    }

    function row(it, group, next, t) {
      const tags = group === 'done' ? `<span>${esc(D.doneText(it, t))}</span>` : [
        TYPE[it.type],
        D.isExam(it) ? `<span><b class="tag">Exam</b>${it.done ? '' : ` ${esc(D.examCountdown(it, t))}`}</span>` : '',
        D.isExam(it) && D.examWhere(it) ? `<span>${esc(D.examWhere(it))}</span>` : '',
        D.isExam(it) && !it.done && it.score != null && D.examCountdown(it, t) ? `<span>${esc(D.standing(it.score, it.grade, state.target, true))}</span>` : '',
        it.missing && !it.done ? '<b class="tag bad">Missing</b>' : '',
        D.closed(it, t) && !it.done ? '<b class="tag">Closed</b>' : '',
        it.late ? '<b class="tag">Late</b>' : '',
        it.newFeedback ? '<b class="tag">New feedback</b>' : '',
        it.unread ? `<b class="tag">${esc(it.unread)} new repl${it.unread === 1 ? 'y' : 'ies'}</b>` : '',
      ].filter(Boolean).join(' ');
      // Ask: mailto links to the course's TAs or professor, shown on hover/focus; default role first.
      const asks = D.ask(it, byCourse.get(String(it.courseId))).map(([r, to]) => { const who = r === 'ta' ? (to.length > 1 ? 'TAs' : 'TA') : 'professor';
        return `<a class="ask" data-k="${esc(`ask:${it.id}:${r}`)}" href="${esc(D.askMail(it, to, location.origin))}" aria-label="${esc(`Ask ${who} about ${it.title}, by email`)}">Ask ${who}</a>`; }).join('');
      const saving = it.id in state.saving, done = saving ? state.saving[it.id] : it.done; // a pending save wins over a refresh
      // Do on: a quiet native select, shown on hover/focus until a day is picked, then "Do Tue".
      const days = state.planKey && !done && D.plannable(it, t) ? D.planDays(it, t) : null, pl = days && plans[it.id];
      const plan = days ? `<span class="plan${pl ? ' on' : ''}">${pl ? 'Do ' : ''}<select data-plan="${esc(it.id)}" data-k="${esc(`plan:${it.id}`)}" aria-label="${esc(`Do ${it.title} on`)}">${pl ? '' : '<option value="" selected>Do on…</option>'}${days.map((d) => `<option value="${d}" ${d === pl ? 'selected' : ''}>${esc(dayLabel(d, t, true))}</option>`).join('')}${pl ? '<option value="">Not planned</option>' : ''}</select></span>` : '';
      return `<li class="row${done && (group !== 'done' || state.keep.has(it.id) || saving) ? ' done' : ''}${next ? ' next' : ''}" style="--c:${esc(colorOf(it))}" data-row="${esc(it.id)}">
        ${it.type === 'calendar_event' && !done ? '<span></span>' : `<input type="checkbox" data-id="${esc(it.id)}" ${done ? 'checked' : ''} ${saving ? 'aria-disabled="true"' : ''} aria-label="Mark ${esc(it.title)} ${done ? 'not done' : 'done'}">`}
        <span class="rule" aria-hidden="true"></span>
        <span class="main">
          ${it.url ? `<a class="title" href="${esc(it.url)}"${state.peek === it.id ? ' aria-current="true"' : ''}>${esc(it.title)}</a>` : `<span class="title">${esc(it.title)}</span>`}
          <span class="meta"><span class="course">${esc(labels.get(D.courseKey(it)) ?? it.course)}</span> ${tags}${plan}${asks ? `<span class="asks">${asks}</span>` : ''}</span>
        </span>
        ${whenSpan(it, group !== 'planned' ? group : (it.end || it.due) < t ? 'overdue' : D.dayDiff(it.due, t) < 7 ? 'week' : 'later', t)}
        <span class="pts">${it.points ? `${+it.points} pts` : ''}</span>
      </li>`;
    }

    // Plan the rest: one unplanned item at a time, inline under the progress line. ids are fixed when it opens.
    function walkHtml(t) {
      const w = state.walk;
      if (!w) return '';
      let it;
      while (w.i < w.ids.length && !(it = state.items.find((x) => x.id === w.ids[w.i] && D.plannable(x, t)))) w.i++; // done or gone since: skip
      const due = it && `${D.dayDiff(it.due, t) === 0 && it.due >= t ? 'today ' : ''}${D.dayAt(it.due, t)}`;
      const head = it ? `Plan the rest: ${w.i + 1} of ${w.ids.length}` : w.done === w.ids.length ? `All ${w.done} planned.` : `${w.done} planned, ${w.ids.length - w.done} skipped.`;
      return `<div class="walk" id="dk-walkbox" role="group" aria-labelledby="dk-walk${it ? ' dk-wi' : ''}"><p id="dk-walk">${esc(head)}</p>
        ${it ? `<p class="wi" id="dk-wi">${esc(`${it.title}, ${it.course}, due ${due}`)}</p>` : ''}
        <div class="wb">${it ? D.planDays(it, t).map((d) => `<button type="button" data-act="walk" data-day="${d}">${esc(dayLabel(d, t))}</button>`).join('') + '<button type="button" data-act="walk" data-day="">Skip</button>' : ''}<button type="button" data-act="walk-done">Done</button></div></div>`;
    }

    function runway(items, t) {
      const ds = D.days(items, t, 14), h = D.heaviest(ds), load = D.planLoad(state.items, plans, t, 14), over = D.overloaded(load); // planned: all courses, so a filter never hides an over-full day
      const wt = (l) => l.reduce((s, i) => s + Math.max(5, i.points || 0), 0), bar = (it, pl) => `<span class="bar${pl ? ' pl' : ''}" style="--c:${esc(colorOf(it))};--h:${(Math.max(5, it.points || 0) / max) * 100}%" title="${esc(`${pl ? 'Planned: ' : ''}${it.course}: ${it.title}`)}"></span>`;
      const max = Math.max(1, ...ds.map((d, i) => wt(d.items) + wt(load[i].items)));
      const dname = (d) => `${wdFmt.format(d)} ${d.getDate()}`;
      return `<ol class="runway" aria-label="Open work over the next 14 days">${ds.map((d, i) => {
        const wk = d.date.getDay() % 6 === 0 ? ' wknd' : '';
        const label = d.date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
        const bars = d.items.map((it) => bar(it)).join('') + load[i].items.map((it) => bar(it, true)).join(''), pc = load[i].items.length ? `, ${load[i].items.length} planned` : ''; // planned sits on top, outlined
        const inner = `<span class="stack">${bars}</span>
          <span class="dl"><span>${d.date.toLocaleDateString(undefined, { weekday: 'short' })}</span>${d.date.getDate()}</span>`;
        // A day with work is a button that jumps to its first item in the list below.
        return `<li class="day${i === 0 ? ' today' : ''}${wk}">${d.items.length
          ? `<button type="button" class="dbtn" data-act="day-${i}" data-id="${esc(d.items[0].id)}" aria-label="${esc(`${label}: ${d.items.length} due${pc}. Go to ${d.items[0].title}`)}">${inner}</button>`
          : `<span class="dbtn" role="img" aria-label="${esc(`${label}: nothing due${pc}`)}">${inner}</span>`}</li>`;
      }).join('')}</ol>${[h && !over ? `Heaviest: ${dname(h.date)}, ${h.count} things${h.points ? `, ${h.points} pts` : ''}` : '',
        over ? `${dname(ds[over.i].date)}: ${over.count} planned${over.points ? `, ${over.points} pts` : ''}. Move one?` : '',
        load.some((d) => d.items.length) ? 'Outlined: planned. Solid: due.' : ''].filter(Boolean).map((l) => `<p class="heavy${l.endsWith('?') ? ' over' : ''}">${esc(l)}</p>`).join('')}`;
    }

    const code = (e) => (e.courseId != null ? labels.get(D.courseKey(e)) ?? e.course : /^[A-Z]{2,4} ?\d{3}[A-Z]?\b/.exec(e.title)?.[0] ?? D.examName(e)); // personal: "CHM 141" from the title
    const xname = (e, c = code(e)) => `${D.examName(e).startsWith(c) ? '' : `${c} `}${D.examName(e)}`;
    // Finals mode lists day by day: the heading is the day ("Today", "Sun Dec 20"), each exam a quiet line under it ("CHM 141 Final Exam, 8 AM, Benton 102").
    // A day with nothing listed is one quiet line, never a group: "Thu 17 to Sat 19: free" (runs merge); none when its work is listed above
    // (planned or overdue). A day with an exam is never free: with no work it's one plain line, "Mon Dec 21: CHM 141 Final Exam, 8 AM", no fold.
    const exLine = (e, t) => [xname(e), D.examWhen(e, t), e.location].filter(Boolean).join(', '), dayHead = (g, t) => { const d = D.ymdDate(g.key), w = dayLabel(g.key, t); return w === wdFmt.format(d) ? D.dateOf(d) : w; };
    const quiet = (g) => g?.day && !g.items.length && !g.evs.length && !g.ex.length, hid = (g) => g.day.due.filter((i) => !i.done);
    const dn = (g) => { const d = D.ymdDate(g.key); return `${wdFmt.format(d)} ${d.getDate()}`; };
    function quietLine(gs, i, t) {
      const g = gs[i], free = (x) => quiet(x) && !hid(x).length && !x.day.exams.length; // only the open exam: nothing, never "free"
      if (hid(g).length || g.day.exams.length || free(gs[i - 1])) return '';
      let j = i; while (free(gs[j + 1])) j++;
      return `<p class="free">${esc(`${dn(g)}${j > i ? ` to ${dn(gs[j])}` : ''}: free`)}</p>`;
    }
    // Exam schedule: one ruled row per exam, soonest first: when ("Mon Dec 21, 8 AM"; a quiz alone "Mon Dec 21, due 11:59 PM"),
    // the exam and room (within 3 h, room and "in 57 min" in red), the open work due before it (D.board), what's left.
    const ticking = (l) => l.map((i) => (i.id in state.saving ? { ...i, done: state.saving[i.id] } : i)); // a tick counts before Canvas answers
    const nm = (i) => (D.isExam(i) ? D.examName(i) : D.dropCode(i.title)); // qa51 #5: "Read Ch. 4, 5, and 6: answer questions" stays whole
    const bname = (i) => { const x = D.dropCode(i.title); return x.split(':')[0] || x; };
    function boardHtml(f, t) {
      return `<ul class="xs" aria-label="Your exams">${D.board(f, ticking(state.items), t).map(({ e, before, pts }) => { const ms = e.due - t, soon = ms > 0 && ms <= 3 * 36e5;
        const w = D.examWhen(e, t), at = ms <= 0 ? w[0].toUpperCase() + w.slice(1) : `${D.dateOf(D.dueDay(e.due, e.type === 'calendar_event'))}, ${w}`, room = [e.location, soon && D.relative(e.due, t)].filter(Boolean).join(', ');
        return `<li class="xr" style="--c:${esc(colorOf(e))}">
          <span class="xd">${esc(at)}</span><span class="xn"><b>${esc(xname(e))}</b>${room ? `, <span${soon ? ' class="bad"' : ''}>${esc(room)}</span>` : ''}</span>
          <span class="xb">${esc(before.length ? `Before it: ${before.map((i) => `${bname(i)}${i.due < t ? ' (late)' : ''}`).join(', ')}` : 'Nothing left before it')}</span>
          <span class="xl">${esc(before.length ? `${before.length} left${pts ? `, ${pts} pts` : ''}` : '')}</span></li>`; }).join('')}</ul>`;
    }

    function campusHtml(t) {
      if (!campus || !C) return '';
      const md = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      const ds = C.dates(state.cdates, t); // shown as Miami dates, so not again as the day's events
      const all = C.list(C.notDates(C.withSaved(state.cev, state.sev), ds), t, 7), keys = new Set(state.sev.map((e) => e.key)), saved = (e) => keys.has(C.savedKey(e));
      const evs = state.kind === 'saved' ? all.filter(saved) : state.kind ? all.filter((e) => e.kinds.includes(state.kind)) : all;
      const days = Array.from({ length: 7 }, (_, i) => { const d = D.startOfDay(t); d.setDate(d.getDate() + i); return d; });
      const on = (d) => evs.filter((e) => +D.startOfDay(e.start) === +d);
      const pick = state.cday ?? Math.max(0, days.findIndex((d) => on(d).length)); // first day that has something
      const today = on(days[pick]), shown = state.call ? today : today.slice(0, 10);
      const dayName = (d, i) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short' }));
      const long = days[pick].toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      // Photo (Localist only, checked in campus.js) in a fixed 16:9 box, or the club's name on a plain tile. Decorative: the title is the name.
      const ph = (e) => (e.photo && !state.badPh.has(e.photo) ? `<span class="ph"><img src="${esc(e.photo)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`
        : e.org ? `<span class="ph tile" aria-hidden="true">${esc(e.org)}</span>` : '');
      const ev = (e) => `<li class="ev">${ph(e)}
          <span class="et">${e.allDay ? 'All day' : esc(clock(e.start))}</span>
          <span class="main">
            ${e.url ? `<a class="etitle" data-ev="${esc(e.id)}" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.title)}</a>` : `<span class="etitle">${esc(e.title)}</span>`}
            <span class="meta">${[e.org, e.place].filter(Boolean).map(esc).join(', ')}${e.more ? ` <span>(${e.more + 1} days)</span>` : ''}<a class="ics" download="${esc(C.icsName(e.title))}" href="${esc(`data:text/calendar;charset=utf-8,${encodeURIComponent(C.toIcs(e, t))}`)}" aria-label="${esc(`Add to calendar: ${e.title}`)}">Add to calendar</a><button type="button" class="ics" data-save="${esc(e.id)}" aria-pressed="${saved(e)}"><span aria-hidden="true">${saved(e) ? 'Saved' : 'Save'}</span><span class="sr">${esc(`Save ${e.title}`)}</span></button></span>
          </span>
        </li>`;
      // Miami's academic dates (exam week, breaks): "Mon, Dec 14", "Mon, Dec 14 – Mon, Jan 4", "Fri, Dec 11, 3:00 PM".
      const mdates = ds.map((e) => `<li><span class="md">${esc(e.allDay ? md(e.start) + (e.end ? ` – ${md(e.end)}` : '') : `${md(e.start)}, ${clock(new Date(e.start))}`)}</span>
          ${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.title)}</a>` : esc(e.title)}</li>`).join('');
      return `<section class="campus" aria-labelledby="dk-campus">
        <div class="sec-head">
          <h3 id="dk-campus">On campus this week</h3>
          <p class="src">Public events from Miami's events calendar and Miami Central. Titles open the event page, where you can RSVP.</p>
        </div>
        ${mdates ? `<div class="mdates"><h4 id="dk-mdates">Miami dates</h4><ul aria-labelledby="dk-mdates">${mdates}</ul></div>` : ''}
        ${state.cerr ? `<p class="error" role="alert">${esc(state.cerr)}</p>` : ''}
        ${state.cpartial ? `<p class="note">${esc(state.cpartial)} didn't answer, so some events are missing.</p>` : ''}
        ${!state.cat && state.cloading ? '<p class="note">Loading campus events…</p>' : !state.cat ? '' : `
        <div class="kinds" role="group" aria-label="Show only">${[...C.KINDS, { k: 'saved', label: 'Saved' }].map((k) => `<button type="button" data-act="kind-${k.k}" aria-pressed="${state.kind === k.k}">${esc(k.label)}</button>`).join('')}</div>
        <div class="cdays" role="group" aria-label="Day">${days.map((d, i) => `<button type="button" data-act="cday-${i}" aria-pressed="${i === pick}"><span>${esc(dayName(d, i))}</span><span class="n">${on(d).length}</span></button>`).join('')}</div>
        <h4 class="cday">${esc(long)}</h4>
        ${today.length ? `<ul class="events">${shown.map(ev).join('')}</ul>` : `<p class="note">${state.kind === 'saved' ? 'Nothing saved for this day.' : `Nothing${state.kind ? ' like that' : ''} listed for this day.`}</p>`}
        ${today.length > shown.length ? `<button type="button" class="more" data-act="call">Show all ${today.length} events</button>` : ''}`}
      </section>`;
    }

    // Coming up shows 5 rows until "Show all N"; a search or the picked row past 5 shows every row.
    const cap = (g, pick) => (g.key !== 'week' || state.weekAll || state.q.trim() || g.items.slice(5).some((i) => i.id === pick?.id) ? g.items : g.items.slice(0, 5));
    let byCourse = new Map(), plans = {}, walkIds = [], labels = new Map(); // set by render; labels: course key -> "ECE 306 L" on a code collision
    const wdFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
    // Your courses: one block per course, its Canvas colour as the rule rows use. Grade against "Aim for", the next exam, what's left,
    // and the instructors in a fold: professor then TAs, each with Email, Copy and Message in Canvas.
    // No address (Canvas hid it and the syllabus didn't have it): Message in Canvas only.
    const left = (c) => `${c.left} left${c.late ? ` incl. ${c.late} late` : ''}${c.points ? `, ${c.points} pts` : ''}${c.missing ? `, ${c.missing} missing` : ''}`;
    // The finish line: one square segment per course (its Canvas colour, filled by the share done, solid once done) under one Georgia line.
    // Each segment is the course filter (one roving tab stop, arrows move); pressed again shows every course. last: finals' last exam day.
    function finHtml(cs, t, last, plan) {
      const sg = cs.filter((c) => c.first), sum = (k) => sg.reduce((n, c) => n + c.week[k], 0), on = sg.find((c) => state.course === String(c.id)) || sg[0];
      const name = (c) => `${c.code}: ${c.week.done} of ${c.week.total} done${c.late + c.old ? `, ${c.late + c.old} late` : ''}${c.points ? `, ${c.points} pts left` : ''}${c.exam ? `, ${D.examName(c.exam)} ${dayWord(c.exam, t)} ${D.examWhen(c.exam, t)}` : ''}`;
      return sg.length ? `<div class="fin" role="group" aria-labelledby="dk-fin"><p class="fl"><span id="dk-fin">${esc(`${sum('done')} of ${sum('total')} done${last ? `, last exam ${last}` : ' this week'}`)}</span>${plan}</p>
        <div class="fb">${sg.map((c) => `<button type="button" data-cf="${esc(c.id)}" data-k="${esc(`fin:${c.id}`)}" aria-pressed="${state.course === String(c.id)}" tabindex="${c === on ? 0 : -1}" aria-label="${esc(name(c))}" style="--c:${esc(c.color)};--f:${D.fill(c)}%"><span class="sq"></span>${esc(c.code)}</button>`).join('')}</div></div>` : plan;
    }
    function examLine(e, t) {
      const ev = e.type === 'calendar_event', cd = D.examCountdown(e, t), w = D.examWhere(e);
      const dw = cd === 'today' || cd === 'tomorrow' ? '' : `${dayWord(e, t)} `, tm = e.end && e.end > e.due ? '' : e.allDay ? 'All day' : time(e.due, ev);
      return `${e.url ? `<a href="${esc(e.url)}">${esc(D.examName(e))}</a>` : esc(D.examName(e))} ${esc(`${cd}, ${dw}${[tm, w].filter(Boolean).join(', ')}`)}`;
    }
    function coursesHtml(cs, t, fin) {
      if (!cs.length) return '';
      const person = (c, p) => { const k = `${c.id}:${p.id}`, copied = state.copied.startsWith(`${k}|`) && state.copied.slice(k.length + 1);
        return `<li><span class="pn">${esc(p.name)}</span> <span class="role">${p.role === 'ta' ? 'TA' : 'Professor'}</span>
          <span class="acts">${p.email ? `<a class="ics" data-k="${esc(`mail:${k}`)}" href="${esc(`mailto:${p.email}`)}" aria-label="${esc(`Email ${p.name}, ${p.email}`)}">Email</a><button type="button" class="ics" data-k="${esc(`copy:${k}`)}" data-copy="${esc(p.email)}" aria-label="${esc(`Copy ${p.email}`)}">${esc(copied || 'Copy')}</button>` : ''}<a class="ics" data-k="${esc(`msg:${k}`)}" href="${esc(D.inboxUrl(c.id, p))}" aria-label="${esc(`Message ${p.name} in Canvas`)}">Message in Canvas</a></span></li>`; };
      const line = (c) => { const prof = c.people.filter((p) => p.role !== 'ta'), tas = c.people.length - prof.length;
        return [prof.map((p) => p.name).join(', '), tas ? `${tas} TA${tas === 1 ? '' : 's'}` : ''].filter(Boolean).join(', '); };
      const fold = (c) => (c?.people.length ? `<details data-pc="${esc(c.id)}" ${state.popen[c.id] ? 'open' : ''}><summary data-k="${esc(`pc:${c.id}`)}"><span class="n">${esc(line(c))}</span></summary>
          <ul>${c.people.map((p) => person(c, p)).join('')}</ul></details>` : '');
      return `<section class="courses" aria-labelledby="dk-courses"><div class="sec-head"><h3 id="dk-courses">Your courses</h3>
        <label class="aim">Aim for <select data-act="target">${['A', 'B', 'C'].map((l) => `<option value="${l}" ${l === state.target ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
        <ul>${cs.map((c) => `<li class="crs" style="--c:${esc(c.color)}">
          <p><b>${esc(c.code)}</b>${esc(D.gradeLine(c.score, c.grade, state.target))}</p>
          ${c.exam && !fin ? `<p class="cx">${examLine(c.exam, t)}</p>` : ''}
          ${c.first ? `<p class="cw">${esc(left(c))}</p>` : ''}
          ${fold(byCourse.get(String(c.id)))}</li>`).join('')}</ul>
        <p class="src">Current scores from Canvas, against plain 90/80/70 lines. Your course may draw them differently.</p></section>`;
    }

    // The utility line under the list: "Updated just now. Refresh", then the reminder opt-in and what's true
    // (next notice, nothing coming, or why it failed).
    function utilHtml(t, status) {
      return `<div class="remind"><p><span><span class="status" aria-live="polite">${esc(status && !status.endsWith('…') ? `${status}.` : status)}</span> <button type="button" data-act="refresh" ${state.loading ? 'aria-disabled="true"' : ''}>Refresh</button></span></p>${remindHtml(t)}</div>`;
    }
    function remindHtml(t) {
      if (!remind) return '';
      const n = state.remind && !state.rerr && D.nextReminder(D.remindList(state.items, +t, location.origin), +t);
      const at = n && new Date(n.at);
      const dd = at && Math.round((D.startOfDay(at) - D.startOfDay(t)) / D.DAY); // a notice time, not a due date: no dueDay shift
      const day = dd === 0 ? 'Today' : dd === 1 ? 'Tomorrow' : at && at.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      const msg = state.rerr || (!state.remind || !state.at ? '' : n ? `Next: ${day} ${clock(at)}, ${n.r.title}` : D.remindList(state.items, +t, location.origin).length ? 'No more reminders scheduled' : 'Nothing due in the next 8 days');
      return `<p><label class="chk"><input type="checkbox" data-act="remind" ${state.remind ? 'checked' : ''}> Desktop reminders, 24 h and 3 h before unsubmitted work is due</label> <span class="rstat${state.rerr ? ' bad' : ''}" aria-live="polite">${esc(msg)}</span></p>`;
    }

    // Peek: one item's details over the right column (full width above the list when narrow). Canvas's HTML only ever goes through D.clean.
    function peekHtml(t) {
      const it = state.peek && state.items.find((i) => i.id === state.peek);
      if (!it) return (state.peek = null, '');
      const got = det.get(it.id), d = got?.d && D.detail(got.d, it), saving = it.id in state.saving, done = saving ? state.saving[it.id] : it.done, ev = it.type === 'calendar_event';
      const at = (x) => `${date(x)}, ${time(x)}`, pts = it.points ?? d?.points, status = D.statusText(it, d, t);
      const facts = [['Due', it.due ? at(it.due) : 'No due date'], ['Closes', it.lockAt ? at(it.lockAt) : ev ? '' : 'No close date'], ['Points', pts ? `${D.r2(pts)}` : ''],
        ['Submit', d?.types.join(', ')], ['Status', ev || it.type === 'planner_note' ? '' : status], ['Files', d?.files.join(', ')]].filter(([, v]) => v);
      const ins = d ? D.clean(d.html, location.origin) : '';
      const body = !detail || !D.detailUrl(it) ? '' : !got ? '<p class="note">Loading the details from Canvas…</p>'
        : got.err ? '<p class="error" role="alert">Couldn\'t load the details from Canvas. Open it in Canvas instead.</p>'
        : `<h4>Instructions</h4>${ins.replace(/<[^>]*>/g, '').trim() ? `<div class="ins">${ins}</div>` : '<p class="note">No instructions in Canvas.</p>'}
          ${d.rubric.length ? `<h4>Rubric</h4><ul class="rub">${d.rubric.map((c) => `<li><span>${esc(c.text)}</span>${c.points != null ? `<span class="n">${esc(c.points)} pts</span>` : ''}</li>`).join('')}</ul>` : ''}`;
      return `<section class="peek" role="dialog" aria-modal="false" aria-labelledby="dk-peek">
        <div class="pk-head"><h3 id="dk-peek" tabindex="-1" data-k="peek-h">${esc(it.title)}</h3><button type="button" data-act="peek-close">Close</button></div>
        <p class="pk-sub">${esc(`${labels.get(D.courseKey(it)) ?? it.course}${TYPE[it.type] ? `, ${TYPE[it.type]}` : ''}`)}</p>
        <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="pk-acts"><label class="chk"><input type="checkbox" data-pd="${esc(it.id)}" data-k="peek-done" ${done ? 'checked' : ''} ${saving ? 'aria-disabled="true"' : ''}> Mark done</label>
          ${it.url ? `<a class="pk-open" data-k="peek-open" href="${esc(it.url)}">Open in Canvas</a>` : ''}</div>
        ${body}<p class="note pk-keys">Up and Down arrows step through the list. Esc closes.</p></section>`;
    }

    function render() {
      const t = now();
      const courses = D.courseOpts(state.items); labels = courseLabels();
      // A saved course that's gone (or blank, or an old short-code string) is All courses. Wait for a list before judging, so loading doesn't wipe it.
      if (state.course && (state.at || !state.course.trim()) && D.courseFilter(state.course, courses.map((c) => c.key)) !== state.course) { state.course = ''; localStorage.removeItem('docket:course'); }
      const items = state.course ? state.items.filter((i) => D.courseKey(i) === state.course) : state.items;
      plans = D.prunePlans(state.plans, state.items, t); // a plan for a day now past reads as unplanned again
      walkIds = D.unplanned(items, plans, t).map((i) => i.id);
      // Do this now (D.picks): one ranking drives the headline clause, the card, the red button and the Corn Yellow row. "Not now" sends a pick to the back.
      const ps = D.picks(items, t), [top, then] = ps.filter((i) => !state.skip.includes(i.id)).concat(state.skip.map((id) => ps.find((i) => i.id === id)).filter(Boolean));
      const run = D.examsOpen(items, t)[0], lq = run && D.examQuiz(items, run, t); // the running exam's own quiz keeps its row in finals mode
      // Finals week: Miami's exam week is on today, or 2+ finals in 10 days. Then the exam schedule takes the runway's place.
      const listed = state.at && !(state.error && !state.items.length);
      const fall = listed ? D.finals(state.items, t, { examWeek: !!C && C.examWeek(state.cdates, t) }) : null; // all courses decide; a filter narrows the row
      const fin = state.course ? D.finalsIn(fall, (i) => D.courseKey(i) === state.course) : fall;
      const s = D.summary(items, t);
      // Events aren't work: no row, no checkbox. Each open one is a quiet line in its group's header; the leading exam shows only up top.
      const lab = (i) => labels.get(D.courseKey(i)) ?? i.course, sq = D.search(items, state.q, lab);
      const gs = D.groups(sq, t, { keep: state.keep, plans: state.plans, row: fin && !state.q.trim() ? fin.row : null, open: lq?.id })
        // raw plans: a row ticked in Planned for today stays there. Search narrows the list only, not the headline or runway.
        // An exam on a finals day is a quiet line under its day (ex; the open exam only up top): groups() leaves it out of the rows, except the running exam's own quiz.
        .map((g) => ({ ...g, ex: g.day ? g.day.exams.filter((e) => e.id !== top?.id) : [], evs: g.items.filter((i) => i.type === 'calendar_event' && !i.done && i !== top),
          items: g.items.filter((i) => i.type !== 'calendar_event' || i.done) })) // a done event keeps its row, so it can be unticked
        .filter((g) => g.items.length || g.evs.length || g.day); // old or closed work lives in Missing
      const where = state.course ? ` in ${esc(labels.get(state.course))}` : '', all = D.summary(state.items, t).week;
      // One clause: the overdue count, else the week. The pick follows it as the card.
      const sentence = (s.overdue ? ((o) => `<span class="bad">${esc(o[0])}</span>${esc(o[1])}`)(D.overdueLine(items, t))
        : state.loading && !state.at ? 'Loading your Canvas work…' : D.headline(s, where)) + (state.course ? ` <span class="all">${all !== s.week ? `(${all} in all courses) ` : ''}<button type="button" data-act="all">Show all</button></span>` : '');
      byCourse = new Map(state.people.map((c) => [String(c.id), c]));
      const plan = state.planKey && (walkIds.length || state.walk) ? `<button type="button" data-act="plan" aria-controls="dk-walkbox" aria-expanded="${!!state.walk}">Plan the rest (${walkIds.length})</button>` : '';
      const status = state.loading ? 'Updating…' : state.at ? `Updated ${ago(t - state.at)}` : '';
      // One group: a quiet "free" line, an exam day with no work, or a fold of rows.
      const groupHtml = (g, i, t) => (quiet(g) ? quietLine(gs, i, t) : g.day && !g.items.length && !g.evs.length ? `<p class="free x">${esc(`${dayHead(g, t)}: ${g.ex.map((e) => exLine(e, t)).join('; ')}`)}</p>` : `<details class="group g-${g.key}" data-key="${g.key}" ${state.q.trim() || (state.open[g.key] ?? !['later', 'undated'].includes(g.key)) ? 'open' : ''}>
          <summary data-k="${esc(`g:${g.key}`)}"><span class="gl">${esc(g.day ? dayHead(g, t) : g.label)}</span>${g.items.length ? `<span class="n">${g.items.length}</span>` : ''}</summary>
          ${g.ex.map((e) => `<p class="gev">${esc(exLine(e, t))}</p>`).join('')}${g.evs.map((e) => `<p class="gev">${esc(`${e.title} (${when(e, g.key)})`)}</p>`).join('')}
          <ul>${cap(g, top).map((it) => row(it, g.key, top && it.id === top.id, t)).join('')}${cap(g, top).length < g.items.length ? `<li><button type="button" class="morerows" data-act="week-all">Show all ${g.items.length}</button></li>` : ''}</ul>
        </details>`);
      // Views: one tab row under the big button, each with its count (search and course filter apply). All is the groups; a tab with nothing hides.
      const ex = D.nextExam(items, t), v = D.views(sq, t, ex, state.keep);
      const tabs = [['all', 'All', gs.flatMap((g) => g.items), ''], ['before', ex && `Before ${xname(ex)}`, v.before, 'planned'], ['missing', 'Missing', v.missing, 'overdue'], ['done', 'Done', v.done, 'done']]
        .filter(([k, l, x]) => k === 'all' || (l && x.length)), vt = tabs.find(([k]) => k === state.view) || tabs[0]; state.view = vt[0];
      const tabHtml = `<div class="tabs" role="tablist" aria-label="Show">${tabs.map(([k, l, x]) => `<button type="button" role="tab" id="dk-t-${k}" data-act="view-${k}" aria-controls="dk-view" aria-selected="${k === state.view}" tabindex="${k === state.view ? 0 : -1}">${esc(l)} <span class="n">${x.length}</span></button>`).join('')}</div>`;
      const list = state.view === 'all' ? gs.map((g, i) => groupHtml(g, i, t)) : [`<ul class="vlist">${vt[2].map((it) => row(it, vt[3], top && it.id === top.id, t)).join('')}</ul>`];

      const key = shadow.activeElement && keyOf(shadow.activeElement); // only move focus that was already in the panel
      const tops = ['.side', '.campus'].map((q) => shadow.querySelector(q)?.scrollTop || 0); // the right column keeps its scroll
      // The bar counts every course through finals' last exam day (else 7 days); a tick fills its segment at once.
      const pc = listed ? D.perCourse(ticking(state.items), t, state.target, fall ? Math.max(7, fall.row.length) : 7).map((c) => ({ ...c, code: labels.get(String(c.id)) ?? c.code })) : [], inList = new Set(pc.map((c) => String(c.id)));
      const cs = pc.concat(listed ? state.people.filter((c) => !inList.has(String(c.id))).map((c) => ({ id: c.id, code: labels.get(String(c.id)) ?? c.code, score: null })) : [])
        .map((c) => ({ ...c, color: colorOf(c.first || { courseId: c.id }) })); // instructors but nothing listed: a block with just the fold, no filter
      // The next 24 hours: one line of stops by clock ("5 PM Proposal memo 50 pts", "Mon 9 AM Take-home midterm exam closes", "started 5 PM Final Exam"), red within 6 h; each opens Peek.
      // The pick (or the exam its quiz stands in for) is said once, on the card, never again as a stop.
      const day = listed ? D.next24(items, t).filter((i) => i !== top && !(top && top === lq && i === run)) : [], stop = (i, a = D.stopAt(i, t), ev = i.type === 'calendar_event', st = ev && i.due < t && !(i.end > i.due)) =>
        `<button type="button" class="stop${a - t <= 6 * 36e5 ? ' bad' : ''}" data-pk="${esc(i.id)}" data-k="${esc(`s24:${i.id}`)}">${esc(`${i.allDay ? 'all day' : `${st ? 'started ' : ''}${D.dayAt(a, t, ev)}`} ${nm(i)}${st ? '' : i.due < t ? ' closes' : i.points ? ` ${+i.points} pts` : ''}`)}</button>`;
      // The card: the pick's title in the headline area, then course, points and why it's first; Open (the one red block), Mark done (the rows' own save), Not now.
      const card = top ? `<div class="now" role="group" aria-labelledby="dk-now"><p class="nt" id="dk-now">Do this now: <b>${esc(nm(top))}</b></p>
        <p class="nw">${esc(`${lab(top)}${top.points ? `, ${+top.points} pts` : ''}. ${D.reason(top, t)}.`)}</p>
        <p class="na">${top.url ? `<span class="go-wrap"><a class="go" data-act="go" href="${esc(top.url)}">Open<span class="sr"> ${esc(top.title)}</span></a></span>` : ''}
        ${top.type === 'calendar_event' ? '' : `<label class="chk"><input type="checkbox" data-pd="${esc(top.id)}" data-k="${esc(`now-done:${top.id}`)}" ${top.id in state.saving ? 'checked aria-disabled="true"' : ''}> Mark done</label>`}
        ${then ? `<button type="button" data-act="skip" data-skip="${esc(top.id)}">Not now</button>` : ''}</p>${then ? `<p class="nw">${esc(`then: ${nm(then)}`)}</p>` : ''}</div>` : '';
      // Wide: the exam schedule heads the right column, so the list starts right under the one next thing; narrow: under the bar.
      const side = (fall ? `<section class="xsec" aria-labelledby="dk-exams"><div class="sec-head"><h3 id="dk-exams">Your exams</h3></div>${boardHtml(fall, t)}</section>` : '') + coursesHtml(cs, t, fin) + (listed && !fin ? `<div class="ahead">${runway(items, t)}</div>` : '') + campusHtml(t);
      app.innerHTML = `<section class="docket" aria-label="Docket: everything due">
        <header>
          <div><h2 class="mark">Docket</h2><div class="who">Unofficial student tool. Your Canvas data stays in this browser.</div></div>
          <div class="controls">
            <label class="find"><span class="sr">Search title or course</span>
              <input type="search" data-act="q" value="${esc(state.q)}" placeholder="Search title or course" autocomplete="off" spellcheck="false">
            </label>
          </div>
        </header>
        <div class="cols">${peekHtml(t)}<div class="work">
        ${state.error ? `<p class="error" role="alert">${esc(state.error)}</p>` : ''}
        ${state.error && !state.items.length ? '' : `<p class="sum">${sentence}</p>${card}`}
        ${state.error && !state.items.length ? '' : `${finHtml(cs, t, fall && D.dateOf(D.ymdDate(fall.row.at(-1).day)), plan)}
        ${day.length ? `<p class="day24" role="group" aria-labelledby="dk-24"><span id="dk-24">Next 24 hours:</span> ${day.map((i) => stop(i)).join(', ')}</p>` : ''}
        ${walkHtml(t)}
        ${state.at ? tabHtml : ''}
        ${fall ? boardHtml(fall, t) : ''}
        ${state.mpartial ? '<p class="note">Some overdue work couldn\'t load. Refresh to try again.</p>' : ''}
`}
        <div role="tabpanel" id="dk-view" aria-labelledby="dk-t-${state.view}">${list.length ? '<h3 class="sr">Your work</h3>' : ''}${list.join('')}
        ${gs.length || state.view !== 'all' ? '' : state.q.trim() ? `<p class="empty">Nothing matches "${esc(state.q.trim())}".</p>` : state.loading || state.error || state.mpartial ? '' : '<p class="empty">You\'re clear. Nothing open in your courses right now.</p>'}
        </div>${state.error && !state.items.length ? '' : sinceHtml(t)}${utilHtml(t, status)}
        </div>${side ? `<div class="side">${side}</div>` : ''}</div>
      </section>`;
      ['.side', '.campus'].forEach((q, i) => { const el = shadow.querySelector(q); if (el) el.scrollTop = tops[i]; });
      restore(key);
      const f = shadow.activeElement;
      if (f?.closest('.side')) f.scrollIntoView({ block: 'nearest' });
    }

    // Focus is kept by data-act or row id, never by index, so it can't land on another item's checkbox.
    const box = (id) => [...shadow.querySelectorAll('input[data-id]')].find((b) => b.dataset.id === id);
    const link = (id) => [...shadow.querySelectorAll('.row')].find((r) => r.dataset.row === id)?.querySelector('a.title');
    function keyOf(el) {
      if (el.dataset.act) return { act: el.dataset.act, sel: el.dataset.act === 'q' ? [el.selectionStart, el.selectionEnd] : null };
      if (el.dataset.k) return { k: el.dataset.k };
      if (el.dataset.ev) return { ev: el.dataset.ev };
      if (el.dataset.save) return { save: el.dataset.save };
      const id = el.closest('.row')?.dataset.row;
      return id ? { id, link: el.tagName === 'A', near: D.neighbors([...shadow.querySelectorAll('input[data-id]')].map((b) => b.dataset.id), id) } : null;
    }
    function restore(key) {
      if (!key) return;
      // A row that left the list hands focus to the nearest focusable row title link (not in a closed group), never a checkbox.
      const el = key.act ? shadow.querySelector(`[data-act="${key.act}"]`)
        : key.save ? [...shadow.querySelectorAll('[data-save]')].find((b) => b.dataset.save === key.save) || shadow.querySelector('[data-act="kind-saved"]') // unsaved under the Saved filter: back to the filter
        : key.k ? [...shadow.querySelectorAll('[data-k]')].find((x) => x.dataset.k === key.k) || (key.k.startsWith('now-done:') ? shadow.querySelector('.now [data-act="go"], .now [data-act="skip"]') : null) // ticked pick gone: never the next pick's box
        : key.ev ? [...shadow.querySelectorAll('[data-ev]')].find((a) => a.dataset.ev === key.ev) : key.link ? link(key.id) : box(key.id);
      if (el && key.sel) { el.focus({ preventScroll: true }); el.setSelectionRange(...key.sel); return; } // search box keeps its caret
      for (const e of el ? [el] : key.near?.map(link) ?? []) { e?.focus({ preventScroll: true }); if (e && shadow.activeElement === e) break; }
    }

    shadow.addEventListener('change', async (e) => {
      const el = e.target;
      if (el.dataset.act === 'target') { state.target = D.target(el.value); localStorage.setItem('docket:target', state.target); render(); return say(`Your courses reordered for ${state.target === 'A' ? 'an' : 'a'} ${state.target}`); }
      if (el.dataset.plan != null) { // Do on: saved at once, no Canvas write
        savePlans(el.dataset.plan, el.value); render(); return say(el.value ? `Do on ${dayLabel(el.value, now())}` : 'Not planned');
      }
      if (el.dataset.act === 'remind') {
        const on = el.checked; // read once: a second click during the await must not change this one's outcome
        state.remind = on; state.rerr = '';
        try { await remind.set(on); pushRemind(); } catch (err) { state.remind = !on; state.rerr = `Couldn't turn reminders ${on ? 'on' : 'off'} (${err?.message ?? err}).`; }
        return render();
      }
      const id = el.dataset.id || el.dataset.pd, it = id && state.items.find((i) => i.id === id);
      if (!it || id in state.saving) return;
      const want = el.checked;
      state.saving[id] = want; el.setAttribute('aria-disabled', 'true'); // one save per item at a time; the click guard blocks re-toggles
      render(); // the row strikes through and its week segments fill now; render() restores focus to this checkbox
      try {
        const overrideId = await setDone(it, want);
        const cur = state.items.find((i) => i.id === id) || it; // refresh() may have swapped state.items mid-save
        cur.overrideId = overrideId; cur.done = want; state.keep.add(id); // ticked or unticked: the row stays where it is until the next load
        delete state.saving[id]; state.saved[id] = { done: want, overrideId, at: Date.now() }; // so a load already in flight can't undo it
        sessionStorage.setItem(cacheKey, JSON.stringify({ uid: state.uid, at: state.at, items: state.items, partial: state.mpartial }));
        pushRemind(); // ticked done: no reminder for it
        render(); // the row stays in place, struck through, until the next load
      } catch (err) {
        delete state.saving[id];
        state.error = `Couldn't save that to Canvas (${err.message}). Try again.`; render();
      }
    });
    // A photo Canvas's CSP (or the network) blocks: drop its box for good, so the card reads as text only.
    shadow.addEventListener('error', (e) => { const ph = e.target.closest?.('.ph'); if (!ph) return; state.badPh.add(e.target.getAttribute('src')); ph.remove(); }, true);
    for (const ev of ['input', 'compositionend']) shadow.addEventListener(ev, (e) => { if (e.target.dataset.act === 'q' && !e.isComposing) { state.q = e.target.value; render(); } }); // no re-render mid-IME
    shadow.addEventListener('keydown', (e) => { if (e.key === 'Escape' && e.target.dataset.act === 'q' && state.q) { e.preventDefault(); state.q = ''; render(); }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.getAttribute?.('role') === 'tab') { // roving tabindex: arrows move and select
        const ts = [...shadow.querySelectorAll('[role="tab"]')], n = ts[(ts.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : ts.length - 1)) % ts.length]; e.preventDefault(); view(n.dataset.act.slice(5)); }
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.closest?.('.fb')) { // the bar: arrows move the one tab stop, Enter or Space presses
        const bs = [...shadow.querySelectorAll('.fb button')], n = bs[(bs.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length];
        e.preventDefault(); bs.forEach((b) => { b.tabIndex = b === n ? 0 : -1; }); n.focus(); }
      if (e.key === 'Escape' && state.walk && e.target.closest?.('.walk')) { e.preventDefault(); closeWalk(); }
      if (e.key === 'Escape' && state.peek && !e.defaultPrevented) { e.preventDefault(); closePeek(); }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && state.peek && e.target.closest?.('.peek') && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) { // Peek steps through the rows
        const ids = [...shadow.querySelectorAll('.work input[data-id]')].map((b) => b.dataset.id), n = ids[ids.indexOf(state.peek) + (e.key === 'ArrowDown' ? 1 : -1)];
        e.preventDefault(); if (n) openPeek(n);
      } });
    // Opening reads the item's details once per session (a failed read retries on the next open) and moves focus to the panel's heading.
    function openPeek(id) {
      const it = state.items.find((i) => i.id === id);
      if (!it) return;
      state.peek = id;
      if (det.get(id)?.err) det.delete(id);
      fetchDet(it);
      render(); const h = shadow.querySelector('.peek h3'); h.focus({ preventScroll: true }); h.closest('.peek').scrollIntoView({ block: 'nearest' });
    }
    function view(k) { state.view = k; render(); shadow.querySelector(`[data-act="view-${state.view}"]`)?.focus(); }
    // Closing hands focus back to the row's title (its group opened if it was folded).
    function closePeek() { const id = state.peek; state.peek = null; render(); if (box(id)) jump(id); else shadow.querySelector('[data-act="refresh"]')?.focus(); }
    // Closing hands focus back to "Plan the rest" (gone once nothing is left: the big button, else Refresh).
    function closeWalk() { state.walk = null; render(); (shadow.querySelector('[data-act="plan"]') || shadow.querySelector('[data-act="go"]') || shadow.querySelector('[data-act="refresh"]')).focus(); }
    const walkFocus = () => shadow.querySelector('.walk button')?.focus();
    // "/" jumps to search unless the student is already typing somewhere (events from our shadow arrive retargeted to the host).
    document.addEventListener('keydown', (e) => {
      const el = e.composedPath()[0];
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit)$/.test(el.type))) return; // a focused checkbox isn't typing
      e.preventDefault(); shadow.querySelector('[data-act="q"]').focus();
    });
    // While searching every group is forced open; don't let that overwrite the student's own open/closed choice.
    shadow.addEventListener('toggle', (e) => { if (e.target.dataset?.key && !state.q.trim()) state.open[e.target.dataset.key] = e.target.open; if (e.target.dataset?.pc) state.popen[e.target.dataset.pc] = e.target.open;
      if (e.target.dataset?.fold) localStorage.setItem(`docket:open-${e.target.dataset.fold}`, e.target.open ? '1' : ''); }, true);
    // Runway day -> its first item: clear a search that hides it, open its group, focus its title (or checkbox).
    function jump(id) {
      if (!box(id)) { state.weekAll = true; state.view = 'all'; render(); } // another tab or the Coming up cap hid it
      if (!box(id)) { state.q = ''; render(); } // still hidden: a search did
      const b = box(id), g = b?.closest('details');
      if (!b) return;
      if (g && !g.open) { g.open = true; state.open[g.dataset.key] = true; }
      const el = link(id) || b;
      el.focus({ preventScroll: true }); el.closest('.row').scrollIntoView({ block: 'center' });
    }
    shadow.addEventListener('click', (e) => {
      if (e.target.getAttribute?.('aria-disabled') === 'true') return e.preventDefault(); // saving checkbox, or Refresh while loading
      const act = e.target.closest?.('[data-act]')?.dataset.act || '';
      const tt = e.target.closest?.('a.title'), pk = e.target.closest?.('[data-pk]')?.dataset.pk; // a plain click (or Enter) on a row title peeks; Ctrl/Cmd, Shift and middle click still open Canvas
      if (pk) return openPeek(pk); // a stop on the 24-hour line
      if (tt && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); return openPeek(tt.closest('.row').dataset.row); }
      if (act === 'peek-close') closePeek();
      if (act.startsWith('view-')) view(act.slice(5));
      if (act === 'refresh') { state.weekAll = false; refresh(); refreshCampus(true); }
      if (act.startsWith('cday-')) { state.cday = +act.slice(5); state.call = false; render(); }
      if (act.startsWith('kind-')) { const k = act.slice(5); state.kind = state.kind === k ? '' : k; state.cday = null; state.call = false; localStorage.setItem('docket:kind', state.kind); render(); }
      if (act === 'all') { state.course = ''; state.weekAll = false; localStorage.removeItem('docket:course'); render(); shadow.querySelector('.fb [tabindex="0"]')?.focus(); }
      if (act === 'week-all') { state.weekAll = true; render(); const r = shadow.querySelectorAll('.g-week > ul > .row')[5]; (r?.querySelector('a.title') || r?.querySelector('input'))?.focus(); }
      if (act === 'call') { state.call = true; render(); shadow.querySelectorAll('.events .ev')[10]?.querySelector('a, button')?.focus(); } // first newly shown event: its title, else its first link
      const cf = e.target.closest?.('[data-cf]')?.dataset.cf; // a segment of the bar: filter to its course, again for all courses
      if (cf != null) { state.course = state.course === cf ? '' : cf; state.weekAll = false; localStorage.setItem('docket:course', state.course); render(); say(state.course ? `Showing ${labels.get(cf) ?? 'one course'} only` : 'Showing all courses'); }
      const cp = e.target.closest?.('[data-copy]');
      if (cp) {
        const k = `${cp.dataset.k.slice(5)}|`, show = (w) => { state.copied = k + w; render(); setTimeout(() => { if (state.copied === k + w) { state.copied = ''; render(); } }, 2500); };
        (navigator.clipboard ? navigator.clipboard.writeText(cp.dataset.copy) : Promise.reject()).then(() => { show('Copied'); say(`Copied ${cp.dataset.copy}`); }, () => { show('Copy failed'); say(`Couldn't copy ${cp.dataset.copy}`); });
      }
      const sv = e.target.closest?.('[data-save]')?.dataset.save;
      if (sv) {
        const ev = C.list(C.withSaved(state.cev, state.sev), now(), 7).find((x) => x.id === sv), k = ev ? C.savedKey(ev) : sv;
        state.sev = !ev || state.sev.some((x) => x.key === k) ? state.sev.filter((x) => x.key !== k) : [...state.sev, C.savedCopy(ev)];
        keepSaved(); render();
      }
      if (act === 'plan') { if (state.walk) closeWalk(); else { state.walk = { ids: walkIds, i: 0, done: 0 }; render(); walkFocus(); } }
      if (act === 'walk') {
        const d = e.target.closest('[data-act]').dataset.day, id = state.walk.ids[state.walk.i];
        if (d) { savePlans(id, d); state.walk.done++; }
        state.walk.i++; render(); walkFocus(); say(d ? `Do on ${dayLabel(d, now())}` : 'Skipped');
      }
      if (act === 'walk-done') closeWalk();
      if (act === 'skip') { const id = e.target.closest('[data-skip]').dataset.skip; state.skip = state.skip.filter((x) => x !== id).concat(id); render(); say('Skipped for now'); }
      if (act.startsWith('day-')) jump(e.target.closest('[data-act]').dataset.id);
      if (act === 'dismiss') { seenReset(); render(); (shadow.querySelector('[data-act="go"]') || shadow.querySelector('[data-act="refresh"]')).focus(); }
    });

    // Keep up with the clock: rows cross midnight, "Updated" ages. render() restores focus by key, so a tick doesn't move it.
    setInterval(() => shadow.activeElement?.tagName === 'SELECT' || render(), 60e3); // don't close an open course picker
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (D.stale(state.at, now()) && !state.loading) refresh(); else render();
      refreshCampus();
    });

    render();
    refresh();
    refreshCampus();
    return { refresh };
  }

  // mount() threw: say so in the same panel instead of vanishing. Reuses the shadow root if mount got that far.
  function fail(host, css) {
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<link rel="stylesheet" href="${esc(css)}"><section class="docket" aria-label="Docket">
      <header><h2 class="mark">Docket</h2><div class="controls"><button type="button">Refresh</button></div></header>
      <p class="error" role="alert" style="margin-bottom:14px">Docket couldn't load. Refresh the page to try again.</p>
    </section>`;
    shadow.querySelector('button').addEventListener('click', () => location.reload());
  }

  root.Docket = Object.assign(root.Docket || {}, { mount, fail });
})(window);
