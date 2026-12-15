const test = require('node:test'), assert = require('node:assert');
const D = require('../src/docket.js');
test('feedback: a mailto to the tester inbox, subject and body encoded, version in the subject', () => {
  const m = D.feedbackMail('0.2.75');
  assert.match(m, /^mailto:mrwardjo@gmail\.com\?subject=[^&\s]+&body=[^&\s]+$/);
  assert.equal(decodeURIComponent(m.split('subject=')[1].split('&')[0]), 'Canvas+ for Miami feedback (0.2.75)');
  assert.ok(D.feedbackMail().includes('(dev)'));
});
