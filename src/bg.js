// Service worker. Its only job: fetch Miami's two public event calendars for the dashboard. It runs here, not in
// the page, because Miami Central's feed doesn't allow cross-origin reads. No cookies are sent and no Canvas
// data comes in or goes out.
importScripts('campus.js');

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg !== 'docket:campus' || sender.id !== chrome.runtime.id) return;
  Campus.load(fetch.bind(self)).then(reply, (e) => reply({ error: e.message }));
  return true; // reply arrives after the fetches
});
