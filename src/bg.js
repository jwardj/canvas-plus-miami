// Service worker. Two jobs: fetch Miami's two public event calendars for the dashboard (here, not in the page, because
// Miami Central's feed doesn't allow cross-origin reads; no cookies sent), and show opt-in desktop reminders from the
// short list the dashboard hands it (chrome.storage.local, this device only; nothing is sent anywhere).
importScripts('docket.js', 'campus.js');

const store = chrome.storage.local;

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (msg === 'docket:campus') {
    Campus.load(fetch.bind(self)).then(reply, (e) => reply({ error: e.message }));
    return true; // reply arrives after the fetches
  }
  if (msg?.type === 'docket:remind' && Array.isArray(msg.items)) {
    store.set({ rlist: msg.items }).then(async () => {
      if (!(await chrome.alarms.get('docket:remind'))) await chrome.alarms.create('docket:remind', { periodInMinutes: 15 });
      await check();
    });
  }
});

chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'docket:remind') check(); });

async function check() {
  const { remind, rlist = [], rsent = {} } = await store.get(['remind', 'rlist', 'rsent']);
  if (!remind) return;
  const now = Date.now();
  for (const r of Docket.reminders(rlist, now, rsent)) {
    const d = new Date(r.due);
    const when = `${d.toLocaleDateString(undefined, { weekday: 'short' })} ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
    chrome.notifications.create(r.key, { type: 'basic', iconUrl: 'icon.png', title: r.title, message: `${r.course}, due ${when}` });
    rsent[r.key] = now;
  }
  for (const k in rsent) if (now - rsent[k] > 2 * Docket.DAY) delete rsent[k];
  await store.set({ rsent });
}

// Opens the item only if it's a Canvas link (https, *.instructure.com).
chrome.notifications.onClicked.addListener(async (key) => {
  chrome.notifications.clear(key);
  const id = key.split('@')[0];
  const { rlist = [] } = await store.get('rlist');
  const url = rlist.find((r) => r.id === id)?.url;
  try { const u = new URL(url); if (u.protocol === 'https:' && u.hostname.endsWith('.instructure.com')) chrome.tabs.create({ url: u.href }); } catch { /* no or bad url */ }
});
