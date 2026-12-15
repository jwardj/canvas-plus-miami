// Docket UI: renders into a shadow root so Canvas's CSS can't touch it (and ours can't leak out).
(function (root) {
  const D = root.Docket, C = root.Campus; // campus.js loads before ui.js (manifest, dev page)
  const { esc, clock } = D; // one escaper and one clock, shared with docket.js
  const TYPE = { quiz: 'Quiz', discussion_topic: 'Discussion', wiki_page: 'Page', calendar_event: 'Event', planner_note: 'Note', assessment_request: 'Peer review' };
  const GEAR = '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke-width="3" stroke-dasharray="2.36"/><circle cx="8" cy="8" r="3.5" stroke-width="2.5"/></svg>';
  const CNAMES = ['Blue', 'Orange', 'Green', 'Purple', 'Magenta', 'Teal', 'Gold', 'Brown']; // D.PALETTE's names, for the colour picker

  // ev: a calendar event's midnight is the start of its day (12:00 AM), not the end of the one before. md: "Mon, Dec 14".
  const wdFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short' }), md = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const wday = (d, ev) => wdFmt.format(D.dueDay(d, ev));
  const wdd = (d) => `${wdFmt.format(d)} ${d.getDate()}`; // "Tue 15"
  const dayName = (d, i) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : wdFmt.format(d)); // i: days from today
  // A name (or h, a day) on a plain tile: every photo slot, with its photo (im) over it once loaded. sm: a long name or word in a smaller size.
  const tile = (s, im = '', h = esc(s)) => `<span class="ph tile${/\S{10}|.{40}/.test(s) ? ' sm' : ''}" aria-hidden="true"><span>${h}</span>${im}</span>`;
  const head = (it) => D.titleHead(D.dropCode(it.title)); // "Lab 11 report: ..." -> "Lab 11 report"
  function when(it, group) {
    if (!it.due) return '';
    const ev = it.type === 'calendar_event', full = D.fullAt(it.due, ev, it.allDay), at = full.split(', ').pop();
    return group === 'week' ? `${wday(it.due, ev)}, ${at}` : ['later', 'overdue', 'done'].includes(group) ? full : at;
  }
  // Overdue work still taken says when it closes, old work how late; due within 6 h counts down. The full date: title and screen readers.
  function whenSpan(it, group, t) {
    const open = it.due && group === 'overdue' && !it.done && it.type !== 'calendar_event' && !D.old(it, t), cw = open && D.closeWord(it.lockAt, t);
    const cls = `when${group === 'overdue' && (!open || cw) ? ' bad' : ''}`; // still accepted: red only when it closes today
    const rel = open ? (it.lockAt ? `closes ${cw ? `${cw} ` : ''}${D.dayAt(it.lockAt, t)}` : 'no close date')
      : it.due && !it.allDay && !it.done && it.type !== 'calendar_event' && (group === 'overdue' || it.due >= t) ? D.relative(it.due, t) : '';
    const full = it.due && `${open ? `${D.relative(it.due, t)}, due ` : ''}${D.fullAt(it.due)}`;
    return rel ? `<span class="${cls}" title="${esc(full)}">${esc(rel)}<span class="sr">, ${esc(full)}</span></span>` : `<span class="${cls}">${esc(when(it, group))}</span>`;
  }
  const ago = (ms, m = Math.round(ms / 6e4)) => (m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`);

  function mount(host, opts) {
    const fbHref = D.feedbackMail(globalThis.chrome?.runtime?.getManifest?.().version); // temporary tester feedback (see docket.js)
    let { load, setDone = async () => null, user = null, detail = null } = opts; // swapped while the sample week shows (demo)
    const { css, cacheKey = 'docket:v1', now = () => new Date(), campus = null, clubs = null, clubs0 = null, sports = null, progreek = null, progress = null, chapters = null, imrec = null, imice = null, acad = null, remind = null, people = null, canvasSide = null, sample = null, feed = null } = opts;
    host.dataset.theme = D.themeOf(host.dataset.theme || localStorage.getItem('docket:theme')); // Light unless picked in Settings (the dev page's ?theme= wins)
    const shadow = host.attachShadow({ mode: 'open' });
    // link added once: no restyle flash per render. The status span lives outside .app so re-renders never replace it (and re-announce).
    shadow.innerHTML = `<link rel="stylesheet" href="${esc(css)}"><div class="app"></div><span class="sr" role="status" aria-live="polite"></span><div class="tour-hole" hidden></div><div class="tour" role="dialog" aria-modal="true" aria-labelledby="dk-tour-t" hidden></div>`;
    const app = shadow.querySelector('.app'), say = (m) => { shadow.querySelector('[role="status"]').textContent = m; };
    // Failed photos, kept across days (campus.js phFail); re-read on every change, so tabs merge. f: the change, or nothing to save.
    const phDay = () => Math.round(D.startOfDay(new Date()) / D.DAY), phSeen = () => (C ? C.phSeen(localStorage.getItem('docket:badph')) : {});
    const badPh0 = C ? C.phSkip(phSeen(), phDay()) : new Set(); // not tried this load
    const phSave = (f) => { try { const s = f(phSeen()); if (s) localStorage.setItem('docket:badph', JSON.stringify(s)); } catch { /* storage full or off: this load only */ } };
    const state = { open: {}, items: [], course: localStorage.getItem('docket:course') || '', at: 0, error: '', loading: true, saving: {}, saved: {},
      cev: [], cat: 0, cerr: '', cpartial: '', mpartial: false, cloading: false, cday: null, kind: localStorage.getItem('docket:kind') || '', call: false, q: '', cq: '', cshow: localStorage.getItem('docket:canvas-side') === '1', remind: false, keep: new Set(), badPh: new Set(badPh0), okPh: new Set(), people: [], pat: 0, popen: {}, copied: '', plans: {}, planKey: null, walk: null, weekAll: false, peek: null, view: 'all', skip: [], mday: '',
      cv: 'events', clq: '', cl: null, clerr: '', clload: false, ckind: '', cn: 30, copen: new Set(), gk: false, gkind: '', gsort: 'az', ch: null, cherr: '', chload: false,
      acad: null, acadPick: null, sp: false, st: 'club', sem: '', set: false, cc: {}, cpk: null, feed: null, calhint: false }; let feedFor = null; // feed: the checked Canvas calendar feed, read once per Canvas user (feedFor); calhint: its tip dismissed (the only record in the preview) // set: the Settings menu is open; cc: course id -> colour (D.courseColors), cpk: the course whose colour picker is open; cv: the campus column's Events | Clubs; cl: the club list; gk: Greek life on, ch: its chapters; sp: Sports on, st: its tab, sem: picked semester // skip: "Not now" ids this session, in the order skipped
    let det = new Map(); // Peek: item id -> null (loading), {d} or {err}; a new map on every load and sign-out
    // Reads one item's details into the map current when it starts, so an answer that lands after a refresh never fills the new map.
    const fetchDet = (it) => { const m = det; if (!detail || !D.detailUrl(it) || m.has(it.id)) return;
      m.set(it.id, null); detail(it).then((d) => m.set(it.id, { d }), () => m.set(it.id, { err: true })).then(() => { if (m === det && state.peek === it.id) { render(); if (m.get(it.id).err) say(shadow.querySelector('.peek .error').textContent); } }); };
    const colorOf = (it) => state.cc[it.courseId] || 'var(--ink-2)'; // own to-dos, Personal and groups: no course colour
    const picks = () => D.plain(D.json(userKey('colors') && localStorage.getItem(userKey('colors')), {})); // {course id: palette colour}, this device; never sent to Canvas

    localStorage.removeItem('docket:v1'); // the item cache used to live here; it now ends with the tab
    // Stale-while-revalidate, but only for the same Canvas user: the cache waits for user() and is dropped on any mismatch.
    function readCache() { const raw = sessionStorage.getItem(cacheKey), praw = people && sessionStorage.getItem('docket:people');
    if (raw || praw) (user ? user().catch(() => null) : Promise.resolve(null)).then((id) => {
      const pc = !state.pat && praw && D.readCache(praw, id, +now(), D.fixCourse); // instructors: same per-user rule as the work list
      if (pc) { state.people = pc.items; state.pat = pc.at; state.puid = id; render(); }
      if (!raw || state.at || sessionStorage.getItem(cacheKey) !== raw) return; // a load (or sign-out) already landed or replaced it
      const c = D.readCache(raw, id, +now());
      if (!c) return sessionStorage.removeItem(cacheKey);
      state.uid = id; state.items = c.items; state.at = c.at; state.mpartial = c.partial; loadPlans();
      if (state.loadErr) say(state.error = D.loadError(state.loadErr, true)); // the load failed first: now a saved list is on screen
      render();
    }); }
    readCache();
    // Course labels as listed ("ECE 306 L" on a shared code). Reminders: only remindList records, with the Canvas user id, once turned on.
    const courseLabels = () => new Map(D.courseOpts(state.items.concat(state.people.map((c) => ({ courseId: c.id, course: c.code, section: c.section ?? null })))).map((c) => [c.key, c.label]));
    const pushRemind = () => { if (state.demo || !remind || !state.remind || !state.uid) return; const l = courseLabels();
      remind.push(D.remindList(state.items, now(), location.origin, (i) => l.get(D.courseKey(i)) ?? i.course), state.uid); };
    remind?.get().then((on) => { state.remind = !!on; render(); }, () => {});
    state.sev = C ? C.fromSaved(localStorage.getItem('docket:saved-ev'), now()) : []; // saved campus events, pruned on load
    const keepSaved = () => localStorage.setItem('docket:saved-ev', JSON.stringify(state.sev));
    if (C) keepSaved();
    if (state.kind === 'saved' ? !state.sev.length : state.kind !== 'fy' && !C?.KINDS.some((k) => k.k === state.kind)) state.kind = ''; // nothing saved, or a filter since removed: all events
    const cc = D.json(sessionStorage.getItem('docket:campus2'), null), cevs = C?.fromCache(cc?.events); if (cevs && D.okAt(cc.at, +now())) Object.assign(state, { cev: cevs, cat: cc.at, cpartial: cc.partial });

    async function refreshCampus(force) {
      if (!campus || state.cloading || (!force && state.cat && +now() - state.cat < 36e5)) return;
      state.cloading = true; state.cerr = ''; render();
      try {
        const r = await campus();
        Object.assign(state, { cev: r.events || [], cat: +now(), cpartial: r.partial || '' });
        sessionStorage.setItem('docket:campus2', JSON.stringify({ at: state.cat, events: state.cev, partial: state.cpartial }));
      } catch (e) { say(state.cerr = `Couldn't load campus events (${e.message}). Your coursework above is not affected.`); }
      state.cloading = false; render();
    }

    const LISTS = { cl: [clubs, "Miami Central's club list", 'Events still work.'], ch: [chapters, "Miami's chapter list", 'Business and professional frats still show.'],
      imrec: [imrec, "Miami Rec's intramurals page", 'Ice leagues still show.'], imice: [imice, "Goggin Ice Center's intramurals page", 'Rec Center sports still show.'],
      spl: [sports, "Miami Central's club sports", 'Intramurals still work.'],
      pg: [progreek, "Miami Central's professional groups", 'Chapters still show.'] }; // spl, pg: quick pages, so Sports and Greek never wait on cl
    async function loadList(k) {
      const [get, what, still] = LISTS[k];
      if (!get || state[k] || state[`${k}load`]) return;
      state[`${k}load`] = true; state[`${k}err`] = ''; render();
      if (k === 'cl' && clubs0 && !state.cl0) clubs0().then((l) => { state.cl0 = l; render(); }, () => {}); // the first 30 while the full list streams in
      try { state[k] = await get(); } catch (e) { say(state[`${k}err`] = `Couldn't load ${what} (${e.message}). ${still}`); }
      state[`${k}load`] = false; render(); if (state[k] && state.cv === 'clubs') sayCount();
    }
    function clLine() { return `Loading every group${state.clp ? `, ${C.mbText(state.clp.got, state.clp.total)}` : ''}…`; }
    progress?.((p) => { state.clp = p; const el = shadow.querySelector('.clp'); if (el && state.cl0) el.textContent = clLine(); }); // text only: no re-render per tick

    async function refreshPeople() {
      if (!people || !state.uid || (state.puid === state.uid && +now() - state.pat < 6 * 36e5)) return;
      try {
        const uid = state.uid, l = await people(); if (state.demo || state.uid !== uid) return; // demo or another login since: drop it
        state.people = l; state.pat = +now(); state.puid = uid;
        sessionStorage.setItem('docket:people', JSON.stringify({ uid: state.uid, at: state.pat, items: state.people }));
        render();
      } catch { /* quiet: the work list never depends on this */ }
    }
    // Own to-dos: [{id, title, due}] per Canvas user in this page's localStorage, like plans; never sent to Canvas. Ticking one deletes it; an add clears the course filter.
    const userKey = (k) => (state.uid == null || state.uid === '' ? null : `docket:${k}:${state.uid}`); // no Canvas user id: nothing kept
    const ownKey = () => userKey('own'), ownList = () => D.ownValid(D.json(localStorage.getItem(ownKey()), []));
    const withOwn = () => { state.items = state.items.filter((i) => !D.isOwn(i)).concat(ownKey() ? D.ownItems(ownList()) : []); };
    const ownEdit = (f) => { localStorage.setItem(ownKey(), JSON.stringify(f(ownList()).slice(-100))); withOwn(); loadPlans(); saveCache(); pushRemind(); render(); };
    const addText = (o, t) => `+ Add "${o.title}", ${D.dayDiff(o.due, t) === 0 ? 'today ' : ''}${D.dayAt(o.due, t)}`; // + Add "Call advisor", Fri 3 PM
    const addOwn = (l, msg = `Added ${l[0].title}, ${D.fullAt(l[0].due)}`) => { try { if (state.course) setCourse('');
      ownEdit((x) => x.concat(l.map((o, i) => ({ ...o, id: `own-${Date.now()}${i}`, due: +o.due })))); say(msg); } catch (e) { say(`Couldn't save that to-do (${e?.message ?? e}).`); } };
    const setCourse = (v) => { state.course = v; if (!state.demo) localStorage.setItem('docket:course', v); }; // the sample week never touches the real filter
    const saveCache = () => state.demo || sessionStorage.setItem(cacheKey, JSON.stringify({ uid: state.uid, at: state.at, items: state.items, partial: state.mpartial }));
    let gen = 0; // each refresh (and each demo toggle) bumps it; an older refresh stops at its next await
    async function refresh(asked = false) { // asked: the student pressed Refresh, so say when it's done
      const g = ++gen; state.loading = true; state.error = ''; state.loadErr = null; render();
      try {
        const started = Date.now();
        const got = await load(now()); if (g !== gen) return; // a newer refresh or a demo toggle wins
        det = new Map(); // Peek re-reads details from the fresh load
        for (const id of state.keep) if (!(state.saved[id]?.at >= started)) state.keep.delete(id); // a tick saved mid-load stays struck through
        state.spans = got.spans; state.items = D.overlay(got, state.saved, started); state.saved = {}; state.mpartial = !!got.partial;
        state.at = +now(); // same clock as render, so "Updated N min ago" and staleness agree
        const pk = state.peek && state.items.find((i) => i.id === state.peek); if (pk) fetchDet(pk); // the open Peek reads again
        const uid = user ? await user().catch(() => null) : null; if (g !== gen) return;
        state.uid = uid; // read every load: another login in this tab gets its own cache
        if (feed && uid && feedFor !== uid) { feedFor = uid; state.feed = null; state.calhint = false; feed().then((f) => { if (feedFor === uid) { state.feed = f; render(); } }, () => { if (feedFor === uid) feedFor = null; }); } // a failed read tries again on the next load
        withOwn(); loadPlans();
        saveCache();
        await seenBaseline().catch(() => {}); if (g !== gen) return; // storage full or blocked: just no "since" line
        pushRemind();
        refreshPeople();
      } catch (e) {
        if (g !== gen) return;
        if (e.status === 401) { det = new Map(); sessionStorage.removeItem(cacheKey); sessionStorage.removeItem('docket:people'); state.people = []; state.pat = 0; state.items = []; state.at = 0; state.uid = null; state.spans = null; state.feed = feedFor = null; loadPlans(); if (state.remind) remind?.push([], null); } // signed out: drop the old login's list and reminders
        state.loadErr = e; state.error = D.loadError(e, state.items.length > 0);
      }
      state.loading = false; render(); if (state.error || asked) say(state.error || 'List updated from Canvas');
      acadP.then(() => tourAt < 0 && !state.demo && !state.set && state.cpk == null && !state.peek && !state.walk && !shadow.activeElement && userKey('tour') && !localStorage.getItem(userKey('tour')) && tourGo(0)); // first load per Canvas user, once Miami dates are in, unless the student is already busy in Docket (then a later load)
    }
    // "Preview a busy week": the sample week in memory only. Canvas is never read or written, nothing is saved (no user id: no per-user keys), a reload ends it.
    const real = { load, setDone, user, detail };
    function demoMode(on) {
      ({ load, setDone, user, detail } = on ? { load: sample.load, setDone: async (it) => it.overrideId || Date.now(), user: async () => null, detail: sample.detail } : real);
      gen++; det = new Map(); Object.assign(state, { demo: on, set: false, items: [], at: 0, uid: null, error: '', loadErr: null, saved: {}, saving: {}, keep: new Set(), peek: null, walk: null, mday: null,
        seen: null, seenKey: null, plans: {}, planKey: null, spans: null, mpartial: false, course: on ? '' : localStorage.getItem('docket:course') || '', people: on ? sample.people() : [], pat: 0, puid: null });
      if (!on) readCache();
      const p = refresh(); say(on ? 'Showing sample data' : 'Back to my Canvas'); by('act', on ? 'demo-off' : 'settings')?.focus(); return p;
    }
    // Baseline: written on the first ever load (or when unreadable), then advanced only by Dismiss; per Canvas user id, read every load.
    async function seenBaseline() {
      state.seen = null; state.seenKey = userKey('seen');
      if (!state.seenKey) return; // no Canvas user id: no snapshot, no line
      const s = D.json(localStorage.getItem(state.seenKey), null); // unreadable: reset below
      if (!s || !Number.isFinite(s.at) || s.at > +now() || !s.items || typeof s.items !== 'object') seenReset(); else state.seen = s;
    }
    // Plans: {id: 'yyyy-mm-dd'} per Canvas user in this page's localStorage; pruned (and saved) on every load. No user id: none kept.
    function loadPlans() {
      state.planKey = userKey('plan');
      state.plans = D.prunePlans(state.planKey ? D.json(localStorage.getItem(state.planKey), {}) : {}, state.items, now());
      try { if (state.planKey) localStorage.setItem(state.planKey, JSON.stringify(state.plans)); } catch { /* storage full: plans last this page */ }
    }
    // One change at a time, applied to what's stored now, so a stale tab never overwrites another tab's plans.
    const savePlans = (id, day) => { if (!state.planKey) return;
      try { state.plans = D.planSet(localStorage.getItem(state.planKey), id, day); localStorage.setItem(state.planKey, JSON.stringify(state.plans)); } catch { /* storage full: plans last this page */ } };
    // "Today", "Tomorrow" ("today" in a row: "Do today"), else the weekday ("Tue"); planDays never reaches a week out.
    const dayLabel = (s, t, low) => { const d = D.ymdDate(s), i = D.dayDiff(d, t, true), w = dayName(d, i); return low && i < 2 ? w.toLowerCase() : w; };
    function seenReset() { state.seen = D.snapshot(state.items, now()); localStorage.setItem(state.seenKey, JSON.stringify(state.seen)); }
    // "Since Tue: 2 new (A, B), 1 moved (...)", every item (not the course filter), so Dismiss never clears what the student couldn't see.
    const short = (it) => (it.url ? `<a href="${esc(it.url)}">${esc(head(it))}</a>` : esc(head(it)));
    const dayWord = (e, t) => { const ev = e.type === 'calendar_event', c = D.examCountdown(e, t); return c === 'today' || c === 'tomorrow' ? c : D.dayDiff(e.due, t, ev) < 7 ? wday(e.due, ev) : md(D.dueDay(e.due, ev)); };
    function sinceHtml(t) {
      if (!state.seen) return '';
      const ch = D.since(state.items.filter((i) => !D.isOwn(i)), state.seen, t); // own to-dos never count as new
      if (!ch.new.length && !ch.moved.length && !ch.graded.length && !ch.feedback.length) return '';
      const part = (l, word) => `${l.length} ${word} (${l.map((it) => short(it) + (word === 'moved' ? esc(` is now ${D.fullAt(it.due)}`) : (word === 'graded' || word === 'new') && it.newFeedback ? ' with feedback' : '')).join(', ')})`;
      const kinds = [[ch.new, 'new'], [ch.moved, 'moved'], [ch.graded, 'graded'], [ch.feedback, 'new feedback']].filter(([l]) => l.length);
      const at = new Date(state.seen.at), open = localStorage.getItem('docket:open-since') === '1' ? 'open' : '';
      const label = +D.startOfDay(at) === +D.startOfDay(t) ? clock(at)
        : at.toLocaleDateString(undefined, t - at < 6 * D.DAY ? { weekday: 'short' } : { month: 'short', day: 'numeric' });
      return `<div class="since"><details data-fold="since" ${open}><summary>${esc(`Since ${label}: ${kinds.map(([l, w]) => `${l.length} ${w}`).join(', ')}`)}</summary>
        <p>${kinds.map(([l, w]) => part(l, w)).join(', ')}</p></details><button type="button" data-act="dismiss" aria-label="${esc(`Dismiss changes since ${label}`)}">Dismiss</button></div>`;
    }

    function row(it, group, next, t) {
      const tags = group === 'done' ? `<span>${esc(D.statusText(it, null, t, true))}</span>` : [
        D.isOwn(it) ? 'On this device' : TYPE[it.type],
        D.isExam(it) ? `<span><b class="tag">Exam</b>${it.done ? '' : ` ${esc(D.examCountdown(it, t))}`}</span>` : '',
        D.isExam(it) && D.examWhere(it) ? `<span>${esc(D.examWhere(it))}</span>` : '',
        it.missing && !it.done ? '<b class="tag bad">Missing</b>' : '',
        D.closed(it, t) && !it.done ? '<b class="tag">Closed</b>' : '',
        it.late ? '<b class="tag">Late</b>' : '',
        it.newFeedback ? '<b class="tag">New feedback</b>' : '',
        it.unread ? `<b class="tag">${esc(it.unread)} new repl${it.unread === 1 ? 'y' : 'ies'}</b>` : '',
      ].filter(Boolean).join(' ');
      const saving = it.id in state.saving, done = saving ? state.saving[it.id] : it.done; // a pending save wins over a refresh
      const days = state.planKey && !done && D.plannable(it, t) ? D.planDays(it, t) : null, pl = days && plans[it.id];
      const plan = days ? `<span class="plan${pl ? ' on' : ''}">${pl ? 'Do ' : ''}<select data-plan="${esc(it.id)}" data-k="${esc(`plan:${it.id}`)}" aria-label="${esc(`Do ${it.title} on`)}">${pl ? '' : '<option value="" selected>Do on…</option>'}${days.map((d) => `<option value="${d}" ${d === pl ? 'selected' : ''}>${esc(dayLabel(d, t, true))}</option>`).join('')}${pl ? '<option value="">Not planned</option>' : ''}</select></span>` : '';
      return `<li class="row${done && (group !== 'done' || state.keep.has(it.id) || saving) ? ' done' : ''}${next ? ' next' : ''}" style="--c:${esc(colorOf(it))}" data-row="${esc(it.id)}">
        ${it.type === 'calendar_event' && !done ? '<span></span>' : `<input type="checkbox" data-id="${esc(it.id)}" ${done ? 'checked' : ''} ${saving ? 'aria-disabled="true"' : ''} aria-label="Mark ${esc(it.title)} ${done ? 'not done' : 'done'}">`}
        <span class="rule" aria-hidden="true"></span>
        <span class="main">
          ${it.url ? `<a class="title" href="${esc(it.url)}"${state.peek === it.id ? ' aria-current="true"' : ''}>${esc(it.title)}</a>` : `<span class="title">${esc(it.title)}</span>`}
          <span class="meta"><span class="course">${esc(lab(it))}</span> ${tags}${plan}</span>
        </span>
        ${spans.has(it.id) ? `<span class="when">${esc(spans.get(it.id))}</span>` // a locked-in block: its time, not a countdown
          : whenSpan(it, group !== 'planned' ? group : (it.end || it.due) < t ? 'overdue' : D.dayDiff(it.due, t) < 7 ? 'week' : 'later', t)}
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

    const code = (e) => (e.courseId != null ? lab(e) : /^[A-Z]{2,4} ?\d{3}[A-Z]?\b/.exec(e.title)?.[0] ?? D.examName(e)); // personal: "CHM 141" from the title
    const xname = (e, c = code(e)) => `${D.examName(e).startsWith(c) ? '' : `${c} `}${D.examName(e)}`;
    // Finals mode: a group per day; a day with nothing listed is one quiet line ("Thu 17 to Sat 19: free"), none if it has an exam or hidden work.
    const dayHead = (g, t) => { const d = D.ymdDate(g.key), w = dayLabel(g.key, t); return w === wdFmt.format(d) ? D.dateOf(d) : w; };
    const quiet = (g) => g?.day && !g.items.length && !g.evs.length, hid = (g) => g.day.due.filter((i) => !i.done);
    function quietLine(gs, i, t) {
      const g = gs[i], dn = (x) => wdd(D.ymdDate(x.key)), free = (x) => quiet(x) && !hid(x).length && !x.day.exams.length; // only the open exam: nothing, never "free"
      if (hid(g).length || g.day.exams.length || free(gs[i - 1])) return '';
      let j = i; while (free(gs[j + 1])) j++;
      return `<p class="free">${esc(`${dn(g)}${j > i ? ` to ${dn(gs[j])}` : ''}: free`)}</p>`;
    }
    const ticking = (l) => l.map((i) => (i.id in state.saving ? { ...i, done: state.saving[i.id] } : i)); // a tick counts before Canvas answers
    function mapHtml(ds, t) {
      const bf = new Map(D.board({ row: ds }, ticking(state.items), t).map((b) => [b.e, b]));
      const pts = ds.map((d) => D.ptsOf(d.items)), h = D.heaviest(ds), st = new Map(ownKey() ? D.studySlots(D.days(state.items, t, 14), state.items, code).map((x) => [x.day, x.code]) : []);
      return `<ol class="map" aria-label="The next 14 days. Pick a day to show only its work.">${ds.map((d, i) => { const k = D.ymd(d.date), heavy = h?.date === d.date;
        const xs = d.exams.map((e) => { const b = bf.get(e), c = code(e), n = xname(e).slice(c.length).trim(), at = D.examWhen(e, t).replace(/^due /, ''), w = `${at} ${n}`; // shown: the time first, so a clamp never hides it
          const l = `${c} ${n} ${at}${b.before.length ? ` (before it: ${b.before.length} left${b.pts ? `, ${b.pts} pts` : ''})` : ''}`;
          return [l, `<span class="xb" style="--c:${esc(colorOf(e))}" title="${esc(l)}"><b>${esc(c)}</b> ${esc(w)}</span>`]; });
        const label = `${D.dateOf(d.date)}: ${[...xs.map(([l]) => l), `${d.items.length} item${d.items.length === 1 ? '' : 's'}${pts[i] ? `, ${pts[i]} pts` : ''}`].join(', ')}${heavy ? ', heaviest' : ''}`;
        return `<li><button type="button" class="${i ? '' : 'today'}${heavy ? ' heavy' : ''}" data-act="mday-${k}" aria-pressed="${state.mday === k}" aria-label="${esc(label)}">
          <span class="dl">${esc(wdd(d.date))}${heavy ? '<span>Heaviest</span>' : ''}</span>${xs.map(([, h]) => h).join('')}
          ${d.items.map((it) => `<span class="chip" style="--c:${esc(colorOf(it))};--h:${Math.min(100, +it.points || 0)}" title="${esc(`${it.title}${it.points ? `, ${+it.points} pts` : ''}`)}"><span>${esc(head(it))}</span></span>`).join('')}</button>${st.has(k) ? `<button type="button" class="study" data-study="${k}" data-code="${esc(st.get(k))}" aria-label="${esc(`Add study block for ${st.get(k)} on ${wdd(d.date)}`)}">Study: ${esc(st.get(k))}?</button>` : ''}</li>`; }).join('')}</ol>
        ${state.mday ? `<p class="mshow">${esc(`Showing ${D.dateOf(D.ymdDate(state.mday))} only.`)} <button type="button" data-act="mday-">Show all days</button></p>` : ''}`;
    }
    // Today by the clock (D.dayPlan): the track is the picture, hidden from screen readers; the <ol> says it in time order. Lock in saves the blocks not yet held.
    function todayHtml(p, t) {
      const x = (ms) => Math.min(100, Math.max(0, (100 * (ms - p.from)) / (p.to - p.from))).toFixed(2), n = p.blocks.filter((b) => !b.own).length, end = (e) => D.runsUntil(e.due, e.end);
      const bar = (k, a, b, i) => `<span class="${k}" style="--a:${x(a)};--b:${x(b)}${i ? `;--c:${esc(colorOf(i))}` : ''}"></span>`, held = new Set(p.blocks.map((b) => b.it));
      const li = [...p.exams.map((e) => [+e.due, D.span(e.due, end(e)), [xname(e), e.location].filter(Boolean).join(', '), 'x']), [+t, clock(t), 'Now', 'sr'],
        ...p.blocks.map((b) => [b.start, D.span(b.start, b.end), `${head(b.it)} (due ${D.dayAt(b.it.due, t)})`]), ...p.ticks.filter((i) => !held.has(i)).map((i) => [+i.due, D.dayAt(i.due, t), `${head(i)} due`])];
      return li.length < 2 ? '' : `<div class="today"><div class="track" aria-hidden="true">${p.exams.map((e) => bar('tx', e.due, end(e), e)).join('')}${p.blocks.map((b) => bar('tw', b.start, b.end, b.it)).join('')}
        ${p.ticks.map((i) => bar('td', i.due, i.due)).join('')}${bar('tn', t, t)}</div><p class="hrs" aria-hidden="true"><span>8 AM</span><span>Noon</span><span>4 PM</span><span>8 PM</span></p>
        <ol aria-label="Today, 8 AM to midnight">${li.sort((a, b) => a[0] - b[0]).map(([, w, s, k = '']) => `<li class="${k}"><span class="tt">${esc(w)}</span> ${esc(s)}</li>`).join('')}</ol>
        ${n && ownKey() ? `<p class="lock"><button type="button" data-act="lock">Save ${n} block${n === 1 ? '' : 's'} as to-dos</button></p>` : ''}</div>`;
    }

    // Miami dates (Miami's calendar page, via bg.js): the next 3 that matter in sentences, then which parts of term count. Ticks are kept per Canvas user on this device;
    // until the student changes them: Full term plus the parts their courses' Canvas dates match (compared here, on the device).
    function acadOn() {
      const s = D.json(userKey('acad') && localStorage.getItem(userKey('acad')), null) ?? state.acadPick;
      return new Set(Array.isArray(s) ? s.filter((c) => typeof c === 'string') : ['', ...C.acadAuto(state.acad, spans0(), now())]);
    }
    // For you's area: the student's pick (this device, per Canvas user; the preview's in memory), else guessed here from their course codes.
    const fyArea = (k = userKey('area'), s = k ? localStorage.getItem(k) : state.area) => (C.AREAS.includes(s) ? s : C.areaOf(D.courseOpts(state.items).map((c) => c.label)));
    const spans0 = () => (state.spans?.length ? state.spans : state.items.map((i) => i.span).filter(Boolean)); // Canvas course dates: the load's, else a cached list's
    // One date as a sentence (C.acadDays' label: "Winter 2027: classes end") over its gray date line; Miami dates and the break card both list them.
    const acadLi = (e, t) => { const a = D.ymdDate(e.d), n = D.dayDiff(a, t, true);
      return `<li><span class="at">${esc(e.label)}</span><span class="meta">${esc(`${md(a)}${e.to ? ` – ${md(D.ymdDate(e.to))}` : ''}${e.at ? `, ${e.at}` : ''} (${n < 0 ? 'now' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `${n} days`})`)}</span></li>`; };
    function acadHtml(l, t, later) { // l: the dates to show (render picks them, so the break card never repeats one); later: the card has the first ones
      if (!C || !state.acad?.length) return '';
      const on = acadOn(), parts = new Map(state.acad.flatMap((x) => x.parts.map((p) => [p.code, p.span])).reverse()); // code -> "First 6 weeks", the first term's wording
      const what = (c, sp) => (c ? `${c}: ${/^(first|last|second)\b/i.test(sp) ? `classes in the ${sp.toLowerCase()}` : sp}` : 'Full term: classes that run the whole term');
      const li = l.map((e) => acadLi(e, t)).join('');
      return `<section class="acad" aria-labelledby="dk-acad"><h3 id="dk-acad">${later ? 'Later Miami dates' : 'Miami dates'}</h3>
        ${li ? `<ul>${li}</ul>` : '<p class="note">Nothing coming up for the parts of term ticked below.</p>'}
        <fieldset><legend>Also show deadlines for:</legend>${[...parts].sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, sp]) => `<label class="chk"><input type="checkbox" data-acad="${esc(c)}" data-k="${esc(`acad:${c}`)}"${on.has(c) ? ' checked' : ''}> ${esc(what(c, sp))}</label>`).join('')}</fieldset>
      </section>`;
    }

    function campusHtml(t) {
      if (!campus || !C) return '';
      const all = C.list(C.withSaved(state.cev, state.sev), t, 7), keys = new Set(state.sev.map((e) => e.key)), saved = (e) => keys.has(C.savedKey(e));
      const a = fyArea(), fy = state.kind === 'fy', why = (x) => meta(`For you: ${C.forYou(x, a)}`); // For you: the area and each card's reason (campus data: meta escapes)
      const evs = (state.kind === 'saved' ? all.filter(saved) : fy ? all.filter((e) => C.forYou(e, a)) : state.kind ? all.filter((e) => e.kinds.includes(state.kind)) : all).filter((e) => C.match(e, state.cq));
      // Banners as picked before this load's photo failures; a failed one's slot refills only with a photo already shown, else stays empty.
      const b0 = C.standouts(evs, 3, badPh0), ok = (e) => !state.badPh.has(e.photo);
      const bans = [...b0.filter(ok), ...C.standouts(evs, 9, state.badPh).filter((e) => !b0.includes(e) && state.okPh.has(e.photo))].slice(0, 3);
      const rest = evs.filter((e) => !bans.includes(e)); // then every other event by day
      const days = Array.from({ length: 7 }, (_, i) => { const d = D.startOfDay(t); d.setDate(d.getDate() + i); return d; });
      const at0 = (d) => (e) => +D.startOfDay(e.start) === +d, on = (d) => rest.filter(at0(d)); // tabs count every match, banners too
      const pick = state.cday ?? Math.max(0, days.findIndex((d) => evs.some(at0(d)))); // first day that has something
      const today = on(days[pick]), shown = state.call ? today : today.slice(0, 10);
      const long = days[pick].toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
      // Photos (Localist only, checked in campus.js; one that fails or hangs is skipped, see phFail) are decorative: the title is the name.
      const img = (src) => (src && !state.badPh.has(src) ? `<img${state.okPh.has(src) ? ' class="on"' : ''}
        src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '');
      const day = (e, im, d = new Date(e.start)) => tile('', im, `${esc(wdFmt.format(d))}<b>${d.getDate()}</b>`); // "Mon" over "14"
      const sq = (e) => (e.photo ? day(e, img(C.thumb(e.photo) || e.photo)) : e.org ? tile(e.org) : ''); // else a club's name
      const title = (e) => (e.url ? `<a class="etitle" data-ev="${esc(e.id)}" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">${esc(e.title)}</a>` : `<span class="etitle">${esc(e.title)}</span>`);
      const acts = (e) => `<span class="meta"><a class="ics" download="${esc(C.icsName(e.title))}" href="${esc(`data:text/calendar;charset=utf-8,${encodeURIComponent(C.toIcs(e, t))}`)}" aria-label="${esc(`Add to calendar: ${e.title}`)}">Add to calendar</a><button type="button" class="ics" data-save="${esc(e.id)}" aria-pressed="${saved(e)}"><span aria-hidden="true">${saved(e) ? 'Saved' : 'Save'}</span><span class="sr">${esc(`Save ${e.title}`)}</span></button></span>`;
      const org = (o) => (clubs ? `<button type="button" class="org" data-club="${esc(o)}">${esc(o)}<span class="sr">, find this club</span></button>` : esc(o));
      const at = (e) => (e.allDay ? 'All day' : clock(new Date(e.start))), where = (e) => [e.org && org(e.org), e.place && esc(e.place)].filter(Boolean).join(', ');
      const kl = new Map(C.KINDS.map((k) => [k.k, k.label])), tags = (e) => e.kinds.map((k) => `<span>${esc(kl.get(k))}</span>`).join('');
      const ban = (e) => `<li class="ban">${day(e, img(e.photo))}${title(e)}<span class="meta">${esc(`${md(e.start)}, ${at(e)}`)}${e.more ? ` (${e.more + 1} days)` : ''}</span>${e.place ? `<span class="meta">${esc(e.place)}</span>` : ''}${fy ? why(e) : ''}${acts(e)}</li>`;
      const ev = (e) => `<li class="ev">${sq(e)}<span class="main">${title(e)}
          <span class="meta"><span class="et">${esc(at(e))}</span>${e.org || e.place ? `<span>${where(e)}</span>` : ''}${e.more ? ` <span>(${e.more + 1} days)</span>` : ''}</span>${e.kinds.length ? `<span class="meta tags">${tags(e)}</span>` : ''}${fy ? why(e) : ''}${acts(e)}</span></li>`;
      const cv = !!clubs && state.cv === 'clubs';
      const opts = (l, on) => l.map(([k, v]) => `<option value="${k}"${k === on ? ' selected' : ''}>${v}</option>`).join('');
      const btns = (p, l, on) => l.map(([k, v = k]) => `<button type="button" data-act="${p}${k}" aria-pressed="${k === on}">${v}</button>`).join(''); // [key, label] chips
      const find = (label, ph, k = 'cq') => `<label class="cfind"><span class="sr">${label}</span><input type="search" data-act="${k}" value="${esc(state[k])}" placeholder="${ph}" autocomplete="off" spellcheck="false"></label>`;
      // Clubs and Greek life: loading or error line; a count, 30 cards at a time, or what matched nothing (none: [what, chip], or no line); More on long text.
      const status = (k) => (state[`${k}load`] ? `<p class="note${k === 'cl' ? ' clp' : ''}">${k === 'cl' && state.cl0 ? clLine() : `Loading ${LISTS[k][1]}…`}</p>` : state[`${k}err`] ? `<p class="error">${esc(state[`${k}err`])}</p>` : '');
      const cards = (hits, count, cls, cardOf, none, shown = hits.slice(0, state.cn), q = state.clq.trim()) => `${hits.length ? `<p class="note cnt">${count}</p><ul class="events${cls}">${shown.map(cardOf).join('')}</ul>`
        : none ? `<p class="note cnt">No ${none[0]} match${q ? ` "${esc(q)}"` : ''}${none[1] ? ` in ${none[1]}` : ''}.</p>` : ''}${hits.length > shown.length
          ? `<button type="button" class="more" data-act="cmore">Show ${Math.min(30, hits.length - shown.length)} more</button>` : ''}`;
      // Club, chapter and intramural cards: picture or name tile, name, then lines; meta(s): one escaped line, none when empty; ext: a link off Canvas.
      const shell = (pic, name, body, cls = 'ev club') => `<li class="${cls}">${pic}<div class="main"><h4 class="cname">${esc(name)}</h4>${body}</div></li>`;
      const meta = (s) => (s ? `<span class="meta">${esc(s)}</span>` : '');
      const areaSel = `<label class="aim kind fy">For you: <select data-act="area">${opts(C.AREAS.map((x) => [esc(x), esc(x)]), esc(a))}</select></label>`, none = `Nothing for ${esc(a)}`;
      const ext = (url, text, name, k) => `<a class="ics"${k ? ` data-k="${esc(k)}"` : ''} href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}${name ? `<span class="sr">: ${esc(name)}</span>` : ''}</a>`;
      const more = (text, k, name, open = state.copen.has(k), mid = `dk-mis-${esc(k)}`) => (!text ? '' : `<p class="mis${open ? ' open' : ''}" id="${mid}">${esc(text)}</p>${text.length > 150
        ? `<button type="button" class="ics mtog" data-k="mis:${esc(k)}" aria-expanded="${open}" aria-controls="${mid}">${open ? 'Less' : 'More'}<span class="sr"> about ${esc(name)}</span></button>` : ''}`);
      return `<section class="campus" aria-labelledby="dk-campus">
        <div class="sec-head">
          <h3 id="dk-campus">${cv ? (state.gk ? 'Greek life' : state.sp ? 'Sports' : 'Clubs and groups') : 'On campus this week'}</h3>
          <p class="src">${cv && state.sp ? "Club sports from Miami Central, intramurals from Miami Rec's pages, searched on this device. Intramural sign-up and schedules are on IMLeagues." : cv && state.gk ? "Chapters from Miami's Fraternity and Sorority Life page, business and professional frats from Miami Central, searched on this device." : cv ? 'Every group listed on Miami Central, searched on this device. Club pages need your Miami login.' : "Public events from Miami's events calendar and Miami Central. Titles open the event page, where you can RSVP."}</p>
        </div>
        ${clubs ? `<div class="cview" role="group" aria-label="Show">${btns('cv-', [['events', 'Events'], ['clubs', 'Clubs']], state.cv)}</div>` : ''}
        ${cv ? clubsHtml() : `${state.cerr ? `<p class="error">${esc(state.cerr)}</p>` : ''}
        ${state.cpartial ? `<p class="note">${esc(state.cpartial)} didn't answer, so some events are missing.</p>` : ''}
        ${!state.cat && state.cloading ? '<p class="note">Loading campus events…</p>' : !state.cat ? '' : `
        ${find('Search events by name, club or place', 'Search events, clubs, places')}
        <label class="aim kind">Show <select data-act="kind">${opts([['', 'All events'], ['fy', 'For you'], ...C.KINDS.map((k) => [k.k, k.label]), ['saved', 'Saved']], state.kind)}</select></label>${fy ? areaSel : ''}
        ${state.cq.trim() && !evs.length ? `<p class="note cnt">No events match "${esc(state.cq.trim())}".</p>` : fy && !evs.length ? `<p class="note cnt">${none} this week. Try another area.</p>` : `
        ${bans.length ? `<ul class="bans" aria-label="Standout events">${bans.map(ban).join('')}</ul>` : ''}
        <div class="cdays" role="group" aria-label="Day">${days.map((d, i) => `<button type="button" data-act="cday-${i}" aria-pressed="${i === pick}"><span>${esc(dayName(d, i))}</span><span class="n">${evs.filter(at0(d)).length}</span></button>`).join('')}</div>
        <h4 class="cday">${esc(long)}</h4>
        ${today.length ? `<ul class="events">${shown.map(ev).join('')}</ul>` : `<p class="note">${`Nothing${bans.some(at0(days[pick])) ? ' else' : ''}${state.kind === 'saved' ? ' saved' : `${state.kind ? ' like that' : ''} listed`} for this day.`}</p>`}
        ${today.length > shown.length ? `<button type="button" class="more" data-act="call">Show all ${today.length} events</button>` : ''}`}`}`}
      </section>`;

      function clubsHtml() {
        const cl = state.cl || state.cl0 || [], chips = C.CLUB_KINDS.filter((k) => k !== 'Greek' && k !== 'Sports' && cl.some((c) => c.kinds.includes(k))), fyc = state.ckind === 'fy', hits = C.findClubs(cl, state.clq, fyc ? '' : state.ckind).filter((c) => !fyc || C.forYou(c, a));
        const card = (c) => { const m = C.nextMeeting(c, state.cev, t); // c.sp: a club sport (Sports view)
          return shell(tile(c.name, img(c.logo)), c.name, `${meta(c.sp ? [c.sp.gender, c.sp.div].filter(Boolean).join(', ')
            : c.tag ? (c.tag === 'Business' ? 'Business frat' : c.tag === 'Professional' ? 'Professional frat' : `Professional frat, ${c.tag}`) : c.cats.join(', ') || c.type)}
            ${meta(m ? `${c.sp ? 'Next practice or game' : 'Next meeting'}: ${md(m.start)}, ${at(m)}${m.place ? `, ${m.place}` : ''}` : !c.quiet && 'No upcoming events listed')}
            ${fyc ? why(c) : ''}${more(c.mission, c.id, c.name)}${ext(`${C.MC}/student_community?club_id=${c.id}`, 'Open on Miami Central', c.name, `cl:${c.id}`)}`); };
        const on = state.sp ? ['sports', 'Sports'] : state.gk && ['greek', 'Greek life'];
        const chipRow = (sub) => `<div class="kinds" role="group" aria-label="Show only">${on ? `${btns('', [[on[0], `${on[1]}<span aria-hidden="true"> ×</span><span class="sr">, press for all clubs</span>`]], on[0])}${sub}`
          : `${btns('ck-', [['fy', 'For you'], ...chips.map((k) => [k])], state.ckind)}${btns('', [['sports', 'Sports'], ['greek', 'Greek life']])}`}</div>`;
        if (state.sp) return sportsHtml(card, chipRow);
        if (state.gk) return status('pg') + greekHtml(card, chipRow); // chapters still show when the professional list failed
        if (!cl.length) return status('cl') + chipRow('');
        return `${find('Search clubs by name, category or mission', 'Search clubs by name, category, mission', 'clq')}
          ${chipRow('')}${fyc ? areaSel : ''}${status('cl')}
          ${state.cl && fyc && !hits.length ? `<p class="note cnt">${none} in the club list${state.clq.trim() ? ` matching "${esc(state.clq.trim())}"` : ''}. Try another area.</p>`
            : state.cl ? cards(hits, hits.length === cl.length ? `${hits.length} groups` : `${hits.length} of ${cl.length} groups`, '', card, ['clubs', state.ckind])
            : hits.length ? cards(hits, hits.length === cl.length ? `First ${cl.length} groups` : `${hits.length} of the first ${cl.length} groups`, '', card) // only the quick page so far: never "no such club"
            : `<p class="note cnt">None of the first ${cl.length} match${state.clq.trim() ? ` "${esc(state.clq.trim())}"` : ''}.${state.clload ? ' The full list is still loading.' : ''}</p>`}`;
      }

      function greekHtml(card, chipRow) {
        const all = [...(state.ch || []), ...C.proGreek(state.cl || state.pg, state.ch)], hits = C.findGreek(all, state.clq, state.gkind, state.gsort);
        const nc = hits.filter((c) => c.council).length, parts = [nc && `${nc} chapter${nc === 1 ? '' : 's'}`, hits.length - nc && `${hits.length - nc} professional`].filter(Boolean);
        const gcard = (c) => {
          const i = state.ch.indexOf(c);
          const nums = [c.members && `${c.members} members`, c.gpa && `average GPA ${c.gpa}`, c.join && `${c.join} to join`].filter(Boolean).join(', ').replace(/^./, (x) => x.toUpperCase());
          return shell(tile(c.name, img(c.photo)), c.name, `${meta([c.nick && `Known as ${c.nick}`, COUNCIL[c.council]].filter(Boolean).join(', '))}${meta(c.addr)}${meta(nums)}
            ${meta(c.phil && `Philanthropy: ${c.phil}`)}${meta(c.founded && `Chapter founded ${c.founded}`)}${more(c.about, `g${i}`, c.name)}
            <span class="meta">${c.insta ? ext(c.insta, 'Instagram', c.name) : ''}${ext(`${C.CHAPTERS}#${c.council}`, "Open on Miami's page", c.name, `gch:${i}`)}</span>`);
        };
        return `${find('Search Greek life by name, nickname, philanthropy or about', 'Search by name, nickname, philanthropy', 'clq')}
          ${chipRow(btns('gk-', C.GREEK, state.gkind))}
          ${status('ch')}
          ${cards(hits, `${parts.join(', ')}<label class="aim">Sort <select data-act="gsort">${opts([['az', 'A to Z'], ['members', 'Most members'], ['gpa', 'Highest GPA']], state.gsort)}</select></label>`, ' greek', (c) => (c.council ? gcard(c) : card(c)), !state.chload && ['Greek groups', state.gkind && C.GREEK.find(([k]) => k === state.gkind)[1]])}`;
      }
      function sportsHtml(card, chipRow, q = state.clq.trim().toLowerCase()) {
        const head = `${find('Search sports by name', 'Search sports', 'clq')}${chipRow(btns('st-', [['club', 'Club sports'], ['im', 'Intramurals']], state.st))}`;
        if (state.st === 'im') {
          const sem = state.sem || C.semOf(t), lists = ['imrec', 'imice'], busy = lists.some((k) => state[`${k}load`] || state[`${k}err`]);
          const hits = [...(state.imrec || []).filter((x) => x.sem === sem).map((x) => ({ ...x, place: 'Rec Center, 750 S. Oak St.', url: C.IML.rec })),
            ...(state.imice || []).map((x) => ({ ...x, place: 'Goggin Ice Center', url: C.IML.ice, reg: x[sem.toLowerCase()] }))].filter((x) => x.name.toLowerCase().includes(q));
          const imCard = (x) => shell(tile(x.name), x.name, `${meta(x.place)}${meta(x.levels.length && `Levels: ${x.levels.join(', ')}`)}
            ${x.reg && C.regOpen(x.reg, t) ? '<span class="meta reg">Registration open</span>' : meta(x.reg && `Registration: ${x.reg}`)}<span class="meta">${ext(x.url, 'Sign up on IMLeagues', x.name)}</span>`);
          return `${head}<div class="aim gsort sem" role="group" aria-labelledby="dk-sem"><span id="dk-sem">Semester</span>
            ${btns('sem-', [['Fall'], ['Spring']], sem)}</div>
            ${lists.map(status).join('')}${cards(hits, `${hits.length} intramurals, ${sem}`, ' im', imCard, !busy && ['intramurals'])}`;
        }
        const sl = state.cl || state.spl, cs = C.findClubs(sl || [], q).filter((c) => /^Club Sport/.test(c.type)).map((c) => ({ ...c, sp: C.sportTags(c.name) }))
          .sort((a, b) => a.sp.sport.localeCompare(b.sp.sport, undefined, { sensitivity: 'base' }) || a.name.localeCompare(b.name));
        const quiet = !cs.some((c) => C.nextMeeting(c, state.cev, t)), groups = [];
        for (const c of cs) { const g = groups.at(-1); if (g?.[0].toLowerCase() === c.sp.sport.toLowerCase()) g[1].push(c); else groups.push([c.sp.sport, [c]]); }
        return `${head}${status('spl')}${!sl ? '' : !cs.length ? `<p class="note cnt">No club sports match${q ? ` "${esc(state.clq.trim())}"` : ''}.</p>`
          : `<p class="note cnt">${cs.length} club sports${quiet ? '. None list a practice or game on Miami Central right now; most teams start again in January.' : ''}</p>`}
          ${groups.map(([name, l]) => `<h4 class="cday">${esc(name)}</h4><ul class="events">${l.map((c) => card({ ...c, quiet }).replace(/(<\/?)h4\b/g, '$1h5')).join('')}</ul>`).join('')}
          ${sl ? `<p class="note">Don't see your sport? ${ext(C.CLUB_SPORTS, "See Miami Rec's club sports list")}</p>` : ''}`;
      }
    }
    const COUNCIL = { IFC: 'Interfraternity Council', Panhellenic: 'Panhellenic Association', NPHC: 'National Pan-Hellenic Council', MGC: 'Multicultural Greek Council' };

    const cap = (g, pick) => (g.key !== 'week' || state.weekAll || state.q.trim() || g.items.slice(5).some((i) => i.id === pick?.id) ? g.items : g.items.slice(0, 5));
    let byCourse = new Map(), plans = {}, walkIds = [], labels = new Map(), spans = new Map(); // set by render; labels: course key -> "ECE 306 L" on a code collision
    const lab = (i) => labels.get(D.courseKey(i)) ?? i.course;
    // The finish line: a segment per course (Canvas colour, filled by share done) that is the course filter (roving tab stop). last: finals' last day.
    function finHtml(cs, t, last, plan) {
      const sg = cs.filter((c) => c.first), sum = (k) => sg.reduce((n, c) => n + c.week[k], 0), on = sg.find((c) => state.course === String(c.id)) || sg[0];
      const name = (c) => `${c.code}: ${c.week.done} of ${c.week.total} done${c.late + c.old ? `, ${c.late + c.old} late` : ''}${c.points ? `, ${c.points} pts left` : ''}${c.exam ? `, ${D.examName(c.exam)} ${dayWord(c.exam, t)} ${D.examWhen(c.exam, t)}` : ''}`;
      return sg.length ? `<div class="fin" role="group" aria-labelledby="dk-fin"><p class="fl"><span id="dk-fin">${esc(`${sum('done')} of ${sum('total')} done${last ? `, last exam ${last}` : ' this week'}`)}</span>${plan}</p>
        <div class="fb">${sg.map((c) => `<button type="button" data-cf="${esc(c.id)}" data-k="${esc(`fin:${c.id}`)}" aria-pressed="${state.course === String(c.id)}" tabindex="${c === on ? 0 : -1}" aria-label="${esc(name(c))}" style="--c:${esc(c.color)};--f:${D.fill(c)}%"><span class="sq"></span>${esc(c.code)}</button>`).join('')}</div></div>` : plan;
    }
    function examLine(e, t) {
      const cd = D.examCountdown(e, t), w = D.examWhere(e);
      const dw = cd === 'today' || cd === 'tomorrow' ? '' : `${dayWord(e, t)} `, tm = e.end && e.end > e.due ? '' : when(e);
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
      return `<section class="courses" aria-labelledby="dk-courses"><div class="sec-head"><h3 id="dk-courses">Your courses</h3></div>
        <ul>${cs.map((c) => `<li class="crs" style="--c:${esc(c.color)}">
          <p><b>${esc(c.code)}</b></p>
          ${c.exam && !fin ? `<p class="cx">${examLine(c.exam, t)}</p>` : ''}
          ${c.first ? `<p class="cw">${esc(`${c.left} left${c.late ? ` incl. ${c.late} late` : ''}${c.points ? `, ${c.points} pts` : ''}${c.missing ? `, ${c.missing} missing` : ''}`)}</p>` : ''}
          ${fold(byCourse.get(String(c.id)))}</li>`).join('')}</ul></section>`;
    }

    // Grades: a compact tile per course under the headline; a tile opens that course's grades in Canvas. Its swatch opens the 8 palette colours.
    const swatch = (r, id = esc(r.id), open = state.cpk === String(r.id), pk = picks()) => `<button type="button" class="sw" data-sw="${id}" data-k="sw:${id}" aria-label="${esc(`${r.code} colour`)}" aria-expanded="${open}" aria-controls="dk-cp-${id}"></button>
      ${open ? `<div class="cpk" id="dk-cp-${id}" role="group" aria-label="${esc(`${r.code} colour`)}">${D.PALETTE.map((h, i) => `<button type="button" data-cp="${id}" data-col="${h}" data-k="cp:${id}:${i}" aria-label="${esc(`${r.code} colour: ${CNAMES[i]}`)}" aria-pressed="${r.color === h}" style="--c:${h}"></button>`).join('')}${D.PALETTE.includes(pk[r.id]) ? `<button type="button" class="ics" data-cp="${id}" data-col="" data-k="cp:${id}:x">Default</button>` : ''}</div>` : ''}`;
    function gradesHtml(cs, t) {
      const rows = D.gradeRows(cs.filter((c) => c.first), state.items, state.seen ? D.since(state.items.filter((i) => !D.isOwn(i)), state.seen, t).graded : []);
      return rows.length ? `<section class="grades" aria-labelledby="dk-gr"><h3 id="dk-gr">Grades</h3><ul>${rows.map((r) => `<li style="--c:${esc(r.color)}"><a data-k="${esc(`gr:${r.id}`)}" href="${esc(`/courses/${encodeURIComponent(r.id)}/grades`)}">
        <span class="gt"><span class="gc">${esc(r.code)}</span> <span>${r.grade || r.pct ? `<b>${esc(r.grade || '')}</b> ${esc(r.pct)}` : 'Not shown'}</span></span>${r.fresh || r.last ? `<span class="gx">${r.fresh ? `<span class="gn">+${r.fresh} new</span> ` : ''}${esc(r.last)}</span>` : ''}</a>${userKey('colors') ? swatch(r) : ''}</li>`).join('')}</ul></section>` : '';
    }
    // Your deadlines in your own calendar: subscribe links in Settings, and a one-time tip under the map. The feed leaves Canvas only on the student's click, to the calendar picked.
    const calSet = (f = state.feed) => (f ? `<p>Put your deadlines in your calendar</p><div class="cal"><a href="${esc(D.googleCal(f))}" target="_blank" rel="noopener noreferrer" data-k="cal:g">Google Calendar</a><a href="${esc(D.outlookCal(f))}" target="_blank" rel="noopener noreferrer" data-k="cal:o">Outlook</a><a href="${esc(D.webcal(f))}" data-k="cal:w">Apple Calendar or other</a>
      <button type="button" data-k="copy:cal" data-copy="${esc(D.webcal(f))}" aria-label="Copy the calendar link">${esc(state.copied.startsWith('cal|') ? state.copied.slice(4) : 'Copy link')}</button></div><p class="fine">Your calendar checks Canvas every few hours, so a date that just moved can take a while to show.</p><p class="fine">This link is private: anyone who has it can see your Canvas calendar.</p>` : '');
    const tipKey = () => feedFor && `docket:calhint:${feedFor}`; // the real Canvas user's, read in the preview too but written only outside it
    const calTip = () => (state.feed && !state.calhint && !(tipKey() && localStorage.getItem(tipKey())) ? '<p class="calhint">Your Canvas deadlines can also show in Google, Outlook or Apple Calendar. <button type="button" class="ics" data-act="cal-go">Set it up</button> <button type="button" class="ics" data-act="cal-x" aria-label="Dismiss the calendar tip">Dismiss</button></p>' : '');
    const utilHtml = (t, status) => `<div class="remind"><p><span><span class="status">${esc(status && !status.endsWith('…') ? `${status}.` : status)}</span>${state.demo ? '' : ` <button type="button" data-act="refresh" ${state.loading ? 'aria-disabled="true"' : ''}>Refresh</button>`}${canvasSide && !(state.error && !state.items.length) ? ` <button type="button" data-act="cside">${state.cshow ? 'Hide' : 'Show'} Canvas sidebar</button>` : ''}</span></p>${remindHtml(t)}</div>`;
    function remindHtml(t) {
      if (!remind || state.demo) return '';
      const rl = D.remindList(state.items, +t, location.origin), n = state.remind && !state.rerr && D.nextReminder(rl, +t), at = n && new Date(n.at);
      const dd = at && D.dayDiff(at, t, true), day = dd < 2 ? dayName(at, dd) : at && md(at); // no dueDay shift
      const msg = state.rerr || (!state.remind || !state.at ? '' : n ? `Next: ${day} ${clock(at)}, ${n.r.title}` : rl.length ? 'No more reminders scheduled' : 'Nothing due in the next 8 days');
      return `<p><label class="chk"><input type="checkbox" data-act="remind" ${state.remind ? 'checked' : ''}> Desktop reminders, 24 h and 3 h before unsubmitted work is due</label> <span class="rstat${state.rerr ? ' bad' : ''}">${esc(msg)}</span></p>`;
    }
    // Peek: one item's details over the right column (full width above the list when narrow). Canvas's HTML only ever goes through D.clean.
    function peekHtml(t) {
      const it = state.peek && state.items.find((i) => i.id === state.peek);
      if (!it) return (state.peek = null, '');
      const got = det.get(it.id), d = got?.d && D.detail(got.d, it), saving = it.id in state.saving, done = saving ? state.saving[it.id] : it.done, ev = it.type === 'calendar_event';
      const pts = it.points ?? d?.points, status = D.statusText(it, d, t);
      const facts = [[ev ? 'Starts' : 'Due', it.due ? D.fullAt(it.due, ev, it.allDay) : 'No due date'], ['Closes', it.lockAt ? D.fullAt(it.lockAt) : ev ? '' : 'No close date'], ['Points', pts ? `${D.r2(pts)}` : ''],
        ['Submit', d?.types.join(', ')], ['Status', ev || it.type === 'planner_note' ? '' : status], ['Files', d?.files.join(', ')]].filter(([, v]) => v);
      const ins = d ? D.clean(d.html, location.origin) : '';
      const body = !detail || !D.detailUrl(it) ? '' : !got ? '<p class="note">Loading the details from Canvas…</p>'
        : got.err ? '<p class="error">Couldn\'t load the details from Canvas. Open it in Canvas instead.</p>'
        : `<h4>Instructions</h4>${ins.replace(/<[^>]*>/g, '').trim() ? `<div class="ins">${ins}</div>` : '<p class="note">No instructions in Canvas.</p>'}
          ${d.rubric.length ? `<h4>Rubric</h4><ul class="rub">${d.rubric.map((c) => `<li><span>${esc(c.text)}</span>${c.points != null ? `<span class="n">${esc(c.points)} pts</span>` : ''}</li>`).join('')}</ul>` : ''}`;
      return `<section class="peek" role="dialog" aria-modal="false" aria-labelledby="dk-peek">
        <div class="pk-head"><h3 id="dk-peek" tabindex="-1" data-k="peek-h">${esc(it.title)}</h3><button type="button" data-act="peek-close">Close</button></div>
        <p class="pk-sub">${esc(`${lab(it)}${TYPE[it.type] ? `, ${TYPE[it.type]}` : ''}`)}</p>
        <dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        <div class="pk-acts"><label class="chk"><input type="checkbox" data-pd="${esc(it.id)}" data-k="peek-done" ${done ? 'checked' : ''} ${saving ? 'aria-disabled="true"' : ''}> Mark done</label>
          ${it.url ? `<a class="pk-open" data-k="peek-open" href="${esc(it.url)}">Open in Canvas</a>` : ''}${D.ask(it, byCourse.get(String(it.courseId))).map(([r, to]) => { const who = r === 'ta' ? (to.length > 1 ? 'TAs' : 'TA') : 'professor';
            return `<a class="ask" data-k="${esc(`ask:${it.id}:${r}`)}" href="${esc(D.askMail(it, to, location.origin))}" aria-label="${esc(`Ask ${who} about ${it.title}, by email`)}">Ask ${who}</a>`; }).join('')}</div>
        ${body}<p class="note pk-keys">Up and Down arrows step through the list. Esc closes.</p></section>`;
    }

    function render() {
      const t = now();
      const courses = D.courseOpts(state.items); labels = courseLabels();
      state.cc = D.courseColors(state.items.filter((i) => i.courseId != null).map((i) => i.courseId).concat(state.people.map((c) => c.id)), Object.fromEntries(state.items.map((i) => [i.courseId, i.color])), picks());
      // A saved course that's gone (or blank, or an old short-code string) is All courses. Wait for a list before judging, so loading doesn't wipe it.
      if (state.course && (state.at || !state.course.trim()) && D.courseFilter(state.course, courses.map((c) => c.key)) !== state.course) setCourse('');
      const items = state.course ? state.items.filter((i) => D.courseKey(i) === state.course) : state.items;
      plans = D.prunePlans(state.plans, state.items, t); // a plan for a day now past reads as unplanned again
      walkIds = D.unplanned(items, plans, t).map((i) => i.id);
      const dp = D.dayPlan(state.items, t, plans); spans = new Map(dp.blocks.filter((b) => b.own).map((b) => [b.own.id, D.span(b.start, b.end)])); // block to-do id -> "3–4 PM"
      // Do this now (D.picks): one ranking drives the headline clause, the card, the red button and the Corn Yellow row. "Not now" sends a pick to the back.
      const ps = D.picks(items, t), [top, then] = ps.filter((i) => !state.skip.includes(i.id)).concat(state.skip.map((id) => ps.find((i) => i.id === id)).filter(Boolean));
      // Finals week: Miami's exam week is on today, or 2+ finals in 10 days. Then the list goes day by day.
      const listed = state.at && !(state.error && !state.items.length);
      const fall = listed ? D.finals(state.items, t, { examWeek: !!C && C.examWeek(state.acad, t) }) : null; // all courses decide; a filter narrows the row
      const fin = state.course ? D.finalsIn(fall, (i) => D.courseKey(i) === state.course) : fall;
      const s = D.summary(items, t);
      // Events aren't work: each open one is a quiet line in its group's header. The map's day (state.mday) shows what its column counts (plus ticks).
      const ds = listed ? D.days(items, t, 14) : [], mdd = ds.find((d) => D.ymd(d.date) === state.mday); if (!mdd) state.mday = ''; // a picked day now past
      const dset = mdd ? D.dayIds(mdd) : new Set();
      const onDay = (i) => dset.has(i.id) || (state.keep.has(i.id) && !!i.due && D.ymd(D.dueDay(i.due)) === state.mday);
      const sq = D.search(items, state.q, lab);
      const mk = (l, row) => D.groups(l, t, { keep: state.keep, plans: state.plans, row, open: ps.exam.keys().next().value?.id }) // a stand-in quiz keeps its row
        // raw plans: a row ticked in Planned for today stays there. Search and the map's day narrow the list only, not the headline or map.
        .map((g) => ({ ...g, evs: g.items.filter((i) => i.type === 'calendar_event' && !i.done && i !== top),
          items: g.items.filter((i) => i.type !== 'calendar_event' || i.done) })) // a done event keeps its row, so it can be unticked
        .filter((g) => g.items.length || g.evs.length || g.day); // old or closed work lives in Missing
      const gs = mk(sq, fin && !state.q.trim() ? fin.row : null), dg = state.mday ? mk(sq.filter(onDay), null) : gs;
      const where = state.course ? ` in ${esc(labels.get(state.course))}` : '', all = D.summary(state.items, t).week;
      const ex = D.nextExam(items, t), v = D.views(sq, t, ex, state.keep), ol = D.overdueLine(items, t, v.missing); // one list: the headline counts the Missing tab
      const sentence = (ol.length ? `<span class="bad">${esc(ol[0])}</span>${esc(ol[1])}`
        : state.loading && !state.at ? 'Loading your Canvas work…' : D.headline(s, where)) + (state.course ? ` <span class="all">${all !== s.week ? `(${all} in all courses) ` : ''}<button type="button" data-act="all">Show all</button></span>` : '');
      byCourse = new Map(state.people.map((c) => [String(c.id), c]));
      const plan = state.planKey && (walkIds.length || state.walk) ? `<button type="button" data-act="plan" aria-controls="dk-walkbox" aria-expanded="${!!state.walk}">Plan the rest (${walkIds.length})</button>` : '';
      const status = state.demo ? 'Sample data' : state.loading ? 'Updating…' : state.at ? `Updated ${ago(t - state.at)}` : '';
      const groupHtml = (g, i, t, n = D.counted(g.items).length) => (quiet(g) ? quietLine(gs, i, t) : `<details class="group g-${g.key}" data-key="${g.key}" ${state.q.trim() || (state.open[g.key] ?? !['later', 'undated'].includes(g.key)) ? 'open' : ''}>
          <summary data-k="${esc(`g:${g.key}`)}"><span class="gl">${esc(g.day ? dayHead(g, t) : g.label)}</span>${n ? `<span class="n">${n}</span>` : ''}</summary>
          ${g.evs.map((e) => `<p class="gev">${esc(`${e.title} (${when(e, g.key)})`)}</p>`).join('')}
          <ul>${cap(g, top).map((it) => row(it, g.key, top && it.id === top.id, t)).join('')}${cap(g, top).length < g.items.length ? `<li><button type="button" class="morerows" data-act="week-all">Show all ${g.items.length}</button></li>` : ''}</ul>
        </details>`);
      // Views: one tab row under the big button, each with its count (search and course filter apply). All is the groups; a tab with nothing hides.
      const tabs = [['all', 'All', D.counted(gs.flatMap((g) => g.items)), ''], ['before', ex && `Before ${xname(ex)}`, v.before, 'planned'], ['missing', 'Missing', v.missing, 'overdue'], ['done', 'Done', v.done, 'done']]
        .filter(([k, l, x]) => k === 'all' || (l && x.length)), vt = tabs.find(([k]) => k === state.view) || tabs[0]; state.view = vt[0];
      const tabHtml = `<div class="tabs" role="tablist" aria-label="Show">${tabs.map(([k, l, x]) => `<button type="button" role="tab" id="dk-t-${k}" data-act="view-${k}" aria-controls="dk-view" aria-selected="${k === state.view}" tabindex="${k === state.view ? 0 : -1}">${esc(l)} <span class="n">${x.length}</span></button>`).join('')}</div>`;
      const vl = vt[2].filter((i) => !state.mday || onDay(i)), list = state.view === 'all' ? dg.map((g, i) => groupHtml(g, i, t)) : vl.length ? [`<ul class="vlist">${vl.map((it) => row(it, vt[3], top && it.id === top.id, t)).join('')}</ul>`] : [];
      const key = shadow.activeElement && keyOf(shadow.activeElement); // only move focus that was already in the panel
      const top0 = shadow.querySelector('.side')?.scrollTop || 0; // the campus column keeps its scroll
      // The bar counts every course through finals' last exam day (else 7 days); a tick fills its segment at once.
      const pc = listed ? D.perCourse(ticking(state.items), t, fall ? Math.max(7, fall.row.length) : 7, new Set([...state.keep, ...Object.keys(state.saving)])).map((c) => ({ ...c, code: labels.get(String(c.id)) ?? c.code })) : [], inList = new Set(pc.map((c) => String(c.id)));
      const cs = pc.concat(listed ? state.people.filter((c) => !inList.has(String(c.id))).map((c) => ({ id: c.id, code: labels.get(String(c.id)) ?? c.code, score: null })) : [])
        .map((c) => ({ ...c, color: colorOf({ courseId: c.id }) })); // instructors but nothing listed: a block with just the fold, no filter
      // Break mode (C.brk): the headline becomes a break card with the Miami dates before the last listed term starts. The column's Miami dates skip those and
      // the listed terms' first-class lines, so no date shows twice. The work below stays as it is; the sentence stays too when it has overdue work or a filter.
      const br = listed && C && state.acad?.length ? C.brk(state.acad, t, spans0(), !!fall) : null;
      const ad = C && state.acad?.length ? C.acadDays(state.acad, acadOn(), t).filter((e) => !br?.terms.includes(e.term) || !/^(classes begin|first possible day of classes)$/i.test(e.text)) : [], bd = br ? ad.filter((e) => e.d < br.till && br.terms.includes(e.term)).slice(0, 3) : [];
      const brkHtml = br ? `<section class="brk" aria-labelledby="dk-brk"><h3 class="sum" id="dk-brk">${esc(br.head)}</h3><ul class="nx">${br.next.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        ${bd.length ? `<h4>Miami dates before then</h4><ul>${bd.map((e) => acadLi(e, t)).join('')}</ul>` : ''}${sample ? '<p><button type="button" data-act="demo">Preview a busy week</button></p>' : ''}</section>` : '';
      const card = top ? `<div class="now" role="group" aria-labelledby="dk-now"><p class="nt" id="dk-now">Do this now: <b>${esc(D.isExam(top) ? D.examName(top) : D.dropCode(top.title))}</b></p>
        <p class="nw">${esc(`${lab(top)}${top.points ? `, ${+top.points} pts` : ''}. ${D.reason(top, t, ps.exam.get(top))}.`)}</p>
        <p class="na">${top.url ? `<span class="go-wrap"><a class="go" data-act="go" href="${esc(top.url)}">Open<span class="sr"> ${esc(top.title)}</span></a></span>` : ''}
        ${top.type === 'calendar_event' ? '' : `<label class="chk"><input type="checkbox" data-pd="${esc(top.id)}" data-k="${esc(`now-done:${top.id}`)}" ${top.id in state.saving ? 'checked aria-disabled="true"' : ''}> Mark done</label>`}
        ${then ? `<button type="button" data-act="skip" data-skip="${esc(top.id)}">Not now</button>` : ''}</p></div>` : '';
      const side = acadHtml(ad.filter((e) => !bd.includes(e)).slice(0, 3), t, bd.length > 0) + campusHtml(t);
      canvasSide?.(!state.cshow && !(state.error && !state.items.length)); // Canvas's own sidebar: back when the student asks, or when Docket has nothing to show (then no toggle)
      app.innerHTML = `<section class="docket" aria-label="Canvas+ for Miami: everything due">
        <header>
          <div><h2 class="mark">Canvas+ for Miami (Unofficial)</h2><div class="who">Unofficial student tool. Your Canvas data stays in this browser.</div></div>
          <div class="controls">
            <label class="find"><span class="sr">Search title or course</span><input type="search" data-act="q" value="${esc(state.q)}" placeholder="Search title or course" autocomplete="off" spellcheck="false"></label>
            <button type="button" data-act="settings" aria-expanded="${state.set}" aria-controls="dk-set">${GEAR}Settings</button>
            <div class="set" id="dk-set" role="group" aria-label="Settings"${state.set ? '' : ' hidden'}><p id="dk-set-h">Theme</p>${[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match computer']].map(([k, l]) => `<label><input type="radio" name="theme" value="${k}" data-k="theme:${k}"${host.dataset.theme === k ? ' checked' : ''}> ${l}</label>`).join('')}${calSet()}${sample ? `<p>Preview</p><button type="button" data-act="demo">${state.demo ? 'Back to my Canvas' : 'Preview a busy week'}</button>` : ''}<p>Tour</p><button type="button" data-act="tour">Show the tour again</button><p>Feedback</p><a class="fbk" href="${esc(fbHref)}" target="_blank" rel="noopener">Send feedback by email</a></div>
          </div>
        </header>
        ${state.demo ? '<section class="demo" aria-label="Sample data"><p><b>Sample data, nothing here is yours.</b> A made-up busy week. Ticks and plans here aren\'t saved or sent to Canvas.</p><button type="button" data-act="demo-off">Back to my Canvas</button></section>' : ''}
        <div class="cols">${peekHtml(t)}<div class="work">
        ${state.error ? `<p class="error">${esc(state.error)}</p>` : ''}
        ${state.error && !state.items.length ? '' : `${brkHtml}${br && !state.course && !ol.length ? '' : `<p class="sum">${sentence}</p>`}${listed ? gradesHtml(cs, t) : ''}${listed ? todayHtml(dp, t) : ''}${card}${listed ? mapHtml(ds, t) + calTip() : ''}${finHtml(cs, t, fall && D.dateOf(D.ymdDate(fall.row.at(-1).day)), plan)}
        ${walkHtml(t)}
        ${state.at ? tabHtml : ''}
        ${state.mpartial ? '<p class="note">Some overdue work couldn\'t load. Refresh to try again.</p>' : ''}`}
        <div role="tabpanel" id="dk-view" aria-labelledby="dk-t-${state.view}">${list.length ? '<h3 class="sr">Your work</h3>' : ''}${list.join('')}
        ${list.length ? '' : state.mday ? '<p class="empty">Nothing due that day.</p>' : state.q.trim() ? `<p class="empty">Nothing matches "${esc(state.q.trim())}".${ownKey() ? ` <button type="button" data-act="own-add">${esc(addText(D.ownParse(state.q, t), t))}</button>` : ''}</p>` : state.loading || state.error || state.mpartial ? '' : '<p class="empty">You\'re clear. Nothing open in your courses right now.</p>'}
        </div>${state.error && !state.items.length ? '' : sinceHtml(t)}${utilHtml(t, status)}${coursesHtml(cs, t, fin)}
        </div>${side ? `<div class="side">${side}</div>` : ''}</div>
      </section>`;
      if (shadow.querySelector('.side')) shadow.querySelector('.side').scrollTop = top0;
      restore(key); io.disconnect(); shadow.querySelectorAll('.ph img:not(.on)').forEach((i) => io.observe(i));
      const f = shadow.activeElement;
      if (f?.closest('.side')) f.scrollIntoView({ block: 'nearest' });
      place();
    }
    // First-run tour: a fixed hole whose shadow dims the rest, and a step box, both outside .app (inert meanwhile) so renders keep them. tourAt: D.TOUR's index, -1 when off.
    let tourAt = -1, tourKey = null; // tourKey: kept from when the Canvas user was known, so a tour finished in the preview still counts
    const tourHit = (i) => D.TOUR[i].map(([q, t]) => [shadow.querySelector(q), t]).find(([el]) => el) || [];
    function tourGo(i, dir = 1) {
      const st = D.tourStep((q) => shadow.querySelector(q), i, dir), bx = shadow.querySelector('.tour');
      if (!st) return tourEnd();
      const [el, text] = tourHit(st.i), last = st.k === st.n; tourAt = st.i; tourKey = userKey('tour') || tourKey; app.inert = true;
      bx.innerHTML = `<p id="dk-tour-t">${esc(text)}</p><p class="tc" id="dk-tour-n">${st.k} of ${st.n}</p><p class="tb">${el.matches('.brk') && sample && !state.demo ? '<button type="button" data-act="tour-demo">Preview a busy week</button>' : ''}
        ${st.k > 1 ? '<button type="button" data-act="tour-back">Back</button>' : ''}<span class="go-wrap"><button type="button" class="go" data-act="tour-next" aria-describedby="dk-tour-t dk-tour-n">${last ? 'Done' : 'Next'}</button></span>${last ? '' : '<button type="button" data-act="tour-skip">Skip</button>'}</p>${last ? `<p class="fb">Trying it out? <a href="${esc(fbHref)}" target="_blank" rel="noopener">Send feedback by email</a></p>` : ''}`;
      bx.hidden = false; el.scrollIntoView({ block: el.getBoundingClientRect().height > innerHeight * 0.6 ? 'start' : 'center' }); place(); bx.querySelector('[data-act="tour-next"]').focus({ preventScroll: true });
    }
    function tourEnd() { // done, skipped or Esc: kept per Canvas user (never in a preview-only tour), focus back on Settings
      tourAt = -1; app.inert = false; shadow.querySelector('.tour').hidden = true; try { if (tourKey) localStorage.setItem(tourKey, '1'); } catch { /* storage full: it shows again next load */ }
      tourKey = null; render(); by('act', 'settings')?.focus();
    }
    function place() { // the hole follows its area through renders, scrolls and resizes; the box goes below it, else above, else inside its top edge
      const h = shadow.querySelector('.tour-hole'), bx = shadow.querySelector('.tour'), [el] = tourAt >= 0 ? tourHit(tourAt) : [];
      shadow.querySelectorAll('.tour-on').forEach((x) => x !== el && x.classList.remove('tour-on'));
      h.hidden = !el; if (!el) return tourAt >= 0 && tourGo(tourAt); // its area left: the next one still on screen, or the end
      const r = el.getBoundingClientRect(), bh = bx.offsetHeight; el.classList.add('tour-on');
      Object.assign(h.style, { top: `${r.top - 6}px`, left: `${r.left - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
      const top = r.bottom + 12 + bh <= innerHeight - 16 ? r.bottom + 12 : r.top - 12 - bh >= 16 ? r.top - 12 - bh : Math.min(innerHeight - bh - 16, Math.max(16, r.top + 12));
      Object.assign(bx.style, { top: `${top}px`, left: `${Math.max(16, Math.min(r.left, innerWidth - bx.offsetWidth - 16))}px` });
    }
    for (const t of [window, shadow]) t.addEventListener('scroll', place, true); // capture: the campus column scrolls on its own
    window.addEventListener('resize', place);

    // Focus is kept by data-act or row id, never by index, so it can't land on another item's checkbox.
    const by = (k, v) => [...shadow.querySelectorAll(`[data-${k}]`)].find((x) => x.dataset[k] === v), box = (id) => by('id', id);
    const link = (id) => by('row', id)?.querySelector('a.title');
    function keyOf(el) {
      if (el.dataset.act) return { act: el.dataset.act, sel: /^c?l?q$/.test(el.dataset.act) ? [el.selectionStart, el.selectionEnd] : null };
      const d = ['k', 'ev', 'save'].find((x) => el.dataset[x]);
      if (d) return { [d]: el.dataset[d] };
      const id = el.closest('.row')?.dataset.row;
      return id ? { id, link: el.tagName === 'A', near: D.neighbors([...shadow.querySelectorAll('input[data-id]')].map((b) => b.dataset.id), id) } : null;
    }
    function restore(key) {
      if (!key) return;
      // A row that left the list hands focus to the nearest focusable row title link (not in a closed group), never a checkbox.
      const el = key.act ? by('act', key.act)
        : key.save ? by('save', key.save) || by('act', 'kind') // unsaved under the Saved filter: back to the filter
        : key.k ? by('k', key.k) || (key.k.startsWith('now-done:') ? shadow.querySelector('.now [data-act="go"], .now [data-act="skip"]') : null) // ticked pick gone: never the next pick's box
        : key.ev ? by('ev', key.ev) : key.link ? link(key.id) : box(key.id);
      if (el && key.sel) { el.focus({ preventScroll: true }); el.setSelectionRange(...key.sel); return; } // search box keeps its caret
      for (const e of el ? [el] : key.near?.map(link) ?? []) { e?.focus({ preventScroll: true }); if (e && shadow.activeElement === e) break; }
    }

    shadow.addEventListener('change', async (e) => {
      const el = e.target;
      if (el.name === 'theme') { host.dataset.theme = D.themeOf(el.value); try { localStorage.setItem('docket:theme', host.dataset.theme); } catch { /* storage blocked: this page only */ } return render(); }
      if (el.dataset.act === 'area') { const k = userKey('area'); if (k) localStorage.setItem(k, el.value); else state.area = el.value; state.cday = null; render(); return sayCount(); }
      if (el.dataset.act === 'gsort') { state.gsort = el.value; state.cn = 30; render(); return sayCount(); }
      if (el.dataset.act === 'kind') { state.kind = el.value; state.cday = null; state.call = false; localStorage.setItem('docket:kind', state.kind); render(); return sayCount(); }
      if (el.dataset.acad != null) { const s = acadOn(); s[el.checked ? 'add' : 'delete'](el.dataset.acad); state.acadPick = [...s]; // once changed, the student's ticks win over the guess
        try { if (userKey('acad')) localStorage.setItem(userKey('acad'), JSON.stringify(state.acadPick)); } catch { /* storage full: this page only */ } return render(); }
      if (el.dataset.plan != null) { savePlans(el.dataset.plan, el.value); render(); return say(el.value ? `Do on ${dayLabel(el.value, now())}` : 'Not planned'); } // no Canvas write
      if (el.dataset.act === 'remind') {
        const on = el.checked; state.remind = on; state.rerr = ''; // read once: a second click during the await can't change this outcome
        try { await remind.set(on); pushRemind(); } catch (err) { state.remind = !on; say(state.rerr = `Couldn't turn reminders ${on ? 'on' : 'off'} (${err?.message ?? err}).`); }
        return render();
      }
      const id = el.dataset.id || el.dataset.pd, it = id && state.items.find((i) => i.id === id);
      if (!it || id in state.saving) return;
      if (D.isOwn(it)) { try { ownEdit((l) => l.filter((o) => `planner_note:${o.id}` !== id)); say(`Removed ${it.title}`); } catch { say("Couldn't remove that to-do. Try again."); } return; }
      const want = el.checked;
      state.saving[id] = want; el.setAttribute('aria-disabled', 'true'); // one save per item at a time; the click guard blocks re-toggles
      render(); // the row strikes through and its week segments fill now; render() restores focus to this checkbox
      try {
        const d0 = state.demo, overrideId = await setDone(it, want); if (d0 !== state.demo) return; // demo toggled mid-save: that list is gone
        const cur = state.items.find((i) => i.id === id) || it; // refresh() may have swapped state.items mid-save
        cur.overrideId = overrideId; cur.done = want; state.keep.add(id); // ticked or unticked: the row stays, struck through, until the next load
        delete state.saving[id]; state.saved[id] = { done: want, overrideId, at: Date.now() }; // so a load already in flight can't undo it
        saveCache(); pushRemind(); render(); // ticked done: no reminder for it
      } catch (err) { delete state.saving[id]; state.error = `Couldn't save that to Canvas (${err.message}). Try again.`; render(); say(state.error); }
    });
    // A photo that errors, or hasn't loaded 4 s after it scrolls near view, is skipped this load (kept in docket:badph, retried once another day):
    // its tile stays, and a banner falls back to the next standout. One that loads fades in over its tile, and stays shown on re-renders.
    const phFail = (i) => { const src = i.getAttribute('src'); if (!src || state.badPh.has(src) || state.okPh.has(src)) return; state.badPh.add(src); requestAnimationFrame(render);
      phSave((s) => C.phFail(s, src, phDay())); };
    const phT = new Map(); // src -> when it first came near view: a re-render doesn't restart its 4 s
    const io = new IntersectionObserver((es) => es.forEach(({ isIntersecting: on, target: i, src = i.getAttribute('src') }) => { if (!on) return; io.unobserve(i);
      if (!phT.has(src)) phT.set(src, Date.now());
      setTimeout(() => i.isConnected && !i.classList.contains('on') && phFail(i), Math.max(0, phT.get(src) + 4000 - Date.now())); }), { rootMargin: '200px' });
    shadow.addEventListener('error', (e) => { if (e.target.closest?.('.ph')) phFail(e.target); }, true);
    shadow.addEventListener('load', (e) => { const src = e.target.closest?.('.ph') && e.target.getAttribute('src'); if (!src) return; state.okPh.add(src); e.target.classList.add('on');
      phSave((s) => s[src] > 0 && (delete s[src], s)); }, true); // loaded after a strike: cleared
    // A search, filter, sort or load says what's shown now: the campus count line, else this week's events (the day chips' counts).
    const sayCount = () => queueMicrotask(() => { if (Object.keys(LISTS).some((k) => state[`${k}load`])) return; // after the handler's loads start; the last load says it
      const c = shadow.querySelector('.campus .cnt'), d = [...shadow.querySelectorAll('.cdays .n')];
      say(c ? c.firstChild.textContent.trim() : d.length ? `${d.reduce((n, x) => n + +x.textContent, 0)} events this week` : ''); });
    const typed = (el, v) => { if (el.dataset.act === 'q') state.q = v; else if (el.dataset.act === 'clq') { state.clq = v; state.cn = 30; } else { state.cq = v; state.cday = null; state.call = false; state.cn = 30; } render(); };
    function cview(k) { state.cv = k; state.cn = 30; state.cday = null; state.call = false; render(); if (k === 'clubs') loadList('cl'); by('act', `cv-${k}`)?.focus(); }
    for (const ev of ['input', 'compositionend']) shadow.addEventListener(ev, (e) => { if (/^c?l?q$/.test(e.target.dataset.act) && !e.isComposing) typed(e.target, e.target.value); }); // no re-render mid-IME
    shadow.addEventListener('keydown', (e) => { if (tourAt >= 0 && e.key === 'Escape') { e.preventDefault(); return tourEnd(); } // the tour: Esc skips, Tab stays in its box
      if (tourAt >= 0 && e.key === 'Tab') { const b = [...shadow.querySelectorAll('.tour button, .tour a')]; e.preventDefault(); return b.at((b.indexOf(e.target) + (e.shiftKey ? -1 : 1)) % b.length)?.focus(); }
      if (e.key === 'Escape' && /^c?l?q$/.test(e.target.dataset.act) && e.target.value) { e.preventDefault(); typed(e.target, ''); }
      if (e.key === 'Enter' && e.target.dataset.act === 'q' && by('act', 'own-add')) { e.preventDefault(); by('act', 'own-add').click(); } // no match: Enter adds it
      // Roving tabindex: arrows move along the view tabs (and select) or the bar (Enter or Space presses).
      const tab = e.target.getAttribute?.('role') === 'tab', sel = tab ? '[role="tab"]' : e.target.closest?.('.fb') ? '.fb button' : null;
      if (sel && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const l = [...shadow.querySelectorAll(sel)], n = l[(l.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : l.length - 1)) % l.length];
        e.preventDefault(); if (tab) view(n.dataset.act.slice(5)); else { l.forEach((b) => { b.tabIndex = b === n ? 0 : -1; }); n.focus(); } }
      if (e.key === 'Escape' && state.walk && e.target.closest?.('.walk')) { e.preventDefault(); closeWalk(); }
      if (e.key === 'Escape' && (state.set || state.cpk != null) && !e.defaultPrevented) { e.preventDefault(); const [k, v] = state.set ? ['act', 'settings'] : ['sw', state.cpk]; state.set = false; state.cpk = null; render(); by(k, v)?.focus(); } // Settings or a colour picker
      if (e.key === 'Escape' && state.peek && !e.defaultPrevented) { e.preventDefault(); closePeek(); }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && state.peek && e.target.closest?.('.peek') && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) { // Peek steps through the rows
        const ids = [...shadow.querySelectorAll('.work input[data-id]')].map((b) => b.dataset.id), n = ids[ids.indexOf(state.peek) + (e.key === 'ArrowDown' ? 1 : -1)];
        e.preventDefault(); if (n) openPeek(n);
      } });
    function openPeek(id) {
      const it = state.items.find((i) => i.id === id);
      if (!it) return;
      state.peek = id; if (det.get(id)?.err) det.delete(id); // a failed read retries
      fetchDet(it); render(); const h = shadow.querySelector('.peek h3'); h.focus({ preventScroll: true }); h.closest('.peek').scrollIntoView({ block: 'nearest' });
    }
    function view(k) { state.view = k; render(); by('act', `view-${state.view}`)?.focus(); }
    function closePeek() { const id = state.peek; state.peek = null; render(); if (box(id)) jump(id); else by('act', 'refresh')?.focus(); }
    function closeWalk() { state.walk = null; render(); (by('act', 'plan') || by('act', 'go') || by('act', 'refresh')).focus(); }
    // "/" jumps to search unless the student is already typing somewhere (events from our shadow arrive retargeted to the host).
    document.addEventListener('keydown', (e) => {
      const el = e.composedPath()[0];
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el.isContentEditable || /^(TEXTAREA|SELECT)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit)$/.test(el.type))) return; // a focused checkbox isn't typing
      e.preventDefault(); by('act', 'q').focus();
    });
    document.addEventListener('click', (e) => { const p = e.composedPath(), gear = p.some((n) => n.dataset?.act === 'settings'), keep = p.some((n) => n.id === 'dk-set' || n.dataset?.act === 'cal-go'); // the gear toggles; a click off the open menu closes it
      if (gear || (state.set && !keep)) { state.set = gear && !state.set; render(); } });
    // While searching every group is forced open; don't let that overwrite the student's own open/closed choice.
    shadow.addEventListener('toggle', (e) => { if (e.target.dataset?.key && !state.q.trim()) state.open[e.target.dataset.key] = e.target.open; if (e.target.dataset?.pc) state.popen[e.target.dataset.pc] = e.target.open;
      if (e.target.dataset?.fold) localStorage.setItem(`docket:open-${e.target.dataset.fold}`, e.target.open ? '1' : ''); }, true);
    function jump(id) {
      if (!box(id)) { state.weekAll = true; state.view = 'all'; render(); } // another tab or the Coming up cap hid it
      if (!box(id)) { state.q = ''; render(); } // still hidden: a search did
      const b = box(id), g = b?.closest('details'); if (!b) return;
      if (g && !g.open) { g.open = true; state.open[g.dataset.key] = true; }
      const el = link(id) || b; el.focus({ preventScroll: true }); el.closest('.row').scrollIntoView({ block: 'center' });
    }
    shadow.addEventListener('click', (e) => {
      if (e.target.getAttribute?.('aria-disabled') === 'true') return e.preventDefault(); // saving checkbox, or Refresh while loading
      const act = e.target.closest?.('[data-act]')?.dataset.act || '';
      const tt = e.target.closest?.('a.title'); // a plain click (or Enter) on a row title peeks; Ctrl/Cmd, Shift and middle click still open Canvas
      if (tt && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); return openPeek(tt.closest('.row').dataset.row); }
      if (act === 'peek-close') closePeek();
      if (act.startsWith('view-')) view(act.slice(5));
      if (act === 'cside') { state.cshow = !state.cshow; try { localStorage.setItem('docket:canvas-side', state.cshow ? '1' : ''); } catch { /* storage blocked: this page only */ } render(); }
      if (act.startsWith('demo')) demoMode(!state.demo);
      if (act === 'cal-go' || act === 'cal-x') { state.calhint = true; try { if (!state.demo && tipKey()) localStorage.setItem(tipKey(), '1'); } catch { /* storage full: gone for this page */ }
        if (act === 'cal-go') state.set = true; render(); if (act === 'cal-go') by('k', 'cal:g')?.focus(); else { say('Calendar tip dismissed'); shadow.querySelector('.map li:last-child button')?.focus({ preventScroll: true }); } }
      if (act === 'tour') { state.set = false; render(); tourGo(0); } // Settings: from the first stop
      if (act === 'tour-next' || act === 'tour-back') tourGo(tourAt + (act === 'tour-next' ? 1 : -1), act === 'tour-next' ? 1 : -1);
      if (act === 'tour-skip') tourEnd();
      if (act === 'tour-demo') demoMode(true).then(() => tourGo(tourAt + 1)); // break: on over the sample week
      if (act === 'refresh') { state.weekAll = false; refresh(true); refreshCampus(true); }
      if (act.startsWith('cv-')) cview(act.slice(3));
      if (act.startsWith('ck-')) { const k = act.slice(3); state.ckind = state.ckind === k ? '' : k; state.gk = state.sp = false; state.cn = 30; render(); sayCount(); }
      if (act === 'greek') { state.gk = !state.gk; state.sp = false; state.ckind = ''; state.cn = 30; render(); sayCount(); by('act', act)?.focus(); if (state.gk) { loadList('ch'); if (!state.cl) loadList('pg'); } }
      if (act === 'sports' || act.startsWith('st-')) { if (act === 'sports') state.sp = !state.sp; else state.st = act.slice(3); state.gk = false; state.ckind = ''; state.cn = 30; render(); sayCount(); by('act', act)?.focus();
        if (state.sp && !state.cl) loadList('spl'); if (state.sp && state.st === 'im') { loadList('imrec'); loadList('imice'); } }
      if (act.startsWith('sem-')) { state.sem = act.slice(4); state.cn = 30; render(); sayCount(); by('act', act)?.focus(); }
      if (act.startsWith('gk-')) { const k = act.slice(3); state.gkind = state.gkind === k ? '' : k; state.cn = 30; render(); sayCount(); }
      if (act === 'cmore') { state.cn += 30; render(); shadow.querySelectorAll('.club')[state.cn - 30]?.querySelector('a, button')?.focus(); } // first newly shown card
      const mis = e.target.closest?.('[data-k^="mis:"]')?.dataset.k.slice(4);
      if (mis) { if (!state.copen.delete(mis)) state.copen.add(mis); render(); }
      const club = e.target.closest?.('[data-club]')?.dataset.club;
      if (club) { state.clq = club; state.ckind = ''; state.gk = state.sp = false; cview('clubs'); }
      if (act.startsWith('cday-')) { state.cday = +act.slice(5); state.call = false; render(); }
      if (act === 'all') { setCourse(''); state.weekAll = false; render(); shadow.querySelector('.fb [tabindex="0"]')?.focus(); }
      if (act === 'week-all') { state.weekAll = true; render(); const r = shadow.querySelectorAll('.g-week > ul > .row')[5]; (r?.querySelector('a.title') || r?.querySelector('input'))?.focus(); }
      if (act === 'call') { state.call = true; render(); shadow.querySelectorAll('.events .ev')[10]?.querySelector('a, button')?.focus(); } // first newly shown event: its title, else its first link
      const sw = e.target.closest?.('[data-sw]')?.dataset.sw, pc = e.target.closest?.('[data-cp]'); // a Grades swatch toggles its picker; a colour is kept per Canvas user
      if (sw != null) { state.cpk = state.cpk === sw ? null : sw; render(); }
      if (pc) { const id = pc.dataset.cp, p = { ...picks(), [id]: pc.dataset.col || undefined }; try { localStorage.setItem(userKey('colors'), JSON.stringify(p)); } catch { /* storage full: unchanged */ } state.cpk = null; render(); by('sw', id)?.focus(); }
      const cf = e.target.closest?.('[data-cf]')?.dataset.cf; // a segment of the bar: filter to its course, again for all courses
      if (cf != null) { setCourse(state.course === cf ? '' : cf); state.weekAll = false; render(); say(state.course ? `Showing ${labels.get(cf) ?? 'one course'} only` : 'Showing all courses'); }
      const cp = e.target.closest?.('[data-copy]');
      if (cp) {
        const k = `${cp.dataset.k.slice(5)}|`, show = (w) => { state.copied = k + w; render(); setTimeout(() => { if (state.copied === k + w) { state.copied = ''; render(); } }, 2500); };
        (navigator.clipboard ? navigator.clipboard.writeText(cp.dataset.copy) : Promise.reject()).then(() => { show('Copied'); say(`Copied ${cp.dataset.copy}`); }, () => { show('Copy failed'); say(`Couldn't copy ${cp.dataset.copy}`); });
      }
      const sv = e.target.closest?.('[data-save]')?.dataset.save;
      if (sv) { const ev = C.list(C.withSaved(state.cev, state.sev), now(), 7).find((x) => x.id === sv), k = ev ? C.savedKey(ev) : sv;
        state.sev = !ev || state.sev.some((x) => x.key === k) ? state.sev.filter((x) => x.key !== k) : [...state.sev, C.savedCopy(ev)]; keepSaved(); render(); }
      if (act === 'plan') { if (state.walk) closeWalk(); else { state.walk = { ids: walkIds, i: 0, done: 0 }; render(); shadow.querySelector('.walk button')?.focus(); } }
      if (act === 'walk') { const d = e.target.closest('[data-act]').dataset.day, id = state.walk.ids[state.walk.i];
        if (d) { savePlans(id, d); state.walk.done++; } state.walk.i++; render(); shadow.querySelector('.walk button')?.focus(); say(d ? `Do on ${dayLabel(d, now())}` : 'Skipped'); }
      if (act === 'walk-done') closeWalk();
      if (act === 'skip') { const id = e.target.closest('[data-skip]').dataset.skip; state.skip = state.skip.filter((x) => x !== id).concat(id); render(); say('Skipped for now'); }
      if (act.startsWith('mday-')) { const k = act.slice(5); state.mday = state.mday === k ? '' : k; render(); }
      if (act === 'own-add') { const o = D.ownParse(state.q, now()); state.q = ''; addOwn([o]); by('act', 'q')?.focus(); }
      if (act === 'lock') { const l = D.dayPlan(state.items, now(), plans).blocks.filter((b) => !b.own); addOwn(l.map((b) => ({ title: D.blockTitle(b.it), due: b.start, blk: b.it.id })), `Saved ${l.length} as to-dos`); by('act', 'q')?.focus(); }
      const sb = e.target.closest?.('[data-study]'); if (sb) { // a study suggestion: that day 7 PM (11:59 PM once 7 PM has passed), focus back on its day
        const k = sb.dataset.study, d = D.ymdDate(k); d.setHours(19); if (d < now()) d.setHours(23, 59); addOwn([{ title: `Study ${sb.dataset.code}`, due: d }]); by('act', `mday-${k}`)?.focus(); }
      if (act === 'dismiss') { seenReset(); render(); (by('act', 'go') || by('act', 'refresh')).focus(); }
    });

    // Keep up with the clock: rows cross midnight, "Updated" ages. render() restores focus by key, so a tick doesn't move it.
    setInterval(() => shadow.activeElement?.tagName === 'SELECT' || render(), 60e3); // don't close an open select (Do on, Sort, Show)
    document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (D.stale(state.at, now()) && !state.loading) refresh(); else render(); refreshCampus(); });
    const acadP = Promise.resolve(acad?.().then((l) => { state.acad = l; render(); }, () => {})); // the calendar failing shows nothing: the rest of the column is unaffected
    render(); refresh(); refreshCampus();
    return { refresh };
  }

  // Canvas's right sidebar (To Do, Coming Up) repeats Docket and takes width: hide(bool), by one class on <html> and a style; null with none.
  let sideHide = null;
  function canvasSide(doc = document) {
    if (!doc.getElementById('right-side-wrapper')) return null;
    doc.head.append(Object.assign(doc.createElement('style'), { textContent: 'html.docket-noside #right-side-wrapper { display: none !important; } html.docket-noside #not_right_side { margin-right: 0 !important; }' }));
    const had = doc.body.classList.contains('with-right-side');
    return (sideHide = (hide) => { doc.documentElement.classList.toggle('docket-noside', hide); if (had) doc.body.classList.toggle('with-right-side', !hide); });
  }

  // mount() threw: say so in the same panel instead of vanishing, with Canvas's sidebar back. Reuses the shadow root if mount got that far.
  function fail(host, css) {
    sideHide?.(false);
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<link rel="stylesheet" href="${esc(css)}"><section class="docket" aria-label="Docket">
      <header><h2 class="mark">Canvas+ for Miami (Unofficial)</h2><div class="controls"><button type="button">Refresh</button></div></header>
      <p class="error" role="alert" style="margin-bottom:14px">Canvas+ couldn't load. Refresh the page to try again.</p>
    </section>`;
    shadow.querySelector('button').addEventListener('click', () => location.reload());
  }

  root.Docket = Object.assign(root.Docket || {}, { mount, fail, canvasSide });
})(window);
