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

test('groups come out in order and skip done unless asked', () => {
  const keys = D.groups(items, now).map((g) => g.key);
  assert.deepEqual(keys, ['overdue', 'today', 'tomorrow', 'd2', 'd3', 'd4', 'd5', 'd6', 'later', 'undated']);
  assert.equal(D.groups(items, now, { showDone: true }).at(-1).key, 'done');
  const overdue = D.groups(items, now)[0].items.map((i) => i.title);
  assert.deepEqual(overdue, ['Homework 11: Joint distributions', 'Lab 10 prelab: UART receiver']);
});

test('summary counts the next 7 days and overdue', () => {
  assert.deepEqual(D.summary(items, now), { overdue: 2, week: 8, points: 210 });
});

test('runway buckets open work by day', () => {
  const ds = D.days(items, now, 14);
  assert.equal(ds.length, 14);
  assert.equal(ds[0].items.length, 2); // memo + reflection today
  assert.equal(ds[9].items[0].title, 'Final project report');
});

test('next up is the oldest open item', () => {
  assert.equal(D.nextUp(items).title, 'Homework 11: Joint distributions');
});

test('helpers', () => {
  assert.equal(D.nextLink('<https://x/api?page=2>; rel="next", <https://x/api?page=5>; rel="last"'), 'https://x/api?page=2');
  assert.equal(D.nextLink('<https://x/api?page=5>; rel="last"'), null);
  assert.equal(D.shortCode('ECE 306 A FS26'), 'ECE 306');
  assert.equal(D.shortCode('Senior Design'), 'Senior Design');
});

test('events and announcements are never overdue; all-day events are due at end of day', () => {
  const now = new Date(2026, 11, 12, 12); // Dec 12 noon local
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
  const all = D.groups(its, now, { showDone: true }).flatMap((g) => g.items.map((i) => i.title));
  assert.ok(!all.includes('Ann') && !all.includes('Lecture 9am'));
  assert.equal(D.nextUp(its, now), null); // events are never next up
});
