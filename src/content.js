// Runs on Canvas pages. Only the dashboard gets Docket, above Canvas's own course cards.
if (location.pathname === '/' && !document.getElementById('docket-root')) {
  const content = document.querySelector('#content');
  if (content) {
    const host = Object.assign(document.createElement('div'), { id: 'docket-root' });
    content.prepend(host);
    Docket.mount(host, { load: Docket.loadCanvas, setDone: Docket.setDoneCanvas, css: chrome.runtime.getURL('src/docket.css') });
  }
}
