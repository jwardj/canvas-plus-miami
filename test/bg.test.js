// Runs src/bg.js against a fake chrome: push, alarm, notices, click, opt-out.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const D = require('../src/docket.js');

function worker(fetch = async () => { throw new Error('no network in tests'); }) {
  const data = {}, alarms = {}, shown = [], opened = [], on = {};
  const ev = (n) => ({ addListener: (f) => { on[n] = f; } });
  const changed = (c) => on.changed?.(c, 'local');
  const store = {
    get: async (k) => Object.fromEntries([].concat(k).filter((x) => x in data).map((x) => [x, structuredClone(data[x])])),
    set: async (o) => { const c = {}; for (const k in o) { c[k] = { newValue: o[k] }; data[k] = structuredClone(o[k]); } changed(c); },
    remove: async (k) => { for (const x of [].concat(k)) delete data[x]; },
  };
  const chrome = {
    runtime: { id: 'me', onMessage: ev('msg'), onInstalled: ev('installed') },
    storage: { local: store, onChanged: ev('changed') },
    alarms: { get: async (n) => alarms[n], create: async (n, o) => { alarms[n] = o; }, clear: async (n) => { delete alarms[n]; }, onAlarm: ev('alarm') },
    notifications: { create: (k, o) => shown.push({ key: k, ...o }), clear: () => {}, onClicked: ev('click') },
    tabs: { create: (o) => opened.push(o.url) },
  };
  const ctx = { chrome, Docket: D, Campus: require('../src/campus.js'), fetch, self: {}, console, Date, URL, TextDecoder, importScripts: () => {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/bg.js'), 'utf8'), ctx);
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const push = async (items, uid) => { on.msg({ type: 'docket:remind', items, uid }, { id: 'me' }); await tick(); };
  const alarm = async () => { on.alarm({ name: 'docket:remind' }); await tick(); };
  const click = async (key) => { on.click(key); await tick(); };
  const ask = Object.assign((msg) => new Promise((r) => on.msg(msg, { id: 'me' }, r)), { raw: (msg, sender) => on.msg(msg, sender, () => {}) });
  return { data, alarms, shown, opened, store, push, alarm, click, tick, ask, on };
}

const H = 36e5;
const withNow = async (t, f) => { const real = Date.now; Date.now = () => t; try { await f(); } finally { Date.now = real; } };

test('bg: work 3 days out fires its 24 h and 3 h notices without another dashboard visit; click opens the absolute link', async () => {
  const w = worker(), t0 = Date.now(), due = t0 + 72 * H;
  await w.store.set({ remind: true });
  const items = D.remindList([{ id: 'a:1', type: 'assignment', title: 'Lab', course: 'ECE 306', url: '/courses/1/assignments/1', due: new Date(due), submitted: false, done: false }], t0, 'https://x.instructure.com');
  await withNow(t0, () => w.push(items, 'A'));
  assert.equal(w.shown.length, 0);
  assert.ok(w.alarms['docket:remind']);
  await withNow(due - 23 * H, w.alarm);
  await withNow(due - 2 * H, w.alarm);
  await withNow(due - H, w.alarm);
  assert.deepEqual(w.shown.map((n) => n.key), [`a:1@${due}:24`, `a:1@${due}:3`]);
  assert.equal(w.shown[0].message, `ECE 306, due ${D.dueText(due)}`);
  await w.click(w.shown[0].key);
  assert.deepEqual(w.opened, ['https://x.instructure.com/courses/1/assignments/1']);
});

test('bg: first seen 3h05m before due gets only the 3 h notice', async () => {
  const w = worker(), t0 = Date.now(), due = t0 + 3 * H + 5 * 6e4;
  await w.store.set({ remind: true });
  await withNow(t0, () => w.push([{ id: 'a:2', title: 'Quiz', course: 'C', url: null, due }], 'A'));
  await withNow(t0 + 15 * 6e4, w.alarm);
  await withNow(t0 + 30 * 6e4, w.alarm);
  assert.deepEqual(w.shown.map((n) => n.key), [`a:2@${due}:3`]);
});

test("bg: user A's list never fires after the dashboard loaded as user B or signed out", async () => {
  const w = worker(), t0 = Date.now(), due = t0 + 20 * H;
  await w.store.set({ remind: true });
  await withNow(t0 - 2 * 24 * H, () => w.push([{ id: 'a:3', title: 'A work', course: 'C', url: null, due }], 'A'));
  await withNow(t0 - 2 * 24 * H, () => w.push([], 'B'));
  await withNow(t0, w.alarm);
  assert.deepEqual(w.shown, []);
  assert.equal(w.data.ruid, 'B');
  await withNow(t0 - 2 * 24 * H, () => w.push([{ id: 'a:3', title: 'A work', course: 'C', url: null, due }], 'A'));
  await withNow(t0 - 2 * 24 * H, () => w.push([], null)); // 401 on load pushes an empty list
  await withNow(t0, w.alarm);
  assert.deepEqual(w.shown, []);
  assert.deepEqual(w.data.rlist, []);
});

test('bg: turning reminders off leaves no list, no sent notices, no alarm; a late push is ignored', async () => {
  const w = worker(), t0 = Date.now();
  await w.store.set({ remind: true });
  await withNow(t0, () => w.push([{ id: 'a:4', title: 'L', course: 'C', url: null, due: t0 + 20 * H }], 'A'));
  assert.ok(w.data.rlist && w.data.rsent && w.alarms['docket:remind']);
  await w.store.set({ remind: false });
  await w.tick();
  assert.deepEqual(Object.keys(w.data), ['remind']);
  assert.deepEqual(w.alarms, {});
  await w.push([{ id: 'a:4', title: 'L', course: 'C', url: null, due: t0 + 20 * H }], 'A');
  assert.deepEqual(Object.keys(w.data), ['remind']);
});

test('bg: clicking a notice opens only https *.instructure.com links', async () => {
  const w = worker();
  await w.store.set({ rlist: [
    { id: 'a:5', url: 'https://x.instructure.com/courses/1/assignments/5' },
    { id: 'a:6', url: 'https://evil.example.com/courses/1' },
    { id: 'a:7', url: 'http://x.instructure.com/courses/1' },
    { id: 'a:8', url: null },
  ] });
  for (const id of ['a:6', 'a:7', 'a:8', 'a:9', 'a:5']) await w.click(`${id}@1:3`);
  assert.deepEqual(w.opened, ['https://x.instructure.com/courses/1/assignments/5']);
});

test('bg: reminders turned off while a push is mid-write leave no list, no sent notices, no alarm', async () => {
  const w = worker(), t0 = Date.now(), set = w.store.set;
  await set({ remind: true });
  w.store.set = async (o) => { await set(o); if ('rlist' in o) await set({ remind: false }); }; // flips off right after the push writes
  await withNow(t0, () => w.push([{ id: 'a:10', title: 'L', course: 'C', url: null, due: t0 + 20 * H }], 'A'));
  await w.tick();
  assert.deepEqual(Object.keys(w.data), ['remind']);
  assert.deepEqual(w.alarms, {});
});

test('bg: an alarm with reminders off forgets the list, sent notices and the alarm', async () => {
  const w = worker();
  Object.assign(w.data, { rlist: [], ruid: 'A', rsent: { k: 1 } });
  w.alarms['docket:remind'] = { periodInMinutes: 15 };
  await w.alarm();
  assert.deepEqual(Object.keys(w.data), []);
  assert.deepEqual(w.alarms, {});
  assert.deepEqual(w.shown, []);
});

test('bg: bad stored rsent / rlist never throws or repeats; pushes are capped and validated', async () => {
  const t0 = Date.now(), good = { id: 'a:11', title: 'L', course: 'C', url: null, due: t0 + 2 * H };
  for (const rsent of [null, 'x', [1]]) {
    const w = worker();
    await w.store.set({ remind: true, rlist: [good, { ...good, id: 'a:12', title: 5 }], rsent });
    await withNow(t0, () => w.alarm());
    await withNow(t0 + 15 * 6e4, () => w.alarm());
    assert.deepEqual(w.shown.map((s) => s.key), [`a:11@${good.due}:3`], String(rsent)); // once, not every alarm
  }
  const w = worker();
  await w.store.set({ remind: true, rlist: 'x' });
  await assert.doesNotReject(() => w.click('a:1@1:3'));
  await w.push([good, { ...good, id: 'a:13', title: 5 }], 'A');
  assert.deepEqual(w.data.rlist, [good]);
  await w.push(Array(201).fill(good), 'A');
  assert.deepEqual(w.data.rlist, [good]); // over 200: ignored
});

test('bg: club directory is fetched with no cookies, refetched when malformed, an old copy on failure; a stranger gets nothing', async () => {
  const calls = [], html = '<li class="list-group-item"><input id="cb_club_42" value="42"><h2 class="media-heading"><a href="#">Demo Club</a></h2></li>';
  let ok = true;
  const w = worker(async (u, o) => { calls.push([u, o.credentials]); return ok ? new Response(html) : { ok: false, status: 503 }; });
  const names = (r) => r.clubs?.map((c) => c.name);
  assert.equal(w.ask.raw('docket:clubs', { id: 'evil' }), undefined); // another extension: no answer, no fetch
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Demo Club']);
  assert.deepEqual(calls, [['https://miamicentral.miamioh.edu/club_signup?view=all', 'omit']]);
  assert.equal(w.data.clubs.list.length, 1);
  await w.store.set({ clubs: { at: Date.now() - H, list: [{ id: '7', name: 'Cached Club' }] } }); // fresh: no fetch
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Cached Club']);
  assert.equal(calls.length, 1);
  await w.store.set({ clubs: { at: Date.now() - 8 * 24 * H, list: [{ id: '7', name: 'Cached Club' }] } }); // over 7 days: refetch first
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Demo Club']);
  assert.equal(calls.length, 2);
  for (const bad of [{ at: Date.now(), list: 'junk' }, { at: 'x', list: [{ id: '7', name: 'A' }] }, { at: Date.now() + 9e9, list: [{ id: '7', name: 'A' }] }, 'junk', { at: Date.now(), list: [{ id: 'x', name: 'A' }] }]) {
    await w.store.set({ clubs: bad });
    assert.deepEqual(names(await w.ask('docket:clubs')), ['Demo Club'], JSON.stringify(bad));
  }
  assert.equal(calls.length, 7);
  ok = false; // Miami Central down: an old copy still answers; with none, the error comes back
  await w.store.set({ clubs: { at: Date.now() - 8 * 24 * H, list: [{ id: '7', name: 'Old Club' }] } });
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Old Club']);
  await w.store.remove('clubs');
  assert.deepEqual(await w.ask('docket:clubs'), { error: 'HTTP 503' });
});

test('bg: directory over a day old answers at once and refreshes behind; one download shared; install and the daily alarm warm it; progress written', async () => {
  const html = '<li class="list-group-item"><input id="cb_club_42" value="42"><h2 class="media-heading"><a href="#">New Club</a></h2></li>';
  let calls = 0, release;
  const gate = new Promise((r) => { release = r; });
  const w = worker(async () => { calls++; await gate; return new Response(html); });
  w.on.installed();
  assert.deepEqual(w.alarms['docket:clubs'], { periodInMinutes: 1440 });
  const a = w.ask('docket:clubs'), b = w.ask('docket:clubs'); // install, then two asks: one download
  await w.tick();
  assert.equal(calls, 1);
  release(); assert.deepEqual([(await a).clubs[0].name, (await b).clubs[0].name], ['New Club', 'New Club']);
  assert.deepEqual(w.data.clubsp, { got: html.length, total: 4e6 }); // no content-length: about 4 MB
  await w.store.set({ clubs: { at: Date.now() - 3 * 24 * H, list: [{ id: '7', name: 'Kept Club' }] } }); // stale: kept copy now, new one behind
  assert.deepEqual((await w.ask('docket:clubs')).clubs.map((c) => c.name), ['Kept Club']);
  assert.deepEqual((await w.ask('docket:clubs0')).clubs0.map((c) => c.name), ['Kept Club']); // the quick ask answers with the kept directory too
  await w.tick();
  assert.equal(w.data.clubs.list[0].name, 'New Club');
  const n = calls; w.on.alarm({ name: 'docket:clubs' }); await w.tick(); // daily alarm: refreshes even a fresh copy
  assert.equal(calls, n + 1);
});

test('bg: off Miami nothing downloads; Miami\'s campus ask warms the directory; a kept copy is refreshed on install; one failed quick page keeps the rest', async () => {
  const C = require('../src/campus.js'), li = (id) => `<li class="list-group-item"><input id="cb_club_${id}"><h2 class="media-heading">Club ${id}</h2></li>`, urls = [];
  const w = worker(async (u) => { urls.push(u); if (/6551662/.test(u)) return { ok: false, status: 503 }; return new Response(/view=all/.test(u) ? li(9) : /desc/.test(u) ? li(2) : li(1)); });
  w.on.installed(); w.on.alarm({ name: 'docket:clubs' }); await w.tick();
  assert.deepEqual(urls, []); // a new install, or a school that isn't Miami: no 4 MB a day
  await w.ask('docket:campus'); await w.tick();
  assert.equal(urls.filter((u) => u === C.CLUBS).length, 1);
  w.on.installed(); await w.tick(); // an update with a kept copy: refreshed
  assert.equal(urls.filter((u) => u === C.CLUBS).length, 2);
  assert.deepEqual((await w.ask('docket:progreek')).progreek.map((c) => c.id), ['1', '2']); // 2 of 6 pages 503: the other 4 still count
});

test('bg: quick club lists: the default page, club sports both ways and professional Greek both ways, merged by id, cached a day', async () => {
  const C = require('../src/campus.js'), li = (id, name) => `<li class="list-group-item"><input id="cb_club_${id}"><h2 class="media-heading">${name}</h2></li>`, urls = [];
  const w = worker(async (u, o) => { urls.push([u, o.credentials]); return { ok: true, text: async () => (/desc/.test(u) ? li(2, 'B') + li(3, 'C') : li(1, 'A') + li(2, 'B')) }; });
  assert.deepEqual((await w.ask('docket:clubs0')).clubs0.map((c) => c.id), ['1', '2']);
  assert.deepEqual((await w.ask('docket:sports')).sports.map((c) => c.id), ['1', '2', '3']);
  assert.deepEqual((await w.ask('docket:progreek')).progreek.map((c) => c.id), ['1', '2', '3']);
  await w.ask('docket:sports');
  assert.deepEqual(urls.map(([u]) => u), [C.CLUBS0, ...C.SPORTS, ...C.PRO_GREEK]);
  assert.ok(urls.every(([, c]) => c === 'omit') && C.PRO_GREEK.length === 6 && !urls.some(([u]) => u === C.CLUBS));
});

test('bg: Greek chapters page fetched with no cookies, cached a day, stored copy re-checked; a stranger gets nothing', async () => {
  const calls = [], html = '<h2><a id="IFC"></a></h2><span class="accordion-primary__button-label">Demo Chapter</span><table><tr><td><strong>President</strong></td><td>x@example.edu</td></tr></table>';
  const w = worker(async (u, o) => { calls.push([u, o.credentials]); return { ok: true, text: async () => html }; });
  assert.equal(w.ask.raw('docket:chapters', { id: 'evil' }), undefined);
  assert.equal(calls.length, 0);
  const r = await w.ask('docket:chapters');
  assert.deepEqual(r.chapters.map((c) => [c.name, c.council]), [['Demo Chapter', 'IFC']]);
  assert.ok(!JSON.stringify(w.data.chapters).includes('@'));
  assert.deepEqual(calls, [['https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/join-our-community/chapters/', 'omit']]);
  await w.store.set({ chapters: { at: Date.now() - H, list: [{ name: 'Cached', council: 'MGC', photo: 'https://evil.example/x.jpg' }] } });
  assert.deepEqual((await w.ask('docket:chapters')).chapters.map((c) => [c.name, c.photo]), [['Cached', null]]);
  assert.equal(calls.length, 1);
  await w.store.set({ chapters: { at: Date.now(), list: [{ name: 'Bad', council: 'Nope' }] } }); // nothing valid: refetch
  assert.deepEqual((await w.ask('docket:chapters')).chapters.map((c) => c.name), ['Demo Chapter']);
  assert.equal(calls.length, 2);
});

test('bg: both intramurals pages fetched with no cookies and cached; an unknown or inherited message key gets nothing', async () => {
  const calls = [], page = { [require('../src/campus.js').IM_REC]: '<toggle-campus-panel panel-title="Fall Semester"><ul><li>Demo Ball</li></ul></toggle-campus-panel>',
    [require('../src/campus.js').IM_ICE]: '<span class="accordion-primary__button-label">Demo Ice</span><ul><li><strong>Open:</strong> x</li></ul></accordion-container-panel>' };
  const w = worker(async (u, o) => { calls.push([u, o.credentials]); return { ok: true, text: async () => page[u] }; });
  assert.deepEqual((await w.ask('docket:imrec')).imrec.map((x) => [x.name, x.sem]), [['Demo Ball', 'Fall']]);
  assert.deepEqual((await w.ask('docket:imice')).imice.map((x) => [x.name, x.levels]), [['Demo Ice', ['Open']]]);
  await w.ask('docket:imrec');
  assert.deepEqual(calls, [['https://miamioh.edu/athletics-recreation/recreation/programs/intramural-sports/', 'omit'], ['https://miamioh.edu/athletics-recreation/goggin-ice-center/intramural-sports/', 'omit']]);
  for (const m of ['docket:constructor', 'docket:toString', 'docket:', { type: 'docket:clubs' }]) assert.equal(w.ask.raw(m, { id: 'me' }), undefined);
});

test('bg: academic calendar year pages fetched with no cookies, merged, cached 7 days, old copy on failure, re-checked on read', async () => {
  const C = require('../src/campus.js'), F = require('../dev/fixtures.js'), calls = [];
  let up = true;
  const w = worker(async (u, o) => { calls.push([u, o.credentials]); return up && u === C.acadUrls(new Date())[0] ? { ok: true, text: async () => F.acadPage() } : { ok: false, status: 404 }; });
  const r = await w.ask('docket:acad');
  assert.deepEqual(r.acad.map((t) => t.id), ['Fall 2026', 'Winter 2027', 'Spring 2027']);
  assert.deepEqual(calls, C.acadUrls(new Date()).map((u) => [u, 'omit']));
  await w.ask('docket:acad'); // kept copy, under 7 days
  assert.equal(calls.length, 3);
  up = false; w.data.acad.at -= 8 * D.DAY;
  assert.deepEqual((await w.ask('docket:acad')).acad.map((t) => t.id), ['Fall 2026', 'Winter 2027', 'Spring 2027']); // every page failed: the old copy
  assert.equal(calls.length, 6);
  await w.store.set({ acad: { at: Date.now(), list: [{ id: 'Spring 2027', kind: 'Spring', keys: [{ d: ['2027-01-25', null], text: 'Classes begin', at: '<img>' }], parts: [] }, { id: 'x' }] } });
  assert.deepEqual((await w.ask('docket:acad')).acad, [{ id: 'Spring 2027', kind: 'Spring', keys: [{ d: ['2027-01-25', null], text: 'Classes begin', at: '' }], parts: [] }]);
  assert.equal(w.ask.raw('docket:acad', { id: 'evil' }), undefined);
});
