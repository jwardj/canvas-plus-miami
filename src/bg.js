// Service worker. Two jobs: fetch Miami's two public event calendars (and Miami Central's club directory) for the dashboard (here, not in the page, because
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
  if (msg === 'docket:clubs') {
    clubs().then(reply, (e) => reply({ error: e.message }));
    return true;
  }
  if (msg?.type === 'docket:remind' && Array.isArray(msg.items) && msg.items.length <= 200) {
    store.get(['remind', 'ruid', 'rsent']).then(async (stored) => {
      if (!stored.remind) return forget(); // turned off while this push was in flight
      await store.set(Docket.remindSave(stored, msg.uid, Docket.remindValid(msg.items))); // another Canvas user's list is replaced, never fired
      if (!(await chrome.alarms.get('docket:remind'))) await chrome.alarms.create('docket:remind', { periodInMinutes: 15 });
      await check(); // re-reads remind: if it went off during the awaits above, check() forgets what this push wrote
    }).catch((e) => console.error(e));
  }
});

// Miami Central's club directory: one public page (~4 MB, every group), fetched with no cookies at most once a day and kept
// parsed in chrome.storage.local. Searches run in the page on this list, so no keyword is ever sent. The stored copy is
// re-checked on read (shape, age, every field); a failed fetch falls back to an older copy if there is one.
async function clubs() {
  const now = Date.now(), { clubs: c } = await store.get('clubs'), list = c && Docket.okAt(c.at, now) ? Campus.clubsOk(c.list) : null;
  if (list?.length && now - c.at < Docket.DAY) return { clubs: list };
  try {
    const r = await fetch(Campus.CLUBS, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const got = Campus.clubs(await r.text());
    if (!got.length) throw new Error('no clubs on the page');
    await store.set({ clubs: { at: now, list: got } });
    return { clubs: got };
  } catch (e) { if (list?.length) return { clubs: list }; throw e; }
}

// Turning reminders off forgets the list, the sent notices and the alarm.
const forget = () => store.remove(['rlist', 'ruid', 'rsent']).then(() => chrome.alarms.clear('docket:remind'));
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && c.remind && !c.remind.newValue) forget().catch((e) => console.error(e));
});

chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'docket:remind') check().catch((e) => console.error(e)); });

async function check() {
  const { remind, rlist, rsent: raw } = await store.get(['remind', 'rlist', 'rsent']);
  const rsent = Docket.plain(raw);
  if (!remind) return forget(); // off: whatever a racing push left behind goes too
  const now = Date.now();
  for (const r of Docket.reminders(rlist, now, rsent)) {
    chrome.notifications.create(r.key, { type: 'basic', iconUrl: 'icon.png', title: r.title, message: `${r.course}, due ${Docket.dueText(r.due)}` });
    rsent[r.key] = now;
  }
  for (const k in rsent) if (now - rsent[k] > 2 * Docket.DAY) delete rsent[k];
  await store.set({ rsent });
  if (!(await store.get('remind')).remind) await forget(); // turned off mid-check: leave nothing behind
}

// Opens the item only if it's a Canvas link (https, *.instructure.com).
chrome.notifications.onClicked.addListener(async (key) => {
  chrome.notifications.clear(key);
  const id = key.split('@')[0];
  const { rlist } = await store.get('rlist');
  const url = (Array.isArray(rlist) ? rlist : []).find((r) => r.id === id)?.url;
  try { const u = new URL(url); if (u.protocol === 'https:' && u.hostname.endsWith('.instructure.com')) chrome.tabs.create({ url: u.href }); } catch { /* no or bad url */ }
});
