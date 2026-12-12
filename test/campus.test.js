// node --test   (campus events: Miami's public calendars)
const test = require('node:test');
const assert = require('node:assert');
const C = require('../src/campus.js');
const F = require('../dev/fixtures.js');

const now = new Date(2026, 11, 11, 10, 30); // Fri Dec 11 2026, 10:30 local
const from = new Date(2026, 11, 11), to = new Date(2026, 11, 26);

test('ics: unfolds lines, unescapes, reads UTC and all-day dates, drops "sign in" places', () => {
  const ics = [
    'BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'ORGANIZER;CN="Chess Club: Oxford":mailto:x@y', 'CATEGORIES;X-CG-CATEGORY=event_type:Meeting',
    'CATEGORIES;X-CG-CATEGORY=event_tags:Free,Food provided', 'DTSTART:20261211T230000Z', 'DTEND:20261211T220000Z', 'UID:a1',
    'SUMMARY;ENCODING=QUOTED-PRINTABLE:Blitz\\, then pizza', '  night', 'LOCATION: Sign in to download the location', 'URL:https://example.edu/e/1', 'END:VEVENT',
    'BEGIN:VEVENT', 'DTSTART;VALUE=DATE:20261214', 'DTEND;VALUE=DATE:20261215', 'UID:a2', 'SUMMARY:Reading day', 'URL:javascript:alert(1)', 'END:VEVENT',
    'BEGIN:VEVENT', 'DTSTART:20260911T230000Z', 'UID:old', 'SUMMARY:Long gone', 'END:VEVENT',
    'END:VCALENDAR'].join('\r\n');
  const [a, b, ...rest] = C.fromIcs(ics, from, to);
  assert.equal(rest.length, 0, 'events outside the window are dropped');
  assert.equal(a.title, 'Blitz, then pizza night');
  assert.equal(a.org, 'Chess Club: Oxford');
  assert.equal(a.start, '2026-12-11T23:00:00.000Z');
  assert.equal(a.end, null, 'an end before the start is ignored');
  assert.equal(a.place, '');
  assert.deepEqual(a.tags, ['Free', 'Food provided']);
  assert.equal(b.allDay, true);
  assert.equal(new Date(b.start).getDate(), 14);
  assert.equal(new Date(b.end).getDate(), 14, 'DTEND is exclusive for all-day events');
  assert.equal(b.url, null, 'only https links survive');
});

test('fixtures: staff-only and invitation-only events never show; addresses trimmed', () => {
  const f = F.campus(now);
  const evs = [...C.fromLocalist(f.localist), ...C.fromIcs(f.ics, from, to)];
  const titles = C.list(evs, now, 7).map((e) => e.title);
  assert.ok(!titles.some((t) => /Benefits Q&A|Officer Retreat/.test(t)));
  assert.ok(titles.includes('Pizza and Board Games Night'));
  const broom = C.list(evs, now, 7).find((e) => e.title === 'Intramural Broomball');
  assert.equal(broom.place, 'Goggin Ice Center');
  assert.deepEqual(broom.kinds, ['sports']);
  assert.ok(C.list(evs, now, 7).find((e) => e.title === 'Pizza and Board Games Night').kinds.includes('food'));
});

test('list: window, over events, repeats, and duplicates across calendars', () => {
  const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).toISOString();
  const evs = [
    { id: 1, title: 'Morning talk', start: at(11, 8), end: at(11, 9) }, // already over at 10:30
    { id: 2, title: 'Lab open hours', start: at(11, 10), end: at(11, 12) }, // happening now
    { id: 3, title: 'Art wall', start: at(12, 0), end: null }, // 12:00 AM start = all-day listing
    { id: 4, title: 'Art wall', start: at(13, 0), end: null },
    { id: 5, title: 'Concert', start: at(12, 19), end: at(12, 21), src: 'mu' },
    { id: 6, title: 'Concert', start: at(12, 19), end: at(12, 21), src: 'mc', org: 'Music Club' }, // same event, other calendar
    { id: 7, title: 'GBM', start: at(14, 18), org: 'Robotics' },
    { id: 8, title: 'GBM', start: at(16, 18), org: 'Robotics' }, // weekly meeting: shown on each day
    { id: 9, title: 'Food drive', start: at(1, 9), end: at(20, 17) }, // started last week: left out
    { id: 10, title: 'Next week', start: at(18, 9) }, // day 7: outside a 7-day window
    { id: 11, title: 'Faculty and Staff: Lunch', start: at(12, 12) },
  ];
  const out = C.list(evs, now, 7);
  assert.deepEqual(out.map((e) => e.id), [2, 3, 5, 7, 8]);
  assert.equal(out.find((e) => e.id === 3).allDay, true);
  assert.equal(out.find((e) => e.id === 3).more, 1);
});

test('load: one calendar failing still returns the other', async () => {
  const f = F.campus(now);
  const fetchFn = async (u) => (u.startsWith(C.LOCALIST)
    ? { ok: true, json: async () => f.localist }
    : { ok: false, status: 503 });
  const r = await C.load(fetchFn, now);
  assert.equal(r.partial, 'Miami Central');
  assert.ok(r.events.length > 0 && r.events.every((e) => e.src === 'mu'));
  await assert.rejects(C.load(async () => ({ ok: false, status: 500 }), now));
});
