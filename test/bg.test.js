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
    runtime: { id: 'me', onMessage: ev('msg') },
    storage: { local: store, onChanged: ev('changed') },
    alarms: { get: async (n) => alarms[n], create: async (n, o) => { alarms[n] = o; }, clear: async (n) => { delete alarms[n]; }, onAlarm: ev('alarm') },
    notifications: { create: (k, o) => shown.push({ key: k, ...o }), clear: () => {}, onClicked: ev('click') },
    tabs: { create: (o) => opened.push(o.url) },
  };
  const ctx = { chrome, Docket: D, Campus: require('../src/campus.js'), fetch, console, Date, URL, importScripts: () => {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/bg.js'), 'utf8'), ctx);
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const push = async (items, uid) => { on.msg({ type: 'docket:remind', items, uid }, { id: 'me' }); await tick(); };
  const alarm = async () => { on.alarm({ name: 'docket:remind' }); await tick(); };
  const click = async (key) => { on.click(key); await tick(); };
  const ask = Object.assign((msg) => new Promise((r) => on.msg(msg, { id: 'me' }, r)), { raw: (msg, sender) => on.msg(msg, sender, () => {}) });
  return { data, alarms, shown, opened, store, push, alarm, click, tick, ask };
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

test('bg: club directory is fetched with no cookies, cached a day, refetched when stale or malformed; a stranger gets nothing', async () => {
  const calls = [], html = '<li class="list-group-item"><input id="cb_club_42" value="42"><h2 class="media-heading"><a href="#">Demo Club</a></h2></li>';
  let ok = true;
  const w = worker(async (u, o) => { calls.push([u, o.credentials]); return ok ? { ok: true, text: async () => html } : { ok: false, status: 503 }; });
  const names = (r) => r.clubs?.map((c) => c.name);
  assert.equal(w.ask.raw('docket:clubs', { id: 'evil' }), undefined); // another extension: no answer, no fetch
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Demo Club']);
  assert.deepEqual(calls, [['https://miamicentral.miamioh.edu/club_signup?view=all', 'omit']]);
  assert.equal(w.data.clubs.list.length, 1);
  await w.store.set({ clubs: { at: Date.now() - H, list: [{ id: '7', name: 'Cached Club' }] } }); // fresh: no fetch
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Cached Club']);
  assert.equal(calls.length, 1);
  await w.store.set({ clubs: { at: Date.now() - 25 * H, list: [{ id: '7', name: 'Cached Club' }] } }); // stale: refetch
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Demo Club']);
  assert.equal(calls.length, 2);
  for (const bad of [{ at: Date.now(), list: 'junk' }, { at: 'x', list: [{ id: '7', name: 'A' }] }, { at: Date.now() + 9e9, list: [{ id: '7', name: 'A' }] }, 'junk', { at: Date.now(), list: [{ id: 'x', name: 'A' }] }]) {
    await w.store.set({ clubs: bad });
    assert.deepEqual(names(await w.ask('docket:clubs')), ['Demo Club'], JSON.stringify(bad));
  }
  assert.equal(calls.length, 7);
  ok = false; // Miami Central down: an old copy still answers; with none, the error comes back
  await w.store.set({ clubs: { at: Date.now() - 30 * H, list: [{ id: '7', name: 'Old Club' }] } });
  assert.deepEqual(names(await w.ask('docket:clubs')), ['Old Club']);
  await w.store.remove('clubs');
  assert.deepEqual(await w.ask('docket:clubs'), { error: 'HTTP 503' });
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
