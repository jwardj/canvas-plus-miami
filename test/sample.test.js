// "Preview a busy week": the sample week ships in the extension (src/sample.js) and reaches the UI only through Docket.sampleSource.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const D = require('../src/docket.js');
const S = require('../src/sample.js');

test('sample: a busy week across 6 courses, some graded, instructors and Peek details', async () => {
  const fetch0 = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('the sample week must not touch the network'); };
  try {
    const src = D.sampleSource(S), now = new Date(2026, 11, 7, 9);
    const items = await src.load(now);
    assert.ok(items.length >= 25, `${items.length} items`);
    assert.strictEqual(new Set(items.filter((i) => i.courseId != null).map((i) => i.courseId)).size, 6);
    assert.ok(items.some((i) => i.graded)); // a graded submission, and course grades in 4 courses
    assert.strictEqual(new Set(items.filter((i) => i.grade).map((i) => i.courseId)).size, 4);
    const ppl = src.people();
    assert.ok(ppl.length >= 5 && ppl.every((c) => c.code && Array.isArray(c.people)));
    assert.deepStrictEqual(await src.detail({ title: 'No such item' }), {});
    assert.ok((await src.detail({ title: 'Quiz 9: MOSFET small-signal model' })).description);
  } finally { globalThis.fetch = fetch0; }
});

test('sample: pure data, nothing in it can write or send', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'src', 'sample.js'), 'utf8').replace(/'[^'\n]*'|`[^`]*`/g, "''"); // strings may mention anything
  for (const bad of ['fetch', 'chrome.', 'localStorage', 'sessionStorage', 'document', 'XMLHttpRequest']) assert.ok(!code.includes(bad), bad);
});
