// Plan my week: pure logic. node --test (also TZ=America/Los_Angeles node --test)
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');
const F = require('../dev/fixtures.js');

const now = new Date(2026, 11, 11, 10, 30); // Fri Dec 11 2026, 10:30 local
const items = F(now).map((p) => D.normalize(p, F.courses, F.colors));
const find = (t) => items.find((i) => i.title.startsWith(t));
const day = (n) => D.ymd(new Date(2026, 11, 11 + n));

test('day options run today through the due day; overdue gets a week; capped at 7', () => {
  assert.deepEqual(D.planDays(find('Homework 12'), now), [day(0), day(1), day(2), day(3)]); // due Mon 11:59 PM
  assert.deepEqual(D.planDays(find('Proposal memo'), now), [day(0)]);
  assert.equal(D.planDays(find('Homework 11'), now).length, 7);
  assert.equal(D.planDays(find('Final project report'), now).at(-1), day(6));
  assert.equal(day(0), '2026-12-11');
});

test('only open, dated, non-exam work is plannable', () => {
  assert.ok(D.plannable(find('Homework 12'), now));
  assert.ok(!D.plannable(find('Midterm 2'), now)); // exam quiz
  assert.ok(!D.plannable(find('Reading day'), now)); // event
  assert.ok(!D.plannable(find('Problem set 12'), now)); // done
  assert.ok(!D.plannable(find('Optional: FPGA'), now)); // undated
  assert.ok(!D.plannable(find('Lab 9 prelab'), now)); // closed
});

test('prune drops done, gone, past-day, out-of-range and junk plans', () => {
  const hw = find('Homework 12').id;
  const plans = { [hw]: day(1), [find('Problem set 12').id]: day(0), 'assignment:999': day(0), [find('Lab 11').id]: day(-1),
    [find('Proposal memo').id]: day(2), [find('Quiz 9').id]: 42 };
  assert.deepEqual(D.prunePlans(plans, items, now), { [hw]: day(1), 'assignment:999': day(0) }); // unlisted: kept until its day passes
  assert.deepEqual(D.prunePlans({ 'assignment:999': day(-1), 'assignment:998': 'soon' }, items, now), {});
  assert.deepEqual(D.prunePlans(null, items, now), {});
});

test('planned for today leads, moved out of its date group', () => {
  const demo = find('Final demo').id, gs = D.groups(items, now, { plans: { [demo]: day(0), [find('Lab 11').id]: day(1) } });
  assert.equal(gs[0].key, 'planned');
  assert.equal(gs[0].label, 'Planned for today');
  assert.deepEqual(gs[0].items.map((i) => i.id), [demo]);
  assert.equal(gs.flatMap((g) => g.items).filter((i) => i.id === demo).length, 1);
  assert.equal(D.groups(items, now)[0].key, 'overdue');
});

test('unplanned, per-day load and the overload rule', () => {
  const plans = { [find('Lab 11').id]: day(2), [find('Homework 12').id]: day(2), [find('Final project report').id]: day(2) };
  const un = D.unplanned(items, plans, now).map((i) => i.title);
  assert.ok(un.includes('Homework 11: Joint distributions') && !un.includes('Homework 12: Central limit theorem') && !un.includes('Final project report'));
  assert.ok(!un.some((t) => t.startsWith('Midterm 2')));
  const load = D.planLoad(items, plans, now);
  assert.equal(load.length, 14);
  assert.deepEqual([load[2].items.length, load[2].points], [3, 180]);
  assert.deepEqual(D.overloaded(load), { i: 2, count: 3, points: 180 });
  assert.equal(D.overloaded(D.planLoad(items, { [find('Homework 12').id]: day(1) }, now)), null);
  const four = Object.fromEntries(['Proposal memo', 'Final exam reflection', 'Quiz 9', 'Peer review'].map((t) => [find(t).id, day(0)]));
  assert.deepEqual(D.overloaded(D.planLoad(items, four, now)), { i: 0, count: 4, points: 70 });
});

test('a plan from a stale tab keeps the plans other tabs saved since', () => {
  const lab = find('Lab 11').id, hw = find('Homework 12').id;
  const storedByB = JSON.stringify({ [lab]: day(2) }); // tab B planned Lab 11 after tab A loaded
  assert.deepEqual(D.planSet(storedByB, hw, day(1)), { [lab]: day(2), [hw]: day(1) }); // tab A plans HW: both survive
  assert.deepEqual(D.planSet(JSON.stringify({ [lab]: day(2), [hw]: day(1) }), hw, ''), { [lab]: day(2) }); // "Not planned" removes only that one
  assert.deepEqual(D.planSet(null, hw, day(0)), { [hw]: day(0) });
  for (const junk of ['{oops', '[1,2]', '"x"', 'null']) assert.deepEqual(D.planSet(junk, hw, day(0)), { [hw]: day(0) });
});

test('overdue work planned for today stays in Overdue, and the headline count matches the group', () => {
  const hw11 = find('Homework 11').id, gs = D.groups(items, now, { plans: { [hw11]: day(0), [find('Final demo').id]: day(0) } });
  const overdue = gs.find((g) => g.key === 'overdue');
  assert.ok(overdue.items.some((i) => i.id === hw11));
  assert.ok(!gs.find((g) => g.key === 'planned').items.some((i) => i.id === hw11));
  assert.equal(D.summary(items, now).overdue, overdue.items.length);
  assert.ok(D.planDays(find('Homework 11'), now).includes(day(0))); // so its row can read "Do today"
});

test('very late quizzes keep their planner id: the planner reaches back 28 days, as far as the old fold', async () => {
  globalThis.location = { origin: 'https://canvas.test' };
  const late = new Date(+now - 25 * D.DAY).toISOString();
  const quiz = { plannable_id: 45, plannable_type: 'quiz', course_id: 102, plannable_date: late, submissions: { missing: true }, plannable: { title: 'Quiz 7', due_at: late, points_possible: 10, assignment_id: 700 } };
  const miss = { id: 700, name: 'Quiz 7', due_at: late, points_possible: 10, course_id: 102 };
  let start = null;
  globalThis.fetch = async (u) => {
    if (u.startsWith('/api/v1/planner/items')) start = new URL(u, 'https://canvas.test').searchParams.get('start_date');
    const body = u.startsWith('/api/v1/planner/items') && new Date(start) <= new Date(late) ? [quiz] : u.includes('missing_submissions') ? [miss] : u.includes('/colors') ? {} : [];
    return { ok: true, status: 200, text: async () => JSON.stringify(body), headers: { get: () => null } };
  };
  const first = await D.loadCanvas(now);
  delete globalThis.fetch;
  assert.equal(+new Date(start), +now - 28 * D.DAY);
  assert.deepEqual(first.map((i) => i.id), ['quiz:45']); // both sources list it: one row, the planner's id
  const plans = { 'quiz:45': day(0) }, snap = D.snapshot(first, new Date(+now - D.DAY));
  const next = D.merge([quiz], [miss], {}, {}); // the next load sees the same thing
  assert.deepEqual(D.since(next, snap).new, []);
  assert.deepEqual(D.prunePlans(plans, next, now), plans);
});

test('your courses: exam courses first in Study first order, then by code; what is left in each', () => {
  const its = D.merge(F(now), F.missing(now), D.courseMap(F.rawCourses), F.colors);
  const cs = D.perCourse(its, now, 'B');
  assert.deepEqual(cs.map((c) => c.code), ['ECE 287', 'ECE 345', 'ECE 304', 'ECE 306', 'ECE 306', 'ENG 313']); // lecture and lab: two blocks // 287's final runs 10-12: 1.4 under the B line
  const later = new Date(2026, 11, 11, 13);
  assert.deepEqual(D.perCourse(its, later, 'B').map((c) => c.code), ['ECE 345', 'ECE 304', 'ECE 306', 'ECE 287', 'ECE 306', 'ENG 313']); // the lecture has the take-home exam, the lab doesn't // it ended: back with the rest
  const ece345 = cs[1];
  assert.deepEqual([ece345.score, ece345.grade, ece345.left, ece345.points, ece345.missing, ece345.exam.title], [55, 'F', 2, 60, 1, 'Final exam, Benton 102']);
  assert.equal(cs[3].score, null); // ECE 306 hides totals
  assert.ok(!cs.some((c) => c.code === 'Personal'));
  assert.equal(D.perCourse(its, later, 'A')[0].code, 'ECE 345');
});

test('course grade line is short: score, then the short standing; nothing with no score', () => {
  assert.equal(D.gradeLine(55, 'F', 'B'), '55.0% (F), a B is a long way off');
  assert.equal(D.gradeLine(91.2, 'A-', 'B'), '91.2% (A-), 11.2 above a B');
  assert.equal(D.gradeLine(78.6, 'C+', 'B'), '78.6% (C+), 1.4 short of a B');
  assert.equal(D.gradeLine(89.96, null, 'A'), '89.9%, 0.1 short of an A'); // never rounded up onto the line
  assert.equal(D.gradeLine(null, null, 'B'), '');
});

test('since: work in the old-or-closed fold is never new', () => {
  const late = { ...find('Homework 12'), id: 'assignment:700', due: new Date(+now - 29 * D.DAY) };
  const snap = D.snapshot(items, new Date(+now - D.DAY));
  assert.deepEqual(D.since([...items, late], snap, now).new, []);
  assert.deepEqual(D.since([...items, { ...late, due: new Date(+now + D.DAY) }], snap, now).new.map((i) => i.id), ['assignment:700']);
});
