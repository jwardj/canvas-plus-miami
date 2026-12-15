// First-run tour: its stops (docket.js TOUR) and which one shows when some areas aren't on screen.
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');

test('tour: stops in order, plain copy', () => {
  assert.deepStrictEqual(D.TOUR.map(([[s]]) => s), ['.brk', '.now', '.map', '#dk-view', '#dk-view .row', '.grades:has(.sw)', '.acad', '.campus', '[data-act="settings"]']);
  for (const [, t] of D.TOUR.flat()) assert.ok(/^[^!.]+\.$/.test(t) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t), t); // one plain sentence each
  assert.ok(D.TOUR.flat().some(([s, t]) => s === '.campus' && /For you/.test(t))); // the campus stop names For you
});

test('tour: skips stops not on screen, both ways, and counts only those shown', () => {
  const off = new Set(['.brk', '.now', '.grades:has(.sw)', '.grades']), has = (q) => !off.has(q);
  assert.deepStrictEqual(D.tourStep(has, 0), { i: 0, k: 1, n: 7 });
  assert.deepStrictEqual(D.tourStep(has, 1), { i: 2, k: 2, n: 7 }); // Next from the headline skips Do this now
  assert.deepStrictEqual(D.tourStep(has, 5, -1), { i: 4, k: 4, n: 7 }); // Back over Grades
  assert.strictEqual(D.tourStep(has, D.TOUR.length), null); // past the last: the tour ends
  assert.strictEqual(D.tourStep(() => false, 0), null);
});
