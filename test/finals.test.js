// Finals week mode: pure logic. node --test (also TZ=America/Los_Angeles node --test)
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');
const F = require('../dev/fixtures.js');

const now = new Date(2026, 11, 12, 20, 0); // Sat Dec 12 2026, 8 PM local
const at = (days, h, m = 0) => new Date(2026, 11, 12 + days, h, m);
const ex = (id, course, days, h, extra = {}) => ({ id, type: 'quiz', title: `Exam ${id}`, course: `C ${course}`, courseId: course, due: at(days, h), done: false, ...extra });
const hw = (id, course, days, h, extra = {}) => ({ id, type: 'assignment', title: `HW ${id}`, course: `C ${course}`, courseId: course, due: at(days, h), points: 10, done: false, ...extra });

const fin = (...a) => ex(...a, { title: `Final exam ${a[0]}` });
const ids = (f) => f.row.flatMap((d) => d.exams.map((e) => e.id));

test('0 or 1 final: no finals mode; 2 in 10 days: on; outside 10 days not counted', () => {
  assert.equal(D.finals([], now), null);
  assert.equal(D.finals([fin('a', 1, 3, 9)], now), null);
  assert.ok(D.finals([fin('a', 1, 3, 9), fin('b', 2, 10, 9)], now)); // day 10 counts
  assert.equal(D.finals([fin('a', 1, 3, 9), fin('b', 2, 11, 9)], now), null); // day 11 doesn't
  assert.equal(D.finals([fin('a', 1, 3, 9), { ...fin('b', 2, 4, 9), done: true }], now), null);
  assert.equal(D.finals([fin('a', 1, 3, 9), fin('b', 2, 0, 9)], now), null); // earlier today, over
  assert.equal(D.finals([ex('a', 1, 3, 9)], now, { examWeek: true }).count, 1); // exam week: one is enough
  assert.equal(D.finals([], now, { examWeek: true }), null);
});

test('only titles that say final count toward 2: "Midterm 2" and "Test 2" keep the runway', () => {
  const oct = [{ ...ex('m', 1, 3, 9), title: 'Midterm 2' }, { ...ex('t', 2, 5, 9), title: 'Test 2' }];
  assert.equal(D.finals(oct, now), null);
  const f = D.finals([...oct, fin('a', 3, 4, 9), fin('b', 4, 6, 9)], now); // with 2 finals, midterms show too
  assert.deepEqual(ids(f), ['m', 'a', 't', 'b']);
});

test('row: every day from today to the last exam; ticks for work due that day, done included, never exams or events', () => {
  const items = [fin('a', 1, 3, 9), fin('b', 2, 5, 9), hw('h1', 1, 1, 23), hw('h2', 2, 1, 9, { done: true }), hw('h3', 1, 3, 8),
    { ...hw('ev', 1, 1, 10), type: 'calendar_event', title: 'Office hours' }, hw('late', 1, -1, 9)];
  const f = D.finals(items, now);
  assert.equal(f.row.length, 6);
  assert.equal(f.row[0].day, D.ymd(now));
  assert.deepEqual(f.row.map((d) => d.due.map((i) => i.id)), [[], ['h2', 'h1'], [], ['h3'], [], []]);
  assert.deepEqual(f.row.map((d) => d.exams.map((e) => e.id)), [[], [], [], ['a'], [], ['b']]);
  // A window running now files under today.
  const run = { id: 'w', type: 'calendar_event', title: 'Take-home final exam', courseId: 1, course: 'C 1', due: at(-1, 9), end: at(1, 9), done: false };
  const g = D.finals([run, fin('b', 2, 2, 9)], now);
  assert.deepEqual(g.row[0].exams.map((e) => e.id), ['w']);
  assert.equal(D.examWhen(run, now), 'to Sun 9 AM');
});

test('an event and a quiz for one exam are one: the event time and room, the quiz link', () => {
  // qa39 #1: event 8-10 AM in Benton 102, quiz "Final Exam" due 10 AM the same day.
  const ev = { id: 'e', type: 'calendar_event', title: 'ECE 287 Final Exam', courseId: 1, course: 'ECE 287', due: at(2, 8), end: at(2, 10), location: 'Benton 102', url: '/cal/e', done: false };
  const q = { ...ex('q', 1, 2, 10), title: 'Final Exam', url: '/quiz/q' };
  const f = D.finals([ev, q, fin('z', 2, 5, 9)], now), x = f.row[2].exams[0];
  assert.deepEqual(ids(f), ['e', 'z']);
  assert.equal(f.count, 2);
  assert.equal(x.url, '/quiz/q');
  assert.equal(x.location, 'Benton 102');
  assert.equal(D.examWhen(x, now), D.examWhen({ ...ev }, now)); // 8 AM, from the event
  assert.equal(x.due.getHours(), 8);
  // A quiz on its own says due, never starts.
  assert.match(D.examWhen(q, now), /^due /);
  assert.match(D.examWhen({ ...q, due: at(0, 21) }, now), /^due /);
  assert.equal(D.examWhen({ ...q, due: at(3, 0) }, now), 'due midnight');
  // qa39 #2: event Dec 14 7-9 PM, quiz "Final Exam" due Dec 15 12:30 AM: one exam (same name), on the event's day.
  const late = { ...ev, title: 'Final Exam', due: at(2, 19), end: at(2, 21) }, q2 = { ...q, due: at(3, 0, 30) };
  const g = D.finals([late, q2, fin('z', 2, 5, 9)], now);
  assert.deepEqual(ids(g), ['e', 'z']);
  assert.equal(g.row[2].exams[0].url, '/quiz/q');
  // qa39 #2 again with the course code in the event's name: "ECE 287 Final Exam" 7-9 PM + quiz "Final Exam" 12:30 AM -> one.
  assert.deepEqual(ids(D.finals([{ ...late, title: 'ECE 287 Final Exam' }, q2, fin('z', 2, 5, 9)], now)), ['e', 'z']);
  // Name alone never reaches days away: the quiz a week later stays its own exam with its own link.
  const far = D.finals([late, { ...q, due: at(9, 10) }, fin('z', 2, 5, 9)], now);
  assert.deepEqual(ids(far), ['e', 'z', 'q']);
  assert.equal(far.row[2].exams[0].url, '/cal/e');
  // Two "Final Exam" events a day apart and one quiz: only the nearest event takes its link.
  const e2 = { ...ev, id: 'e2', title: 'Final Exam', due: at(3, 8), end: at(3, 10), url: '/cal/e2' };
  const two = D.finals([{ ...ev, title: 'Final Exam' }, e2, { ...q, due: at(3, 10) }, fin('z', 2, 5, 9)], now);
  assert.deepEqual(ids(two), ['e', 'e2', 'z']);
  assert.deepEqual(two.row.flatMap((d) => d.exams.map((x) => x.url)), ['/cal/e', '/quiz/q', undefined]);
  // Another course's quiz never merges.
  assert.deepEqual(ids(D.finals([ev, { ...q, courseId: 9 }, fin('z', 2, 5, 9)], now)), ['e', 'q', 'z']);
});

test('fixture data turns finals mode on', () => {
  const items = F(now).map((p) => D.normalize(p, F.courses, F.colors));
  const f = D.finals(items, now);
  const names = f.row.flatMap((d) => d.exams.map((e) => D.examName(e)));
  assert.deepEqual(names, ['Take-home midterm exam', 'Midterm 2', 'CHM 141 Final Exam', 'PHY 191 Final Exam', 'Final exam']);
  assert.equal(f.row.length, 11);
  assert.deepEqual(f.row[1].due.map((i) => i.title), ['Quiz 9: MOSFET small-signal model']);
});

test('remindList labels the course as the picker does', () => {
  const r = D.remindList([hw('r', 1, 1, 9)], now, 'https://x.test', () => 'ECE 306 L');
  assert.equal(r[0].course, 'ECE 306 L');
});
