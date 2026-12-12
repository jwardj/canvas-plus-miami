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
