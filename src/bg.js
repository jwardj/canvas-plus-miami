// Service worker: fetches Miami's public campus pages with no cookies (Miami Central allows no cross-origin reads) and shows opt-in reminders.
importScripts('docket.js', 'campus.js');

const store = chrome.storage.local;

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  const k = typeof msg === 'string' && msg.startsWith('docket:') ? msg.slice(7) : '';
  if (k === 'campus') directory().catch((e) => console.error(e)); // only Miami's Canvas asks for campus: warm the club directory there, never elsewhere
  const job = k === 'campus' ? Campus.load(fetch.bind(self)) : k === 'clubs' ? directory().then((l) => ({ clubs: l }))
    : k === 'clubs0' ? directory(true).then((l) => (l ? { clubs0: l } : cached(k, ...LISTS[k]))) : Object.hasOwn(LISTS, k) ? cached(k, ...LISTS[k]) : null;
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

// Club, chapter, intramurals and academic calendar pages: fetched at most daily (the calendar weekly), kept parsed in chrome.storage.local (re-checked on read; an older copy on failure). Several urls: merged by id, the first's copy winning.
const LISTS = { clubs0: [Campus.CLUBS0, Campus.clubs, Campus.clubsOk], sports: [Campus.SPORTS, Campus.clubs, Campus.clubsOk], progreek: [Campus.PRO_GREEK, Campus.clubs, Campus.clubsOk],
  chapters: [Campus.CHAPTERS, Campus.chapters, Campus.chaptersOk],
  imrec: [Campus.IM_REC, Campus.imRec, Campus.imOk], imice: [Campus.IM_ICE, Campus.imIce, Campus.imOk],
  acad: [Campus.acadUrls, Campus.acad, Campus.acadOk, 7] }; // this academic year's page and next year's, wherever Miami keeps it (in August also last year's)
async function cached(key, url, parse, ok, days = 1) {
  const now = Date.now(), { [key]: c } = await store.get(key), list = c && Docket.okAt(c.at, now) ? ok(c.list) : null;
  if (list?.length && now - c.at < days * Docket.DAY) return { [key]: list };
  try {
    const all = await Promise.allSettled([].concat(typeof url === 'function' ? url(new Date(now)) : url).map(async (u) => parse(await (await get(u)).text()))), pages = all.filter((x) => x.status === 'fulfilled').map((x) => x.value);
    if (!pages.length) throw all[0].reason; // one page failing keeps the others
    const got = Campus.byId(pages);
    if (!got.length) throw new Error('nothing listed on the page');
    await store.set({ [key]: { at: now, list: got } });
    return { [key]: got };
  } catch (e) { if (list?.length) return { [key]: list }; throw e; }
}

const get = async (u) => { const r = await fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.ok) return r; throw new Error(`HTTP ${r.status}`); };

// The full club directory: warmed on install and daily, kept 7 days. A copy over a day old answers at once and is refreshed behind. One download at a time.
// quick: only a copy already kept (null when there's none), never a download.
async function directory(quick) {
  const now = Date.now(), { clubs: c } = await store.get('clubs'), age = Campus.dirAge(c?.at, now), list = age !== 'none' ? Campus.clubsOk(c.list) : null;
  if (!list?.length) return quick ? null : fetchDir();
  if (age === 'old' && !quick) return fetchDir().catch(() => list); // over 7 days: try for a new one, the old one if that fails
  if (age === 'stale') fetchDir().catch((e) => console.error(e)); // its progress writes (extension API calls) keep the worker awake
  return list;
}
let dirJob = null;
const fetchDir = () => (dirJob ??= (async () => {
  const at = Date.now(), r = await get(Campus.CLUBS), total = +r.headers.get('content-length') || 4e6, rd = r.body.getReader(), dec = new TextDecoder();
  let html = '', got = 0, last = 0; // progress for an open Clubs view, at most every 250 ms
  for (let x; !(x = await rd.read()).done;) {
    html += dec.decode(x.value, { stream: true }); got += x.value.length;
    if (Date.now() - last > 250) { last = Date.now(); store.set({ clubsp: { got, total } }); }
  }
  const list = Campus.clubs(html + dec.decode());
  if (!list.length) throw new Error('nothing listed on the page');
  await store.set({ clubs: { at, list } });
  return list;
})().finally(() => { dirJob = null; }));
const warm = async () => { if ((await store.get('clubs')).clubs) await fetchDir(); }; // a kept copy means a Miami student: refresh it; a new install waits for Miami's Canvas
chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create('docket:clubs', { periodInMinutes: 1440 }); warm().catch((e) => console.error(e)); });

const forget = () => store.remove(['rlist', 'ruid', 'rsent']).then(() => chrome.alarms.clear('docket:remind'));
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && c.remind && !c.remind.newValue) forget().catch((e) => console.error(e));
});

chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'docket:remind') check().catch((e) => console.error(e)); if (a.name === 'docket:clubs') warm().catch((e) => console.error(e)); });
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

chrome.notifications.onClicked.addListener(async (key) => {
  chrome.notifications.clear(key);
  const { rlist } = await store.get('rlist');
  const url = (Array.isArray(rlist) ? rlist : []).find((r) => r.id === key.split('@')[0])?.url;
  try { const u = new URL(url); if (u.protocol === 'https:' && u.hostname.endsWith('.instructure.com')) chrome.tabs.create({ url: u.href }); } catch { /* no or bad url */ }
});
