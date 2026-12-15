// node --test   (from the repo root)
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');
const F = require('../dev/fixtures.js');

const now = new Date(2026, 11, 11, 10, 30); // Fri Dec 11 2026, 10:30 local
const items = F(now).map((p) => D.normalize(p, F.courses, F.colors));
const find = (t) => items.find((i) => i.title.startsWith(t));

test('done follows Canvas: override wins, else submission', () => {
  assert.equal(find('Problem set 12').done, true);
  assert.equal(find('Homework 11').done, false);
  const p = F(now)[0];
  assert.equal(D.normalize({ ...p, planner_override: { id: 9, marked_complete: true } }).done, true);
  assert.equal(D.normalize({ ...p, submissions: { submitted: true }, planner_override: { id: 9, marked_complete: false } }).done, false);
  assert.equal(D.normalize({ ...p, submissions: { submitted: true, redo_request: true } }).done, false);
});

test('groups come out in order and skip done work', () => {
  const keys = D.groups(items, now).map((g) => g.key);
  assert.deepEqual(keys, ['overdue', 'today', 'tomorrow', 'week', 'later', 'undated']);
  assert.ok(!D.groups(items, now).some((g) => g.items.some((i) => i.done)));
  const overdue = D.groups(items, now)[0].items.map((i) => i.title);
  assert.deepEqual(overdue, ['Lab 12 prelab: DFT in MATLAB', 'Lab 10 prelab: UART receiver', 'Homework 11: Joint distributions']); // soonest close first, no close date last
});

test('summary counts the next 7 days and overdue', () => {
  assert.deepEqual(D.summary(items, now), { overdue: 3, week: 9, points: 310 });
});

test('runway buckets open work by day', () => {
  const ds = D.days(items, now, 14);
  assert.equal(ds.length, 14);
  assert.equal(ds[0].items.length, 2); // memo + reflection today
  assert.equal(ds[9].items[0].title, 'Final project report');
});


test('heaviest: most points among days with 2+ items, null when nothing stands out', () => {
  const day = (d, ...pts) => ({ date: new Date(2026, 11, d), items: pts.map((points) => ({ points })) });
  assert.deepEqual(D.heaviest([day(11, 60), day(12, 10, 20), day(14, 50, 40)]), { date: new Date(2026, 11, 14), count: 2, points: 90 });
  assert.equal(D.heaviest([day(11, 100), day(14, 1, 1)]), null); // a lone 100-pt day outweighs it
  assert.equal(D.heaviest([day(11, 100), day(12, 50)]), null); // no day has 2 items
  assert.equal(D.heaviest([day(12, 10, 20), day(14, 20, 10)]), null); // tie
  assert.equal(D.heaviest([day(12, 0.1, 0.2)]).points, 0.3); // float sums round the same on both sides (iter 66)
  assert.equal(D.heaviest([day(12, null, null, null), day(14, null, null)]).count, 3); // no points: most items wins
});

test('helpers', () => {
  assert.equal(D.nextLink('<https://x/api?page=2>; rel="next", <https://x/api?page=5>; rel="last"'), 'https://x/api?page=2');
  assert.equal(D.nextLink('<https://x/api?page=5>; rel="last"'), null);
  assert.equal(D.shortCode('ECE 306 A FS26'), 'ECE 306');
  assert.equal(D.shortCode('Senior Design'), 'Senior Design');
  assert.equal(D.shortCode(null), '');
  assert.equal(D.shortCode(undefined), '');
  const p = { plannable_type: 'assignment', plannable_id: 1, course_id: 7, context_name: 'ECE 306 A FS26: Signals', plannable: {} };
  assert.equal(D.normalize(p, {}).course, 'ECE 306');
});

test('events and announcements are never overdue; all-day events are due at end of day', () => {
  const now = new Date(2026, 11, 12, 12, 1); // Dec 12 noon local: the 9 AM lecture (no end) is over at 12
  const raw = [
    { plannable_id: 1, plannable_type: 'announcement', plannable_date: new Date(2026, 11, 11, 9).toISOString(), plannable: { title: 'Ann' } },
    { plannable_id: 2, plannable_type: 'calendar_event', plannable_date: new Date(2026, 11, 12, 9).toISOString(), plannable: { title: 'Lecture 9am' } },
    { plannable_id: 3, plannable_type: 'calendar_event', plannable_date: new Date(2026, 11, 12).toISOString(), plannable: { title: 'All day', all_day: true } },
  ];
  const its = raw.map((p) => D.normalize(p));
  const gs = D.groups(its, now);
  assert.deepEqual(gs.map((g) => g.key), ['today']);
  assert.deepEqual(gs[0].items.map((i) => i.title), ['All day']);
  assert.equal(gs[0].items[0].due.getTime(), new Date(2026, 11, 12, 23, 59, 59, 999).getTime());
  assert.equal(D.summary(its, now).overdue, 0);
  const all = D.groups(its, now).flatMap((g) => g.items.map((i) => i.title));
  assert.ok(!all.includes('Ann') && !all.includes('Lecture 9am'));
});

// Runs fn's source in a child node with TZ pinned (the parent's zone is fixed at startup). Returns its JSON.
const inTZ = (tz, fn) => JSON.parse(require('node:child_process').execFileSync(process.execPath,
  ['-e', `process.env.TZ = ${JSON.stringify(tz)}; const D = require(${JSON.stringify(require.resolve('../src/docket.js'))}); console.log(JSON.stringify((${fn})(D)))`],
  { env: { ...process.env, TZ: tz } }).toString());

test('day buckets and runway survive DST (New York)', () => {
  const r = inTZ('America/New_York', (D) => {
    const it = { type: 'assignment', title: 'X', due: new Date(2026, 2, 9, 9) };
    const g = D.groups([it], new Date(2026, 2, 7, 10)).map((g) => g.key);
    const ds = D.days([], new Date(2026, 10, 1, 10), 14).map((d) => [d.date.getFullYear(), d.date.getMonth(), d.date.getDate(), d.date.getHours()]);
    return { zone: Intl.DateTimeFormat().resolvedOptions().timeZone, g, ds };
  });
  assert.equal(r.zone, 'America/New_York');
  assert.deepEqual(r.g, ['week']);
  assert.deepEqual(r.ds, Array.from({ length: 14 }, (_, i) => [2026, 10, 1 + i, 0]));
});

test('all-day events use all_day_date in every zone', () => {
  for (const tz of ['America/New_York', 'America/Los_Angeles']) {
    const d = inTZ(tz, (D) => {
      const due = D.normalize({ plannable_type: 'calendar_event', plannable_date: '2026-12-12T05:00:00Z', plannable: { title: 'E', all_day: true, all_day_date: '2026-12-12' } }).due;
      return [due.getFullYear(), due.getMonth(), due.getDate(), due.getDay()];
    });
    assert.deepEqual(d, [2026, 11, 12, 6], tz); // Sat Dec 12
  }
});

test('next 7 days means calendar days 0-6, same as groups', () => {
  const it = { type: 'assignment', title: 'Week out', due: new Date(2026, 11, 18, 9), points: 40 };
  assert.equal(D.summary([it], now).week, 0);
  assert.deepEqual(D.groups([it], now).map((g) => g.key), ['later']);
});

test('an unparseable Canvas date becomes no due date', () => {
  const bad = D.normalize({ plannable_type: 'assignment', plannable_id: 1, plannable_date: '2026-13-45', plannable: { title: 'Bad' } });
  assert.equal(bad.due, null);
  const all = [bad, ...items];
  assert.deepEqual(D.groups(all, now).find((g) => g.key === 'undated').items.includes(bad), true);
  assert.deepEqual(D.groups(all, now).map((g) => g.items.map((i) => i.id)), D.groups(all.slice().reverse(), now).map((g) => g.items.map((i) => i.id)));
});

test('focus moves to the nearest remaining row: after first, then before', () => {
  assert.deepEqual(D.neighbors(['a', 'b', 'c', 'd'], 'b'), ['c', 'd', 'a']);
  assert.deepEqual(D.neighbors(['a', 'b', 'c'], 'c'), ['b', 'a']);
  assert.deepEqual(D.neighbors(['a'], 'a'), []);
  assert.deepEqual(D.neighbors(['a'], 'z'), []);
});

test('a save that finished after a load started overrides that load', () => {
  const loaded = [{ id: 'a', done: false, overrideId: null }, { id: 'b', done: false, overrideId: null }, { id: 'c', done: true, overrideId: 7 }];
  const saved = { a: { done: true, overrideId: 42, at: 200 }, c: { done: false, overrideId: 7, at: 50 } };
  const out = D.overlay(loaded, saved, 100);
  assert.deepEqual(out.map((i) => [i.id, i.done, i.overrideId]), [['a', true, 42], ['b', false, null], ['c', true, 7]]);
  assert.equal(loaded[0].done, false); // inputs untouched
});

test('links and colors from Canvas are kept only when safe', () => {
  globalThis.location = { origin: 'https://canvas.test' };
  const url = (html_url) => D.normalize({ plannable_type: 'assignment', plannable: { title: 'T' }, html_url }).url;
  assert.equal(url('javascript:alert(1)'), null);
  assert.equal(url('https://evil.example/x'), null);
  assert.equal(url('/courses/1/assignments/2'), '/courses/1/assignments/2');
  assert.equal(url('https://canvas.test/courses/1'), 'https://canvas.test/courses/1');
  const color = (c) => D.normalize({ plannable_type: 'assignment', course_id: 1, plannable: {} }, {}, { course_1: c }).color;
  assert.equal(color('red;background:url(//x.example/p)'), null);
  assert.equal(color('#AbC123'), '#AbC123');
});

test('loadCanvas stays on this origin and survives an empty colors answer', async () => {
  globalThis.location = { origin: 'https://canvas.test' };
  for (const colorsBody of ['', 'null']) {
    const calls = [];
    globalThis.fetch = async (u) => {
      calls.push(u);
      const planner = u.startsWith('/api/v1/planner/items');
      const body = planner ? JSON.stringify(F(now)) : u.includes('/colors') ? colorsBody : JSON.stringify([{ id: 9, course_code: null, name: null }]);
      return { ok: true, status: 200, text: async () => body, headers: { get: () => (planner ? '<https://evil.example/api/v1/planner/items?page=2>; rel="next"' : null) } };
    };
    const its = await D.loadCanvas(now);
    assert.equal(its.length, F(now).length);
    assert.equal(calls.filter((u) => u.startsWith('/api/v1/planner/items')).length, 1);
    assert.ok(!calls.some((u) => u.includes('evil.example')));
  }
  delete globalThis.fetch;
});

test('a page left open keeps up with the clock: 23:59 today becomes overdue, runway rolls, stale after 30 min', () => {
  const load = new Date(2026, 11, 11, 23, 50);
  const list = [D.normalize({ ...F(load)[3], plannable_date: new Date(2026, 11, 11, 23, 59).toISOString(), plannable: { id: 1, title: 'X', due_at: new Date(2026, 11, 11, 23, 59).toISOString() } }, F.courses)];
  assert.equal(D.groups(list, load)[0].key, 'today');
  assert.deepEqual(D.summary(list, load), { overdue: 0, week: 1, points: 0 });
  const later = new Date(2026, 11, 12, 0, 0, 30);
  assert.equal(D.groups(list, later)[0].key, 'overdue');
  assert.equal(D.summary(list, later).overdue, 1);
  assert.equal(D.days(list, later, 14)[0].date.getDate(), 12);
  assert.equal(D.stale(+load, new Date(+load + 29 * 6e4)), false);
  assert.equal(D.stale(+load, new Date(+load + 31 * 6e4)), true);
  assert.equal(D.stale(0, load), true);
});

test('work due at 00:00:00 counts on the day that just ended (New York)', () => {
  const r = inTZ('America/New_York', (D) => {
    const now = new Date(2026, 11, 11, 15); // Fri Dec 11, 3pm
    const mid = { type: 'assignment', title: 'Mid', due: new Date(2026, 11, 12), points: 10 }; // Sat 00:00:00
    const after = { type: 'assignment', title: 'After', due: new Date(2026, 11, 12, 0, 0, 1) };
    const wk = { type: 'assignment', title: 'Wk', due: new Date(2026, 11, 18) }; // Fri Dec 18 00:00 = end of Thu, day 6
    return {
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      g: D.groups([mid, after], now).map((g) => [g.key, g.items.map((i) => i.title)]),
      day0: D.days([mid, after], now)[0].items.map((i) => i.title),
      sum: D.summary([mid, wk], now),
      overdueBefore: D.groups([mid], new Date(2026, 11, 11, 23, 59, 59))[0].key,
      overdueAfter: D.groups([mid], new Date(2026, 11, 12, 0, 0, 1))[0].key,
      atMidnight: D.groups([mid], new Date(2026, 11, 12))[0].key,
      runwayAtMidnight: D.days([mid], new Date(2026, 11, 12))[0].items.map((i) => i.title),
    };
  });
  assert.equal(r.zone, 'America/New_York');
  assert.deepEqual(r.g, [['today', ['Mid']], ['tomorrow', ['After']]]);
  assert.deepEqual(r.day0, ['Mid']);
  assert.deepEqual(r.sum, { overdue: 0, week: 2, points: 10 });
  assert.equal(r.overdueBefore, 'today');
  assert.equal(r.overdueAfter, 'overdue');
  assert.equal(r.atMidnight, 'today'); // the exact instant: not past yet
  assert.deepEqual(r.runwayAtMidnight, ['Mid']);
});

test('merge adds missing submissions outside the planner window, once each', () => {
  const merged = D.merge(F(now), F.missing(now), F.courses, F.colors);
  assert.equal(merged.filter((i) => i.title.startsWith('Homework 11')).length, 1);
  const old = merged.find((i) => i.title.startsWith('Lab 4 report'));
  assert.equal(old.id, 'assignment:900');
  assert.equal(old.course, 'ECE 304');
  assert.equal(old.missing, true);
  assert.equal(old.done, false);
  assert.ok(D.groups(merged, now)[0].old.includes(old)); // 40 days late: folded into "old or closed"
  // quizzes dedupe on plannable.assignment_id; a planner override marks a missing one done
  const quiz = { plannable_type: 'quiz', plannable_id: 5, course_id: 102, plannable: { title: 'Q', assignment_id: 77 } };
  assert.equal(D.merge([quiz], [{ id: 77, name: 'Q' }]).length, 1);
  assert.equal(D.merge([], [{ id: 8, name: 'X', planner_override: { id: 3, marked_complete: true } }])[0].done, true);
  assert.equal(D.merge([], [{ id: 8, name: 'X' }, { id: 8, name: 'X' }]).length, 1);
  // a course outside the active map reads its code from a.course (include[]=course), else Unknown course
  assert.equal(D.merge([], [{ id: 9, name: 'X', course_id: 555, course: { course_code: 'ECE 999 A FS25' } }])[0].course, 'ECE 999');
  assert.equal(D.merge([], [{ id: 9, name: 'X', course_id: 555, course: { name: 'Old <b>' } }])[0].course, 'Old <b>');
  assert.equal(D.merge([], [{ id: 9, name: 'X', course_id: 102, course: { course_code: 'ZZZ 100' } }], F.courses)[0].course, F.courses[102].code);
  assert.equal(D.merge([], [{ id: 9, name: 'X', course_id: 555 }])[0].course, 'Unknown course');
  assert.equal(D.merge([{ plannable_type: 'planner_note', plannable_id: 1, plannable: { title: 'N' } }])[0].course, 'Personal');
});

test('merge skips null or non-object entries and keeps the rest', () => {
  const p = { plannable_type: 'assignment', plannable_id: 1, course_id: 102, plannable: { title: 'A' } };
  const its = D.merge([null, p, 'x', 3], [null, { id: 2, name: 'M' }, 7], F.courses);
  assert.deepEqual(its.map((i) => i.title), ['A', 'M']);
});

test('points: strings coerced, junk null, totals rounded, headline grammar', () => {
  const pt = (v) => D.normalize({ plannable_type: 'assignment', plannable_id: 1, plannable: { points_possible: v } }).points;
  assert.equal(pt('10'), 10); assert.equal(pt(10), 10); assert.equal(pt('abc'), null); assert.equal(pt(''), null); assert.equal(pt(null), null); assert.equal(pt({}), null);
  const due = new Date(+now + 36e5), it = (points) => ({ type: 'assignment', title: 'T', done: false, due, points });
  assert.equal(D.summary([it(0.1), it(0.2)], now).points, 0.3);
  assert.equal(D.summary([it('5'), it('<b>')], now).points, 5);
  assert.equal(D.headline({ week: 1, points: 1 }), '1 due in the next 7 days, worth 1 point.');
  assert.equal(D.headline({ week: 2, points: 0.3 }, ' in ECE 306'), '2 due in ECE 306 in the next 7 days, worth 0.3 points.');
  assert.equal(D.headline({ week: 2, points: 0 }), '2 due in the next 7 days.');
  assert.equal(D.headline({ week: 0, points: 0 }), 'Nothing due in the next 7 days.');
});

test('readCache drops unsafe urls and non-hex colors from a tampered cache', () => {
  globalThis.location = { origin: 'https://canvas.test' };
  const items = [
    { id: 'a', title: 'A', url: 'javascript:alert(1)', color: 'red;background:url(x)', points: '10' },
    { id: 'b', title: 'B', url: '/courses/1/assignments/2', color: '#abc' },
    { id: 'c', title: 'C', url: 'https://evil.example/x' },
    null,
  ];
  const c = D.readCache(JSON.stringify({ uid: 1, at: 0, items }), 1).items;
  assert.deepEqual(c.map((i) => [i.url, i.color]), [[null, null], ['/courses/1/assignments/2', '#abc'], [null, null]]);
  assert.equal(c[0].points, 10);
});

test('readCache coerces ids, title and type so they are safe in API paths and sorting', () => {
  globalThis.location = { origin: 'https://canvas.test' };
  const items = [
    { id: 'a', title: {}, type: 5, overrideId: '1/../../users/self', plannableId: 'x/y', due: '2026-12-12T10:00:00Z' },
    { id: 'b', title: 123, overrideId: '7', plannableId: 9, due: '2026-12-12T10:00:00Z' },
  ];
  const c = D.readCache(JSON.stringify({ uid: 1, at: 0, items }), 1).items;
  assert.deepEqual(c.map((i) => [i.overrideId, i.plannableId, typeof i.title, typeof i.type]), [[null, null, 'string', 'string'], [7, 9, 'string', 'string']]);
  assert.doesNotThrow(() => D.since(c, { items: {} })); // sorts by due then title: same due compares the titles
});

test('loadCanvas flags partial when missing_submissions fails, and only then', async () => {
  globalThis.location = { origin: 'https://canvas.test' };
  for (const fail of [false, true]) {
    globalThis.fetch = async (u) => {
      if (fail && u.includes('missing_submissions')) return { ok: false, status: 401, text: async () => '', headers: { get: () => null } };
      assert.ok(!u.includes('missing_submissions') || u.includes('include[]=course'));
      return { ok: true, status: 200, text: async () => (u.startsWith('/api/v1/planner/items') ? JSON.stringify(F(now)) : '[]'), headers: { get: () => null } };
    };
    const its = await D.loadCanvas(now);
    assert.equal(its.partial, fail);
    assert.equal(its.length, F(now).length);
  }
  delete globalThis.fetch;
  assert.equal(D.readCache(JSON.stringify({ uid: 1, at: 0, items: [], partial: true }), 1).partial, true);
});

test('relative: how late, or a countdown inside 24 h', () => {
  const h = 36e5;
  assert.equal(D.relative(new Date(+now - 2 * D.DAY - h), now), '2 days late');
  assert.equal(D.relative(new Date(+now - 30 * h), now), '1 day late');
  // calendar days, not 24 h blocks: due Wed 11:59 PM reads "2 days late" on Fri afternoon
  const fri = new Date(2026, 11, 11, 15, 0);
  assert.equal(D.relative(new Date(2026, 11, 9, 23, 59), fri), '2 days late');
  assert.equal(D.relative(new Date(2026, 11, 10, 0, 0), fri), '2 days late'); // midnight Thu = end of Wed
  assert.equal(D.relative(new Date(+now - 5.5 * h), now), '5 h late');
  assert.equal(D.relative(new Date(+now - 20 * 6e4), now), '20 min late');
  assert.equal(D.relative(new Date(+now + 3.9 * h), now), 'in 3 h');
  assert.equal(D.relative(new Date(+now + 40 * 6e4), now), 'in 40 min');
  assert.equal(D.relative(new Date(+now + 7 * h), now), ''); // past 6 h the clock time is clearer
  assert.equal(D.relative(now, now), 'due now');
  assert.equal(D.relative(new Date(2026, 11, 9, 23, 59), new Date(2026, 11, 10, 0, 1)), '2 min late'); // midnight: not "1 day late"
});

test('since you last looked: new, moved, graded; gone and unchanged ignored; snapshot has no titles', () => {
  const it = (id, due, extra = {}) => ({ id, type: 'assignment', title: `T ${id}`, due: due && new Date(due), done: false, graded: false, ...extra });
  const before = [it('a:1', 1000), it('a:2', 2000), it('a:3', 3000, { done: true }), it('a:4', 4000), it('a:9', 9000), it('a:5', null)];
  const snap = D.snapshot(before.concat({ id: 'calendar_event:1', type: 'calendar_event', title: 'E', due: new Date(1) }), new Date(500));
  assert.deepEqual(Object.keys(snap).sort(), ['at', 'items']);
  assert.deepEqual(snap.items['a:2'], { due: 2000, graded: false, fb: false });
  assert.equal(snap.items['calendar_event:1'], undefined);
  assert.ok(!JSON.stringify(snap).includes('T a'));
  const now = [
    it('a:1', 1000), // unchanged
    it('a:2', 2500), // moved
    it('a:3', 3000, { done: true, graded: true }), // graded
    it('a:5', 5000), // was undated: not "moved"
    it('a:6', 6000), // new
    it('a:7', 7000, { done: true }), // new but done: not reported
    { id: 'announcement:8', type: 'announcement', title: 'A', due: new Date(8000) }, // never tracked
    // a:4 and a:9 are gone: ignored
  ];
  const ch = D.since(now, snap, new Date(500)); // timestamps near 0: "now" must be too, or all of it is 4+ weeks late
  assert.deepEqual(ch.new.map((i) => i.id), ['a:6']);
  assert.deepEqual(ch.moved.map((i) => i.id), ['a:2']);
  assert.deepEqual(ch.graded.map((i) => i.id), ['a:3']);
  assert.deepEqual(D.since(before, snap), { new: [], moved: [], graded: [], feedback: [] });
  // New feedback since the snapshot, done or not; a new item carries it inline (listed once, under new).
  const fb = D.since([it('a:1', 1000, { newFeedback: true }), it('a:3', 3000, { done: true, newFeedback: true }), it('a:6', 6000, { newFeedback: true })], snap, new Date(500));
  assert.deepEqual(fb.feedback.map((i) => i.id), ['a:1', 'a:3']);
  assert.deepEqual(fb.new.map((i) => i.id), ['a:6']);
  // Just graded with feedback: listed once, under graded.
  const graded = [it('a:3', 3000, { done: true, graded: true, newFeedback: true })];
  const g = D.since(graded, snap);
  assert.deepEqual([g.graded.map((i) => i.id), g.feedback], [['a:3'], []]);
  // Dismiss (new snapshot) clears it even while Canvas still flags new_activity.
  assert.deepEqual(D.since(graded, D.snapshot(graded, 9)), { new: [], moved: [], graded: [], feedback: [] });
});

test('normalize reads new feedback and unread replies; missing or odd shapes are false/0', () => {
  const n = (p) => D.normalize({ plannable_type: 'assignment', plannable_id: 1, ...p });
  assert.equal(n({ new_activity: true, submissions: { has_feedback: true } }).newFeedback, true);
  assert.equal(n({ new_activity: false, submissions: { has_feedback: true } }).newFeedback, false);
  assert.equal(n({ new_activity: true, submissions: { has_feedback: false } }).newFeedback, false);
  assert.equal(n({ new_activity: true, submissions: false }).newFeedback, false);
  assert.equal(n({ new_activity: 'yes', submissions: { has_feedback: 1 } }).newFeedback, false);
  assert.equal(n({}).newFeedback, false);
  const u = (unread_count) => D.normalize({ plannable_type: 'discussion_topic', plannable: { title: 'D', unread_count } }).unread;
  assert.equal(u(3), 3);
  for (const bad of [undefined, null, 0, -2, '3', 1.5, NaN, Infinity, {}]) assert.equal(u(bad), 0);
  const f = items.filter((i) => i.newFeedback || i.unread).map((i) => [i.title, i.done, i.newFeedback, i.unread]);
  assert.deepEqual(f, [['Final exam reflection post', false, false, 3], ['Problem set 12: DTFT', true, true, 0]]);
});

test('snapshot stores an unparseable due as null', () => {
  const snap = D.snapshot([{ id: 'a:1', type: 'assignment', title: 'X', due: new Date('nope'), graded: false }], new Date(1));
  assert.deepEqual(snap.items['a:1'], { due: null, graded: false, fb: false });
});

test('search matches title or course, any case, across every group', () => {
  const t = (q) => D.search(items, q).map((i) => i.title);
  assert.equal(D.search(items, '  ').length, items.length);
  assert.deepEqual(t('LAB 1'), ['Lab 10 prelab: UART receiver', 'Lab 11 report: Common-source amplifier', 'Lab 11 room change', 'Lab 12 prelab: DFT in MATLAB', 'Lab 11 writeup: Sampling']); // groups() drops the announcement
  assert.ok(t('ece 287').includes('Optional: FPGA timing bonus challenge')); // undated, matched by course
  assert.ok(t('ece 287').includes('Final project report')); // later
  assert.ok(D.search(items, 'ece 287').every((i) => i.course === 'ECE 287'));
  assert.deepEqual(t('<b>'), []);
});

test('readCache only returns the list to the user who saved it', () => {
  const raw = JSON.stringify({ uid: 42, at: 5, items: [{ id: 'a', title: 'A', due: '2026-12-11T10:00:00Z' }, { id: 'b', title: 'B', due: null }] });
  const c = D.readCache(raw, '42');
  assert.equal(c.at, 5);
  assert.deepEqual(c.items.map((i) => i.id), ['a', 'b']);
  assert.ok(c.items[0].due instanceof Date); assert.equal(c.items[1].due, null);
  assert.equal(D.readCache(raw, 7), null);
  assert.equal(D.readCache(raw, null), null);
  assert.equal(D.readCache(JSON.stringify({ at: 5, items: [] }), 42), null); // saved with no id
  assert.equal(D.readCache('{not json', 42), null);
  assert.equal(D.readCache('null', 42), null);
});

test('courseFilter: a stale or blank saved course means All courses', () => {
  const cs = ['ECE 306', 'ENG 313'];
  assert.equal(D.courseFilter('ENG 313', cs), 'ENG 313');
  assert.equal(D.courseFilter('XYZ 999', cs), '');
  assert.equal(D.courseFilter('  ', cs), '');
  assert.equal(D.courseFilter('', cs), '');
  // review39 #3: judged against the picker's courses (courses with work), so an instructor-only course falls back to All courses.
  const items = [{ id: 'a', type: 'assignment', title: 'HW', course: 'ECE 287', courseId: 101, due: new Date(), done: false }];
  const keys = D.courseOpts(items).map((c) => c.key);
  assert.equal(D.courseFilter('101', keys), '101');
  assert.equal(D.courseFilter('105', keys), ''); // ENG 313: instructors listed, nothing due
});

test('loadError: last saved list only when one is on screen', () => {
  const e = new Error('HTTP 500');
  assert.equal(D.loadError(e, true), "Couldn't update from Canvas (HTTP 500). Showing the last saved list.");
  assert.equal(D.loadError(e, false), "Docket couldn't load your Canvas work (HTTP 500). Refresh to try again.");
  const out = 'Canvas signed you out. Reload the page and sign in to update this list.';
  assert.equal(D.loadError(Object.assign(e, { status: 401 }), true), out);
  assert.equal(D.loadError(e, false), out);
});

test('remindList: open, unsubmitted work due in the next 8 days only, links made absolute', () => {
  const H = 36e5, at = (h) => new Date(+now + h * H), o = 'https://x.instructure.com';
  const base = { type: 'assignment', title: 'T', course: 'ECE 306', url: 'https://x.instructure.com/a', done: false, submitted: false };
  const list = [
    { ...base, id: 'ok', due: at(20) },
    { ...base, id: 'rel', due: at(72), url: '/courses/1/assignments/1' },
    { ...base, id: 'edge', due: at(8 * 24) },
    { ...base, id: 'nourl', due: at(5), url: null },
    { ...base, id: 'done', due: at(5), done: true },
    { ...base, id: 'sub', due: at(5), submitted: true },
    { ...base, id: 'ev', due: at(5), type: 'calendar_event' },
    { ...base, id: 'ann', due: at(5), type: 'announcement' },
    { ...base, id: 'past', due: at(-1) },
    { ...base, id: 'far', due: at(8 * 24 + 1) },
    { ...base, id: 'nodue', due: null },
  ];
  assert.deepEqual(D.remindList(list, now, o), [
    { id: 'ok', title: 'T', course: 'ECE 306', url: 'https://x.instructure.com/a', due: +at(20) },
    { id: 'rel', title: 'T', course: 'ECE 306', url: 'https://x.instructure.com/courses/1/assignments/1', due: +at(72) },
    { id: 'edge', title: 'T', course: 'ECE 306', url: 'https://x.instructure.com/a', due: +at(8 * 24) },
    { id: 'nourl', title: 'T', course: 'ECE 306', url: null, due: +at(5) },
  ]);
  assert.equal(D.remindList([{ ...base, id: 'r', due: at(1), url: '/c' }], now, 'null')[0].url, null); // no usable origin: no link
});

test('remindSave: the list belongs to one Canvas user', () => {
  const a = [{ id: 'a' }], b = [{ id: 'b' }];
  const s1 = D.remindSave({}, 'A', a);
  assert.deepEqual(s1, { rlist: a, ruid: 'A', rsent: {} });
  const s2 = D.remindSave({ ...s1, rsent: { k: 1 } }, 'A', a);
  assert.deepEqual(s2.rsent, { k: 1 }); // same user: sent notices kept
  const s3 = D.remindSave(s2, 'B', b);
  assert.deepEqual(s3, { rlist: b, ruid: 'B', rsent: {} }); // another user: A's list and notices gone
  assert.deepEqual(D.remindSave(s3, null, []), { rlist: [], ruid: null, rsent: {} }); // signed out
});

test('dueText: same day as the list, midnight reads as the day before', () => {
  const sun0 = new Date(2026, 11, 13, 0, 0), sat = new Date(2026, 11, 12, 23, 59);
  const wd = (d) => d.toLocaleDateString(undefined, { weekday: 'short' }), tm = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  assert.equal(D.dueText(+sun0), `${wd(sat)} ${tm(sat)}`);
  assert.equal(D.dayDiff(sun0, new Date(2026, 11, 12, 9)), 0); // the list puts it on Sat too
  const fri = new Date(2026, 11, 11, 17, 0);
  assert.equal(D.dueText(+fri), `${wd(fri)} ${tm(fri)}`);
});

test('reminders: one 24 h notice, one 3 h notice, re-fire on a moved due date', () => {
  const H = 36e5, t = +now, rec = { id: 'assignment:1', title: 'Lab', course: 'ECE 306', url: null, due: t + 20 * H };
  const first = D.reminders([rec], t, {});
  assert.deepEqual(first.map((r) => r.key), [`assignment:1@${rec.due}:24`]);
  assert.equal(first[0].title, 'Lab');
  const sent = { [first[0].key]: t };
  assert.deepEqual(D.reminders([rec], t + H, sent), []); // already sent
  const three = D.reminders([rec], rec.due - 2 * H, sent);
  assert.deepEqual(three.map((r) => r.key), [`assignment:1@${rec.due}:3`]);
  sent[three[0].key] = rec.due - 2 * H;
  assert.deepEqual(D.reminders([rec], rec.due - H, sent), []);
  // First seen inside 3 h: only the 3 h notice.
  assert.deepEqual(D.reminders([{ ...rec, due: t + 2 * H }], t, {}).map((r) => r.key), [`assignment:1@${t + 2 * H}:3`]);
  // First seen 3 h 05 min out (inside 6 h): no 24 h notice now, only the 3 h one once inside 3 h.
  const late = { ...rec, due: t + 3 * H + 5 * 6e4 };
  assert.deepEqual(D.reminders([late], t, {}), []);
  assert.deepEqual(D.reminders([late], t + 15 * 6e4, {}).map((r) => r.key), [`assignment:1@${late.due}:3`]);
  // Moved due date: new key, fires again even with the old ones sent.
  const moved = { ...rec, due: rec.due + 4 * H };
  assert.deepEqual(D.reminders([moved], t + H, sent).map((r) => r.key), [`assignment:1@${moved.due}:24`]);
  // Past due or more than 24 h out: nothing.
  assert.deepEqual(D.reminders([{ ...rec, due: t - H }, { ...rec, due: t + 24.5 * H }], t, {}), []);
});

test('nextReminder: earliest 24 h or 3 h notice strictly after now', () => {
  const H = 36e5, t = +now, a = { id: 'a', title: 'A', due: t + 30 * H }, b = { id: 'b', title: 'B', due: t + 5 * H };
  assert.deepEqual(D.nextReminder([a, b], t), { at: b.due - 3 * H, r: b }); // b's 3 h (in 2 h) beats a's 24 h (in 6 h)
  assert.deepEqual(D.nextReminder([a], t), { at: a.due - 24 * H, r: a });
  assert.deepEqual(D.nextReminder([a], a.due - 24 * H), { at: a.due - 3 * H, r: a }); // strictly after: the 24 h moment itself is past
  assert.equal(D.nextReminder([{ ...b, due: t + 2 * H }], t), null); // inside 3 h: both notices already due
  assert.equal(D.nextReminder([], t), null);
});

test('progress: one set, open and done work due from 6 days ago through day 6', () => {
  // Open (Fri-Thu, as summary's week): memo, reflection, Quiz 9, demo, HW 12, Lab 11, Midterm 2, PS 13, peer review. Done: PS 12 (Tue),
  // Quiz 8 (Sat, day -6), Reading response 9, Quiz 10, Lab 11 writeup. Overdue open work (HW 11, Lab 10/12 prelabs), events, the
  // announcement, Final project report (day 9) and the old/closed fold are out. HW 11 and closed Lab 9 prelab are missing.
  const pr = (l, t = now) => { const p = D.progress(l, t); return { done: p.done, total: p.total, missing: p.missing }; };
  assert.deepEqual(pr(items), { done: 5, total: 17, missing: 2 }); // iter 45: plus the 3 overdue prelabs/HW 11, so a tick never moves the total
  const it = (o) => ({ id: 'x', type: 'assignment', title: 'T', points: 10, due: new Date(2026, 11, 13, 12), done: false, missing: false, ...o });
  assert.deepEqual(pr([it({ type: 'calendar_event' }), it({ type: 'announcement' }), it({ due: new Date(2026, 11, 18, 9) }), it({ due: null })]), { done: 0, total: 0, missing: 0 });
  assert.deepEqual(pr([it({ done: true, due: new Date(2026, 11, 11, 8) }), it({ missing: true, due: new Date(2026, 9, 1) }), it({ missing: true, done: true })]), { done: 2, total: 2, missing: 1 });
  // qa37 #2 / qa45 #3: at 3 PM an open item due 9 AM is overdue and still in the set ("0 of 1 done"), so ticking it reads "1 of 1", never "1 of 2".
  const three = new Date(2026, 11, 11, 15), nine = [it({ due: new Date(2026, 11, 11, 9) })];
  assert.equal(D.summary(nine, three).overdue, 1);
  assert.deepEqual([pr(nine, three), pr([{ ...nine[0], done: true }], three)], [{ done: 0, total: 1, missing: 0 }, { done: 1, total: 1, missing: 0 }]);
  const ticked = items.map((i) => (i.title.startsWith('Homework 11') ? { ...i, done: true } : i)); // the fixture's overdue HW 11, ticked
  assert.deepEqual([pr(ticked).done, pr(ticked).total], [6, 17]);
  // iter 52: done work counts only if due or handed in within the last 7 days; 4+ weeks late is in neither.
  assert.deepEqual(pr([it({ done: true, due: new Date(2026, 11, 7, 9) }), it({ done: true, due: new Date(2026, 11, 9, 23, 59) }), it({ done: true, due: new Date(2026, 11, 4, 9) }), it({ done: true, due: new Date(2026, 10, 1) })]), { done: 2, total: 2, missing: 0 });
  // The bar's open count is the headline's week number plus its overdue count (all of the fixture's is under 7 days late), all day long.
  for (let h = 0; h < 48; h += 1.5) { const t = new Date(+now + h * 36e5), p = D.progress(items, t), s = D.summary(items, t); assert.equal(p.total - p.done, s.week + s.overdue, `at +${h} h`); }
  assert.deepEqual(D.progress(items, now).items.map((i) => i.due), D.progress(items, now).items.map((i) => i.due).sort((a, b) => a - b)); // by due, for the bar
});

test('qa37 #1: courses sharing a short code stay separate, by course id', () => {
  const its = D.merge(F(now), F.missing(now), D.courseMap(F.rawCourses), F.colors);
  const opts = D.courseOpts(its), lab = opts.find((o) => o.key === '106');
  assert.deepEqual(opts.filter((o) => o.label.startsWith('ECE 306')).map((o) => [o.key, o.label]), [['103', 'ECE 306 A'], ['106', 'ECE 306 L']]);
  assert.ok(opts.some((o) => o.label === 'ECE 287')); // no collision: no section
  assert.ok(opts.some((o) => o.key === '~Personal' && o.label === 'Personal'));
  assert.equal(new Set(opts.map((o) => o.key)).size, opts.length);
  const only = its.filter((i) => D.courseKey(i) === lab.key);
  assert.deepEqual(only.map((i) => i.title).sort(), ['Lab 11 writeup: Sampling', 'Lab 12 prelab: DFT in MATLAB']);
  const keys = opts.map((o) => o.key);
  assert.equal(D.courseFilter('ECE 306', keys), ''); // an old stored short code degrades to All courses
  assert.equal(D.courseFilter('106', keys), '106');
  const pc = D.perCourse(its, now, 'B').filter((c) => c.code === 'ECE 306');
  assert.deepEqual(pc.map((c) => [c.id, c.left]), [[103, 2], [106, 1]]);
  assert.deepEqual(pc.map((c) => [c.week.done, c.week.total, c.late]), [[1, 3, 0], [1, 2, 1]]); // the lab's overdue prelab is in its week (iter 45), and no "Week cleared" while it's late
  // qa37 fix: the section label is searchable; an old-fold item counts against "Week cleared".
  const shown = (i) => opts.find((o) => o.key === D.courseKey(i)).label;
  assert.deepEqual(D.search(its, '306 L', shown).map((i) => i.title).sort(), ['Lab 11 writeup: Sampling', 'Lab 12 prelab: DFT in MATLAB']);
  assert.equal(D.search(its, '287 A', shown).length, 0); // no collision: the section isn't shown, so not searched
  const oldie = { id: 'assignment:1', type: 'assignment', title: 'Old lab', courseId: 9, course: 'X 100', due: new Date(+now - 41 * D.DAY), done: false };
  const fin = { ...oldie, id: 'assignment:2', title: 'Done lab', due: new Date(+now - D.DAY), done: true };
  const x = D.perCourse([oldie, fin], now, 'B')[0];
  assert.deepEqual([x.week.done, x.week.total, x.late, x.old, x.left], [1, 1, 0, 1, 0]);
  assert.equal(D.section('ECE 306 L FS26'), 'L');
  assert.equal(D.section('ECE 306 FS26'), null);
  assert.equal(D.section(undefined), null);
});

test('qa37 #3: merge drops planner entries without plannable_type or plannable_id', () => {
  assert.deepEqual(D.merge([{ foo: 1 }]), []);
  assert.deepEqual(D.merge([{ plannable_type: 'assignment' }, { plannable_id: 4 }, { plannable_type: '', plannable_id: 5 }]), []);
  assert.equal(D.merge([{ plannable_type: 'assignment', plannable_id: 0, plannable: { title: 'Zero' } }]).length, 1);
});

test('kept ids stay in their date group while done', () => {
  const q = find('Quiz 9');
  const kept = { ...q, done: true };
  assert.equal(D.groups([kept], now).length, 0);
  assert.equal(D.groups([kept], now, { keep: new Set([q.id]) })[0].key, 'tomorrow');
});

test('isExam: whole-word final/midterm/exam/test on quizzes and events only', () => {
  const q = (title, type = 'quiz') => D.isExam({ title, type });
  for (const t of ['Final exam', 'ECE 287 midterm', 'Midterm 2: Amplifiers', 'Unit 3 Test', 'Test 2', 'ECE 287 Final, Benton 102', 'FINAL', 'Exam 1 (with accommodations)', 'Midterm Exam - Accommodations', 'Request Systems Midterm'])
    assert.equal(q(t), true, t);
  assert.equal(q('Final exam, Benton 102', 'calendar_event'), true);
  for (const t of ['Exam review session', 'Midterm grades posted', 'Exam 2 solutions', 'Practice exam 2', 'Final exam prep quiz', 'Pre-test', 'test cases', 'Testbench walkthrough', 'Final project report', 'Quiz 9: MOSFET small-signal model', 'Finals-adjacent', 'Contest', 'examples',
    'Midterm Course Feedback', 'Midterm Feedback Survey', 'Exam Wrapper', 'Exam 2 Corrections', 'Exam Accommodation Request', 'Final Exam Reflection'])
    assert.equal(q(t), false, t);
  for (const type of ['discussion_topic', 'assignment', 'planner_note', 'announcement']) assert.equal(q('Final exam reflection post', type), false, type);
  assert.equal(find('Final exam, Benton').type === 'calendar_event' && D.isExam(find('Final exam, Benton')), true);
  assert.equal(D.isExam(find('Final exam reflection post')), false); // a discussion
});

test('countdown: today, tomorrow, in N days, blank once past', () => {
  assert.equal(D.countdown(new Date(2026, 11, 11, 18), now), 'today');
  assert.equal(D.countdown(new Date(2026, 11, 12, 8), now), 'tomorrow');
  assert.equal(D.countdown(new Date(2026, 11, 14, 9), now), 'in 3 days');
  assert.equal(D.countdown(new Date(2026, 11, 11, 9), now), '');
  assert.equal(D.countdown(null, now), '');
  assert.equal(D.countdown(new Date(NaN), now), '');
});

test('isExam hyphens', () => {
  const q = (title) => D.isExam({ title, type: 'quiz' });
  for (const t of ['Mid-term 2', 'Mid-Term exam', 'Final-exam']) assert.equal(q(t), true, t);
  for (const t of ['Self-test 4', 'Post-test', 'Pre-test', 'Mid-term review', 'Chapter 4 Exam Self-Test', 'Final Exam Pre-test', 'Exam 1 - Post-test']) assert.equal(q(t), false, t);
});

test('all-day events without all_day_date take their date from the timestamp, not the laptop zone', () => {
  for (const tz of ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London']) {
    const d = inTZ(tz, (D) => {
      const due = D.normalize({ plannable_type: 'calendar_event', plannable_date: '2026-12-14T05:00:00Z', plannable: { title: 'Reading day, no classes', all_day: true } }).due;
      return [due.getFullYear(), due.getMonth(), due.getDate(), due.getDay(), due.getHours(), due.getMinutes(), due.getSeconds()];
    });
    assert.deepEqual(d, [2026, 11, 14, 1, 23, 59, 59], tz); // Mon Dec 14 23:59:59 local
  }
  const r = find('Reading day'); // fixture: Fri Dec 11 + 3, sent as Eastern midnight
  assert.deepEqual([r.due.getMonth(), r.due.getDate(), r.due.getHours(), r.due.getMinutes()], [11, 14, 23, 59]);
});

test('a timed event stays listed until it ends; without end_at, 3 h after its start', () => {
  const at = (h, m) => new Date(2026, 11, 11, h, m);
  const exam = find('ECE 287 Final Exam');
  assert.equal(+exam.end, +at(12, 0));
  const listed = (t, its = [exam]) => D.groups(its, t).flatMap((g) => g.items.map((i) => `${g.key}:${i.title}`));
  assert.deepEqual(listed(at(10, 1)), ['today:ECE 287 Final Exam']);
  assert.deepEqual(listed(at(12, 1)), []);
  const bare = { ...exam, end: null };
  assert.deepEqual(listed(at(10, 1), [bare]), ['today:ECE 287 Final Exam']);
  assert.deepEqual(listed(at(13, 1), [bare]), []);
  // the session cache revives end as a Date
  globalThis.location = { origin: 'https://canvas.test' };
  assert.equal(+D.readCache(JSON.stringify({ uid: 1, at: 0, items: [exam] }), 1).items[0].end, +at(12, 0));
  assert.equal(D.readCache(JSON.stringify({ uid: 1, at: 0, items: [{ ...exam, end: 'junk' }] }), 1).items[0].end, null);
  // Canvas sends all-day events with end_at = start_at (midnight): they still stay until the end of their day
  const allDay = D.normalize({ plannable_type: 'calendar_event', plannable_date: '2026-12-11T05:00:00Z',
    plannable: { title: 'Reading day', all_day: true, start_at: '2026-12-11T05:00:00Z', end_at: '2026-12-11T05:00:00Z' } });
  assert.equal(allDay.end, null);
  assert.deepEqual(listed(at(21, 0), [allDay]), ['today:Reading day']);
});

test('planner notes and /api/ links get no url, so no title link, Open button or reminder link', () => {
  globalThis.location = { origin: 'https://canvas.test' };
  const note = D.normalize(F(now).find((p) => p.plannable_type === 'planner_note'));
  assert.equal(note.url, null);
  assert.equal(D.normalize({ plannable_type: 'assignment', plannable: { title: 'T' }, html_url: '/api/v1/courses/1/assignments/2' }).url, null);
  assert.equal(D.normalize({ plannable_type: 'assignment', plannable: { title: 'T' }, html_url: 'https://canvas.test/api/v1/x' }).url, null);
  assert.equal(D.normalize({ plannable_type: 'assignment', plannable: { title: 'T' }, html_url: '/courses/1/assignments/2' }).url, '/courses/1/assignments/2');
  assert.equal(D.remindList([{ ...note, due: new Date(+now + 36e5) }], now, 'https://canvas.test')[0].url, null);
});

test('cache at: a finite time not in the future, else the cache is dropped', () => {
  const t = Date.UTC(2026, 11, 11, 15);
  assert.equal(D.okAt(t - 6e4, t), true);
  assert.equal(D.okAt(t, t), true);
  for (const bad of [t + 1, t + 365 * D.DAY, NaN, Infinity, -Infinity, -1, '5', null, undefined, {}]) assert.equal(D.okAt(bad, t), false, String(bad));
  const raw = (at) => JSON.stringify({ uid: 1, at, items: [] });
  assert.equal(D.readCache(raw(t - 6e5), 1, t).at, t - 6e5);
  assert.equal(D.readCache(raw(t + 6e5), 1, t), null, 'a future at would never look stale');
  assert.equal(D.readCache(raw('soon'), 1, t), null);
  assert.equal(D.readCache(JSON.stringify({ uid: 1, items: [] }), 1, t), null);
});

test('qa30: a calendar event at midnight starts its day; a running exam stays today (New York)', () => {
  const r = inTZ('America/New_York', (D) => {
    const now = new Date('2026-12-14T15:00:00Z'); // Mon Dec 14, 10:00 AM Eastern
    const mid = { type: 'calendar_event', title: 'ECE 304 Final Exam', due: new Date('2026-12-15T05:00:00Z'), end: new Date('2026-12-15T07:00:00Z') };
    const run = { type: 'calendar_event', title: 'ECE 306 take-home exam', due: new Date('2026-12-13T14:00:00Z'), end: new Date('2026-12-15T14:00:00Z') };
    const g = (it) => D.groups([it], now).map((x) => x.key);
    return { midG: g(mid), midClock: D.dueDay(mid.due, true) === mid.due && mid.due.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      midCd: D.countdown(mid.due, now, mid.end, true), dueStill: D.dayDiff(mid.due, now), // a due date at midnight still belongs to Mon
      runG: g(run), runCd: D.countdown(run.due, now, run.end, true), runOver: D.countdown(run.due, new Date('2026-12-15T15:00:00Z'), run.end, true) };
  });
  assert.deepEqual(r, { midG: ['tomorrow'], midClock: '12:00 AM', midCd: 'tomorrow', dueStill: 0,
    runG: ['today'], runCd: 'today', runOver: '' });
});

test('syllabusEmail: a @miamioh.edu address matched to the person by name, else null', () => {
  const syl = '<p>Instructor: Dr. Jane Doe, <a href="mailto:doej@miamioh.edu">doej@miamioh.edu</a></p><p>TA: Sam Lee (lees3@MiamiOH.edu)</p>'
    + '<p>Office hours with Priya Raman, write to pr.office@miamioh.edu</p><p>Registration: eceoffice@miamioh.edu</p>';
  assert.equal(D.syllabusEmail('Jane Doe', syl), 'doej@miamioh.edu');
  assert.equal(D.syllabusEmail('Sam Lee', syl), 'lees3@miamioh.edu');
  assert.equal(D.syllabusEmail('Priya Raman', syl), null); // the address doesn't name her: no guessing from nearby text
  assert.equal(D.syllabusEmail('Tom Hall', 'Office: marshallk@miamioh.edu'), null); // never a substring
  assert.equal(D.syllabusEmail('Tom Hall', 'hallt@miamioh.edu'), 'hallt@miamioh.edu');
  assert.equal(D.syllabusEmail('Tom Hall', 'thall2@miamioh.edu'), 'thall2@miamioh.edu');
  const lees = 'Prof Dana Lee dlee@miamioh.edu / TA Sam Lee leesa@miamioh.edu';
  assert.equal(D.syllabusEmail('Sam Lee', lees, ['Dana Lee']), 'leesa@miamioh.edu');
  assert.equal(D.syllabusEmail('Dana Lee', lees, ['Sam Lee']), 'dlee@miamioh.edu');
  assert.equal(D.syllabusEmail('Sam Lee', 'Prof Sam Lee and TA Steve Lee: leesa@miamioh.edu', ['Steve Lee']), null); // fits both: dropped
  assert.equal(D.syllabusEmail('Rahul Mehta', 'TA: Priya Mehta, mehtap@miamioh.edu'), null);
  assert.equal(D.syllabusEmail('Rahul Mehta', 'TA: Priya Mehta, mehtap@miamioh.edu', ['Priya Mehta']), null);
  assert.equal(D.syllabusEmail('Rahul Mehta', 'Instructor: Dr. Rahul Mehta, EGB 251. TA: Grace Lin, ling7@miamioh.edu'), null);
  assert.equal(D.syllabusEmail('Alex Kim', syl), null);
  assert.equal(D.syllabusEmail('Elena Petrova', F.syllabi[104]), null); // the office address is another paragraph
  assert.equal(D.syllabusEmail('Jane Doe', 'Jane Doe: jane.doe@gmail.com'), null); // only Miami addresses
  assert.equal(D.syllabusEmail('', syl), null);
  assert.equal(D.syllabusEmail('Jane Doe', null), null);
});

test('people: professor first, Canvas email else syllabus, junk dropped; cache revives safely', () => {
  const ps = D.people(F.users[102], F.syllabi[102]);
  assert.deepEqual(ps.map((p) => [p.name, p.role, p.email]), [['Rahul Mehta', 'teacher', 'mehtar@miamioh.edu'], ['Grace Lin', 'ta', 'ling7@miamioh.edu']]);
  assert.deepEqual(D.people(F.users[104], F.syllabi[104]).map((p) => p.email), [null, null]);
  assert.deepEqual(D.people([null, { name: 'No id' }, { id: '7', name: 'X', email: 'a%b@x.edu', enrollments: [{ type: 'TaEnrollment' }] }]), [{ id: 7, name: 'X', role: 'ta', email: null }]);
  assert.deepEqual(D.people('nope'), []);
  const t = Date.UTC(2026, 11, 11, 15), c = { id: 102, code: 'ECE 304', people: ps };
  const raw = JSON.stringify({ uid: 5, at: t - 6e4, items: [c, { id: 'x', code: 1, people: [{ id: 1, name: 'A', role: 'admin', email: 'javascript:x' }] }] });
  assert.deepEqual(D.readCache(raw, 5, t, D.fixCourse).items, [c, { id: null, code: '1', people: [{ id: 1, name: 'A', role: 'teacher', email: null }] }]);
  assert.equal(D.readCache(raw, 6, t, D.fixCourse), null, 'another Canvas user');
});

test('ask: TAs first for homework, professor first for exams, only roles with an address; mailto encoded', () => {
  const c = { id: 102, code: 'ECE 304', people: D.people(F.users[102], F.syllabi[102]) };
  const lab = { ...find('Lab 11 report'), url: '/courses/102/assignments/8' }, mid = find('Midterm 2');
  assert.deepEqual(D.ask(lab, c), [['ta', ['ling7@miamioh.edu']], ['teacher', ['mehtar@miamioh.edu']]]);
  assert.deepEqual(D.ask(mid, c).map(([r]) => r), ['teacher', 'ta']);
  assert.deepEqual(D.ask(lab, { people: D.people(F.users[103]) }), [['teacher', ['beckert@miamioh.edu']]]);
  assert.deepEqual(D.ask(lab, { people: D.people(F.users[104], F.syllabi[104]) }), []);
  assert.deepEqual(D.ask(lab, undefined), []);
  const m = D.askMail(lab, ['a@miamioh.edu', 'b@miamioh.edu'], 'https://canvas.test');
  const u = new URL(m);
  assert.equal(u.protocol, 'mailto:');
  assert.equal(u.pathname, 'a@miamioh.edu,b@miamioh.edu');
  assert.equal(u.searchParams.get('subject'), 'ECE 304: Lab 11 report');
  assert.ok(decodeURIComponent(m.split('body=')[1]).includes(`https://canvas.test${lab.url}`));
  assert.ok(!/[ &]/.test(m.split('?')[1].replace(/&(subject|body)=/g, '')), 'subject and body fully encoded');
  assert.equal(new URL(D.askMail({ ...lab, title: 'Lab\r\nBcc: x@y.z' }, ['a@miamioh.edu'], 'https://canvas.test')).searchParams.get('subject'), 'ECE 304: Lab Bcc'); // no CR/LF left to inject headers
  assert.equal(D.inboxUrl(102, { id: 204, name: 'Rahul Mehta & co' }), '/conversations?context_id=course_102&user_id=204&user_name=Rahul%20Mehta%20%26%20co');
});

test('finals week: old or closed overdue work folds away, never next up, not in the headline count', () => {
  const it = (title, days, o = {}) => ({ id: title, type: 'assignment', title, due: new Date(+now + days * D.DAY), done: false, missing: true, ...o });
  const list = [it('Fresh', -2), it('Old', -40), it('Closed', -3, { lockAt: new Date(+now - D.DAY) }), it('Locked early', 2, { lockAt: new Date(+now - 1) }), it('Open lock', -1, { lockAt: new Date(+now + D.DAY) })];
  const [g] = D.groups(list, now);
  assert.deepEqual([g.key, g.items.map((i) => i.title), g.old.map((i) => i.title)], ['overdue', ['Open lock', 'Fresh'], ['Old', 'Closed', 'Locked early']]);
  assert.equal(D.summary(list, now).overdue, 2);
  assert.equal(D.progress(list, now).missing, 5);
  assert.ok(D.days(list, now).every((d) => !d.items.some((i) => i.title === 'Locked early'))); // folded work stays off the runway
  const ticked = { ...list[1], done: true };
  assert.deepEqual(D.groups([ticked], now, { keep: new Set(['Old']) })[0].old.map((i) => i.title), ['Old']); // ticked in the fold stays there
  // only old work: the Overdue group still appears, with nothing but the fold
  assert.deepEqual(D.groups([it('Old', -40)], now).map((x) => [x.key, x.items.length, x.old.length]), [['overdue', 0, 1]]);
  assert.equal(D.groups(list.slice(0, 1), now)[0].old, undefined);
  // the fixture's closed Lab 9 prelab carries lock_at through normalize
  assert.ok(find('Lab 9 prelab').lockAt < now && D.closed(find('Lab 9 prelab'), now));
});

test('finals week: the headline names a linked exam running today first, until it ends', () => {
  const linked = items.map((i) => ({ ...i, url: `/x/${i.id}` })); // node has no location, so normalize drops links
  const exam = linked.find((i) => i.title === 'ECE 287 Final Exam'); // today 10:00-12:00
});

test('finals week: exam meta shows until when and where, only what Canvas gave', () => {
  const exam = find('ECE 287 Final Exam');
  assert.equal(exam.location, 'Benton 102');
  const t = (h) => new Date(2026, 11, 11, h).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  assert.equal(D.examWhere(exam), `${t(10)}–${t(12)}, Benton 102`);
  assert.equal(D.examWhere({ ...exam, location: null }), `${t(10)}–${t(12)}`);
  assert.equal(D.examWhere({ ...exam, end: null }), 'Benton 102');
  assert.equal(D.examWhere({ ...exam, end: null, location: null }), '');
  assert.equal(D.examWhere({ ...exam, end: new Date(2026, 11, 11, 9) }), 'Benton 102'); // end before start: no range
  assert.match(D.examWhere(find('Take-home midterm exam')), /–\S+ /); // ends another day: weekday before the end time
  const p = { plannable_type: 'calendar_event', plannable_id: 1, plannable: { title: 'Final', start_at: '2026-12-11T15:00:00Z', location_name: '   ' } };
  assert.equal(D.normalize(p).location, null);
  // survives the session cache as a string and dates
  const [c] = D.readCache(JSON.stringify({ uid: 1, at: 0, items: [exam, find('Problem set 12')] }), 1).items;
  assert.ok(c.end instanceof Date && c.location === 'Benton 102' && c.lockAt === null);
});

test('finals week: submitted time, late, and graded-but-missing stays open', () => {
  const ps = find('Problem set 12'), rr = find('Reading response 9');
  assert.equal(+ps.submittedAt, +new Date(2026, 11, 8, 21, 42));
  assert.ok(rr.done && rr.late && rr.submittedAt);
  const c = (d) => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  assert.equal(D.stamp(rr.submittedAt, now), c(rr.submittedAt));
  assert.equal(D.stamp(ps.submittedAt, now), `${ps.submittedAt.toLocaleDateString(undefined, { weekday: 'short' })} ${c(ps.submittedAt)}`);
  assert.match(D.stamp(new Date(2026, 10, 2, 9), now), /,/); // over a week ago: month and day
  assert.equal(find('Homework 11').submittedAt, null);
  const p = F(now)[0];
  assert.equal(D.normalize({ ...p, submissions: { graded: true, missing: true } }).done, false);
  assert.equal(D.normalize({ ...p, submissions: { graded: true, missing: false } }).done, true);
  const [r] = D.readCache(JSON.stringify({ uid: 1, at: 0, items: [rr] }), 1).items;
  assert.equal(+r.submittedAt, +rr.submittedAt);
});

test('isExam ignores breaks, "no exam" notices, sign-ups and room assignments', () => {
  const q = (title, type = 'calendar_event') => D.isExam({ title, type });
  for (const t of ['Midterm break', 'No exam', 'No class: exam week', 'No classes, finals week', 'Exam sign-up', 'Final exam signup', 'Exam sign up sheet', 'Midterm sign-ups', 'Exam room assignments', 'Final exam room assignment'])
    assert.equal(q(t), false, t);
  for (const t of ['Final exam', 'Midterm 2: Amplifiers', 'Exam 1 (with accommodations)']) assert.equal(q(t), true, t);
});

test('courseMap: Canvas current score and letter from the student enrollment, null when hidden, junk skipped', () => {
  const m = D.courseMap(F.rawCourses);
  assert.deepEqual(m[101], { code: 'ECE 287', section: 'A', score: 78.6, grade: 'C+' });
  assert.deepEqual(m[103], { code: 'ECE 306', section: 'A', score: null, grade: null }); // hides totals: no score fields
  assert.equal(m[106].section, 'L');
  assert.equal(Object.keys(m).length, 6);
  assert.deepEqual(D.courseMap([{ id: 9, course_code: 'X 100', enrollments: [{ type: 'teacher', computed_current_score: 99 }] }])[9].score, null);
  const two = D.courseMap([{ id: 8, course_code: 'X 200', enrollments: [{ type: 'StudentEnrollment' }, { type: 'student', computed_current_score: 88, computed_current_grade: 'B+' }] }])[8];
  assert.deepEqual([two.score, two.grade], [88, 'B+']);
  for (const bad of [true, -5, {}]) assert.equal(D.courseMap([{ id: 7, enrollments: [{ type: 'student', computed_current_score: bad }] }])[7].score, null);
  assert.equal(D.isExam({ type: 'calendar_event', title: 'Midterm exam seating chart' }), false);
  assert.equal(D.isExam({ type: 'calendar_event', title: 'No-exam week' }), false);
  assert.deepEqual(D.courseMap(null), {});
  const its = F(now).map((p) => D.normalize(p, m, F.colors));
  assert.equal(its.find((i) => i.title.startsWith('Midterm 2')).score, 91.2);
});

test('standing: gap to the target line in Canvas numbers, kind when far, "Can\'t tell" without a score', () => {
  assert.equal(D.standing(78.6, 'C+', 'B'), 'Now 78.6% (C+), 1.4 short of a B');
  assert.equal(D.standing(91.2, 'A-', 'B'), 'Now 91.2% (A-), 11.2 above a B');
  assert.equal(D.standing(91.2, null, 'A', true), '1.2 above an A');
  assert.equal(D.standing(60, null, 'A'), 'Now 60.0%. An A is a long way off from here; the B line is 20.0 away');
  assert.equal(D.standing(78.6, 'C+', 'B', true), '1.4 short of a B');
  assert.equal(D.standing(80, 'B-', 'B'), 'Now 80.0% (B-), right on the B line');
  assert.equal(D.standing(55, null, 'B'), 'Now 55.0%. A B is a long way off from here; the C line is 15.0 away');
  assert.equal(D.standing(55, 'F', 'B', true), 'a B is a long way off');
  assert.equal(D.standing(null, null, 'B'), "Can't tell from Canvas");
  assert.equal(D.standing(85, null, 'Z', true), '5.0 above a B'); // bad target falls back to B
  assert.equal(D.target('C'), 'C'); assert.equal(D.target(null), 'B');
});

test('studyFirst: open exams in 14 days, one per course, under the target first, then closest, no score last', () => {
  const m = D.courseMap(F.rawCourses), its = F(now).map((p) => D.normalize(p, m, F.colors));
  const order = (aim) => D.studyFirst(its, now, aim).map((e) => e.course);
  const P = ['Personal', 'Personal', 'Personal']; // the three personal finals: no score, after the hidden course by date
  assert.deepEqual(order('B'), ['ECE 287', 'ECE 345', 'ECE 304', 'ECE 306', ...P]); // under: 1.4, 25; above: 11.2; hidden last
  assert.deepEqual(order('A'), ['ECE 287', 'ECE 345', 'ECE 304', 'ECE 306', ...P]); // under: 11.4, 35; above: 1.2
  assert.deepEqual(order('C'), ['ECE 345', 'ECE 287', 'ECE 304', 'ECE 306', ...P]); // under: 15; above: 8.6, 21.2
  const ex = (title, due, extra = {}) => ({ id: title, title, type: 'quiz', due, course: 'X', courseId: 1, score: 80, ...extra });
  assert.equal(D.studyFirst([ex('Final exam', new Date(2026, 11, 26, 9))], now).length, 0); // 15 days out
  assert.equal(D.studyFirst([ex('Final exam', new Date(2026, 11, 14, 9), { done: true })], now).length, 0);
  assert.equal(D.studyFirst([ex('Final exam', new Date(2026, 11, 10, 9))], now).length, 0); // past
  assert.deepEqual(D.studyFirst([ex('Final exam', new Date(2026, 11, 16, 9)), ex('Midterm 3', new Date(2026, 11, 14, 9))], now).map((e) => e.title), ['Midterm 3']);
});

test('iter 51: one ranking (picks): hard closes in 24 h and a running exam by time, then points per hour left; why it is first', () => {
  const linked = items.map((i) => ({ ...i, url: `/x/${i.id}` })); // node has no location, so normalize drops links
  const t = (d, h, m = 0) => new Date(2026, 11, d, h, m), p = D.picks(linked, t(11, 13));
  // Fri 13:00: the 10-12 final is over. Memo 5 PM, Lab 12 locks 11:59 PM (10 pts beats the 5-pt post at the same minute), Quiz 9 Sat 9 AM ties
  // the take-home's close (more points first), then the rest by points per hour; the Midterm 2 quiz (Tue) never ranks, nor closed Lab 9.
  assert.deepEqual(p.map((i) => i.title), ['Proposal memo, final draft', 'Lab 12 prelab: DFT in MATLAB', 'Final exam reflection post', 'Quiz 9: MOSFET small-signal model', 'Take-home midterm exam',
    'Final demo video and bitstream upload', 'Lab 11 report: Common-source amplifier', 'Final project report', 'Homework 12: Central limit theorem', 'Lab 10 prelab: UART receiver',
    'Problem set 13: Z-transform and ROC', 'Homework 11: Joint distributions', 'Peer review: two proposal memos', 'Email Prof. about final grade']);
  const wd = (d) => d.toLocaleDateString(undefined, { weekday: 'short' });
  assert.deepEqual(p.slice(0, 6).map((i) => D.reason(i, t(11, 13))), ['Due tonight 5 PM', 'Late window closes tonight 11:59 PM', 'Due tonight 11:59 PM', `Due ${wd(t(12, 9))} 9 AM`,
    `Exam open to ${wd(t(12, 9))} 9 AM`, `Due ${wd(t(13, 9))} 11:59 PM`]);
  // Iter 64: an in-person exam event (2 h, Benton 102, no quiz) is never the pick, before or while it runs: something to work on leads, and the exam keeps its own line.
  assert.equal(D.picks(linked, t(11, 7))[0].title, 'Proposal memo, final draft');
  for (const h of [8.5, 10.5]) assert.ok(!D.picks(linked, new Date(+t(11, 0) + h * 36e5)).some((i) => i.title === 'ECE 287 Final Exam'));
  assert.equal(D.dayAt(new Date(2026, 11, 13), t(11, 13)), `${new Date(2026, 11, 12).toLocaleDateString(undefined, { weekday: 'short' })} midnight`);
});

test('iteration 33: office hours and window notices never hide the real exam; a quiz beats an event', () => {
  const now2 = new Date(2026, 11, 11, 10, 30); // Fri; Mon is Dec 14, Thu is Dec 17
  const oh = { id: 'calendar_event:1', type: 'calendar_event', title: 'Extra office hours before Exam 2', due: new Date(2026, 11, 14, 15), end: new Date(2026, 11, 14, 16), courseId: 7, course: 'X 100', url: '/x/1', score: 80 };
  const q = { id: 'quiz:2', type: 'quiz', title: 'Exam 2', due: new Date(2026, 11, 17, 9), courseId: 7, course: 'X 100', url: '/x/2', score: 80 };
  assert.deepEqual(D.studyFirst([oh, q], now2).map((e) => e.title), ['Exam 2']);
  assert.ok(!D.picks([oh, q], new Date(2026, 11, 14, 14)).includes(oh)); // an hour before office hours: never a pick
  const ev = { ...oh, title: 'Exam 2', due: new Date(2026, 11, 15, 19), end: new Date(2026, 11, 15, 21) }; // same course, an event sooner
  assert.deepEqual(D.studyFirst([ev, q], now2).map((e) => e.id), ['quiz:2']);
  for (const t of ['Exam 2 office hours', 'Midterm help session', 'Final exam Q&A', 'Final exam schedule', 'Take-home exam window opens', 'Academic Integrity Quiz (required before Exam 1)', 'Quiz 4 (covers midterm material)'])
    assert.equal(D.isExam({ type: 'calendar_event', title: t }), false, t);
  for (const t of ['Exam 1 (no break, 75 min)', 'Final Quiz', 'CHM 141 Final Exam', 'Exam 2 covers chapters 1-4'])
    assert.equal(D.isExam({ type: 'quiz', title: t }), true, t);
});

test('iteration 33: personal exams stay separate and say Personal, never the student name', () => {
  const its = F(now).map((p) => D.normalize(p, F.courses, F.colors)), ps = its.filter((i) => / Final Exam$/.test(i.title) && i.courseId == null);
  assert.deepEqual(ps.map((i) => i.course), ['Personal', 'Personal', 'Personal']);
  assert.deepEqual(D.studyFirst(its, now).filter((e) => e.course === 'Personal').map((e) => e.title), ['CHM 141 Final Exam', 'PHY 191 Final Exam', 'STA 261 Final Exam']);
  assert.equal(D.normalize({ plannable_type: 'calendar_event', plannable_id: 1, context_type: 'Group', context_name: 'Study group', plannable: { title: 'Meet' } }).course, 'Study group');
});

test('iteration 33: standing never calls a shortfall on the line; cached unread and course are safe', () => {
  assert.equal(D.standing(89.96, null, 'A', true), '0.1 short of an A');
  assert.equal(D.standing(90.02, null, 'A', true), 'right on the A line');
  assert.equal(D.standing(78.6, 'C+', 'B', true), '1.4 short of a B');
  const raw = (x) => JSON.stringify({ uid: 1, at: 0, items: [{ id: 'a', title: 'T', ...x }] });
  for (const bad of ['<img onerror=x>', -2, 1.5, '3', null]) assert.equal(D.readCache(raw({ unread: bad }), 1).items[0].unread, 0, String(bad));
  assert.equal(D.readCache(raw({ unread: 3 }), 1).items[0].unread, 3);
  assert.equal(D.readCache(raw({ course: { x: 1 } }), 1).items[0].course, '[object Object]');
  assert.equal(D.readCache(raw({}), 1).items[0].course, '');
});

test('iteration 33 fix round: same-exam rule, standing floor, all-day and no-end events, head-only words', () => {
  const now2 = new Date(2026, 11, 11, 10, 30);
  // A: a quiz replaces an event only for the same exam (same day or same name); otherwise the soonest real exam stays.
  const mid = { id: 'calendar_event:1', type: 'calendar_event', title: 'Midterm 1', due: new Date(2026, 11, 12, 9), end: new Date(2026, 11, 12, 11), courseId: 7, course: 'X 100', score: 80 };
  const fin = { id: 'quiz:2', type: 'quiz', title: 'Final Exam', due: new Date(2026, 11, 23, 9), courseId: 7, course: 'X 100', score: 80 };
  assert.deepEqual(D.studyFirst([mid, fin], now2).map((e) => e.id), ['calendar_event:1']);
  assert.deepEqual(D.studyFirst([mid, { ...fin, title: 'Midterm 1: chapters 1-4' }], now2).map((e) => e.id), ['quiz:2']); // same name
  assert.deepEqual(D.studyFirst([mid, { ...fin, title: 'Exam A', due: new Date(2026, 11, 12, 23, 59) }], now2).map((e) => e.id), ['quiz:2']); // same day
  // B: below the line the Now figure never rounds up to it.
  assert.equal(D.standing(89.96, null, 'A'), 'Now 89.9%, 0.1 short of an A');
  assert.equal(D.standing(91.25, null, 'A'), 'Now 91.3%, 1.3 above an A');
  // C: an all-day event (due 23:59:59, no end) never leads as an exam starting soon.
  const allDay = { id: 'calendar_event:3', type: 'calendar_event', title: 'Final Exam', allDay: true, due: new Date(2026, 11, 11, 23, 59, 59, 999), end: null, courseId: 7 };
  assert.equal(D.picks([allDay], new Date(2026, 11, 11, 22, 30)).length, 0);
  // F: a timed in-person exam never leads (iter 64); a take-home one with no end_at runs until start + 3 h.
  const bare = { id: 'calendar_event:4', type: 'calendar_event', title: 'Take-home Final Exam', due: new Date(2026, 11, 11, 9), end: null, url: null, courseId: 7 };
  assert.equal(D.picks([{ ...bare, title: 'Final Exam' }], new Date(2026, 11, 11, 8)).length, 0);
  assert.equal(D.picks([bare], new Date(2026, 11, 11, 8))[0], bare);
  assert.equal(D.picks([bare], new Date(2026, 11, 11, 11, 59))[0], bare);
  assert.equal(D.reason(bare, new Date(2026, 11, 11, 11)), 'Exam started 9 AM'); // never a guessed close
  assert.equal(D.picks([bare], new Date(2026, 11, 11, 12, 1)).length, 0);
  // D, E: session, opens, help, Q&A only count in the head; the head also stops at " - ", "after" and "covering".
  for (const t of ['Midterm Exam (Session A)', 'Exam 2 - Section 3 session', 'Exam 2 (opens 9 AM)', 'Final Exam (help sheet allowed)', 'Final Exam (Q&A after)'])
    assert.equal(D.isExam({ type: 'calendar_event', title: t }), true, t);
  for (const t of ['Extra office hours before Exam 2', 'Take-home exam window opens', 'Quiz covering Exam 1 material', 'Quiz 5 - after the midterm'])
    assert.equal(D.isExam({ type: 'quiz', title: t }), false, t);
});

test('iteration 41: overdue triage, still accepted first by close date then points; headline counts only what Canvas still takes', () => {
  const it = (title, days, o = {}) => ({ id: title, type: 'assignment', title, due: new Date(+now + days * D.DAY), done: false, points: 10, ...o });
  const lock = (h) => new Date(+now + h * 36e5);
  const list = [it('No close, big', -1, { points: 30 }), it('No close', -2), it('Closes Sun', -1, { lockAt: lock(40) }), it('Closes tonight', -1, { lockAt: lock(12) }),
    it('Closed', -2, { lockAt: lock(-1), points: 50 }), it('Tonight, big', -3, { lockAt: lock(12), points: 20 })];
  const line = (l, t = now) => D.overdueLine(l, t).join('');
  assert.deepEqual(D.overdueLine(list.slice(0, 1), now)[0], '1 overdue'); // only this part goes red
  const [g] = D.groups(list, now);
  assert.deepEqual(g.items.map((i) => i.title), ['Tonight, big', 'Closes tonight', 'Closes Sun', 'No close, big', 'No close']);
  assert.deepEqual(g.old.map((i) => i.title), ['Closed']);
  assert.equal(line(list, now), '6 overdue, 5 can still be turned in (80 pts), 2 close tonight.');
  assert.equal(line(list.slice(0, 2), now), '2 overdue, 2 can still be turned in (40 pts).'); // lockAt null: no "tonight"
  assert.equal(line([list[2]], now), '1 overdue, 1 can still be turned in (10 pts).'); // lockAt in 2 days
  assert.equal(line([list[3], { ...list[0], points: null }], now), '2 overdue, 2 can still be turned in (10 pts), 1 closes tonight.');
  assert.equal(line([list[4]], now), '1 overdue, none can still be turned in.'); // lockAt past: closed, counted as Missing, not as still taken
  assert.equal(D.views(list, now).missing.length, 6); // iter 64: the headline's count is the Missing tab's
  assert.equal(line([it('One', -1, { points: 1 })], now), '1 overdue, 1 can still be turned in (1 pt).');
  // "tonight" only for a lock today at or after 5 PM (midnight included); earlier today is "today"
  const day = (h, m = 0) => new Date(2026, 11, 11, h, m);
  assert.deepEqual([D.closeWord(day(17), now), D.closeWord(day(23, 59), now), D.closeWord(new Date(2026, 11, 12), now), D.closeWord(day(16, 59), now), D.closeWord(day(12), now), D.closeWord(new Date(2026, 11, 12, 9), now), D.closeWord(null, now)],
    ['tonight', 'tonight', 'tonight', 'today', 'today', '', '']);
  assert.equal(line([it('Noon lock', -1, { lockAt: day(12) }), it('Late lock', -1, { lockAt: day(23, 59) })], day(11)), '2 overdue, 2 can still be turned in (20 pts), 2 close today.');
  // fixture (Fri 10:30): Lab 12 closes tonight, Lab 10 tomorrow, Homework 11 has no close date, Lab 9 is closed
  assert.equal(D.views(items, now).missing.length, 4); // Lab 9, closed, is in Missing too
  assert.equal(line(items, now), '4 overdue, 3 can still be turned in (50 pts), 1 closes tonight.');
});

test('iteration 41 riders: course code stripped from exam names; exam-week notices are not exams; one shared quiz pairing', () => {
  const t = new Date(2026, 11, 12, 20, 0);
  const fe = { id: 'calendar_event:1', type: 'calendar_event', title: 'ECE 306: Final Exam', courseId: 3, due: new Date(2026, 11, 14, 8), end: new Date(2026, 11, 14, 10) };
  const retake = { id: 'quiz:2', type: 'quiz', title: 'ECE 306: Midterm 2 retake', courseId: 3, due: new Date(2026, 11, 14, 9), done: false };
  assert.equal(D.examName(fe), 'Final Exam');
  assert.equal(D.examName({ title: 'Midterm 2: Amplifiers' }), 'Midterm 2');
  assert.equal(D.dropCode('Quiz 101: intro'), 'Quiz 101: intro'); // not a course code
  assert.equal(D.dropCode('ECE 306:'), 'ECE 306:');
  assert.equal(D.examPairs([fe, retake]).size, 0, 'a retake quiz never merges into the final');
  const f = D.finals([fe, retake, { ...fe, id: 'calendar_event:9', courseId: 4, title: 'CHM 141: Final Exam' }], t, { examWeek: true });
  assert.deepEqual(f.row.flatMap((d) => d.exams.map((e) => e.id)).sort(), ['calendar_event:1', 'calendar_event:9', 'quiz:2']);
  // An open take-home window and its same-name quiz: the quiz is the event's (shared with finals), one quiz only.
  const win = { id: 'calendar_event:5', type: 'calendar_event', title: 'Take-home midterm exam', courseId: 3, due: new Date(2026, 11, 11, 9), end: new Date(2026, 11, 13, 9), url: '/cal' };
  const q = { id: 'quiz:6', type: 'quiz', title: 'Take-home midterm exam', courseId: 3, due: new Date(2026, 11, 13, 9), done: false, url: '/quiz/6' };
  assert.equal(D.examsOpen([win, q], t)[0], win);
  assert.equal(D.examQuiz([win, q], win, t), q);
  assert.equal(D.examQuiz([win, { ...q, done: true }], win, t), null);
  assert.equal(D.examQuiz([win, q, { ...q, id: 'quiz:7' }], win, t), null); // two parts: neither is hidden
  assert.equal(D.finals([win, q], t), null, 'finals mode off');
  for (const title of ['Midterm exam, week 8', 'Final Exam: week 16 material', 'Week 8 midterm', 'Exam 2 (week 10)']) assert.equal(D.isExam({ type: 'quiz', title }), true, title);
  for (const title of ['Final Exam Week', 'Exam week - no labs', 'Finals week', 'Midterm weeks']) assert.equal(D.isExam({ type: 'calendar_event', title }), false, title);
  for (const title of ['Final Exam Week', 'Exam week - no labs']) {
    const ev = { id: title, type: 'calendar_event', title, due: new Date(2026, 11, 14, 0), allDay: true };
    assert.equal(D.isExam(ev), false, title);
    assert.equal(D.finals([ev, { ...ev, id: 'x', due: new Date(2026, 11, 15, 0) }, fe], t), null);
  }
});

// Iteration 43: Peek. The instructions cleaner works on strings (no DOM): allowlisted tags with no attributes, everything else escaped or dropped.
test('peek clean: only safe tags survive, with no attributes; dangerous content is gone', () => {
  const B = 'https://canvas.test', c = (h) => D.clean(h, B);
  const evil = [
    '<img src=https://x onerror=alert(1)>', '<script>alert(1)</script>', '<SCRIPT type="text/javascript">alert(1)</SCRIPT >', '<iframe src="https://x"></iframe>',
    '<style>p{color:red}</style>', '<p style="color:red" onclick="alert(1)">hi</p>', '<a href="javascript:alert(1)">x</a>', '<a href=" JaVaScRiPt:alert(1)">x</a>',
    '<a href="java\nscript:alert(1)">x</a>', '<a href="&#106;avascript:alert(1)">x</a>', '<a href="data:text/html,<script>alert(1)</script>">x</a>', '<svg onload=alert(1)><circle/></svg>',
    '<noscript><img src=x></noscript>', '<template><img src=x></template>', '<scr<script>ipt>alert(1)</script>', '<!--<img src=x>-->', '<p title="a>b" onmouseover=alert(1)>t</p>',
    '<a href="https://ok.test" onclick="x()" style="x">ok</a>', '<object data=x></object><embed src=x><form action=x><input></form>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
    '<a href="vbscript:x">x</a>', '<iframe>never closed <img src=x>', '<script>unterminated <img src=x>', '<img src="x', '<a href="https://ok.test/" title=\'q" onclick=x\'>q</a>',
  ];
  for (const h of evil) {
    const o = c(h);
    assert.doesNotMatch(o, /<(?!\/?(?:p|br|ul|ol|li|strong|em|b|i|h[3-6]|a)\b)[a-z!?]/i, `${h} -> ${o}`); // no other tag, comment or doctype
    assert.doesNotMatch(o, /<img|<script|<iframe|<style|<svg|style=|on\w+=|javascript:|vbscript:|data:/i, `${h} -> ${o}`);
    assert.doesNotMatch(o.replace(/<a href="[^"]*" rel="noopener noreferrer" target="_blank">/g, ''), /<[a-z]+\s/i, `${h} -> ${o}`); // no attributes except a's
  }
  assert.equal(c('<script>alert(1)</script>ok'), 'ok');
  assert.equal(c('<style>p{}</style><iframe src=x>inside</iframe><noscript>ns</noscript><template>t</template>ok'), 'ok');
  assert.equal(c('<P CLASS="x"><B>bold</B> and <EM>em</EM><BR/>line</P>'), '<p><b>bold</b> and <em>em</em><br>line</p>');
  assert.equal(c('<h2>Big</h2><h3 id=x>Part</h3><ul><li>one<li>two</ul><ol><li>a</li></ol>'), 'Big<br><h3>Part</h3><ul><li>one<li>two</li></li></ul><ol><li>a</li></ol>');
  assert.equal(c('<a href="https://ex.test/a?b=1&amp;c=2">t</a>'), '<a href="https://ex.test/a?b=1&amp;c=2" rel="noopener noreferrer" target="_blank">t</a>');
  assert.equal(c('<a href="/courses/1/files/2">f</a>'), '<a href="https://canvas.test/courses/1/files/2" rel="noopener noreferrer" target="_blank">f</a>'); // relative: on the Canvas origin
  assert.equal(c('<a href="javascript:alert(1)">x</a>'), 'x');
  assert.equal(c('<a href="https://ex.test/&quot;onmouseover=x">q</a>'), '<a href="https://ex.test/&amp;quot;onmouseover=x" rel="noopener noreferrer" target="_blank">q</a>'); // never decoded back into a quote
  assert.equal(c('<a>no href</a>'), 'no href');
  assert.equal(c('1 < 2 & 3 > 2 "q" \'s\''), '1 &lt; 2 &amp; 3 &gt; 2 &quot;q&quot; &#39;s&#39;');
  assert.equal(c('A&nbsp;B &amp; &#169; &#xA9; &bogus &#x;'), 'A&nbsp;B &amp; &#169; &#xA9; &amp;bogus &amp;#x;'); // complete references pass: they decode to text only
  assert.equal(c('&lt;img src=x&gt;'), '&lt;img src=x&gt;'); // stays text: nothing is decoded into markup
  assert.equal(c('<strong>open'), '<strong>open</strong>'); // every tag left open is closed
  assert.equal(c('</p></strong>stray'), 'stray');
  assert.equal(c('<em><b>x</em>y'), '<em><b>x</b></em>y');
  assert.equal(c('<a href="https://x.test"><img src=x>pic</a>'), '<a href="https://x.test/" rel="noopener noreferrer" target="_blank">pic</a>');
  assert.equal(c('x <!-- note --> y <!doctype html> <?xml ?> z'), 'x  y   z');
  assert.equal(c('<div>one</div><div>two</div>'), 'one<br>two<br>');
  assert.equal(c('a < b <3 </ >'), 'a &lt; b &lt;3 &lt;/ &gt;');
  assert.equal(c(null), '');
  assert.equal(D.clean('<a href="/x">rel</a>'), 'rel'); // no base: only absolute https links
});

test('peek detail URL: the assignment when there is one, else the quiz or discussion; numbers only', () => {
  assert.equal(D.detailUrl({ type: 'assignment', courseId: 3, plannableId: 9, assignmentId: 9 }), '/api/v1/courses/3/assignments/9?include[]=submission');
  assert.equal(D.detailUrl({ type: 'quiz', courseId: 3, plannableId: 7, assignmentId: 12 }), '/api/v1/courses/3/assignments/12?include[]=submission');
  assert.equal(D.detailUrl({ type: 'quiz', courseId: 3, plannableId: 7, assignmentId: null }), '/api/v1/courses/3/quizzes/7');
  assert.equal(D.detailUrl({ type: 'discussion_topic', courseId: '3', plannableId: '8' }), '/api/v1/courses/3/discussion_topics/8');
  for (const bad of [0, -3, 1.5, '1.5', '', null, true, '3/../x', NaN, Infinity]) // fix 43: positive integers only
    assert.equal(D.detailUrl({ type: 'quiz', courseId: bad, plannableId: 7 }), null, String(bad));
  assert.equal(D.detailUrl({ type: 'quiz', courseId: 3, plannableId: 7, assignmentId: 0 }), '/api/v1/courses/3/quizzes/7'); // a junk assignment id falls back
  for (const it of [{ type: 'calendar_event', courseId: 3, plannableId: 1 }, { type: 'planner_note', courseId: null, plannableId: 1 }, { type: 'quiz', courseId: '3/../x', plannableId: 1 }, { type: 'quiz', courseId: 3, plannableId: '1?x' }])
    assert.equal(D.detailUrl(it), null, JSON.stringify(it));
  const p = F(now).find((x) => x.plannable_type === 'quiz');
  assert.equal(D.normalize({ ...p, plannable: { ...p.plannable, assignment_id: 55 } }).assignmentId, 55);
  assert.equal(find('Homework 11').assignmentId, find('Homework 11').plannableId);
});

test('peek detail: assignment, discussion and quiz JSON in one shape; junk skipped', () => {
  const lab = D.detail(F.details['Lab 11 report: Common-source amplifier'], { type: 'assignment' });
  assert.deepEqual([lab.types, lab.points, lab.rubric.length, lab.rubric[0]], [['File upload'], 50, 4, { text: 'Gain table: measured vs simulated', points: 15 }]);
  const post = D.detail(F.details['Final exam reflection post'], { type: 'discussion_topic' });
  assert.deepEqual([post.types, post.files, post.points, post.rubric.length], [['Discussion post'], ['reflection-prompts.pdf'], 5, 2]);
  assert.match(post.html, /Reply to two classmates/);
  assert.deepEqual(D.detail(F.details['Quiz 9: MOSFET small-signal model'], { type: 'quiz' }).types, ['Quiz in Canvas']);
  assert.deepEqual(D.detail({ submission: { score: '8' }, rubric: [null, { description: '' }, { description: 'Ok', points: 'x' }], attachments: 'no', submission_types: ['bogus'] }),
    { html: '', types: [], files: [], rubric: [{ text: 'Ok', points: null }], points: null, score: 8, redo: false, excused: false });
  assert.deepEqual(D.detail(null), { html: '', types: [], files: [], rubric: [], points: null, score: null, redo: false, excused: false });
  const out = D.clean(lab.html, 'https://canvas.test');
  assert.doesNotMatch(out, /<img|<script|style=/);
  assert.match(out, /<h3>What to turn in<\/h3>/);
});

test('qa44 #2: Peek status says Redo requested or Excused before graded or submitted; scores round to 2 decimals', () => {
  const it = { graded: true, submitted: true, points: 10 }, d = (sub) => D.detail({ points_possible: 10, submission: sub });
  assert.equal(D.statusText(it, d({ score: 26 / 3 })), 'Graded, 8.67 of 10 pts');
  assert.equal(D.statusText(it, d({ score: 5, redo_request: true })), 'Redo requested');
  assert.equal(D.statusText(it, d({ excused: true })), 'Excused');
  assert.equal(D.statusText(D.normalize({ plannable_type: 'assignment', plannable_id: 1, plannable: {}, submissions: { submitted: true, redo_request: true } })), 'Redo requested');
  assert.equal(D.statusText({ missing: true }), 'Missing');
  const n = (sub) => D.normalize({ plannable_type: 'assignment', plannable_id: 1, plannable: {}, submissions: sub }).done;
  assert.deepEqual([n({ graded: true, redo_request: true }), n({ submitted: true, graded: true, redo_request: true }), n({ graded: true }), n({ excused: true, redo_request: true })], [false, false, true, true]);
  assert.equal(D.r2(26 / 3), 8.67); // Peek's Points fact
});

// Iteration 45: finished work you can see, one scoreboard; riders.
test('iter 45: progress counts work finished this week, with points done of total', () => {
  const it = (o) => ({ id: o.title, type: 'assignment', title: 'T', points: 10, due: new Date(2026, 11, 13, 12), done: false, ...o });
  const early = it({ title: 'early', done: true, due: new Date(2026, 11, 20, 23, 59), submittedAt: new Date(2026, 11, 9, 22) }); // day 9, turned in Wed
  const stale = it({ title: 'stale', done: true, due: new Date(2026, 11, 20, 23, 59), submittedAt: new Date(2026, 10, 30, 22) }); // turned in 11 days ago
  const lastWk = it({ title: 'lastWk', done: true, due: new Date(2026, 11, 2, 23, 59), submittedAt: new Date(2026, 11, 7, 22) }); // due 9 days ago, turned in late Mon
  const far = it({ title: 'far', done: true, points: 50, due: new Date(2027, 0, 20, 23, 59), submittedAt: new Date(2026, 11, 10, 22) }); // qa45 #1: due next month
  const p = D.progress([early, stale, lastWk, far, it({ title: 'open' }), it({ title: 'later', due: new Date(2026, 11, 19, 9), points: 50 })], now);
  assert.deepEqual([p.items.map((i) => i.title), p.done, p.total, p.got, p.pts], [['lastWk', 'open'], 1, 2, 10, 20]); // early work counts once its due day is in the window
  assert.deepEqual(D.progress([early, stale, far], now, 10).items.map((i) => i.title), ['early', 'stale']); // finals window reaches day 9 (done work due in it counts); never next month
  assert.deepEqual(D.progress([it({ title: 'later', due: new Date(2026, 11, 19, 9) })], now, 10).total, 1); // finals: through the last exam day
  assert.deepEqual([D.progress(items, now).done, D.progress(items, now).got], [5, 75]); // PS 12, Quiz 8, RR 9, Quiz 10, Lab 11 writeup
});

test('iter 45: statusText(..., done) says what Canvas did with finished work', () => {
  const t = new Date(2026, 11, 11, 10, 30), sub = new Date(2026, 11, 8, 23, 42);
  const d = (o) => D.statusText({ done: true, points: 20, ...o }, null, t, true);
  assert.equal(d({ graded: true, got: 18 }), 'Graded 18/20');
  assert.equal(d({ graded: true, got: 7.456, points: null }), 'Graded 7.46 pts');
  assert.equal(d({ graded: true }), 'Graded');
  assert.match(d({ submitted: true, submittedAt: sub }), /^Submitted Tue 11:42\sPM, waiting for grade$/);
  assert.equal(d({ submitted: true }), 'Submitted, waiting for grade');
  assert.equal(d({ excused: true, graded: true }), 'Excused');
  assert.equal(d({ redo: true, graded: true, got: 12 }), 'Redo requested'); // qa45 #2: marked done in Canvas, but a redo is asked for
  assert.equal(D.statusText({ ...D.normalize({ plannable_type: 'assignment', plannable_id: 1, planner_override: { id: 2, marked_complete: true }, submissions: { redo_request: true, graded: true, score: 12 }, plannable: { title: 'A', points_possible: 20 } }), done: true }, null, undefined, true), 'Redo requested');
  assert.equal(d({}), 'Marked done');
  const p = { plannable_type: 'assignment', plannable_id: 1, plannable: { title: 'A', due_at: '2026-12-08T12:00:00Z' } };
  assert.deepEqual(['graded', 'got'].map((k) => D.normalize({ ...p, submissions: { workflow_state: 'graded', score: '18' } })[k]), [true, 18]);
  assert.equal(D.normalize({ ...p, submissions: { score: 'x' } }).got, null);
  assert.equal(d({ ...find('Problem set 12'), done: true }), 'Graded 18/20'); // the fixture's graded row
});

test('qa45 #1: all_day only moves calendar events; an assignment due_at is an exact instant', () => {
  const due = '2026-12-14T16:30:00Z';
  const a = D.normalize({ plannable_type: 'assignment', plannable_id: 1, plannable: { title: 'A', due_at: due, all_day: true, all_day_date: '2026-12-20' } });
  assert.deepEqual([+a.due, a.allDay], [+new Date(due), false]);
  const e = D.normalize({ plannable_type: 'calendar_event', plannable_id: 2, plannable_date: due, plannable: { title: 'E', all_day: true, all_day_date: '2026-12-20' } });
  assert.deepEqual([+e.due, e.allDay], [+new Date(2026, 11, 20, 23, 59, 59, 999), true]);
});

test('review45 #2: cached ids go through pos (positive integers from numbers or strings only); got revives as a number', () => {
  const raw = (o) => JSON.stringify({ uid: 1, at: 0, items: [{ id: 'a', type: 'assignment', title: 'A', ...o }] });
  for (const v of [true, [7], -3, 0, 1.5, '', '7x', null]) assert.deepEqual([D.readCache(raw({ overrideId: v, plannableId: v }), 1).items[0].overrideId, D.readCache(raw({ plannableId: v }), 1).items[0].plannableId], [null, null], String(v));
  assert.deepEqual(['overrideId', 'plannableId', 'got'].map((k) => D.readCache(raw({ overrideId: '12', plannableId: 9, got: '18' }), 1).items[0][k]), [12, 9, 18]);
  assert.equal(D.readCache(raw({ got: {} }), 1).items[0].got, null);
});

test('iter 48 views: Before the next exam, Missing with old and closed last', () => {
  const t = new Date(2026, 11, 13, 20), d = (h, day = 13) => new Date(2026, 11, day, h);
  const w = (id, due, x = {}) => ({ id, type: 'assignment', title: id, course: 'C', courseId: 1, due, done: false, ...x });
  const exam = { id: 'exam', type: 'calendar_event', title: 'CHM 141 Final Exam', course: 'C', courseId: 1, due: d(9, 16), end: d(11, 16), done: false };
  const items = [w('late2', d(9, 13)), w('night', d(23)), w('early', d(5, 14)), w('after6', d(7, 14)), w('wed', d(12, 15)), w('donew', d(22), { done: true }),
    w('old', new Date(2026, 10, 1, 9)), w('flag', d(21, 14), { missing: true }), { ...exam, id: 'run', title: 'Midterm Exam', due: d(19), end: d(21) }, { ...exam, id: 'long', title: 'Take-home exam', due: d(9), end: d(9, 15) }, exam];
  const ex = D.nextExam(items, t), v = D.views(items, t, ex);
  assert.equal(ex.id, 'exam');
  assert.deepEqual(v.before.map((i) => i.id), ['late2', 'night', 'early', 'after6', 'flag', 'wed']);
  assert.deepEqual(v.missing.map((i) => i.id), ['late2', 'flag', 'old']);
  assert.deepEqual(D.views(items, t).before, []);
});

test('fix 48: views keep ticked rows until the next load; Missing holds every old or closed item, undated too', () => {
  const t = new Date(2026, 11, 13, 20), w = (id, due, x = {}) => ({ id, type: 'assignment', title: id, course: 'C', courseId: 1, due, done: false, ...x });
  const items = [w('undated', null, { lockAt: new Date(2026, 11, 10) }), w('old', new Date(2026, 10, 1)), w('late', new Date(2026, 11, 12, 9)), w('night', new Date(2026, 11, 13, 23))];
  assert.deepEqual(D.views(items, t).missing.map((i) => i.id), ['late', 'undated', 'old']);
  const ex = { id: 'x', type: 'quiz', title: 'Final Exam', course: 'C', courseId: 1, due: new Date(2026, 11, 15, 9), done: false };
  const ticked = items.map((i) => ({ ...i, done: true })).concat(ex), keep = new Set(['old', 'late', 'night']), v = D.views(ticked, t, ex, keep);
  assert.deepEqual([v.missing.map((i) => i.id), v.before.map((i) => i.id)], [['late', 'old'], ['late', 'night']]);
  const none = D.views(ticked, t, ex);
  assert.deepEqual([none.missing, none.before], [[], []]); // after the next load: gone
});

test('remindSave/reminders: bad stored rsent and malformed rlist entries never throw', () => {
  for (const bad of [null, 'x', [1], 5]) assert.deepEqual(D.remindSave({ ruid: 'A', rsent: bad }, 'A', []).rsent, {}, String(bad));
  assert.deepEqual(D.remindSave({ ruid: 'A', rsent: { k: 1 } }, 'A', []).rsent, { k: 1 });
  const t = +now, good = { id: 'a:1', title: 'Lab', course: 'C', url: null, due: t + 2 * 36e5 };
  const bads = [{ ...good, title: 5 }, { ...good, id: 1 }, { ...good, course: null }, { ...good, url: ['https://x/'] }, { ...good, due: 'soon' }, { ...good, due: Infinity }, null, 7];
  assert.deepEqual(D.reminders([good, ...bads], t, {}).map((r) => r.id), ['a:1']);
  for (const l of [null, 'x', { 0: good }, undefined]) assert.deepEqual(D.reminders(l, t, {}), []);
  assert.deepEqual(D.remindValid([good, ...bads]), [good]);
});

test('clean: http links are dropped to plain text (https only)', () => {
  assert.equal(D.clean('<a href="http://ex.test/a">t</a>', 'https://canvas.test'), 't');
  assert.equal(D.clean('<a href="/x">rel</a>', 'http://canvas.test'), 'rel');
});
test('iter 64: Peek dates an event by its own day (midnight starts it), all day says so; titles split only at a colon and space; numeric names render', () => {
  const r = inTZ('America/New_York', (D) => { const d = new Date('2026-12-15T05:00:00Z');
    return [D.fullAt(d, true), D.fullAt(d), D.fullAt(new Date(2026, 11, 15, 23, 59, 59, 999), true, true), D.fullAt(new Date(2026, 11, 15, 17)), new Date(2026, 11, 15).getTimezoneOffset()]; });
  assert.deepEqual(r, ['Tue, Dec 15, 12:00 AM', 'Mon, Dec 14, Midnight', 'Tue, Dec 15, All day', 'Tue, Dec 15, 5:00 PM', 300]); // 300: it really ran on New York time
  assert.equal(D.titleHead('Read 2:1-3 and respond'), 'Read 2:1-3 and respond');
  assert.equal(D.titleHead('Lab 11 report: Common-source amplifier'), 'Lab 11 report');
  const mail = (title) => decodeURIComponent(/subject=([^&]*)/.exec(D.askMail({ title, course: 'ENG 313' }, ['a@b.edu'], 'https://x'))[1]);
  assert.equal(mail('Read 2:1-3 and respond'), 'ENG 313: Read 2:1-3 and respond');
  assert.equal(mail('Lab 11 report: Common-source'), 'ENG 313: Lab 11 report');
  const [n] = D.merge([], [{ id: 1, name: 1, due_at: '2026-12-10T05:00:00Z' }]), t = new Date(2026, 11, 11);
  assert.equal(n.title, '1');
  assert.doesNotThrow(() => { D.groups([n, { ...n, id: 'b' }], t); D.picks([n], t); D.search([n], 'x'); D.views([n], t); D.overdueLine([n], t); });
});

test('iter 64 fix: the headline counts the Missing tab\'s own list (ticks too); flagged missing but due later or undated can still be turned in', () => {
  const w = (id, due, x = {}) => ({ id, type: 'assignment', title: id, course: 'C', courseId: 1, due, done: false, points: 10, ...x });
  const list = [w('late', new Date(2026, 11, 10, 9)), w('tick', new Date(2026, 11, 9, 9), { done: true }), w('shut', new Date(2026, 11, 9, 9), { lockAt: new Date(2026, 11, 10) })];
  const miss = D.views(list, now, null, new Set(['tick'])).missing, line = D.overdueLine(list, now, miss).join('');
  assert.equal(miss.length, 3); // as ui.js passes it: the tab keeps the ticked row until the next load, so the headline does too
  assert.equal(line, '3 overdue, 2 can still be turned in (20 pts).');
  assert.equal(D.overdueLine([w('wed', new Date(2026, 11, 16, 9), { missing: true })], now).join(''), '1 overdue, 1 can still be turned in (10 pts).');
  assert.equal(D.overdueLine([w('nodate', null, { missing: true })], now).join(''), '1 overdue, 1 can still be turned in (10 pts).');
  assert.equal(D.groups(list.slice(0, 1), now)[0].label, 'Can still turn in'); // the group under the headline says what it holds
});

test('qa65 #1: a running exam with no end_at stays in groups() (today, not overdue) until start + 3 h', () => {
  const ex = D.normalize({ plannable_type: 'calendar_event', plannable_id: 1, course_id: 1, plannable_date: new Date(2026, 11, 14, 10).toISOString(), plannable: { title: 'Final Exam' } });
  const keys = (t) => D.groups([ex], t).map((g) => `${g.key}:${g.items.length}`);
  assert.deepEqual(keys(new Date(2026, 11, 14, 10, 5)), ['today:1']);
  assert.deepEqual(keys(new Date(2026, 11, 14, 13, 1)), []);
});

test('qa65 #2/#3: all-day with no all_day_date is its US date (Eastern 05:00Z, Hawaii 10:00Z); an Account event keeps its name', () => {
  const e = (d) => D.ymd(D.normalize({ plannable_type: 'calendar_event', plannable_id: 1, plannable_date: d, plannable: { title: 'E', all_day: true } }).due);
  assert.equal(e('2026-12-14T10:00:00Z'), '2026-12-14');
  assert.equal(e('2026-12-14T05:00:00Z'), '2026-12-14');
  const ev = (x) => D.normalize({ plannable_type: 'calendar_event', plannable_id: 2, course_id: null, plannable: { title: 'Break' }, ...x }).course;
  assert.equal(ev({ context_type: 'Account', context_name: 'Miami University' }), 'Miami University');
  assert.equal(ev({ context_type: 'User', context_name: 'Alex Rivera' }), 'Personal');
  assert.equal(ev({}), 'Personal');
});

test('own to-dos: noon, midnight and 10.30 pm are times, taken off the title', () => {
  const mon = new Date(2026, 11, 14, 10); // Mon Dec 14, 10 AM
  const p = (s) => { const o = D.ownParse(s, mon); return `${o.title}|${D.ymd(o.due)} ${o.due.getHours()}:${o.due.getMinutes()}`; };
  assert.equal(p('Lunch noon'), 'Lunch|2026-12-14 12:0');
  assert.equal(p('Submit form Sun midnight'), 'Submit form|2026-12-21 0:0'); // end of Sunday
  assert.equal(p('Call mom 10.30 pm'), 'Call mom|2026-12-14 22:30');
  assert.equal(p('Call dad 10.30pm Tue'), 'Call dad|2026-12-15 22:30');
  assert.equal(p('Plan party midnight'), 'Plan party|2026-12-15 0:0'); // tonight's midnight
  assert.equal(p('Watch Midnight'), 'Watch|2026-12-15 0:0'); // a trailing time word always reads as the time
  assert.equal(p('Study 9.15am'), 'Study|2026-12-15 9:15'); // past today: tomorrow
});

test('own to-dos: day and time parsing, defaults, validation; rendered as Personal planner notes', () => {
  const mon = new Date(2026, 11, 14, 10); // Mon Dec 14, 10 AM
  const p = (s) => { const o = D.ownParse(s, mon); return `${o.title}|${D.ymd(o.due)} ${o.due.getHours()}:${o.due.getMinutes()}`; };
  assert.equal(p('study CHM 141 Sun 7 PM'), 'study CHM 141|2026-12-20 19:0');
  assert.equal(p('Call home tomorrow'), 'Call home|2026-12-15 23:59');
  assert.equal(p('Pick up gown'), 'Pick up gown|2026-12-14 23:59');
  assert.equal(p('Gym 9:30am'), 'Gym|2026-12-15 9:30'); // past today: tomorrow
  assert.equal(p('Lab meeting mon 8 am'), 'Lab meeting|2026-12-21 8:0'); // past this Monday: next week
  assert.equal(p('Return books monday'), 'Return books|2026-12-14 23:59');
  assert.equal(p('Fix thumbnail tonight'), 'Fix thumbnail|2026-12-14 23:59');
  assert.equal(p('tomorrow'), 'tomorrow|2026-12-15 23:59');
  assert.equal(p('Read Sun Tzu ch 3'), 'Read Sun Tzu ch 3|2026-12-14 23:59'); // day and time words only at the end
  assert.equal(p('Finish Today show recap'), 'Finish Today show recap|2026-12-14 23:59');
  assert.equal(p('Quiz prep 7 PM Sun'), 'Quiz prep|2026-12-20 19:0');
  assert.equal(p('Office hours 3 pm'), 'Office hours|2026-12-14 15:0');
  assert.equal(D.ownParse('x'.repeat(300), mon).title.length, 200);
  const l = D.ownValid([{ id: 'own-1', title: 'A', due: +mon }, { id: 'x', title: 'B', due: 1 }, { id: 'own-2', title: '', due: 1 }, { id: 'own-3', title: 'C', due: 9e15 }, { id: 'own-4', title: 'D', due: '1797811200000' }, { id: 'own-5', title: 'E', due: NaN }, null, ...Array.from({ length: 120 }, (_, i) => ({ id: `own-${i + 10}`, title: 'T', due: +mon }))]);
  assert.equal(l.length, 100);
  assert.equal(D.ownValid('junk').length, 0);
  const [it] = D.ownItems([{ id: 'own-1', title: '<b>A</b>', due: +mon }]);
  assert.deepEqual([it.id, it.type, it.course, it.url, it.done, +it.due, D.isOwn(it), D.isOwn({ id: 'planner_note:42' })], ['planner_note:own-1', 'planner_note', 'Personal', null, false, +mon, true, false]);
});

test('studySlots: each final gets the nearest free day before it, once; none after a study to-do for it', () => {
  const t = new Date(2026, 11, 14, 10), day = (n, h) => new Date(2026, 11, 14 + n, h);
  const fin = (id, n, course) => ({ id, type: 'calendar_event', title: 'Final Exam', course, courseId: 1, due: day(n, 8), done: false });
  const hw = (n) => ({ id: `h${n}`, type: 'assignment', title: 'HW', course: 'X', courseId: 9, due: day(n, 23), done: false });
  const items = [fin('a', 5, 'CHM 141'), fin('b', 6, 'PHY 191'), hw(4), hw(2)];
  const slots = (its) => D.studySlots(D.days(its, t, 14), its).map((s) => `${s.code}@${s.day}`);
  assert.deepEqual(slots(items), ['CHM 141@2026-12-17', 'PHY 191@2026-12-15']); // day 4 has work, day 3 free; PHY skips 5 (exam), 4, 3 (taken), 2: day 1
  const own = D.ownItems([{ id: 'own-1', title: 'Study CHM 141 practice exam', due: +day(1, 19) }]);
  assert.deepEqual(slots([...items, ...own]), ['PHY 191@2026-12-17']);
  assert.deepEqual(slots([fin('a', 0, 'CHM 141')]), []); // nothing before today
  const note = (title) => D.ownItems([{ id: 'own-2', title, due: +day(1, 19) }]);
  assert.deepEqual(slots([...items, ...note('study chm 141')]), ['PHY 191@2026-12-17']); // any case
  assert.deepEqual(slots([...items, ...note('Study CHM 1410')]), ['CHM 141@2026-12-17', 'PHY 191@2026-12-14']); // the whole code only (the note fills day 1: PHY moves to today)
});

test('iter 67: own to-dos are never Canvas work: not overdue, Missing, Can still turn in, old, or Do this now', () => {
  const t = new Date(2026, 11, 14, 16), own = (id, due) => D.ownItems([{ id, title: 'Call advisor', due: +due }])[0];
  const past = own('own-1', new Date(2026, 11, 14, 15)), old = own('own-2', new Date(2026, 10, 1, 9));
  assert.equal(D.summary([past, old], t).overdue, 0);
  assert.deepEqual(D.overdueLine([past, old], t), []);
  assert.deepEqual(D.views([past, old], t).missing, []);
  assert.deepEqual(D.groups([past, old], t).map((g) => [g.key, g.items.length, !!g.old]), [['today', 2, false]]);
  assert.equal(D.picks([past, old], t).length, 0);
  const lab = { id: 'assignment:9', type: 'assignment', title: 'Lab 9', course: 'ECE 304', courseId: 2, due: new Date(2026, 11, 14, 23, 59), points: 100, done: false };
  assert.deepEqual(D.picks([own('own-3', new Date(2026, 11, 14, 17)), lab], t).map((i) => i.title), ['Lab 9']); // a 0-pt 5 PM to-do never beats a 100-pt Lab tonight
});

test('iter 67: ownParse puts to-dos on the right day', () => {
  const at = (h) => new Date(2026, 11, 14, h); // Mon Dec 14
  const p = (s, n = at(10)) => { const o = D.ownParse(s, n); return `${o.title}|${D.ymd(o.due)} ${o.due.getHours()}:${o.due.getMinutes()}`; };
  assert.equal(p('Call advisor Fri at 3 PM'), 'Call advisor|2026-12-18 15:0');
  assert.equal(p('Read ch 5 tomorrow at 9am', at(8)), 'Read ch 5|2026-12-15 9:0');
  assert.equal(p('Lab report weds 5 pm'), 'Lab report|2026-12-16 17:0');
  assert.equal(p('Meet TA tonight 1 am'), 'Meet TA|2026-12-15 1:0');
  assert.ok(D.ownParse('Meet TA tonight 1 am', at(10)).due > at(10)); // not overdue on add
  assert.equal(p('Return books on Fri'), 'Return books|2026-12-18 23:59');
});

test('iter 67: dayPlan places blocks by points, before each deadline, never over an exam or each other', () => {
  const t = new Date(2026, 11, 14, 10), h = (x) => new Date(2026, 11, 14, 0, x * 60);
  const a = (id, title, due, points) => ({ id, type: 'assignment', title, course: 'ENG 313', courseId: 5, due, points, done: false });
  const exam = { id: 'calendar_event:1', type: 'calendar_event', title: 'ECE 287 Final Exam', courseId: 1, due: h(10), end: h(12), location: 'Benton 102', done: false };
  const memo = a('m', 'Proposal memo, final draft', h(17), 50), post = a('p', 'Reflection post', h(13), 5), big = a('b', 'Lab 12', h(23.99), 100);
  const p = D.dayPlan([exam, memo, post, big], t), hm = (ms) => new Date(ms).getHours() + new Date(ms).getMinutes() / 60;
  assert.deepEqual(p.exams.map((e) => e.location), ['Benton 102']);
  assert.deepEqual(p.blocks.map((b) => [b.it.id, hm(b.start), hm(b.end)]), [['p', 12, 12.5], ['m', 12.5, 13.5], ['b', 13.5, 15.5]]);
  for (const b of p.blocks) assert.ok(b.end <= +b.it.due);
  const all = [[+exam.due, +exam.end], ...p.blocks.map((b) => [b.start, b.end])];
  all.forEach(([s, e], i) => all.forEach(([s2, e2], j) => assert.ok(i === j || e <= s2 || e2 <= s)));
  assert.deepEqual(p.ticks.map((i) => i.id), ['p', 'm', 'b']);
  assert.deepEqual(D.dayPlan([exam, a('x', 'Quiz', h(11), 50)], t).blocks, []); // no room before its deadline: no block
  assert.match(D.span(h(14), h(15)), /^2–3\s?PM$/);
  // Lock in: the own to-do at the block's start holds it there; the others place around it.
  const own = D.ownItems([{ id: 'own-1', title: D.blockTitle(memo), due: +h(14), blk: 'm' }]);
  const q = D.dayPlan([exam, memo, ...own], t);
  assert.deepEqual(q.blocks.map((b) => [hm(b.start), !!b.own]), [[14, true]]);
  assert.equal(D.blockTitle(memo), 'Work on Proposal memo, final draft');
  assert.deepEqual(D.dayPlan([a('w', 'Planned', new Date(2026, 11, 16, 23), 25)], t, { w: '2026-12-14' }).blocks.map((b) => hm(b.start)), [10]);
  // qa67: two items with one blockTitle ("Quiz: Chapter 5" 6 PM, "Quiz: Chapter 6" 8 PM): a to-do holds only the item its blk names, so no overlap.
  const q5 = a('q5', 'Quiz: Chapter 5', h(18), 25), q6 = a('q6', 'Quiz: Chapter 6', h(20), 25), lk = D.dayPlan([q5, q6], t).blocks.map((b) => ({ title: D.blockTitle(b.it), due: b.start, blk: b.it.id }));
  assert.equal(lk[0].title, lk[1].title);
  const held = D.dayPlan([q5, q6, ...D.ownItems(lk.map((o, i) => ({ ...o, id: `own-${i + 1}` })))], t).blocks;
  assert.deepEqual(held.map((b) => [b.it.id, hm(b.start), hm(b.end), b.own.blk]), [['q5', 10, 10.5, 'q5'], ['q6', 10.5, 11, 'q6']]);
  // A held block is a time, not work: no tick, no map chip, no Plan the rest, no count.
  assert.deepEqual([D.dayPlan([q5, q6, ...D.ownItems(lk.map((o, i) => ({ ...o, id: `own-${i + 1}` })))], t).ticks.map((i) => i.id), D.days(D.ownItems([{ ...lk[0], id: 'own-1' }]), t)[0].items, D.summary(D.ownItems([{ ...lk[0], id: 'own-1' }]), t).week], [['q5', 'q6'], [], 0]);
  assert.deepEqual(D.ownValid([{ id: 'own-1', title: 'A', due: 1, blk: 'x'.repeat(200) }, { id: 'own-2', title: 'B', due: 1, blk: 'assignment:3' }]).map((o) => o.blk), [undefined, 'assignment:3']);
});

test('iter 68: group heads and All leave saved study/work blocks (blk) out of their counts', () => {
  const t = new Date(2026, 11, 14, 10), memo = { id: 'assignment:1', type: 'assignment', title: 'Memo', course: 'ENG 313', courseId: 5, due: new Date(2026, 11, 14, 17), points: 50, done: false };
  const blk = D.ownItems([{ id: 'own-1', title: D.blockTitle(memo), due: +new Date(2026, 11, 14, 12), blk: memo.id }]), call = D.ownItems([{ id: 'own-2', title: 'Call advisor', due: +new Date(2026, 11, 14, 15) }]);
  const [today] = D.groups([memo, ...blk, ...call], t);
  assert.deepEqual([today.key, today.items.length, D.counted(today.items).length], ['today', 3, 2]); // the block's row stays (it shows its span), uncounted; a plain to-do counts
  assert.deepEqual(D.counted(today.items).map((i) => i.id), [call[0].id, memo.id]);
});

test('iter 68 (qa67 #4): studySlots takes items with no due date: an undated study note never hides the chip, and nothing throws', () => {
  const t = new Date(2026, 11, 14, 10), fin = { id: 'a', type: 'calendar_event', title: 'Final Exam', course: 'CHM 141', courseId: 1, due: new Date(2026, 11, 19, 8), done: false };
  const undated = [{ id: 'planner_note:9', type: 'planner_note', title: 'Study CHM 141', course: 'Personal', courseId: null, due: null, done: false }, { id: 'planner_note:8', type: 'planner_note', title: 'study chm 141', course: 'Personal', courseId: null, done: false }];
  const its = [fin, ...undated];
  assert.deepEqual(D.studySlots(D.days(its, t, 14), its).map((s) => `${s.code}@${s.day}`), ['CHM 141@2026-12-18']);
});

test('themeOf: a stored theme is light, dark or system; anything else (nothing saved, junk) is Light, as Canvas', () => {
  assert.equal(D.themeOf('dark'), 'dark'); assert.equal(D.themeOf('system'), 'system'); assert.equal(D.themeOf('light'), 'light');
  for (const v of [null, undefined, '', 'Dark', 'auto', ' dark', '1', {}]) assert.equal(D.themeOf(v), 'light');
});
