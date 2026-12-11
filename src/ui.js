// Docket UI: renders into a shadow root so Canvas's CSS can't touch it (and ours can't leak out).
(function (root) {
  const D = root.Docket;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TYPE = { quiz: 'Quiz', discussion_topic: 'Discussion', wiki_page: 'Page', calendar_event: 'Event', planner_note: 'Note', assessment_request: 'Peer review' };
  const FALLBACK = ['#2F6FB3', '#7A4FA0', '#2E8A6A', '#B5651D', '#A3366B', '#4F6B7A'];

  const time = (d) => (D.dueDay(d) === d ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Midnight');
  const date = (d) => D.dueDay(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); // midnight: the day it ends
  function when(it, group) {
    if (!it.due) return '';
    if (it.allDay) return group === 'later' || group === 'overdue' || group === 'done' ? `${date(it.due)}, All day` : 'All day';
    if (group === 'later' || group === 'overdue' || group === 'done') return `${date(it.due)}, ${time(it.due)}`;
    return time(it.due);
  }
  function ago(ms) {
    const m = Math.round(ms / 6e4);
    return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
  }

  function mount(host, opts) {
    const { load, setDone = async () => null, css, cacheKey = 'docket:v1', now = () => new Date() } = opts;
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<link rel="stylesheet" href="${esc(css)}"><div class="app"></div>`; // link added once: no restyle flash per render
    const app = shadow.querySelector('.app');
    const state = { open: {}, items: [], course: localStorage.getItem('docket:course') || '', showDone: localStorage.getItem('docket:done') === '1', at: 0, error: '', loading: true, saving: {}, saved: {} };
    const colorOf = (it) => it.color || FALLBACK[Math.abs(String(it.courseId ?? it.course).split('').reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % FALLBACK.length];

    localStorage.removeItem('docket:v1'); // the item cache used to live here; it now ends with the tab
    try { // stale-while-revalidate: paint last known list instantly, then refresh
      const c = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (c) { state.items = c.items.map((i) => ({ ...i, due: i.due ? new Date(i.due) : null })); state.at = c.at; }
    } catch { /* bad cache: ignore, we refetch anyway */ }

    async function refresh() {
      state.loading = true; state.error = ''; render();
      try {
        const started = Date.now();
        state.items = D.overlay(await load(now()), state.saved, started); state.saved = {};
        state.at = +now(); // same clock as render, so "Updated N min ago" and staleness agree
        sessionStorage.setItem(cacheKey, JSON.stringify({ at: state.at, items: state.items }));
      } catch (e) {
        if (e.status === 401) { sessionStorage.removeItem(cacheKey); state.items = []; state.at = 0; } // signed out: drop the old login's list
        state.error = e.status === 401
          ? 'Canvas signed you out. Reload the page and sign in to update this list.'
          : `Couldn't update from Canvas (${e.message}). Showing the last saved list.`;
      }
      state.loading = false; render();
    }

    function row(it, group, next) {
      const tags = [
        TYPE[it.type],
        it.missing && !it.done ? '<b class="tag bad">Missing</b>' : '',
        it.late ? '<b class="tag">Late</b>' : '',
        it.done && it.graded ? '<b class="tag">Graded</b>' : it.done && it.submitted ? '<b class="tag">Submitted</b>' : '',
      ].filter(Boolean).join(' ');
      const saving = it.id in state.saving, done = saving ? state.saving[it.id] : it.done; // a pending save wins over a refresh
      return `<li class="row${done ? ' done' : ''}${next ? ' next' : ''}" style="--c:${esc(colorOf(it))}">
        <input type="checkbox" data-id="${esc(it.id)}" ${done ? 'checked' : ''} ${saving ? 'aria-disabled="true"' : ''} aria-label="Mark ${esc(it.title)} ${done ? 'not done' : 'done'}">
        <span class="rule" aria-hidden="true"></span>
        <span class="main">
          ${it.url ? `<a class="title" href="${esc(it.url)}">${esc(it.title)}</a>` : `<span class="title">${esc(it.title)}</span>`}
          <span class="meta"><span class="course">${esc(it.course)}</span> ${tags}</span>
        </span>
        <span class="when${group === 'overdue' ? ' bad' : ''}">${esc(when(it, group))}</span>
        <span class="pts">${it.points ? `${+it.points} pts` : ''}</span>
      </li>`;
    }

    function runway(items, t) {
      const ds = D.days(items, t, 14);
      const max = Math.max(1, ...ds.map((d) => d.items.reduce((s, i) => s + Math.max(5, i.points || 0), 0)));
      return `<ol class="runway" aria-label="Open work over the next 14 days">${ds.map((d, i) => {
        const wk = d.date.getDay() % 6 === 0 ? ' wknd' : '';
        const label = d.date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
        const bars = d.items.map((it) => `<span class="bar" style="--c:${esc(colorOf(it))};--h:${(Math.max(5, it.points || 0) / max) * 100}%" title="${esc(`${it.course}: ${it.title}`)}"></span>`).join('');
        return `<li class="day${i === 0 ? ' today' : ''}${wk}" aria-label="${esc(`${label}: ${d.items.length} due`)}">
          <span class="stack">${bars}</span>
          <span class="dl"><span>${d.date.toLocaleDateString(undefined, { weekday: 'short' })}</span>${d.date.getDate()}</span>
        </li>`;
      }).join('')}</ol>`;
    }

    function render() {
      const t = now();
      const courses = [...new Set(state.items.map((i) => i.course))].sort();
      const items = state.course ? state.items.filter((i) => i.course === state.course) : state.items;
      const s = D.summary(items, t);
      const next = D.nextUp(items, t);
      const gs = D.groups(items, t, { showDone: state.showDone });
      const sentence = [
        s.overdue ? `<span class="bad">${s.overdue} overdue.</span>` : '',
        s.week ? `${s.week} due in the next 7 days, worth ${s.points} points.` : 'Nothing due in the next 7 days.',
      ].join(' ');
      const status = state.loading ? 'Updating…' : state.at ? `Updated ${ago(t - state.at)}` : '';

      const key = shadow.activeElement && keyOf(shadow.activeElement); // only move focus that was already in the panel
      app.innerHTML = `<section class="docket" aria-label="Docket: everything due">
        <header>
          <div><h2 class="mark">Docket</h2><div class="who">Unofficial student tool. Your Canvas data stays in this tab.</div></div>
          <div class="controls">
            <label class="sel"><span class="sr">Course</span>
              <select data-act="course"><option value="">All courses</option>${courses.map((c) => `<option ${c === state.course ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
            </label>
            <label class="chk"><input type="checkbox" data-act="done" ${state.showDone ? 'checked' : ''}> Show done</label>
            <button type="button" data-act="refresh" ${state.loading ? 'aria-disabled="true"' : ''}>Refresh</button>
            <span class="status" aria-live="polite">${esc(status)}</span>
          </div>
        </header>
        ${state.error ? `<p class="error" role="alert">${esc(state.error)}</p>` : ''}
        ${state.error && !state.items.length ? '' : `<p class="sum">${sentence}</p>
        ${next?.url ? `<a class="go" data-act="go" href="${esc(next.url)}">Open ${esc(next.title)}</a>` : ''}
        ${runway(items, t)}`}
        ${gs.length ? gs.map((g) => `<details class="group g-${g.key}" data-key="${g.key}" ${state.open[g.key] ?? !['later', 'undated', 'done'].includes(g.key) ? 'open' : ''}>
          <summary><span>${esc(g.label)}</span><span class="n">${g.items.length}</span></summary>
          <ul>${g.items.map((it) => row(it, g.key, next && it.id === next.id)).join('')}</ul>
        </details>`).join('') : state.loading || state.error ? '' : '<p class="empty">You\'re clear. Nothing open in your courses right now.</p>'}
      </section>`;
      restore(key);
    }

    // Focus is kept by data-act or row id, never by index, so it can't land on another item's checkbox.
    const box = (id) => [...shadow.querySelectorAll('input[data-id]')].find((b) => b.dataset.id === id);
    const link = (id) => box(id)?.closest('.row').querySelector('a.title');
    function keyOf(el) {
      if (el.dataset.act) return { act: el.dataset.act };
      const id = el.closest('.row')?.querySelector('input[data-id]').dataset.id;
      return id ? { id, link: el.tagName === 'A', near: D.neighbors([...shadow.querySelectorAll('input[data-id]')].map((b) => b.dataset.id), id) } : null;
    }
    function restore(key) {
      if (!key) return;
      // A row that left the list hands focus to the nearest focusable row title link (not in a closed group), never a checkbox.
      const el = key.act ? shadow.querySelector(`[data-act="${key.act}"]`) : key.link ? link(key.id) : box(key.id);
      for (const e of el ? [el] : key.near?.map(link) ?? []) { e?.focus({ preventScroll: true }); if (e && shadow.activeElement === e) break; }
    }

    shadow.addEventListener('change', async (e) => {
      const el = e.target;
      if (el.dataset.act === 'course') { state.course = el.value; localStorage.setItem('docket:course', el.value); return render(); }
      if (el.dataset.act === 'done') { state.showDone = el.checked; localStorage.setItem('docket:done', el.checked ? '1' : ''); return render(); }
      const id = el.dataset.id, it = id && state.items.find((i) => i.id === id);
      if (!it || id in state.saving) return;
      const want = el.checked;
      state.saving[id] = want; el.setAttribute('aria-disabled', 'true'); // one save per item at a time; the click guard blocks re-toggles
      el.closest('.row').classList.toggle('done', want);
      try {
        const overrideId = await setDone(it, want);
        const cur = state.items.find((i) => i.id === id) || it; // refresh() may have swapped state.items mid-save
        cur.overrideId = overrideId; cur.done = want;
        delete state.saving[id]; state.saved[id] = { done: want, overrideId, at: Date.now() }; // so a load already in flight can't undo it
        sessionStorage.setItem(cacheKey, JSON.stringify({ at: state.at, items: state.items }));
        setTimeout(render, 350); // let the strike-through land before the row moves
      } catch (err) {
        delete state.saving[id];
        state.error = `Couldn't save that to Canvas (${err.message}). Try again.`; render();
      }
    });
    shadow.addEventListener('toggle', (e) => { if (e.target.dataset?.key) state.open[e.target.dataset.key] = e.target.open; }, true);
    shadow.addEventListener('click', (e) => {
      if (e.target.getAttribute?.('aria-disabled') === 'true') return e.preventDefault(); // saving checkbox, or Refresh while loading
      if (e.target.dataset?.act === 'refresh') refresh();
    });

    // Keep up with the clock: rows cross midnight, "Updated" ages. render() restores focus by key, so a tick doesn't move it.
    setInterval(() => shadow.activeElement?.tagName === 'SELECT' || render(), 60e3); // don't close an open course picker
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (D.stale(state.at, now()) && !state.loading) refresh(); else render();
    });

    render();
    refresh();
    return { refresh };
  }

  root.Docket = Object.assign(root.Docket || {}, { mount });
})(window);
