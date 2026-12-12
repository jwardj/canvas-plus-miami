// Runs on Canvas pages. Only the dashboard gets Docket, above Canvas's own course cards.
if (location.pathname === '/' && document.getElementById('dashboard') && !document.getElementById('docket-root')) {
  const content = document.querySelector('#content');
  if (content) {
    const host = Object.assign(document.createElement('div'), { id: 'docket-root' });
    content.prepend(host);
    // Campus events are Miami's: only Miami's Canvas gets them. The service worker fetches the public calendars.
    const campus = location.hostname === 'miamioh.instructure.com'
      ? async () => { const r = await chrome.runtime.sendMessage('docket:campus'); if (!r || r.error) throw new Error(r?.error || 'no answer'); return r; }
      : null;
    const css = chrome.runtime.getURL('src/docket.css');
    try { Docket.mount(host, { load: Docket.loadCanvas, setDone: Docket.setDoneCanvas, user: Docket.userId, css, campus }); } catch (e) { console.error(e); Docket.fail(host, css); } // never vanish
  }
}
