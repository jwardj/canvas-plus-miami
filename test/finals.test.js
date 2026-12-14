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
  assert.equal(D.examWhen(run, now), 'open to Sun 9 AM');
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

// Iteration 40 riders: wrong data in the iter 39 timeline.
const evt = (id, course, title, days, h, endH, extra = {}) => ({ id, type: 'calendar_event', title, courseId: course, course: `C ${course}`,
  due: at(days, h), end: endH == null ? null : at(days, endH), url: `/cal/${id}`, done: false, ...extra });

test('qa40 #2: an exam that started with no end (or end = start) still runs 3 h and leads', () => {
  const t = new Date(2026, 11, 12, 9, 30), chm = { ...evt('chm', null, 'CHM 141 Final Exam', 2, 8, null), course: 'Personal' };
  for (const end of [null, at(0, 9)]) {
    const x = { ...evt('x', 3, 'ECE 306 Final Exam', 0, 9, null), end };
    const f = D.finals([x, chm], t);
    assert.ok(f, `finals with end ${end}`);
    assert.deepEqual(f.row[0].exams.map((e) => e.id), ['x']);
    assert.equal(D.examsOpen([x, chm], t)[0], x);
    assert.equal(D.examWhen(x, t), 'started 9 AM'); // qa51 #3: never a guessed close
    assert.equal(D.picks([x, chm], t)[0], x);
    assert.equal(D.reason(x, t), 'Exam started 9 AM');
    assert.equal(+D.runsUntil(x.due, x.end), +at(0, 12));
  }
  assert.equal(D.countdown(null), '');
  assert.equal(D.countdown(null, t, at(0, 12), true), '');
  // A real end: "closes", and a quiz past due never reads as running.
  const w = evt('w', 3, 'Take-home midterm exam', -1, 9, null, { end: at(1, 9) });
  assert.equal(D.examWhen(w, t), `open to ${at(1, 9).toLocaleDateString(undefined, { weekday: 'short' })} 9 AM`);
  assert.equal(D.countdown(at(0, 9), t), '');
});

test('qa40 #1 #3 #4: merge keeps both parts, takes a midnight quiz, needs matching names', () => {
  const ev = evt('e', 1, 'ECE 306 Final Exam', 3, 8, 10), z = fin('z', 2, 5, 9);
  const p1 = { ...ex('p1', 1, 3, 9), title: 'Final Exam Part 1' }, p2 = { ...ex('p2', 1, 3, 10), title: 'Final Exam Part 2' };
  assert.deepEqual(ids(D.finals([ev, p1, p2, z], now)), ['e', 'p1', 'p2', 'z']); // both parts show
  const mid = { ...ex('q', 1, 3, 0), title: 'Final Exam', url: '/quiz/q' }, f = D.finals([ev, mid, z], now);
  assert.deepEqual(ids(f), ['e', 'z']); // due 00:00 Dec 15 merges into the Dec 15 8 AM exam
  assert.equal(f.row[3].exams[0].quiz.id, 'q');
  assert.equal(f.row[3].exams[0].url, '/quiz/q');
  const lab = evt('lab', 1, 'Lab Practical Exam', 3, 14, 16), fq = { ...ex('fq', 1, 3, 23), title: 'Final Exam' };
  assert.deepEqual(ids(D.finals([lab, fq, z], now)).sort(), ['fq', 'lab', 'z']); // "Final Exam" stays its own block
});

test('review40 #1: a merged quiz counts on the day its block sits, in the row', () => {
  const ev = evt('e', 1, 'Final Exam', 2, 19, 21), q = { ...ex('q', 1, 3, 0, { title: 'Final Exam' }), due: at(3, 0, 30) };
  const h = hw('h', 1, 4, 9), items = [ev, q, h, fin('z', 2, 5, 9)], f = D.finals(items, now);
  const mon = D.ymd(at(2, 9)), tue = D.ymd(at(3, 9));
  assert.deepEqual(f.row.find((d) => d.day === mon).exams.map((e) => e.quiz?.id), ['q']);
  const r = f.row.find((d) => d.day === tue);
  assert.deepEqual([r.exams.length, r.due.length], [0, 0]); // Tuesday: no block, no tick
});

test('fix40 qa #2: an all-day exam is over at midnight, never "today" the morning after', () => {
  const day = { ...evt('d', 1, 'Final Exam', 0, 9, null), allDay: true, due: new Date(2026, 11, 12, 23, 59, 59, 999) }, sun1 = new Date(2026, 11, 13, 1);
  assert.equal(D.examCountdown(day, new Date(2026, 11, 12, 20)), 'today');
  assert.equal(D.examCountdown(day, sun1), '');
  assert.deepEqual(D.examsOpen([day], sun1), []);
  assert.deepEqual([...D.picks([day], sun1)], []);
});

test('fix40 qa #3: an event and its quiz parts count as one final', () => {
  const ev = evt('e', 1, 'ECE 306 Final Exam', 3, 8, 10);
  const p1 = { ...ex('p1', 1, 3, 9), title: 'Final Exam Part 1' }, p2 = { ...ex('p2', 1, 3, 10), title: 'Final Exam Part 2' };
  assert.equal(D.finals([ev, p1, p2], now), null);
  assert.equal(D.finals([ev, p1], now), null); // merged: one
  assert.deepEqual(ids(D.finals([ev, p1, p2, fin('z', 2, 5, 9)], now)), ['e', 'p1', 'p2', 'z']); // a second final turns it on
});

// Iteration 42: through finals, one group per day.
test('finals mode: one group per day to the last exam, every overdue item the headline counts is a row, counts match', () => {
  const items = F(now).map((p) => D.normalize(p, F.courses, F.colors)), f = D.finals(items, now), g = D.groups(items, now, { row: f.row });
  assert.deepEqual(g.map((x) => x.key), ['overdue', ...f.row.map((r) => r.day), 'later', 'undated']);
  assert.equal(f.row[0].day, '2026-12-12');
  assert.equal(f.row.at(-1).day, '2026-12-22');
  const o = g[0], titles = (l) => l.map((i) => i.title);
  assert.ok(titles(o.items).includes('Proposal memo, final draft') && titles(o.items).includes('Homework 11: Joint distributions')); // no close date: still a row
  assert.ok(o.old.every((i) => D.old(i, now)), titles(o.old).join()); // the fold is only old or closed
  assert.deepEqual(titles(g[1].items.filter((i) => i.type !== 'calendar_event')), ['Final exam reflection post']); // tonight's work sits right under the closing rows
  // Iteration 43: the headline still counts the folded no-close-date work: the full count, then how many close tonight.
  assert.equal(D.summary(items, now).overdue, o.items.length);
  assert.equal(D.overdueLine(items, now).join(''), '4 overdue you can still turn in (100 pts), 1 closes tonight.');
  const sun20 = g.find((x) => x.key === '2026-12-20');
  assert.deepEqual([sun20.items.filter((i) => i.type !== 'calendar_event').length, sun20.day.exams.map((e) => e.title)], [0, ['CHM 141 Final Exam']]);
  // Outside finals mode the groups stay as they were.
  assert.deepEqual(D.groups(items, now).map((x) => x.key), ['overdue', 'today', 'tomorrow', 'week', 'later', 'undated']);
  assert.equal(D.summary(items, now).overdue, 4);
});

test('rider 42: sameExam pairs equal names or "name part N" only', () => {
  const pair = (qt, et) => D.examPairs([evt('e', 1, et, 3, 8, 10), { ...ex('q', 1, 3, 9), title: qt }]).size;
  assert.equal(pair('Exam 1', 'Exam 10'), 0);
  assert.equal(pair('Final', 'Lab Final'), 0);
  assert.equal(pair('Final Exam', 'ECE 306 Final Exam'), 1);
  assert.equal(pair('Final Exam Part 2', 'Final Exam'), 1);
  assert.equal(pair('Final Exam Part two', 'Final Exam'), 0);
});

test('rider 42: the running exam\'s quiz is a row, so the headline count matches the list', () => {
  const t = now, win = evt('w', 3, 'Take-home midterm exam', -1, 9, null, { end: at(1, 9) }), q = { ...ex('q', 3, 1, 9), title: 'Take-home midterm exam', points: 20 };
  assert.equal(D.examQuiz([win, q], win, t), q);
  const rows = D.groups([win, q], t).flatMap((g) => g.items.filter((i) => i.type !== 'calendar_event'));
  assert.deepEqual(rows.map((i) => i.id), ['q']);
  assert.equal(D.summary([win, q], t).week, rows.length);
  assert.equal(D.progress([win, q], t).total, rows.length);
});

test('rider 42: a cached due that is junk or a bare number never revives as Invalid Date or 1969', () => {
  const raw = (due) => JSON.stringify({ uid: 1, at: 0, items: [{ id: 'a', type: 'assignment', title: 'A', due }] });
  for (const due of ['garbage', 12345, 0, true, '', null]) assert.equal(D.readCache(raw(due), 1).items[0].due, null, String(due));
  assert.equal(+D.readCache(raw(at(1, 9).toISOString()), 1).items[0].due, +at(1, 9));
});

test('fix42 A / qa45 #3: with a row, work after the last exam day but within 7 days gets its own day group; later work is Later', () => {
  const items = [fin('a', 1, 1, 9), fin('b', 2, 3, 9), hw('w', 3, 4, 23), hw('th', 3, 5, 23), hw('t', 3, 0, 23), hw('wk', 3, 8, 9)], f = D.finals(items, now);
  assert.equal(f.row.length, 4);
  const g = D.groups(items, now, { row: f.row });
  assert.deepEqual(g.map((x) => x.key), [...f.row.map((r) => r.day), D.ymd(at(4, 9)), D.ymd(at(5, 9)), 'later']); // no empty day groups past the row
  assert.deepEqual([g[4].items.map((i) => i.id), g[4].day.exams, g[5].items.map((i) => i.id)], [['w'], [], ['th']]);
  assert.deepEqual(g.find((x) => x.key === 'later').items.map((i) => i.id), ['wk']);
  assert.deepEqual(g.flatMap((x) => [...x.items, ...(x.day?.exams ?? [])].map((i) => i.id)).sort(), items.map((i) => i.id).sort()); // exams: in their day's heading
});

test('fix42 B: an event and its quiz pair across "(Online)", "Part 1", "Pt 1", "Quiz" and "ECE 306 - "; near names never do', () => {
  const pair = (qt, et = 'ECE 306 Final Exam') => D.examPairs([evt('e', 1, et, 3, 8, 10), { ...ex('q', 1, 3, 9), title: qt }]).size;
  for (const qt of ['Final Exam (Online)', 'Final Exam - Part 1', 'Final Exam (Part 1)', 'Final Exam Pt 1', 'Final Exam Quiz', 'final exam']) assert.equal(pair(qt), 1, qt);
  assert.equal(pair('Final Exam', 'ECE 306 - Final Exam'), 1);
  assert.equal(pair('Exam 1', 'Exam 10'), 0);
  assert.equal(pair('Final', 'Lab Final'), 0);
  assert.equal(pair('Final Exam', 'Lab Practical Exam'), 0);
  assert.equal(D.finals([evt('e', 1, 'ECE 306 Final Exam', 3, 8, 10), { ...ex('q', 1, 3, 9), title: 'Final Exam (Online)' }], now), null, 'one final, not two');
});

test('iter 45: overdue work with no close date is a row in finals mode too', () => {
  const items = [fin('x', 1, 2, 9), fin('y', 2, 4, 9), hw('a', 1, 0, 9), hw('b', 1, 0, 10, { lockAt: at(1, 9) })], f = D.finals(items, now);
  for (const o of [D.groups(items, now, { row: f.row })[0], D.groups(items, now)[0]]) assert.deepEqual([o.key, o.items.map((i) => i.id), o.old], ['overdue', ['b', 'a'], undefined]);
  assert.equal(D.summary(items, now).overdue, 2);
});

// Iteration 43 riders.
test('rider 43: finals headline counts overdue work with no close date, then splits off what closes tonight', () => {
  const items = [fin('a', 1, 2, 9), fin('b', 2, 4, 9), hw('none1', 1, -1, 9), hw('none2', 2, 0, 9), hw('tonight', 1, -1, 9, { lockAt: at(0, 23, 59) }), hw('closed', 1, -2, 9, { lockAt: at(0, 9) })];
  const f = D.finals(items, now), o = D.groups(items, now, { row: f.row })[0];
  assert.deepEqual([o.items.map((i) => i.id), o.old.map((i) => i.id)], [['tonight', 'none1', 'none2'], ['closed']]); // iter 45: rows, not folded
  assert.equal(D.summary(items, now).overdue, 3);
  assert.equal(D.overdueLine(items, now).join(''), '3 overdue you can still turn in (30 pts), 1 closes tonight.');
});

test('rider 43: one course filtered keeps finals mode and the timeline; the row narrows to that course; overdue counts as All', () => {
  const items = [fin('a', 1, 2, 9), fin('b', 2, 4, 9), hw('h1', 1, 1, 23), hw('h2', 2, 1, 9), hw('late', 1, -1, 9)];
  const mine = (i) => i.courseId === 1, all = D.finals(items, now), f = D.finalsIn(all, mine);
  assert.equal(D.finals(items.filter(mine), now), null); // one course alone has one final: the old bug turned finals mode off
  assert.equal(f.row.length, all.row.length);
  assert.deepEqual([f.row.flatMap((d) => d.exams.map((e) => e.id)), f.row.flatMap((d) => d.due.map((i) => i.id))], [['a'], ['h1']]);
  assert.deepEqual(ids(all), ['a', 'b']); // the original is untouched
  assert.equal(D.finalsIn(null, mine), null);
  assert.equal(D.summary(items.filter(mine), now).overdue, 1);
  assert.equal(D.groups(items.filter(mine), now, { row: f.row })[0].items.map((i) => i.id).join(), 'late'); // a row, as the headline counts it
});

test('rider 43: an exam quiz with no event shows once on its finals day, in the heading only, unless it is the running exam\'s quiz', () => {
  const items = [fin('a', 1, 2, 9), fin('b', 2, 4, 9), hw('h', 1, 2, 23)], f = D.finals(items, now);
  const day = (g) => g.find((x) => x.key === D.ymd(at(2, 9)));
  const g = D.groups(items, now, { row: f.row });
  assert.deepEqual([day(g).items.map((i) => i.id), day(g).day.exams.map((e) => e.id)], [['h'], ['a']]);
  assert.equal(g.flatMap((x) => x.items).filter((i) => i.id === 'a' || i.id === 'b').length, 0);
  assert.deepEqual(day(D.groups(items, now, { row: f.row, open: 'a' })).items.map((i) => i.id).sort(), ['a', 'h']);
  assert.ok(D.groups(items, now).flatMap((x) => x.items).some((i) => i.id === 'a')); // no row (search, a picked day): a plain row again
});

test('fix 43: the Overdue group count matches the headline, finals or not; the fold is only old or closed', () => {
  const items = [fin('a', 1, 2, 9), fin('b', 2, 4, 9), hw('none', 1, -1, 9), hw('tonight', 1, -1, 9, { lockAt: at(0, 23, 59) }), hw('closed', 1, -2, 9, { lockAt: at(0, 9) }), hw('ancient', 1, -40, 9)];
  const f = D.finals(items, now);
  for (const o of [D.groups(items, now, { row: f.row })[0], D.groups(items, now)[0]]) assert.deepEqual([o.items.length, o.old.length], [D.summary(items, now).overdue, 2]);
  const fx = F(now).map((p) => D.normalize(p, F.courses, F.colors)), g = D.groups(fx, now, { row: D.finals(fx, now).row })[0];
  assert.equal(g.items.length, D.summary(fx, now).overdue);
});

// Iteration 44 riders.
test('qa44 #1: a merged quiz due the day after its exam sits on the exam day in the row and the list', () => {
  const ev = evt('e', 1, 'Final Exam', 3, 20, 22), q = { ...ex('q', 1, 4, 9), title: 'Final Exam' }, items = [ev, q, fin('z', 2, 5, 9)];
  const f = D.finals(items, now), tue = D.ymd(at(3, 9)), wed = D.ymd(at(4, 9)), day = (g, k) => g.find((x) => x.key === k);
  assert.equal(f.row.find((d) => d.day === tue).exams[0].quiz.id, 'q');
  const g = D.groups(items, now, { row: f.row });
  assert.deepEqual([day(g, tue).items.length, day(g, wed).items.length], [0, 0]); // in Tuesday's heading, never a Wednesday row
  assert.deepEqual(day(D.groups(items, now, { row: f.row, open: 'q' }), tue).items.map((i) => i.id), ['q']); // the running exam's quiz: a row, same day
});

// Iteration 46: the finals board and its riders.
test('board: one card per exam, soonest first, with the course\'s open work due before it; a merged quiz counts once and is never "before it"', () => {
  const ev = { id: 'e', type: 'calendar_event', title: 'Final Exam', courseId: 1, course: 'C 1', due: at(3, 8), end: at(3, 10), done: false };
  const q = { ...ex('q', 1, 3, 10), title: 'Final Exam' }, b = fin('b', 2, 2, 9);
  const items = [ev, q, b, hw('h1', 1, 1, 23), hw('h2', 1, 2, 9, { points: 25 }), hw('after', 1, 4, 9), hw('late', 1, -1, 9), hw('old', 1, -40, 9), hw('done', 1, 1, 9, { done: true }), hw('other', 2, 1, 9)];
  const cards = D.board(D.finals(items, now), items, now);
  assert.deepEqual(cards.map((c) => c.e.id), ['b', 'e']);
  assert.deepEqual(cards[1].before.map((i) => i.id), ['late', 'h1', 'h2']);
  assert.equal(cards[1].pts, 45);
  assert.deepEqual(cards[0].before.map((i) => i.id), ['other']);
  // Ticking one updates the card at once (the UI passes items with the pending tick applied).
  const ticked = items.map((i) => (i.id === 'h1' ? { ...i, done: true } : i));
  assert.deepEqual([D.board(D.finals(ticked, now), ticked, now)[1].before.length, D.board(D.finals(ticked, now), ticked, now)[1].pts], [2, 35]);
  // A running window counts work due before it closes; a personal exam (no course) has nothing before it.
  const run = { id: 'w', type: 'calendar_event', title: 'Take-home final exam', courseId: 3, course: 'C 3', due: at(-1, 9), end: at(1, 9), done: false };
  const pers = { id: 'p', type: 'calendar_event', title: 'CHM 141 Final Exam', courseId: null, course: 'Personal', due: at(2, 8), done: false };
  const c2 = D.board(D.finals([run, pers, hw('x', 3, 0, 23), hw('y', 3, 1, 23)], now), [run, pers, hw('x', 3, 0, 23), hw('y', 3, 1, 23)], now);
  assert.deepEqual(c2.map((c) => [c.e.id, c.before.map((i) => i.id)]), [['w', ['x']], ['p', []]]);
});

test('qa46 #1: a take-home whose same-name quiz is done is over: not open, not on the board, not next, not study first', () => {
  const sun = new Date(2026, 11, 13, 10), d = (day, h) => new Date(2026, 11, day, h);
  const th = { id: 'th', type: 'calendar_event', title: 'Take-home midterm exam', course: 'ECE 306', courseId: 3, due: d(12, 9), end: d(14, 9), url: '/cal/th', done: false };
  const q = { id: 'q', type: 'quiz', title: 'Take-home midterm exam', course: 'ECE 306', courseId: 3, due: d(14, 9), url: '/q', done: true };
  const lab = { id: 'lab', type: 'assignment', title: 'Lab 11 report', course: 'ECE 306', courseId: 3, due: d(13, 13), points: 50, done: false };
  const other = [fin('f1', 1, 3, 9), fin('f2', 2, 4, 9)].map((e) => ({ ...e, due: new Date(+e.due + 14 * 36e5) }));
  const items = [th, q, lab, ...other];
  assert.deepEqual(D.examsOpen(items, sun), []);
  assert.equal(D.picks(items, sun)[0].id, 'lab');
  assert.ok(!D.picks(items, sun).some((i) => i.id === 'th'), 'iter 47: the button never points at a finished take-home');
  assert.ok(!D.studyFirst(items, sun).some((e) => e.id === 'th'));
  const f = D.finals(items, sun);
  assert.ok(!D.board(f, items, sun).some((c) => c.e.id === 'th'));
  assert.deepEqual(D.examsOpen([th, { ...q, done: false }, lab], sun).map((e) => e.id), ['th']); // quiz not done: still open
});

test('qa46 #2: finals-period notices are not exams; "Final Exams Begin" and "End" alone never start finals mode', () => {
  const dec10 = new Date(2026, 11, 10, 12), allDay = (id, title, day) => ({ id, type: 'calendar_event', title, courseId: 1, course: 'C 1', allDay: true, due: new Date(2026, 11, day, 23, 59, 59, 999), done: false });
  const items = [allDay('b', 'Final Exams Begin', 14), allDay('e', 'Final Exams End', 18)];
  assert.equal(D.finals(items, dec10), null);
  for (const t of ['Final Exams Begin', 'Final Exams End', 'Final Exam Period', 'Last Day of Final Exams', 'Midterm deadline to drop', 'Final Exam Info', 'Final Exam Location Change', 'Exam conflicts form', 'Exam 2 regrades due', 'Bring calculator to exam', 'Final exam request form', 'Final Exam Information', 'Information about the Final Exam', 'Info: Final Exam'])
    assert.equal(D.isExam({ type: 'calendar_event', title: t }), false, t);
  for (const t of ['Final Exam', 'Midterm 2', 'ECE 287 Final, Benton 102', 'Final Exam Part 1', 'Exam 1 (no break, 75 min)', 'Take-home midterm exam', 'Exam 2 Form A', 'Final Exam Form 2', 'ECE 287 Final, Location: Benton 102', 'Take-home final exam, deadline Mon 9 AM', 'Final Exam: bring a calculator', 'Final Exam: Ends at 10 AM', 'Exam 2 Form Blue', 'Midterm 2, Form AB', 'End of Semester Exam', 'End-of-Term Final Exam', 'Information Systems Final Exam', 'Period 3 Final Exam'])
    assert.equal(D.isExam({ type: 'quiz', title: t }), true, t);
});

test('qa46 #3: a completed peer review is done: not overdue, no reminder', () => {
  const p = (ws) => D.normalize({ plannable_type: 'assessment_request', plannable_id: 7, course_id: 1, plannable: { title: 'Peer review', todo_date: at(-1, 9).toISOString(), workflow_state: ws }, submissions: false });
  assert.equal(p('completed').done, true);
  assert.equal(p('assigned').done, false);
  assert.equal(D.summary([p('completed')], now).overdue, 0);
  assert.deepEqual(D.remindList([{ ...p('completed'), due: at(1, 9) }], now, 'https://x.test'), []);
});

test('qa48 #1: one part of a two-part exam done keeps the event: its time and room still show, and it leads at 7 AM', () => {
  const ev = { id: 'ev', type: 'calendar_event', title: 'Final Exam', course: 'ECE 287', courseId: 1, due: new Date(2026, 11, 15, 8), end: new Date(2026, 11, 15, 10), location: 'Benton 102', done: false };
  const q = (id, n, h, done) => ({ id, type: 'quiz', title: `Final Exam Part ${n}`, course: 'ECE 287', courseId: 1, due: new Date(2026, 11, 15, h), url: `/q/${id}`, done });
  const items = [ev, q('p1', 1, 9, true), q('p2', 2, 10, false)], sun = new Date(2026, 11, 13, 10);
  const e = D.finals(items, sun, { examWeek: true }).row.flatMap((r) => r.exams)[0];
  assert.deepEqual([D.examWhen(e, sun), e.location], ['8 AM', 'Benton 102']);
  const tue = new Date(2026, 11, 15, 7), lead = D.picks(items, tue)[0]; // iter 51: the one open part stands in for the exam, so Open and Mark done reach it
  assert.deepEqual([lead.id, D.reason(lead, tue)], ['p2', 'Exam due today 10 AM']);
  assert.equal(D.picks([ev, q('p1', 1, 9, true), q('p2', 2, 10, true)], tue)[0], undefined); // every part done: the event is over
});

test('qa48 #2: exam words with notice words after them; "Exam 1 Location TBD" counts toward finals', () => {
  for (const t of ['Exam 1 Location TBD', 'Final Exam on Information Security', 'Final Exam Information Systems', 'Exam 2 End Behavior of Functions', 'Midterm Exam Ends Unit 2', 'Final Exam Period 4'])
    assert.equal(D.isExam({ type: 'quiz', title: t }), true, t);
  for (const t of ['Final Exams Begin', 'Exam Period: Dec 14-18', 'Final Exam Info', 'Location of final exam', 'Exam 1 Ends Dec 5', 'Exam 2 Ends 12/5', 'Exam 2 Period Change', 'Midterm Exam Period 2 Section B', 'Final Exam Begins at 8 AM', 'Exam 3 Location: Pearson 128'])
    assert.equal(D.isExam({ type: 'calendar_event', title: t }), false, t);
  const items = [fin('a', 1, 1, 9), fin('b', 2, 2, 9), ex('c', 3, 3, 9, { title: 'Exam 1 Location TBD' })];
  assert.equal(D.finals(items, now, { examWeek: true }).count, 3);
});

test('iter 49: the 24-hour line lists an exam once, never the event beside its paired open quiz', () => {
  const t = new Date(2026, 11, 14, 15), q = { id: 'q', type: 'quiz', title: 'Final Exam', course: 'CHM 141', courseId: 7, due: new Date(2026, 11, 14, 20), done: false };
  const e = { ...q, id: 'e', type: 'calendar_event', title: 'CHM 141 Final Exam', end: new Date(2026, 11, 14, 22) };
  assert.deepEqual(D.next24([q, e], t).map((i) => i.id), ['q']);
  assert.deepEqual(D.next24([e], t).map((i) => i.id), ['e']); // alone, the event still shows
});

test('iter 50: the 24-hour line runs to the same time tomorrow; overdue work stops at its close, old work never', () => {
  const t = new Date(2026, 11, 14, 1), w = (id, d, h, x = {}) => ({ id, type: 'assignment', title: id, course: 'C', courseId: 1, due: new Date(2026, 11, d, h), done: false, ...x });
  const items = [w('late', 14, 23), w('early', 14, 5), w('edge', 15, 1), w('after', 15, 2), w('due9', 13, 9, { lockAt: new Date(2026, 11, 14, 22) }), w('noclose', 13, 9), w('old', 10, 9, { lockAt: new Date(2026, 11, 13) })];
  assert.deepEqual(D.next24(items, t).map((i) => i.id), ['early', 'due9', 'late', 'edge']);
  assert.equal(+D.stopAt(items[4], t), +new Date(2026, 11, 14, 22));
});

test('iter 49: Done lists every done item (far out and undated too) plus rows ticked or unticked since the load, newest first', () => {
  const w = (id, due, x = {}) => ({ id, type: 'assignment', title: id, course: 'C', courseId: 1, due, done: true, ...x });
  const items = [w('far', at(20, 9)), w('undated', null), w('old', at(-30, 9), { submittedAt: at(-1, 9) }), w('open', at(1, 9), { done: false }), w('untick', at(2, 9), { done: false }),
    { ...w('ev', at(0, 9)), type: 'calendar_event' }];
  assert.deepEqual(D.views(items, now).done.map((i) => i.id), ['far', 'old', 'undated']);
  assert.deepEqual(D.views(items, now, null, new Set(['untick'])).done.map((i) => i.id), ['untick', 'far', 'old', 'undated']); // iter 50: both capped at now, then by due
});

test('iter 49: perCourse counts each course through the last exam day when finals pass n', () => {
  const its = [hw('a', 1, 1, 9, { done: true }), hw('b', 1, 9, 9)];
  assert.deepEqual([D.perCourse(its, now).find((c) => c.id === 1).week.total, D.perCourse(its, now, 'B', 10).find((c) => c.id === 1).week.total], [1, 2]);
});

test('iter 49 fix: an exam event stays on the 24-hour line when its paired quiz is due after the line ends', () => {
  const t = new Date(2026, 11, 14, 7), q = { id: 'q', type: 'quiz', title: 'Final Exam', course: 'CHM 141', courseId: 7, due: new Date(2026, 11, 15, 8), done: false };
  const e = { ...q, id: 'e', type: 'calendar_event', title: 'CHM 141 Final Exam', due: new Date(2026, 11, 14, 19), end: new Date(2026, 11, 14, 21) };
  assert.equal(D.examPairs([q, e]).get(q), e);
  assert.deepEqual(D.next24([q, e], t).map((i) => i.id), ['e']);
});

test('iter 49 fix: a course segment is solid only when its counted work is done and nothing is late or old; nothing counted is empty', () => {
  const c = (done, total, late = 0, old = 0) => ({ week: { done, total }, late, old });
  assert.deepEqual([D.fill(c(1, 1)), D.fill(c(1, 2)), D.fill(c(0, 0)), D.fill(c(1, 1, 0, 1)), D.fill(c(1, 1, 1))], [100, 50, 0, 90, 90]);
  const its = [hw('old', 1, -42, 9), hw('wk', 1, 1, 9, { done: true })], pc = D.perCourse(its, now).find((x) => x.id === 1);
  assert.deepEqual([pc.week.done, pc.week.total, pc.old, D.fill(pc)], [1, 1, 1, 90]);
});

test('iter 51: a running exam ranks by its close among hard closes; one starting within 2 h by its start; its quiz stands in', () => {
  const t = new Date(2026, 11, 13, 14), memo = hw('memo', 5, 1, 17); // Sun 2 PM, memo due 5 PM
  const th = { id: 'th', type: 'calendar_event', title: 'Take-home midterm exam', course: 'C 3', courseId: 3, due: at(0, 9), end: at(2, 9), done: false }; // closes Mon 9 AM
  assert.deepEqual(D.picks([memo, th], t).map((i) => i.id), ['memo', 'th']);
  assert.deepEqual(D.picks([memo, { ...th, end: at(1, 16) }], t).map((i) => i.id), ['th', 'memo']); // closes 4 PM: before the memo
  const soon = { ...th, id: 'soon', title: 'Final Exam', due: at(1, 15), end: at(1, 17) }; // starts in 1 h
  assert.deepEqual(D.picks([soon, memo], t).map((i) => i.id), ['soon', 'memo']);
  assert.deepEqual(D.picks([{ ...soon, due: at(1, 17) }, memo], t).map((i) => i.id), ['memo']); // 3 h out: not yet
  const q = { ...ex('q', 3, 2, 9), title: 'Take-home midterm exam' };
  assert.deepEqual(D.picks([memo, th, q], t).map((i) => i.id), ['memo', 'q']); // the quiz, not the event, and once
});

test('iter 51 (qa51 #2): a running final\'s quiz keeps its row in finals mode when other work leads', () => {
  const t = new Date(2026, 11, 13, 14), th = { id: 'th', type: 'calendar_event', title: 'Take-home final exam', course: 'C 3', courseId: 3, due: at(0, 9), end: at(2, 9), done: false };
  const q = { ...ex('q', 3, 2, 9), title: 'Take-home final exam' }, items = [th, q, hw('memo', 5, 1, 17), fin('f2', 2, 3, 9)], f = D.finals(items, t, { examWeek: true });
  assert.equal(D.picks(items, t)[0].id, 'memo');
  const open = D.examQuiz(items, D.examsOpen(items, t)[0], t)?.id; // as ui.js passes it, whatever leads
  assert.ok(D.groups(items, t, { row: f.row, open }).some((g) => g.items.some((i) => i.id === 'q')));
});

test('iter 51 (qa51 #1): done work counts in the bar under the open rule, so ticking never drops it', () => {
  const t = new Date(2026, 11, 13, 14), late = hw('late', 1, -5, 9); // iter 52: late work ticked within the 7-day window
  assert.deepEqual([D.progress([late], t).done, D.progress([late], t).total], [0, 1]);
  assert.deepEqual([D.progress([{ ...late, done: true }], t).done, D.progress([{ ...late, done: true }], t).total], [1, 1]);
  assert.equal(D.progress([{ ...late, done: true, due: at(-30, 9) }], t).total, 0); // old: in neither
});

test('iter 51 (qa51 #3 #4 #6): Next 24 hours: no guessed close, all-day exams, +24 h window', () => {
  const t = new Date(2026, 11, 13, 18), e = { id: 'e', type: 'calendar_event', title: 'Final Exam', course: 'C 1', courseId: 1, due: at(1, 17), end: null, done: false };
  assert.equal(+D.stopAt(e, t), +e.due); // started 5 PM, no end: stays at its start, not 8 PM
  assert.deepEqual(D.next24([e], t).map((i) => i.id), ['e']);
  assert.equal(D.examWhen(e, t), 'started 5 PM');
  const ad = { ...e, id: 'ad', allDay: true, due: new Date(2026, 11, 13, 23, 59, 59, 999) };
  assert.equal(D.examWhen(ad, t), 'all day');
  assert.deepEqual(D.next24([ad], new Date(2026, 11, 14, 1)), []); // over at midnight
  const dst = new Date(2026, 2, 7, 12), w = { ...hw('w', 1, 0, 0), due: new Date(+dst + D.DAY + 6e4) }; // the night clocks spring forward
  assert.deepEqual(D.next24([w], dst), []);
  assert.deepEqual(D.next24([{ ...w, due: new Date(+dst + D.DAY - 6e4) }], dst).map((i) => i.id), ['w']);
});

test('iter 51 fix: overdue work says it is late; the 28-day fold is never a due time', () => {
  const t = at(0, 12), hour = { ...hw('h', 1, 0, 11), points: 50 }, fold = { ...hour, id: 'f', due: new Date(+t - 27.5 * D.DAY) }; // Sat noon
  assert.equal(D.reason(hour, t), 'Was due 11 AM, no close date');
  assert.match(D.reason(fold, t), /^Was due \S+ \d+ (\S+ [AP]M|midnight), no close date$/); // its own due day, never "Due tonight midnight"
  assert.equal(D.reason({ ...hour, lockAt: at(0, 23, 59) }, t), 'Late window closes tonight 11:59 PM');
  assert.equal(D.reason({ ...hour, due: at(0, 23, 59), lockAt: at(0, 23, 59) }, t), 'Closes tonight 11:59 PM, no late turn-in'); // not yet due
});

test('iter 51 (qa51 #5): ordinary work keeps its whole title; only exams are cut at the colon', () => {
  assert.equal(D.dropCode('ENG 313: Read Ch. 4, 5, and 6: answer questions'), 'Read Ch. 4, 5, and 6: answer questions');
  assert.equal(D.examName({ title: 'ECE 306: Midterm 2: Amplifiers' }), 'Midterm 2');
});

test('iter 50 (qa50 #1): open late work Canvas still takes counts in the bar, so a course with it is never solid', () => {
  const t = new Date(2026, 11, 13, 21), its = [hw('old', 1, -8, 23, { due: new Date(2026, 11, 4, 23, 59) }), hw('wk', 1, 1, 9, { done: true, submittedAt: new Date(2026, 11, 11, 9) })];
  const pc = D.perCourse(its, t).find((c) => c.id === 1);
  assert.deepEqual([pc.week.done, pc.week.total, pc.late, D.fill(pc)], [1, 2, 1, 50]);
  const p = D.progress(its, t);
  assert.equal(p.total - p.done, D.summary(its, t).overdue + D.summary(its, t).week); // same rule as the headline's overdue count
});

test('iter 50 (qa50 #2): finals run through a running take-home\'s close, so "last exam" reads its day', () => {
  const t = new Date(2026, 11, 13, 15), th = { id: 'th', type: 'calendar_event', title: 'Take-home final exam', course: 'C 1', courseId: 1, due: at(0, 9), end: new Date(2026, 11, 16, 9), done: false };
  const f = D.finals([th, { ...fin('b', 2, 1, 18), title: 'ECE 287 Final' }], t, { examWeek: true });
  assert.equal(f.row.at(-1).day, '2026-12-16');
});

test('iter 50 (review50 #1): a saved course with no bar segment (~Personal) loads as All', () => {
  assert.equal(D.courseFilter('~Personal', ['101', '~Personal']), '');
  assert.equal(D.courseFilter('101', ['101', '~Personal']), '101');
});

test('iter 50 (qa50 #3): Done is newest first: handed in, else due capped at today', () => {
  const t = new Date(2026, 11, 13, 21), w = (id, due, x = {}) => ({ id, type: 'assignment', title: id, course: 'C', courseId: 1, due, done: true, ...x });
  const items = [w('jan', new Date(2027, 0, 12, 23, 59)), w('tonight', new Date(2026, 11, 14, 23, 59), { submittedAt: new Date(2026, 11, 13, 20) })];
  assert.deepEqual(D.views(items, t).done.map((i) => i.id), ['tonight', 'jan']);
});

test('iter 52: picks rank work not yet due by its due (not its lock); overdue work with no lock is never soon', () => {
  const t = at(1, 12), lab = hw('lab', 1, 1, 14, { lockAt: at(4, 14) }), proj = hw('proj', 2, 7, 12, { points: 100 }); // lab due in 2 h, locks in 3 days
  assert.deepEqual(D.picks([proj, lab], t).map((i) => i.id), ['lab', 'proj']);
  const old = hw('old', 1, 0, 0, { due: new Date(+t - 27.5 * D.DAY) }), essay = hw('essay', 2, 2, 8); // essay due in 20 h
  assert.deepEqual(D.picks([old, essay], t).map((i) => i.id), ['essay', 'old']);
});

test('iter 52: the reason says the due and the late window apart; "no late turn-in" only when lock = due', () => {
  const t = at(1, 14), memo = hw('memo', 1, 1, 17, { lockAt: at(1, 23, 59) }), wd = (d) => d.toLocaleDateString(undefined, { weekday: 'short' });
  assert.equal(D.reason(memo, t), 'Due tonight 5 PM, late until 11:59 PM');
  assert.equal(D.reason({ ...memo, lockAt: memo.due }, t), 'Closes tonight 5 PM, no late turn-in');
  assert.equal(D.reason({ ...ex('q', 1, 2, 10), lockAt: at(2, 11) }, t), `Exam due ${wd(at(2, 10))} 10 AM`);
});

test('iter 52: picks expose the exam stand-in; a take-home starting in 2 h reads by its start and is one stop in Next 24 hours', () => {
  const t = at(1, 13), e = { id: 'e', type: 'calendar_event', title: 'Take-home final exam', course: 'C 3', courseId: 3, due: at(1, 15), end: at(3, 9), done: false };
  const q = { ...ex('q', 3, 3, 9), title: 'Take-home final exam' }, ps = D.picks([e, q], t);
  assert.deepEqual([ps[0].id, ps.exam.get(q)], ['q', e]);
  assert.equal(D.reason(ps[0], t, ps.exam.get(ps[0])), 'Exam starts 3 PM');
  assert.deepEqual(D.next24([e, q], t).map((i) => i.id), ['e']); // ui.js drops it too, as the card already says it
});

test('iter 52: progress counts done work only if due or handed in within 7 days', () => {
  const t = at(1, 12), d = (id, n, x = {}) => hw(id, 1, n, 9, { done: true, ...x });
  const p = D.progress([d('a', -10), d('b', -15), d('c', -20), hw('soon', 1, 3, 9), hw('late', 1, -1, 9)], t);
  assert.deepEqual([p.done, p.total], [0, 2]);
  assert.deepEqual([D.progress([d('in', -10, { submittedAt: at(-2, 9) })], t).done], [1]); // late work handed in this week still counts
});

test('iter 52: days() carries each day\'s exam blocks (a running take-home on day 0); exams are never chips', () => {
  const t = at(1, 12), th = { id: 'th', type: 'calendar_event', title: 'Take-home midterm exam', course: 'C 3', courseId: 3, due: at(0, 9), end: at(2, 9), done: false };
  const ds = D.days([th, { ...ex('m', 1, 5, 18), title: 'Midterm 2' }, hw('l', 1, 5, 23)], t);
  assert.deepEqual([ds[0].exams.map((e) => e.id), ds[4].exams.map((e) => e.id), ds[4].items.map((i) => i.id)], [['th'], ['m'], ['l']]);
});

test('iter 52 fix: late work ticked this session stays in progress (the planner override sets no submittedAt)', () => {
  const t = at(1, 12), late = hw('late', 1, -10, 9), tick = { ...late, done: true };
  assert.deepEqual([D.progress([late], t).total, D.progress([tick], t).total, D.progress([tick], t, 7, new Set(['late'])).done], [1, 0, 1]);
  assert.deepEqual(D.perCourse([tick], t, 'B', 7, new Set(['late']))[0].week, D.progress([tick], t, 7, new Set(['late']))); // ui.js passes keep + saving ids
});

test('iter 52 fix: a map day stands for its work, its exams and their quizzes (a take-home running since yesterday keeps its quiz on day 0)', () => {
  const t = at(1, 12), th = { id: 'th', type: 'calendar_event', title: 'Take-home midterm exam', course: 'C 3', courseId: 3, due: at(0, 9), end: at(2, 9), done: false };
  const q = { ...ex('q', 3, 2, 9), title: 'Take-home midterm exam' }, ds = D.days([th, q, hw('w', 1, 1, 23), hw('x', 1, 2, 9)], t);
  assert.deepEqual([...D.dayIds(ds[0])].sort(), ['q', 'th', 'w']);
  assert.deepEqual([...D.dayIds(ds[1])], ['x']); // the quiz's own due day doesn't count it twice
});
