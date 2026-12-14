// Runs src/bg.js against a fake chrome: push, alarm, notices, click, opt-out.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const D = require('../src/docket.js');

function worker() {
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
  const ctx = { chrome, Docket: D, Campus: {}, console, Date, URL, importScripts: () => {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/bg.js'), 'utf8'), ctx);
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const push = async (items, uid) => { on.msg({ type: 'docket:remind', items, uid }, { id: 'me' }); await tick(); };
  const alarm = async () => { on.alarm({ name: 'docket:remind' }); await tick(); };
  const click = async (key) => { on.click(key); await tick(); };
  return { data, alarms, shown, opened, store, push, alarm, click, tick };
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
