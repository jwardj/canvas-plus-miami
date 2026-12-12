// Finals week mode: pure logic. node --test (also TZ=America/Los_Angeles node --test)
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');
const F = require('../dev/fixtures.js');

const now = new Date(2026, 11, 12, 20, 0); // Sat Dec 12 2026, 8 PM local
const at = (days, h, m = 0) => new Date(2026, 11, 12 + days, h, m);
const ex = (id, course, days, h, extra = {}) => ({ id, type: 'quiz', title: `Exam ${id}`, course: `C ${course}`, courseId: course, due: at(days, h), done: false, ...extra });
const hw = (id, course, days, h, extra = {}) => ({ id, type: 'assignment', title: `HW ${id}`, course: `C ${course}`, courseId: course, due: at(days, h), points: 10, done: false, ...extra });

test('0 or 1 exam: no finals mode; 2 in 10 days: on; outside 10 days not counted', () => {
  assert.equal(D.finals([], now), null);
  assert.equal(D.finals([ex('a', 1, 3, 9)], now), null);
  assert.ok(D.finals([ex('a', 1, 3, 9), ex('b', 2, 10, 9)], now)); // day 10 counts
  assert.equal(D.finals([ex('a', 1, 3, 9), ex('b', 2, 11, 9)], now), null); // day 11 doesn't
  assert.equal(D.finals([ex('a', 1, 3, 9), ex('b', 2, 4, 9, { done: true })], now), null);
  assert.equal(D.finals([ex('a', 1, 3, 9), ex('b', 2, 0, 9)], now), null); // earlier today, over
  assert.equal(D.finals([ex('a', 1, 3, 9)], now, { examWeek: true }).count, 1); // exam week: one is enough
  assert.equal(D.finals([], now, { examWeek: true }), null);
});

test('work before: same course, open, due from now until the exam starts', () => {
  const items = [ex('a', 1, 3, 9), ex('b', 2, 5, 9),
    hw('ok1', 1, 1, 23), hw('ok2', 1, 3, 8, { points: 25 }), hw('done', 1, 2, 9, { done: true }), hw('other', 2, 1, 9), hw('after', 1, 3, 10), hw('late', 1, -1, 9)];
  const a = D.finals(items, now).days[0].exams[0];
  assert.deepEqual(a.before.map((i) => i.id), ['ok1', 'ok2']);
  assert.equal(a.points, 35);
  // A window running now: work due before it closes; filed under today.
  const run = { id: 'w', type: 'calendar_event', title: 'Take-home exam', courseId: 1, course: 'C 1', due: at(-1, 9), end: at(1, 9), done: false };
  const f = D.finals([run, ex('b', 2, 5, 9), hw('soon', 1, 0, 23), hw('later', 1, 1, 10)], now);
  assert.equal(f.days[0].day, D.ymd(now));
  assert.deepEqual(f.days[0].exams[0].before.map((i) => i.id), ['soon']);
});

test('all-day exam: work due that same day is not before it', () => {
  const day = (n) => { const d = at(n, 0); d.setHours(23, 59, 59, 999); return d; };
  const ad = { ...ex('ad', 1, 3, 0), type: 'calendar_event', allDay: true, due: day(3) };
  const f = D.finals([ad, ex('b', 2, 5, 9), hw('prev', 1, 2, 23), hw('same', 1, 3, 9)], now);
  assert.deepEqual(f.days[0].exams[0].before.map((i) => i.id), ['prev']);
  const today = D.finals([{ ...ad, due: day(0) }, ex('b', 2, 5, 9), hw('tonight', 1, 0, 23)], now);
  assert.deepEqual(today.days[0].exams[0].before, []);
});

test('grouped by local day in date order; planned days for the course through the exam day', () => {
  const items = [ex('b', 2, 4, 18), ex('a', 1, 4, 9), ex('c', 3, 6, 0, { type: 'calendar_event' }), hw('p1', 2, 2, 23), hw('p2', 2, 3, 23), hw('p3', 1, 3, 23)];
  const plans = { p1: D.ymd(at(1, 0)), p2: D.ymd(at(1, 0)), p3: D.ymd(at(2, 0)), x: D.ymd(at(1, 0)) };
  const f = D.finals(items, now, { plans });
  assert.deepEqual(f.days.map((d) => [d.day, d.exams.map((e) => e.exam.id)]), [[D.ymd(at(4, 0)), ['a', 'b']], [D.ymd(at(6, 0)), ['c']]]); // midnight event: its own day
  assert.deepEqual(f.days[0].exams[1].planned, [D.ymd(at(1, 0))]);
  assert.deepEqual(f.days[0].exams[0].planned, [D.ymd(at(2, 0))]);
  // Planned work due after the exam isn't study for it.
  const g = D.finals([ex('a', 1, 4, 9), ex('b', 2, 6, 9), hw('aft', 1, 4, 23)], now, { plans: { aft: D.ymd(at(2, 0)) } });
  assert.deepEqual(g.days[0].exams[0].planned, []);
  // A quiz replaces a calendar event for the same course on the same day.
  const dup = D.finals([ex('q', 1, 4, 9), { ...ex('e', 1, 4, 8), type: 'calendar_event' }, ex('z', 2, 5, 9)], now);
  assert.deepEqual(dup.days.flatMap((d) => d.exams.map((e) => e.exam.id)), ['q', 'z']);
});

test('fixture data turns finals mode on', () => {
  const items = F(now).map((p) => D.normalize(p, F.courses, F.colors));
  const f = D.finals(items, now);
  const names = f.days.flatMap((d) => d.exams.map((e) => D.examName(e.exam)));
  assert.deepEqual(names, ['Take-home midterm exam', 'Midterm 2', 'CHM 141 Final Exam', 'PHY 191 Final Exam', 'Final exam']);
  assert.equal(f.days[0].day, D.ymd(now));
  assert.deepEqual(f.days[1].exams[0].before.map((i) => i.title), ['Quiz 9: MOSFET small-signal model']);
});

test('remindList labels the course as the picker does', () => {
  const r = D.remindList([hw('r', 1, 1, 9)], now, 'https://x.test', () => 'ECE 306 L');
  assert.equal(r[0].course, 'ECE 306 L');
});
