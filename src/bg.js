// Service worker. Two jobs: fetch Miami's two public event calendars, Miami Central's club directory, Miami's Greek chapters page and Miami Rec's two intramurals pages, no cookies (here, not in the page:
// Miami Central doesn't allow cross-origin reads), and show opt-in reminders from the dashboard's short list (chrome.storage.local only).
importScripts('docket.js', 'campus.js');

const store = chrome.storage.local;

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  const k = typeof msg === 'string' && msg.startsWith('docket:') ? msg.slice(7) : '';
  const job = k === 'campus' ? Campus.load(fetch.bind(self)) : Object.hasOwn(LISTS, k) ? cached(k, ...LISTS[k]) : null;
  if (job) { job.then(reply, (e) => reply({ error: e.message })); return true; } // reply arrives after the fetches
  if (msg?.type === 'docket:remind' && Array.isArray(msg.items) && msg.items.length <= 200) {
    store.get(['remind', 'ruid', 'rsent']).then(async (stored) => {
      if (!stored.remind) return forget(); // turned off while this push was in flight
      await store.set(Docket.remindSave(stored, msg.uid, Docket.remindValid(msg.items))); // another Canvas user's list is replaced, never fired
      if (!(await chrome.alarms.get('docket:remind'))) await chrome.alarms.create('docket:remind', { periodInMinutes: 15 });
      await check(); // re-reads remind: if it went off during the awaits above, check() forgets what this push wrote
    }).catch((e) => console.error(e));
  }
});

// Miami Central's club directory (~4 MB), Miami's Greek chapters page and Miami Rec's intramurals pages: public pages fetched at most daily, kept parsed in
// chrome.storage.local and searched in the page (no keyword is ever sent). The stored copy is re-checked on read; a failed fetch falls back to an older copy.
const LISTS = { clubs: [Campus.CLUBS, Campus.clubs, Campus.clubsOk], chapters: [Campus.CHAPTERS, Campus.chapters, Campus.chaptersOk],
  imrec: [Campus.IM_REC, Campus.imRec, Campus.imOk], imice: [Campus.IM_ICE, Campus.imIce, Campus.imOk] };
async function cached(key, url, parse, ok) {
  const now = Date.now(), { [key]: c } = await store.get(key), list = c && Docket.okAt(c.at, now) ? ok(c.list) : null;
  if (list?.length && now - c.at < Docket.DAY) return { [key]: list };
  try {
    const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const got = parse(await r.text());
    if (!got.length) throw new Error('nothing listed on the page');
    await store.set({ [key]: { at: now, list: got } });
    return { [key]: got };
  } catch (e) { if (list?.length) return { [key]: list }; throw e; }
}

// Turning reminders off forgets the list, the sent notices and the alarm.
const forget = () => store.remove(['rlist', 'ruid', 'rsent']).then(() => chrome.alarms.clear('docket:remind'));
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && c.remind && !c.remind.newValue) forget().catch((e) => console.error(e));
});

chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'docket:remind') check().catch((e) => console.error(e)); });

async function check() {
  const { remind, rlist, rsent: raw } = await store.get(['remind', 'rlist', 'rsent']), rsent = Docket.plain(raw), now = Date.now();
  if (!remind) return forget(); // off: whatever a racing push left behind goes too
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
