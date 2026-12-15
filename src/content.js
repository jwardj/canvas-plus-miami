// Runs on the Canvas dashboard (manifest matches / and /?*). Only the dashboard gets Docket, above Canvas's own course cards.
if (location.pathname === '/' && document.getElementById('dashboard') && !document.getElementById('docket-root')) {
  const content = document.querySelector('#content');
  if (content) {
    const host = Object.assign(document.createElement('div'), { id: 'docket-root' });
    content.prepend(host);
    // Campus events are Miami's: only Miami's Canvas gets them. The service worker fetches the public calendars.
    const campus = location.hostname === 'miamioh.instructure.com'
      ? async () => { const r = await chrome.runtime.sendMessage('docket:campus'); if (!r || r.error) throw new Error(r?.error || 'no answer'); return r; }
      : null;
    const ask = (k) => campus && (async () => { const r = await chrome.runtime.sendMessage(`docket:${k}`); if (!Array.isArray(r?.[k])) throw new Error(r?.error || 'no answer'); return r[k]; });
    const clubs = ask('clubs'), clubs0 = ask('clubs0'), sports = ask('sports'), progreek = ask('progreek'), chapters = ask('chapters'), imrec = ask('imrec'), imice = ask('imice'), acad = ask('acad');
    const progress = campus && ((f) => chrome.storage.onChanged.addListener((c, a) => { if (a === 'local' && c.clubsp?.newValue) f(c.clubsp.newValue); })); // the directory download's bytes so far
    // Opt-in reminders: the service worker keeps the short list (chrome.storage.local, this device) and shows the notices.
    const store = chrome.storage.local;
    const remind = {
      get: async () => !!(await store.get('remind')).remind,
      set: (on) => (on ? store.set({ remind: true }) : store.set({ remind: false }).then(() => store.remove(['rlist', 'ruid', 'rsent']))), // bg clears the alarm
      push: (items, uid) => { chrome.runtime.sendMessage({ type: 'docket:remind', items, uid }).catch(() => {}); },
    };
    const css = chrome.runtime.getURL('src/docket.css');
    try { Docket.mount(host, { load: Docket.loadCanvas, setDone: Docket.setDoneCanvas, user: Docket.userId, feed: Docket.loadFeed, people: Docket.loadInstructors, detail: Docket.loadDetail, css, campus, clubs, clubs0, sports, progreek, progress, chapters, imrec, imice, acad, remind, canvasSide: Docket.canvasSide(), sample: Docket.sampleSource(DocketSample) }); } catch (e) { console.error(e); Docket.fail(host, css); } // never vanish (fail also shows Canvas's sidebar again)
  }
}
