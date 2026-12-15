// node --test   (from the repo root)
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');

const P = D.PALETTE;

test('courseColors: close greens and blues give way to the palette, in course id order', () => {
  // ids out of order on purpose, and sorted as numbers (9 < 10 < 104 < 200), not as text
  const canvas = { 200: '#008400', 10: '#0B874B', 104: '#0076B8', 9: '#254284' };
  assert.deepEqual(D.courseColors([200, 10, 104, 9], canvas), { 9: P[0], 10: P[1], 104: P[2], 200: P[3] });
});

test('courseColors: a distinct set keeps Canvas colours', () => {
  const canvas = { 1: '#c41230', 2: '#2F6FD0', 3: '#2E8540', 4: '#9A7B00' };
  assert.deepEqual(D.courseColors([1, 2, 3, 4], canvas), canvas);
});

test('courseColors: one missing or invalid colour turns on the palette; it cycles past 8', () => {
  assert.deepEqual(D.courseColors([1, 2], { 1: '#c41230', 2: null }), { 1: P[0], 2: P[1] });
  assert.deepEqual(D.courseColors([1, 2], { 1: '#c41230', 2: ['#2F6FD0'] }), { 1: P[0], 2: P[1] }); // not a string: no crash
  assert.deepEqual(D.courseColors([1, 2], { 1: '#c41230', 2: 'red;x:y' }), { 1: P[0], 2: P[1] });
  const ids = Array.from({ length: 10 }, (_, i) => i + 1);
  assert.equal(D.courseColors(ids, Object.fromEntries(ids.map((i) => [i, null])))[10], P[1]);
});

test('courseColors: a pick from the palette wins; anything else is ignored', () => {
  const canvas = { 1: '#c41230', 2: '#2F6FD0' };
  assert.deepEqual(D.courseColors([1, 2], canvas, { 2: P[4] }), { 1: '#c41230', 2: P[4] });
  assert.deepEqual(D.courseColors([1, 2], {}, { 1: P[0] }), { 1: P[0], 2: P[1] }); // a pick leaves the pool: no twin
  assert.deepEqual(D.courseColors([1, 2], canvas, { 1: '#123456', 2: 'url(x)' }), canvas);
});

test('palette: every colour >= 3:1 on #fff and on the dark bg, and >= 0.08 apart in OKLab', () => {
  const lin = (h) => [1, 3, 5].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const lum = (h) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const lab = (h) => { const [r, g, b] = lin(h);
    const [l, m, s] = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]].map(([p, q, w]) => Math.cbrt(p * r + q * g + w * b));
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
  assert.equal(P.length, 8);
  for (const h of P) { assert.ok(ratio(h, '#ffffff') >= 3, `${h} on white`); assert.ok(ratio(h, '#1c1a17') >= 3, `${h} on dark`); }
  let min = Infinity;
  P.forEach((a, i) => P.slice(i + 1).forEach((b) => { const x = lab(a), y = lab(b); min = Math.min(min, Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])); }));
  assert.ok(min >= 0.08, `min OKLab distance ${min}`);
});

test('courseColors: a course with nothing listed keeps others on Canvas colours and takes a free palette colour', () => {
  const canvas = { 1: '#c41230', 2: '#2F6FD0' };
  assert.deepEqual(D.courseColors([1, 2, 3], canvas), { 1: '#c41230', 2: '#2F6FD0', 3: P[1] }); // P[0] is course 2's Canvas blue: skipped
});
