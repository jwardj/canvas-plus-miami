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
    { id: 3, title: 'Art wall', start: at(12, 0), end: null, allDay: true }, // a 12:00 AM start: fromIcs's add() marks it all day
    { id: 4, title: 'Art wall', start: at(13, 0), end: null, allDay: true },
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

test('toIcs: timed event, escaping, UTC times, and a round trip through fromIcs', () => {
  const stamp = new Date(Date.UTC(2026, 11, 11, 15, 0, 0));
  const e = { id: 'mc:x1', title: 'Talk, then Q&A; bring\nfriends', start: new Date(Date.UTC(2026, 11, 11, 23)), end: new Date(Date.UTC(2026, 11, 12, 0, 30)),
    allDay: false, place: 'Armstrong 1066', org: 'Physics Club', url: 'https://example.edu/e/1' };
  const ics = C.toIcs(e, stamp);
  assert.ok(ics.endsWith('\r\n') && !/[^\r]\n/.test(ics), 'CRLF only');
  const lines = ics.split('\r\n');
  for (const l of ['BEGIN:VCALENDAR', 'VERSION:2.0', 'UID:mc:x1@docket', 'DTSTAMP:20261211T150000Z', 'DTSTART:20261211T230000Z',
    'DTEND:20261212T003000Z', 'SUMMARY:Talk\\, then Q&A\\; bring\\nfriends', 'LOCATION:Armstrong 1066', 'DESCRIPTION:Hosted by Physics Club',
    'URL:https://example.edu/e/1', 'END:VCALENDAR']) assert.ok(lines.includes(l), l);
  assert.ok(lines.some((l) => l.startsWith('PRODID:')));
  const [back] = C.fromIcs(ics, from, to);
  assert.equal(back.title, 'Talk, then Q&A; bring friends');
  assert.equal(back.start, e.start.toISOString());
});

test('toIcs: all-day ends are exclusive; no end means an hour', () => {
  const day = (d) => ({ id: 'mu:1', title: 'Reading day', start: new Date(2026, 11, 14), end: d, allDay: true, place: '', org: '', url: null });
  assert.match(C.toIcs(day(null), now), /DTSTART;VALUE=DATE:20261214\r\nDTEND;VALUE=DATE:20261215\r\n/);
  assert.match(C.toIcs(day(new Date(2026, 11, 15, 23, 59)), now), /DTEND;VALUE=DATE:20261216\r\n/, 'two days');
  assert.match(C.toIcs(day(new Date(2026, 11, 16)), now), /DTEND;VALUE=DATE:20261216\r\n/, 'an end at midnight is already exclusive');
  const ics = C.toIcs({ id: 'mu:2', title: 'Open mic', start: new Date(Date.UTC(2026, 11, 11, 23)), end: null, allDay: false }, now);
  assert.match(ics, /DTEND:20261212T000000Z/);
  assert.ok(!/LOCATION|DESCRIPTION|URL:/.test(ics), 'empty fields left out');
});

test('toIcs: long lines fold at 75 octets without splitting characters, and unfold back', () => {
  const title = 'Café é ü '.repeat(15) + '日本語のイベント'.repeat(5);
  const ics = C.toIcs({ id: 'mu:3', title, start: new Date(Date.UTC(2026, 11, 11, 23)), allDay: false }, now);
  for (const l of ics.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.ok(!ics.includes('�'));
  const unfolded = ics.replace(/\r\n /g, '');
  assert.ok(unfolded.includes(`SUMMARY:${title}`));
  assert.equal(C.fromIcs(ics, from, to)[0].title, title.trim());
});

test('toIcs: injected line breaks stay inside one property; icsName is a safe file name', () => {
  const e = { id: 'mu:1', title: 'a\rb', start: new Date(Date.UTC(2026, 11, 11, 23)), end: null, allDay: false, place: '', org: '', url: 'https://x.edu/a\r\nX-INJ:1' };
  const lines = C.toIcs(e, new Date(0)).split('\r\n');
  assert.ok(lines.includes('SUMMARY:a\\nb') && !lines.some((l) => l.startsWith('X-INJ')));
  assert.ok(!/\r(?!\n)/.test(C.toIcs(e, new Date(0))));
  assert.equal(C.icsName('???'), 'event.ics');
  assert.equal(C.icsName('   '), 'event.ics');
  assert.equal(C.icsName('../a/b:c'), 'a-b-c.ics');
  assert.equal(C.icsName('x\u202ey\u0000z'), 'x-y-z.ics');
  assert.equal(C.icsName('a'.repeat(59) + '\u{1F389}b'), 'a'.repeat(59) + '\u{1F389}.ics');
});

test('toIcs: an all-day event on the DST change keeps its local date', () => {
  const start = new Date(2026, 10, 1), ics = C.toIcs({ id: 'x', title: 'Fall back', start, end: null, allDay: true }, new Date(0));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261101\r\n') && ics.includes('DTEND;VALUE=DATE:20261102\r\n'));
});

test('list: Localist 12:00 AM events keep their time; Miami Central midnight listings stay all-day', () => {
  const at = (d, h) => new Date(2026, 11, d, h).toISOString();
  const ics = (uid, s, e) => ['BEGIN:VEVENT', `DTSTART:${s}`, ...(e ? [`DTEND:${e}`] : []), `UID:${uid}`, `SUMMARY:${uid}`, 'END:VEVENT'];
  const mc = C.fromIcs(['BEGIN:VCALENDAR', ...ics('1', '20261213T000000'), ...ics('2', '20261214T000000', '20261215T000000'), 'END:VCALENDAR'].join('\r\n'), from, to);
  const evs = [{ id: 'mu:1', title: 'Late Night Skate', start: at(12, 0), end: at(12, 2), allDay: false, src: 'mu' }, ...mc];
  const out = C.list(evs, now, 7), get = (id) => out.find((e) => e.id === id);
  assert.equal(get('mu:1').allDay, false);
  assert.match(C.toIcs(get('mu:1'), now), /DTSTART:\d{8}T\d{6}Z\r\nDTEND:\d{8}T\d{6}Z\r\n/);
  assert.equal(get('mc:1').allDay, true);
  assert.equal(get('mc:2').allDay, true);
});

test('fromCache: tampered session cache is ignored or cleaned', () => {
  for (const bad of [undefined, null, {}, 'x', 5]) assert.equal(C.fromCache(bad), null);
  const out = C.fromCache([
    { id: 1, title: 'Ok', start: '2026-12-12T18:00:00Z', url: 'javascript:alert(1)', tags: 5 },
    { id: 2, title: 'Data', start: '2026-12-12T18:00:00Z', url: 'data:text/html,x' },
    { id: 3, title: 'Good', start: '2026-12-12T18:00:00Z', url: 'https://events.miamioh.edu/e/1', tags: ['Food', 7] },
    { id: 4, title: {}, start: '2026-12-12T18:00:00Z' },
    { id: 5, title: 'No start', start: 123 },
    null,
  ]);
  assert.deepEqual(out.map((e) => [e.id, e.url]), [[1, null], [2, null], [3, 'https://events.miamioh.edu/e/1']]);
  assert.deepEqual(out[2].tags, ['Food', '7']);
  assert.doesNotThrow(() => C.list(out, now, 7));
  assert.equal(C.https('javascript:alert(1)'), null);
});

test('icsDate: floating times are Oxford (Eastern) time in any laptop zone, across DST; UTC and all-day unchanged', () => {
  assert.equal(C.icsDate('20261211T180000').date.toISOString(), '2026-12-11T23:00:00.000Z', 'EST');
  assert.equal(C.icsDate('20260715T180000').date.toISOString(), '2026-07-15T22:00:00.000Z', 'EDT');
  assert.equal(C.icsDate('20261211T230000Z').date.toISOString(), '2026-12-11T23:00:00.000Z');
  assert.equal(+C.icsDate('20261214').date, +new Date(2026, 11, 14), 'all-day stays a local-midnight date');
});

test('fromLocalist: all-day instances keep their Oxford calendar day in any laptop zone; timed ones keep their offset', () => {
  const json = { events: [{ event: { title: 'Reading day', status: 'live', localist_url: 'https://events.miamioh.edu/e/1', event_instances: [
    { event_instance: { id: 1, start: '2026-12-12T00:00:00-05:00', end: '2026-12-12T23:59:00-05:00', all_day: true } },
    { event_instance: { id: 2, start: '2026-12-12T19:00:00-05:00', end: null, all_day: false } }] } }] };
  const [day, timed] = C.fromLocalist(json);
  assert.equal(timed.start, '2026-12-12T19:00:00-05:00');
  const e = C.list([day], now, 7)[0];
  assert.equal(e.start.getDate(), 12);
  assert.equal(new Date(day.end).getDate(), 12);
  assert.match(C.toIcs(e, now), /DTSTART;VALUE=DATE:20261212\r\nDTEND;VALUE=DATE:20261213\r\n/);
  const [bare] = C.fromLocalist({ events: [{ event: { title: 'Reading day', status: 'live', event_instances: [{ event_instance: { id: 3, start: '2026-12-12', all_day: true } }] } }] });
  assert.equal(new Date(bare.start).getDate(), 12, 'a date-only start is a local date, not UTC midnight');
});

test('saved events: bad storage ignored, old ones pruned, copies merge under the feed and keep their kinds', () => {
  for (const raw of [null, '', '{', '{"a":1}', '"x"']) assert.deepEqual(C.fromSaved(raw, now), []);
  const saved = C.fromSaved(JSON.stringify([
    { id: 'mu:1', title: 'Jazz', start: '2026-12-12T00:30:00.000Z', end: null, url: 'javascript:alert(1)', kinds: ['arts', 'bogus'], org: 5 },
    { id: 'mc:2', title: 'Gone tomorrow', start: '2026-12-11T15:00:00Z', end: '2026-12-12T02:00:00Z' }, // still today
    { id: 'mc:3', title: 'Yesterday', start: '2026-12-10T15:00:00Z' },
    { id: 'mc:4', title: 'Bad date', start: 'soon' }, { id: 7, title: 'No id', start: '2026-12-12T00:00:00Z' }, null,
  ]), now);
  assert.deepEqual(saved.map((e) => e.id), ['mu:1', 'mc:2']);
  assert.equal(saved[0].url, null);
  assert.equal(saved[0].org, '');
  assert.deepEqual(saved[0].kinds, ['arts']);
  const feed = [{ id: 'mc:2', title: 'Feed version', start: '2026-12-11T20:00:00Z', end: null, tags: [], src: 'mc' }];
  const merged = C.withSaved(feed, saved);
  assert.deepEqual(merged.map((e) => e.title), ['Feed version', 'Jazz'], 'feed wins; a dropped event still shows');
  const jazz = C.list(merged, now, 7).find((e) => e.id === 'mu:1');
  assert.deepEqual(jazz.kinds, ['arts']);
  assert.deepEqual(C.fromSaved(JSON.stringify([C.savedCopy(jazz)]), now)[0], { ...saved[0] }, 'a copy round-trips');
});

test('saved all-day repeat stays saved on its later days (each day has its own id)', () => {
  const day = (d) => ({ id: `mu:${d}`, title: 'Art show', org: 'Gallery', start: new Date(2026, 11, d).toISOString(), end: null, allDay: true, tags: [], src: 'mu' });
  const feed = [day(11), day(12), day(13)];
  const [fold] = C.list(feed, now, 7);
  assert.equal(fold.more, 2);
  const stored = JSON.stringify([C.savedCopy(fold)]);
  const next = new Date(2026, 11, 12, 9); // the next morning: the Dec 11 copy must survive pruning
  const sev = C.fromSaved(stored, next);
  assert.equal(sev.length, 1);
  const shown = C.list(C.withSaved(feed.slice(1), sev), next, 7);
  assert.deepEqual(shown.map((e) => e.id), ['mu:12']);
  assert.ok(sev.some((s) => s.key === C.savedKey(shown[0])), 'today\'s row of the repeat reads as saved');
  assert.deepEqual(C.fromSaved(stored, new Date(2026, 11, 14, 9)), [], 'gone after its last day');
});

test('photo: only https on Localist\'s image server, /huge/ swapped for /big/', () => {
  const ok = 'https://localist-images.azureedge.net/photos/123/huge/abc.jpg';
  assert.equal(C.photo(ok), 'https://localist-images.azureedge.net/photos/123/big/abc.jpg');
  assert.equal(C.photo('https://localist-images.azureedge.net/photos/1/big/x.png?v=2'), 'https://localist-images.azureedge.net/photos/1/big/x.png?v=2');
  for (const bad of ['http://localist-images.azureedge.net/photos/1/huge/x.jpg', 'https://evil.example/photos/1/huge/x.jpg',
    'https://localist-images.azureedge.net.evil.example/x.jpg', 'https://localist-images.azureedge.net:8443/x.jpg', 'https://localist-images.azureedge.net@evil.example/x.jpg',
    'javascript:alert(1)', 'data:image/svg+xml,<svg/>', '//localist-images.azureedge.net/x.jpg', '', null, undefined, 5, {}]) assert.equal(C.photo(bad), null, String(bad));
  // userinfo is dropped, never passed into the attribute
  assert.equal(C.photo('https://u:p@localist-images.azureedge.net/a/huge/b.jpg'), 'https://localist-images.azureedge.net/a/big/b.jpg');
  // parsing keeps a good photo, drops a bad one; the session cache re-checks it
  const ev = (photo_url) => ({ event: { id: 1, title: 'T', status: 'live', photo_url, event_instances: [{ event_instance: { id: 2, start: now.toISOString() } }] } });
  assert.equal(C.fromLocalist({ events: [ev(ok)] })[0].photo, 'https://localist-images.azureedge.net/photos/123/big/abc.jpg');
  assert.equal(C.fromLocalist({ events: [ev('https://evil.example/huge/x.jpg')] })[0].photo, null);
  assert.equal(C.fromLocalist({ events: [ev(undefined)] })[0].photo, null);
  assert.equal(C.fromCache([{ title: 'T', start: now.toISOString(), photo: 'https://evil.example/x.jpg"><script>' }])[0].photo, null);
});

test('thumb: square_300 only from Localist\'s image server; match: title, club or place; standouts: photo, food first, then soonest', () => {
  assert.equal(C.thumb('https://localist-images.azureedge.net/photos/123/huge/abc.jpg'), 'https://localist-images.azureedge.net/photos/123/square_300/abc.jpg');
  assert.equal(C.thumb('https://localist-images.azureedge.net/photos/1/big/x.png?v=2'), 'https://localist-images.azureedge.net/photos/1/square_300/x.png?v=2');
  assert.equal(C.thumb('https://localist-images.azureedge.net/photos/big/123/huge/x.jpg'), 'https://localist-images.azureedge.net/photos/big/123/square_300/x.jpg'); // only the size segment
  for (const bad of ['https://evil.example/photos/1/huge/x.jpg', 'http://localist-images.azureedge.net/photos/1/big/x.jpg', 'photo-1.svg', 'javascript:alert(1)', '', null]) assert.equal(C.thumb(bad), null, String(bad));
  const e = { title: 'Winter Jazz Concert', org: 'Jazz Club', place: 'Hall Auditorium' };
  for (const q of ['', '  ', 'jazz', 'JAZZ CLUB', 'auditorium', ' winter ']) assert.ok(C.match(e, q), q);
  for (const q of ['chess', 'jazz hall']) assert.ok(!C.match(e, q), q);
  assert.ok(C.match({ title: 'T' }, 't'), 'missing org and place');
  const at = (h) => new Date(2026, 11, 12, h);
  const evs = [{ id: 'a', start: at(9), photo: 'p', kinds: [] }, { id: 'b', start: at(10), photo: null, kinds: ['food'] }, { id: 'c', start: at(11), photo: 'q', kinds: ['food'] },
    { id: 'd', start: at(12), photo: 'r', kinds: [] }, { id: 'e', start: at(13), photo: 's', kinds: [] }];
  assert.deepEqual(C.standouts(evs).map((x) => x.id), ['c', 'a', 'd']);
  assert.deepEqual(C.standouts(evs, 3, new Set(['q'])).map((x) => x.id), ['a', 'd', 'e']);
});

test('examWeek: Miami\'s full-term final exam week on today, from the calendar page; missing data never counts', () => {
  const terms = C.acad(F.acadPage()), at = (d) => new Date(`${d}T12:00`);
  assert.deepEqual(['2026-12-06', '2026-12-07', '2026-12-11', '2026-12-12', '2027-05-14'].map((d) => C.examWeek(terms, at(d))), [false, true, true, false, true]);
  assert.equal(C.examWeek(terms, at('2027-03-15')), false); // T's exam week is a part of term, not Miami's
  assert.equal(C.examWeek(null, at('2026-12-08')), false);
});

// Break mode (Dec 2026 on the fixture page: fall finals end Fri Dec 11, Winter Term Sat Jan 2 to Fri Jan 22, Spring from Mon Jan 25).
test('brk: on break between fall finals and the next first class, with the next terms and their counts', () => {
  const terms = C.acad(F.acadPage()), at = (d) => new Date(`${d}T12:00`);
  assert.deepEqual(C.brk(terms, at('2026-12-14')), { head: "Fall semester's done. Enjoy the break.",
    next: ['Winter Term starts Sat, Jan 2 (19 days)', 'Spring semester starts Mon, Jan 25 (42 days)'], till: '2027-01-25', terms: ['Winter 2027', 'Spring 2027'] });
  assert.equal(C.brk(terms, at('2026-12-12')).next[0], 'Winter Term starts Sat, Jan 2 (21 days)'); // the day after the last final
  assert.equal(C.brk(terms, at('2027-01-24')).next[0], 'Spring semester starts Mon, Jan 25 (tomorrow)');
  assert.deepEqual(C.brk(terms, at('2027-01-02')).next, ['Spring semester starts Mon, Jan 25 (23 days)']); // Winter Term without a winter course is still break
});

test('brk: not on break in term, in finals week, on the boundary days, while Canvas finals remain, or without the calendar', () => {
  const terms = C.acad(F.acadPage()), at = (d) => new Date(`${d}T12:00`);
  for (const d of ['2026-10-01', '2026-12-07', '2026-12-09', '2026-12-11', '2027-01-25', '2027-03-01']) assert.equal(C.brk(terms, at(d)), null, d); // Dec 11: last final; Jan 25: first class
  assert.equal(C.brk(terms, at('2026-12-14'), [], true), null); // the student's own finals are still on Canvas
  for (const t of [null, undefined, [], C.acad('<p>moved</p>')]) assert.equal(C.brk(t, at('2026-12-14')), null);
  assert.equal(C.brk(terms, at('2027-05-20')), null); // no next term on the page yet
});

test('brk: a student with next-term courses gets that term only; a winter course makes Winter Term count', () => {
  const terms = C.acad(F.acadPage()), at = (d) => new Date(`${d}T12:00`), spring = ['2027-01-25T05:00:00Z', '2027-05-15T03:59:00Z'], winter = ['2027-01-02T05:00:00Z', '2027-01-23T04:59:00Z'];
  assert.deepEqual(C.brk(terms, at('2026-12-14'), [spring]).next, ['Spring semester starts Mon, Jan 25 (42 days)']);
  assert.deepEqual(C.brk(terms, at('2026-12-14'), [winter, spring]).next, ['Winter Term starts Sat, Jan 2 (19 days)']);
  assert.equal(C.brk(terms, at('2027-01-02'), [winter]), null); // first day of the student's Winter Term
  assert.equal(C.brk(terms, at('2027-01-23'), [winter]).head, "Winter Term's done. Rest up before spring.");
  assert.equal(C.brk(terms, at('2027-01-23')).head, "Fall semester's done. Enjoy the break."); // no winter course: fall was the last term
});

test('brk (qa77): August keeps spring as the ended term; no counting term ahead is null; an unknown end never ends; dates from course data', () => {
  const t = (kind, y, from, to, keys = []) => ({ id: `${kind} ${y}`, kind, keys, parts: [{ code: '', span: 'Full term', begin: [from, null], ...(to ? { exams: [to, null] } : {}) }] });
  const both = [t('Spring', 2027, '2027-01-25', '2027-05-14'), t('Summer', 2027, '2027-05-24', '2027-08-06'), t('Fall', 2027, '2027-08-23', '2027-12-10')];
  assert.deepEqual(C.brk(both, new Date(2027, 7, 10, 12)), { head: "Spring semester's done. Enjoy the summer.", next: ['Fall semester starts Mon, Aug 23 (13 days)'], till: '2027-08-23', terms: ['Fall 2027'] });
  const one = both.slice(0, 2); // only the 2026-2027 page: no Fall ahead
  for (const d of [new Date(2027, 4, 20, 12), new Date(2027, 4, 25, 12), new Date(2027, 6, 31, 12)]) assert.equal(C.brk(one, d), null, String(d));
  const noEnd = [t('Fall', 2026, '2026-08-24', null), t('Spring', 2027, '2027-01-25', '2027-05-14')];
  assert.equal(C.brk(noEnd, new Date(2026, 7, 26, 12)), null); // not done the day after its first class
  assert.equal(C.brk(noEnd, new Date(2026, 11, 14, 12)), null); // no end known: never done
  noEnd[0].keys.push({ d: ['2026-12-04', null], text: 'Classes end', at: '' });
  assert.equal(C.brk(noEnd, new Date(2026, 11, 14, 12)).head, "Fall semester's done. Enjoy the break."); // the key dates' "Classes end"
  assert.equal(C.brk(noEnd, new Date(2026, 11, 2, 12)), null);
  const ds = C.acadDays(C.acad(F.acadPage()), new Set(['']), new Date(2026, 11, 14, 12)); // labels name the term unless the text does ("full-term" doesn't)
  assert.equal(ds.find((e) => e.d === '2027-01-04').label, 'Winter 2027: last day to add or drop a full-term class online');
  assert.equal(ds.find((e) => /Spring Semester invoice/.test(e.text)).label, 'Spring Semester invoice due');
});

test('brk: the line follows the term that ended (fall, spring, winter, summer)', () => {
  const t = (kind, y, from, to) => ({ id: `${kind} ${y}`, kind, keys: [], parts: [{ code: '', span: 'Full term', begin: [from, null], exams: [to, null] }] });
  const terms = [t('Spring', 2027, '2027-01-25', '2027-05-14'), t('Summer', 2027, '2027-05-24', '2027-08-06'), t('Fall', 2027, '2027-08-23', '2027-12-10')];
  assert.deepEqual(C.brk(terms, new Date(2027, 4, 18, 12)), { head: "Spring semester's done. Enjoy the summer.", next: ['Summer term starts Mon, May 24 (6 days)', 'Fall semester starts Mon, Aug 23 (97 days)'], till: '2027-08-23', terms: ['Summer 2027', 'Fall 2027'] });
  assert.equal(C.brk(terms, new Date(2027, 6, 1, 12)).head, "Spring semester's done. Enjoy the summer."); // summer term without a summer course
  assert.equal(C.brk(terms, new Date(2027, 7, 10, 12), [['2027-05-24T04:00:00Z', '2027-08-07T03:59:00Z']]).head, "Summer term's done. Enjoy the time off before fall.");
});

test('https/fromSaved/fromCache: a non-string url (planted array) is dropped, not passed through', () => {
  assert.equal(C.https(['https://a.example/']), null);
  assert.equal(C.https({ toString: () => 'https://a.example/' }), null);
  const ev = { id: '1', title: 'T', start: new Date(Date.now() + 864e5).toISOString(), url: ['https://a.example/'], photo: ['x'] };
  const saved = C.fromSaved(JSON.stringify([ev]), new Date());
  assert.equal(saved.length, 1); assert.equal(saved[0].url, null);
  const cached = C.fromCache([ev]);
  assert.equal(cached[0].url, null); assert.equal(cached[0].photo, null);
  assert.doesNotThrow(() => C.list(C.withSaved(cached, saved), new Date(), 7).forEach((e) => C.toIcs(e))); // what render() does
});

// Club finder: a synthetic Miami Central directory page (club_signup?view=all markup, made-up groups and people).
const li = (id, { name = 'Demo Club', src = '/upload/miamioh/2026/demo.png', type = '\n Registered Student Organization - Oxford\n \n - Academic\n ', mission } = {}) => `<li class="list-group-item">
  <input type="checkbox" id="cb_club_${id}" value="${id}"><img class="media-object media-object--bordered" width="80px" height="80px" alt="x" src="${src}" onError="this.src='/images/listing-default.png'">
  <h2 class="media-heading header-cg--h4"><a href="https://miamicentral.miamioh.edu/student_community?a=1&club_id=${id}">\n  ${name}\n</a></h2>
  <p class="h5 media-heading grey-element">${type}</p>
  ${mission === undefined ? '' : `<p style="display:none" class="noOutlineOnFocus" tabindex="0" id="club_${id}" onclick="x()"> <strong>Mission</strong><br> ${mission} </p>`}
  Contact: <a title="Send a Message to Pat Example" href="#">Pat Example</a></li>`;
const page = `<html><img class="media-object" src="/upload/miamioh/MiamiCentralLogo.png"><ul>${[
  li(101, { name: 'Demo Robotics Team', mission: 'We build <em>robots</em>\n   and   compete.', type: '\n Affiliated Student Organization - Oxford\n \n - Career/Professional, Engineering and Technology Career Cluster\n ' }),
  li(102, { name: 'Default Logo Society', src: '/images/listing-default.png', type: '\n Club Sport - Oxford\n ' }),
  li(103, { name: 'Tom &amp; Jerry&#39;s &lt;Fan&gt; Club<script>alert(1)</script>', src: '//evil.example/upload/x.png', mission: 'Fun &amp; games &#x3C;b&#x3E;bold&lt;/b&gt;<script>steal()</script> &bogus; &#0;' }),
  li(104, { name: 'Bad Src A', src: 'javascript:alert(1)', type: '\n Fraternity &amp; Sorority Organization - Oxford\n - Interfraternity Council\n' }),
  li(105, { name: 'Bad Src B', src: 'https://evil.example/upload/x.png', type: '\n Student Media - Oxford\n' }),
  li(106, { name: 'Bad Src C', src: '/upload/../images/x.png', type: '\n Residence Hall Community\n - Health and Wellness\n' }),
  li('abc', { name: 'No Id' }), li(107, { name: '  ' }),
  li(101, { name: 'Featured Copy Of 101' }), // the real page repeats featured groups: first copy wins
].join('')}</ul></html>`;

test('clubs: parses each li; logos only from /upload/ on Miami Central; header logo ignored; bad ids and names skipped', () => {
  const cs = C.clubs(page);
  assert.deepEqual(cs.map((c) => c.id), ['101', '102', '103', '104', '105', '106']);
  const [a, b] = cs;
  assert.deepEqual(a, { id: '101', name: 'Demo Robotics Team', type: 'Affiliated Student Organization - Oxford', cats: ['Career/Professional', 'Engineering and Technology Career Cluster'],
    kinds: ['Career'], logo: 'https://miamicentral.miamioh.edu/upload/miamioh/2026/demo.png', mission: 'We build robots and compete.' });
  assert.ok(!JSON.stringify(cs).includes('Pat Example')); // the contact (a student officer) is never kept
  assert.equal(b.logo, null); // the default "No image provided" picture
  assert.equal(b.mission, ''); assert.deepEqual(b.cats, []); assert.equal(b.type, 'Club Sport - Oxford');
  assert.deepEqual(cs.slice(2).map((c) => c.logo), [null, null, null, null]); // protocol-relative, javascript:, another host, ../ out of /upload/
  assert.equal(cs[5].type, 'Residence Hall Community'); assert.deepEqual(cs[5].cats, ['Health and Wellness']);
});

test('clubs: names and missions come back as plain text (entities decoded, tags and scripts dropped); ui.js escapes them', () => {
  const c = C.clubs(page)[2];
  assert.equal(c.name, "Tom & Jerry's <Fan> Club");
  assert.equal(c.mission, 'Fun & games <b>bold</b> &bogus;');
  assert.ok(!/alert|steal/.test(c.name + c.mission));
  assert.equal(C.clubs(li(1, { name: 'x'.repeat(500), mission: 'y'.repeat(5000) }))[0].name.length, 120);
});

test('clubs: chips from real types and categories; stored lists re-checked', () => {
  const cs = C.clubs(page);
  assert.deepEqual(cs.map((c) => c.kinds), [['Career'], ['Sports'], ['Academic'], ['Greek'], ['Arts'], ['Wellness']]);
  const mk = (type, cats) => C.clubsOk([{ id: '1', name: 'n', type, cats }])[0].kinds;
  assert.deepEqual(mk('Registered Student Organization - Oxford', ['Religious Spiritual and Secular', 'Cultural and Diversity']), ['Cultural', 'Faith']);
  assert.deepEqual(mk('Registered Student Organization - Oxford', ['Panhellenic Association', 'National Pan-Hellenic Council', 'Music']), ['Arts', 'Greek']);
  assert.deepEqual(mk('x', ['Service and Philanthropy', 'Environmental and Sustainability', 'Recreation', 'Business']), ['Career', 'Service', 'Sports']);
  assert.equal(C.clubsOk('junk'), null);
  assert.deepEqual(C.clubsOk([null, 5, { id: '1; x', name: 'a' }, { id: 2, name: '<b>B</b>', logo: 'javascript:x', cats: 'no' }]),
    [{ id: '2', name: '<b>B</b>', type: '', cats: [], kinds: [], logo: null, mission: '' }]);
});

test('clubs: search on name, category and mission (name hits first), with a chip', () => {
  const cs = C.clubs(page);
  assert.deepEqual(C.findClubs(cs, 'robot').map((c) => c.id), ['101']);
  assert.deepEqual(C.findClubs(cs, 'ENGINEERING').map((c) => c.id), ['101']); // category
  assert.deepEqual(C.findClubs(cs, 'games').map((c) => c.id), ['103']); // mission
  assert.equal(C.findClubs(cs, ' ').length, 6);
  assert.deepEqual(C.findClubs(cs, '', 'Greek').map((c) => c.id), ['104']);
  assert.deepEqual(C.findClubs([{ name: 'Zed', cats: [], mission: 'about chess', kinds: [] }, { name: 'Chess Club', cats: [], mission: '', kinds: [] }], 'chess').map((c) => c.name), ['Chess Club', 'Zed']);
});

test('nextMeeting: soonest upcoming Miami Central event whose organizer is the club; past ones ignored', () => {
  const club = { name: 'Demo Robotics Team' }, e = (id, org, start) => ({ id, org, start: new Date(start).toISOString() });
  const evs = [e('past', 'Demo Robotics Team', 2026, 11, 10), e('later', 'demo robotics  team', '2026-12-20T18:00'), e('soon', 'Demo Robotics Team', '2026-12-15T19:00'),
    e('other', 'Chess Club', '2026-12-12T10:00'), e('noorg', '', '2026-12-12T10:00')];
  assert.equal(C.nextMeeting(club, evs, now).id, 'soon');
  assert.equal(C.nextMeeting({ name: 'Nobody' }, evs, now), null);
  assert.equal(C.nextMeeting(club, null, now), null);
});

test('clubs: the dev fixture page parses (47 groups, 6 with an organizer in the fixture feed)', () => {
  const cs = C.clubs(F.clubPage()), orgs = new Set(C.fromIcs(F.campus(now).ics, from, to).map((e) => e.org));
  assert.equal(cs.length, 47);
  assert.equal(cs.filter((c) => orgs.has(c.name)).length, 6);
});

test('clubs: an event organizer with other punctuation or spacing still finds its club; all-day events count until their day ends', () => {
  const cs = C.clubs(page);
  for (const q of ['Demo Robotics Team.', 'demo  robotics   team', 'Tom & Jerry’s']) assert.equal(C.findClubs(cs, q).length, 1, q);
  const club = { name: 'Demo Robotics Team' }, day = (d) => ({ id: d, org: 'Demo Robotics Team', allDay: true, start: new Date(2026, 11, d).toISOString() });
  assert.equal(C.nextMeeting(club, [day(10), day(11), day(12)], now).id, 11); // today (10:30) still counts; yesterday doesn't
  assert.equal(C.nextMeeting(club, [day(11)], new Date(2026, 11, 12, 0, 0)), null);
});

// Greek life: a synthetic chapters page (made-up chapters, addresses and people) in the official page's markup, with hostile strings.
const BASE = 'https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/';
const chap = (name, rows, { img, about = '' } = {}) => `<h3><span class="accordion-primary__button-label">${name}</span></h3><accordion-container-panel>
  ${img === undefined ? '' : `<p><img alt="x" class="leftImage" src="${img}"/></p>`}${about}<table class="footable"><caption>About</caption><tbody>
  ${Object.entries(rows).map(([k, v]) => `<tr>\n<td><strong>${k}</strong></td>\n<td>${v}</td>\n</tr>`).join('')}</tbody></table></accordion-container-panel>`;
const officers = '<tr><td><strong>President</strong></td><td>Jamie Fakename, <a href="mailto:fake.officer@example.edu">fake.officer@example.edu</a></td></tr><tr><td><strong>Advisor</strong></td><td>Dr. Nobody <a href="mailto:advisor@example.edu">advisor@example.edu</a></td></tr>';
const greekPage = `<a href="#IFC">IFC</a><span id="IFC">jump</span><span id="Panhellenic">jump</span><span class="accordion-primary__button-label">Jump Link Not A Chapter</span>
<h2><a id="IFC"></a>IFC</h2>${chap('Alpha Demo &amp; Co<script>alert(1)</script>', { Address: '1 Fake &amp; Lane', 'Chapter Founding': '1901', Nickname: '<b>AD</b>', 'Average GPA': '3.40', 'GPA Required to Join': '2.5', Membership: '80',
  'National Philanthropy': 'Made-Up Fund', 'Social Media': '<a href="https://www.instagram.com/demo_ad/">Instagram</a>', 'Recruitment Chair': 'Robin Fake, rc@example.edu' }, { img: '../../_images/chapters/ad.jpg', about: '<h3>About Us</h3><p>We &amp; our <em>friends</em> too.</p>' }).replace('</tbody>', `${officers}</tbody>`)}
${chap('Beta Demo', { Suite: '9 Pretend Hall', 'Local Founding': 'May 1, 1999', GPA: '3.10', Membership: 'N/A', 'Social Media': '<a href="http://instagram.com/x">Instagram</a> <a href="https://evil.example/instagram.com">x</a>', 'Intake Contact': 'Sam Fake, sam@example.edu' }, { img: 'javascript:alert(1)' })}
<h2><a id="Panhellenic"></a>Panhellenic</h2>${chap('Gamma Demo', { Address: '', Suite: '2 Pretend Hall', 'Average GPA': '', GPA: '3.55', Membership: '150', 'Social Media': '<a href="https://twitter.com/x">X</a>' }, { img: '//otherhost.example/_images/a.jpg' })}
${chap('Delta Demo', { 'Membership:': '120' }, { img: '../../../../../etc/x.jpg' })}${chap('Epsilon Demo', {}, { img: '' })}${chap('Zeta Demo', {}, { img: '../../_images/chapters/z.png?x=1' })}
<span class="accordion-primary__button-label">Theta Demo</span><accordion-container-panel><p>About Us: Reach our president Casey Fakeperson at casey.fake@example.edu.</p></accordion-container-panel>
<h2><a id="NPHC"></a>NPHC</h2><h2><a id="MGC"></a>MGC</h2>${chap('Eta Demo', { Membership: '7' })}<footer>About Us footer, not a chapter</footer>`;

test('chapters: council from the last id, key fallbacks, plain text; officer rows and emails never read', () => {
  const cs = C.chapters(greekPage);
  assert.deepEqual(cs.map((c) => [c.name, c.council]), [['Alpha Demo & Co', 'IFC'], ['Beta Demo', 'IFC'], ['Gamma Demo', 'Panhellenic'], ['Delta Demo', 'Panhellenic'], ['Epsilon Demo', 'Panhellenic'], ['Zeta Demo', 'Panhellenic'], ['Theta Demo', 'Panhellenic'], ['Eta Demo', 'MGC']]);
  assert.equal(cs[6].about, ''); // no table: no About, so the officer line never shows
  assert.equal(cs[3].members, '120'); // "Membership:" key
  assert.deepEqual(cs[0], { name: 'Alpha Demo & Co', council: 'IFC', photo: `${BASE}_images/chapters/ad.jpg`, insta: 'https://www.instagram.com/demo_ad/', about: 'We & our friends too.',
    nick: 'AD', addr: '1 Fake & Lane', members: '80', gpa: '3.40', join: '2.5', founded: '1901', phil: 'Made-Up Fund' });
  assert.deepEqual([cs[1].addr, cs[1].founded, cs[1].gpa, cs[1].members], ['9 Pretend Hall', 'May 1, 1999', '3.10', '']); // Suite, Local Founding, GPA; N/A is nothing
  assert.deepEqual([cs[2].addr, cs[2].gpa], ['2 Pretend Hall', '3.55']); // empty Address and Average GPA fall back
  const out = JSON.stringify(cs);
  assert.ok(!/@example|Fakename|Nobody|Robin|Sam Fake|Casey|alert|mailto|footer/i.test(out), out);
});

test('chapters: photos only image files under the FSL path on miamioh.edu; Instagram https only', () => {
  const cs = C.chapters(greekPage);
  assert.deepEqual(cs.map((c) => c.photo), [`${BASE}_images/chapters/ad.jpg`, null, null, null, null, `${BASE}_images/chapters/z.png?x=1`, null, null]);
  assert.deepEqual(cs.map((c) => c.insta), ['https://www.instagram.com/demo_ad/', null, null, null, null, null, null, null]);
  const dev = C.chapters(F.chapterPage()); // the dev page: 6 chapters, one without a photo
  assert.deepEqual(dev.map((c) => c.council), ['IFC', 'IFC', 'Panhellenic', 'Panhellenic', 'NPHC', 'MGC']);
  assert.equal(dev.filter((c) => c.photo).length, 5);
  assert.ok(!/officer|@example/.test(JSON.stringify(dev)));
});

test('chaptersOk: stored chapters rebuilt, links re-checked, bad entries dropped', () => {
  assert.equal(C.chaptersOk('junk'), null);
  assert.deepEqual(C.chaptersOk([null, { name: 'A', council: 'Nope' }, { name: ' ', council: 'IFC' },
    { name: 'B', council: 'MGC', photo: 'https://evil.example/x.jpg', insta: 'javascript:alert(1)', members: 5, gpa: '3.2', email: 'x@example.edu' }]),
  [{ name: 'B', council: 'MGC', photo: null, insta: null, about: '', nick: '', addr: '', members: '', gpa: '3.2', join: '', founded: '', phil: '' }]);
});

test('proGreek: Greek-letter professional groups from the directory, tagged Business or by field; honor societies and social chapters left out', () => {
  const g = (name, cats, type = 'Registered Student Organization - Oxford') => ({ id: '1', name, type, cats, mission: '' });
  const got = C.proGreek([g('Alpha Omicron Psi', ['Career/Professional', 'Business']), g('Beta Nu Pi', ['Academic', 'Business', 'Accounting and Financial Services Career Cluster']),
    g('Theta Chi Tau', ['Career/Professional', 'Engineering and Technology Career Cluster', 'Business']), g('Pi Mu Nu', ['Professional Greek Letter Organizations']),
    g('Delta Eta Mu', ['Career/Professional', 'Health and Science Career Cluster']), g('Sigma Pi Honor Society', ['Career/Professional']), g('Chess Club', ['Career/Professional']),
    g('Phi Phi', ['Career/Professional'], 'Fraternity & Sorority Organization - Oxford'), g('Gamma Demo', ['Career/Professional']), g('Kappa Lambda', ['Social', 'Academic']),
    g('Chinese Student Association', ['Business']), g('Alpha Sigma Zeta', ['Career/Professional'])], [{ name: 'Alpha Sigma Zeta' }]);
  assert.deepEqual(got.map((c) => [c.name, c.tag]), [['Alpha Omicron Psi', 'Business'], ['Beta Nu Pi', 'Business'], ['Theta Chi Tau', 'Engineering and Technology'], ['Pi Mu Nu', 'Professional'], ['Delta Eta Mu', 'Health and Science']]);
  const dev = C.proGreek(C.clubs(F.clubPage()), C.chapters(F.chapterPage()));
  assert.deepEqual(dev.map((c) => c.tag), ['Business', 'Business', 'Engineering and Technology', 'Health and Science']); // the social chapter and honor society dropped
});

test('findGreek: chips, search on name, nickname, philanthropy, about and mission; sorts with missing numbers last', () => {
  const cs = C.chapters(greekPage), pro = { name: 'Omega Pro', tag: 'Business', mission: 'Stock pitch nights' }, all = [...cs, pro];
  assert.deepEqual(C.findGreek(all, 'made up fund').map((c) => c.name), ['Alpha Demo & Co']);
  assert.deepEqual(C.findGreek(all, 'ad').map((c) => c.name), ['Alpha Demo & Co']); // nickname
  assert.deepEqual(C.findGreek(all, 'friends').map((c) => c.name), ['Alpha Demo & Co']);
  assert.deepEqual(C.findGreek(all, 'stock pitch').map((c) => c.name), ['Omega Pro']);
  assert.deepEqual(C.findGreek(all, '', 'biz'), [pro]);
  assert.deepEqual(C.findGreek(all, '', 'pro'), []);
  assert.deepEqual(C.findGreek(all, '', 'Panhellenic').map((c) => c.name), ['Delta Demo', 'Epsilon Demo', 'Gamma Demo', 'Theta Demo', 'Zeta Demo']);
  assert.equal(C.findGreek(all, '').at(-1), pro); // A to Z too: chapters first
  assert.deepEqual(C.findGreek(all, '', '', 'members').map((c) => c.name), ['Gamma Demo', 'Delta Demo', 'Alpha Demo & Co', 'Eta Demo', 'Beta Demo', 'Epsilon Demo', 'Theta Demo', 'Zeta Demo', 'Omega Pro']); // chapters before professional frats
  assert.deepEqual(C.findGreek(all, '', '', 'gpa').map((c) => c.name).slice(0, 3), ['Gamma Demo', 'Alpha Demo & Co', 'Beta Demo']);
});

test('chapters: email-shaped text is stripped from About', () => {
  const [c] = C.chapters('<h2><a id="MGC"></a></h2><span class="accordion-primary__button-label">Iota Demo</span><p>Questions? Write fake.person@example.edu or ask us.</p><table><tr><td><strong>Membership</strong></td><td>5</td></tr></table>');
  assert.equal(c.about, 'Questions? Write or ask us.');
});

test('ics: a quoted organizer CN keeps its colon and decodes entities; an unquoted one stops at ; or :', () => {
  const org = (p) => C.fromIcs(['BEGIN:VEVENT', `ORGANIZER;${p}:mailto:x@y`, 'DTSTART:20261212T150000Z', 'UID:o', 'SUMMARY:S', 'END:VEVENT'].join('\r\n'), from, to)[0].org;
  assert.equal(org('CN="Arts &amp; Crafts Club"'), 'Arts & Crafts Club');
  assert.equal(org('CN="Chess Club: Oxford";ROLE=CHAIR'), 'Chess Club: Oxford');
  assert.equal(org('CN=Plain Club;ROLE=CHAIR'), 'Plain Club');
});

// R1: Miami Central's midnight listings with no end are all day, in nextMeeting as in list(), and a day ends at the next calendar midnight (25 h on Nov 1).
test('nextMeeting and list: a 12:00 AM start with no end is all day until the next midnight, across the DST change (New York)', () => {
  const src = `const C = require(${JSON.stringify(require.resolve('../src/campus.js'))});
    const ev = (d) => C.fromIcs(['BEGIN:VEVENT', 'ORGANIZER;CN="Demo Rugby":mailto:x@y', 'DTSTART:' + d, 'UID:' + d, 'SUMMARY:Practice', 'END:VEVENT'].join('\\r\\n'), new Date(2026, 9, 1), new Date(2027, 0, 1));
    const club = { name: 'Demo Rugby' }, dec = ev('20261215T000000'), nov = ev('20261101T000000'), m = C.nextMeeting(club, dec, new Date(2026, 11, 15, 9));
    console.log(JSON.stringify([m && m.allDay, !!C.nextMeeting(club, nov, new Date(2026, 10, 1, 23, 30)), !!C.nextMeeting(club, nov, new Date(2026, 10, 2, 0, 0)),
      C.list(nov, new Date(2026, 10, 1, 23, 30)).map((e) => e.allDay)]));`;
  const r = JSON.parse(require('node:child_process').execFileSync(process.execPath, ['-e', src], { env: { ...process.env, TZ: 'America/New_York' } }).toString());
  assert.deepEqual(r, [true, true, false, [true]]); // all day; 11:30 PM on the 25-hour day still shows (a fixed 24 h ended it at 11 PM); gone at midnight
});

test('sportTags: gender and division off the name, the sport is what is left', () => {
  assert.deepEqual(C.sportTags("Miami University Men's Club Ice Hockey D1"), { sport: 'Ice Hockey', gender: "Men's", div: 'D1' });
  assert.deepEqual(C.sportTags('Mens Club Ice Hockey D3'), { sport: 'Ice Hockey', gender: "Men's", div: 'D3' });
  assert.deepEqual(C.sportTags('Women’s Ice Hockey Club'), { sport: 'Ice Hockey', gender: "Women's", div: '' });
  assert.deepEqual(C.sportTags('Womens Club Volleyball (D2)'), { sport: 'Volleyball', gender: "Women's", div: 'D2' });
  assert.deepEqual(C.sportTags('Club Rugby'), { sport: 'Rugby', gender: '', div: '' });
  assert.deepEqual(C.sportTags('Club'), { sport: 'Club', gender: '', div: '' }); // nothing left: the name
});

test('regOpen: open only inside a parsed window under 6 months; a typo year, a closed window or no dates is not open', () => {
  const spring = 'Monday, November 16, 2026 – Friday January 29, 2027', fall = 'Monday, August 24, 2026 – Friday, September 4, 2027';
  assert.equal(C.regOpen(spring, new Date(2026, 11, 14)), true);
  assert.equal(C.regOpen(spring, new Date(2027, 0, 29, 23, 59)), true); // the last day counts
  assert.equal(C.regOpen(spring, new Date(2027, 0, 30)), false);
  assert.equal(C.regOpen(spring, new Date(2026, 10, 15)), false);
  assert.equal(C.regOpen(fall, new Date(2026, 7, 30)), false); // over 6 months: Miami's typo year
  assert.equal(C.regOpen('Spring: TBA', new Date(2026, 11, 14)), false);
  assert.equal(C.regOpen('Sept. 1, 2026', new Date(2026, 8, 1)), false);
  assert.equal(C.regOpen(null, new Date()), false);
});

test('intramurals: the Rec page by semester, the ice page leagues with levels and registration; stored copies re-checked', () => {
  const rec = C.imRec('<toggle-campus-panel panel-title="Fall Semester"><ul><li>Demo <b>Ball</b> &amp; Co</li><li> </li></ul></toggle-campus-panel>'
    + '<toggle-campus-panel x panel-title="Spring Semester"><ul><li>Wiffle</li></ul></toggle-campus-panel><ul><li>Not a sport</li></ul>');
  assert.deepEqual(rec.map((x) => [x.name, x.sem]), [['Demo Ball & Co', 'Fall'], ['Wiffle', 'Spring']]);
  const ice = C.imIce(F.imIcePage(new Date(2026, 11, 14)));
  assert.deepEqual(ice.map((x) => [x.name, x.levels]), [['Ice Hockey', ['Beginner', 'Intermediate', 'Advanced']], ['Broomball', ['Beginner Co-Rec', 'Men’s', 'Women’s']], ['Curling', []]]);
  assert.equal(C.regOpen(ice[0].spring, new Date(2026, 11, 14)), true);
  assert.equal(C.regOpen(ice[0].fall, new Date(2026, 11, 14)), false);
  assert.equal(C.imIce('<p>no leagues, curling mentioned</p>').length, 0);
  assert.deepEqual(C.imRec(F.imRecPage()).length, 9);
  assert.equal(C.imOk('junk'), null);
  assert.deepEqual(C.imOk([null, { name: ' ' }, { name: 'X', sem: 'Summer', levels: ['a', 5], fall: 7, url: 'javascript:x' }]), [{ name: 'X', sem: '', levels: ['a'], fall: '', spring: '' }]);
  assert.equal(C.semOf(new Date(2026, 11, 14)), 'Spring');
  assert.equal(C.semOf(new Date(2026, 10, 30)), 'Fall');
  assert.equal(C.semOf(new Date(2027, 4, 31)), 'Spring');
  assert.ok(!C.IML.ice.includes('#'));
});

test('sports: a co-ed name and a trailing apostrophe; a note in a Rec list is not a sport', () => {
  assert.deepEqual(C.sportTags("Men's and Women's Swim Club"), { sport: 'Swim', gender: 'Co-ed', div: '' });
  assert.equal(C.sportTags("Womens' Rugby").sport, 'Rugby');
  const rec = C.imRec('<toggle-campus-panel panel-title="Fall Semester"><ul><li>Basketball</li><li><strong>Note:</strong> Free agents welcome</li></ul></toggle-campus-panel>');
  assert.deepEqual(rec.map((x) => x.name), ['Basketball']);
});

test('iter 64: a Miami Central midnight listing is all day on its Oxford date on a Los Angeles laptop, once beside Localist\'s copy', () => {
  const src = `process.env.TZ = 'America/Los_Angeles'; const C = require(${JSON.stringify(require.resolve('../src/campus.js'))});
    const mc =C.fromIcs(['BEGIN:VEVENT', 'DTSTART:20261215T000000', 'UID:a', 'SUMMARY:Reading Day', 'END:VEVENT'].join('\\r\\n'), new Date(2026, 11, 1), new Date(2027, 0, 1));
    const mu = C.fromLocalist({ events: [{ event: { title: 'Reading Day', status: 'live', event_instances: [{ event_instance: { id: 1, start: '2026-12-15T00:00:00-05:00', all_day: true } }] } }] });
    const timed = C.fromIcs(['BEGIN:VEVENT', 'DTSTART:20261215T080000Z', 'UID:b', 'SUMMARY:Late', 'END:VEVENT'].join('\\r\\n'), new Date(2026, 11, 1), new Date(2027, 0, 1));
    const l = C.list([...mc, ...mu], new Date(2026, 11, 14, 9)), s = l[0].start;
    console.log(JSON.stringify([l.length, l[0].allDay, s.getDay(), s.getDate(), s.getHours(), C.list(timed, new Date(2026, 11, 14, 9))[0].allDay, new Date(2026, 11, 15).getTimezoneOffset()]));`;
  const r = JSON.parse(require('node:child_process').execFileSync(process.execPath, ['-e', src], { env: { ...process.env, TZ: 'America/Los_Angeles' } }).toString());
  assert.deepEqual(r, [1, true, 2, 15, 0, false, 480]); // Tue Dec 15, once; 3 AM in Oxford (midnight in LA) stays timed; 480: it really ran in LA
});

test('failed photos: retried once on a later day, then dropped for good; bad storage reads as none; capped at 300', () => {
  let s = C.phFail({}, 'a', 100);
  assert.deepEqual([...C.phSkip(s, 100)], ['a'], 'not retried the same day');
  assert.equal(C.phFail(s, 'a', 100).a, 100, 'failing twice the same day is still one strike');
  assert.equal(C.phSkip(s, 101).size, 0, 'retried the next day');
  s = C.phFail(s, 'a', 101);
  assert.deepEqual([...C.phSkip(s, 500)], ['a'], 'failed again after the retry: dropped');
  assert.equal(C.phFail(s, 'a', 600).a, 0);
  for (const raw of [null, 'x', '[1]', '{"a":"1"}', '{"a":-1}', '5']) assert.deepEqual(C.phSeen(raw), {}, raw);
  const big = Object.fromEntries(Array.from({ length: 310 }, (_, i) => [`u${i}`, 100]));
  const r = C.phSeen(JSON.stringify(big));
  assert.equal(Object.keys(r).length, 300); assert.ok(!('u0' in r) && 'u309' in r, 'keeps the newest');
});

test('club directory: byId keeps the first copy; dirAge fresh under a day, stale under 7, then old; mbText', () => {
  assert.deepEqual(C.byId([[{ id: '1', n: 'a' }, { id: '2' }], [{ id: '1', n: 'b' }, { id: '3' }]]).map((c) => c.n ?? c.id), ['a', '2', '3']);
  const t = 100 * 864e5;
  assert.deepEqual([t - 1, t - 864e5, t - 7 * 864e5 + 1, t - 7 * 864e5, t + 1, NaN, '5', -1].map((at) => C.dirAge(at, t)), ['fresh', 'stale', 'stale', 'old', 'none', 'none', 'none', 'none']);
  assert.equal(C.mbText(1.34e6, 4e6), '1.3 of about 4 MB');
  assert.equal(C.mbText(0, 3.97e6), '0.0 of about 4 MB');
  assert.equal(C.mbText('x', NaN), '0.0 of about 4 MB'); // a bad stored value never shows NaN
  assert.equal(C.mbText(3.9e6, 1e6), '3.9 of about 4 MB'); // gzip: never more read than the total
});

// Miami's academic calendar (synthetic page in dev/fixtures.js, same table shapes as Miami's year pages).
test('acad: key dates and part-of-term deadlines per term; a row without a code is skipped', () => {
  const terms = C.acad(F.acadPage()), by = (id) => terms.find((t) => t.id === id);
  assert.deepEqual(terms.map((t) => [t.id, t.kind]), [['Fall 2026', 'Fall'], ['Winter 2027', 'Winter'], ['Spring 2027', 'Spring']]);
  const w = by('Winter 2027'), s = by('Spring 2027');
  assert.deepEqual(w.keys.find((k) => k.text === 'Classes end').d, ['2027-01-22', null]);
  assert.deepEqual(w.keys.find((k) => /refund/.test(k.text)), { d: ['2027-01-06', null], text: 'Last day to drop a full-term class with a full refund', at: '11:59 PM' });
  assert.equal(w.parts[0].exams, undefined); // "See syllabus"
  assert.deepEqual(s.keys.find((k) => /^Spring Break/.test(k.text)).d, ['2027-03-22', '2027-03-28']);
  assert.deepEqual(s.keys.filter((k) => k.d[0] === '2027-03-29').map((k) => k.text), ['Classes resume', 'Fall registration time tickets available online']);
  assert.equal(s.keys.find((k) => /withdraw/.test(k.text)).at, '5 PM');
  assert.ok(!by('Fall 2026').keys.some((k) => /faculty/i.test(k.text)));
  assert.deepEqual(s.parts.map((p) => p.code), ['', 'Q', 'T', 'U', 'V', 'W']);
  assert.deepEqual(s.parts.find((p) => p.code === 'T'), { code: 'T', span: 'First 6 weeks', begin: ['2027-02-01', null], add: ['2027-02-02', null], drop: ['2027-02-08', null],
    w: ['2027-02-24', null], last: ['2027-03-12', null], exams: ['2027-03-13', '2027-03-19'] });
  assert.deepEqual(by('Fall 2026').parts[0].exams, ['2026-12-07', '2026-12-11']);
  assert.deepEqual(C.acad('<p>moved</p>'), []);
});

test('acadDays: from today on, soonest first, each with its term; Full term and parts as ticked', () => {
  const terms = C.acad(F.acadPage()), jan20 = new Date(2027, 0, 20);
  const full = C.acadDays(terms, new Set(['']), jan20);
  assert.deepEqual(full[0], { d: '2027-01-22', to: null, text: 'Classes end', at: '', code: '', term: 'Winter 2027', label: 'Winter 2027: classes end' });
  assert.ok(full.every((e) => (e.to || e.d) >= '2027-01-20'));
  assert.ok(full.some((e) => e.text === 'Last day to drop a full-semester class with a full refund' && e.d === '2027-01-29' && e.term === 'Spring 2027'));
  assert.ok(!full.some((e) => e.code));
  const off = C.acadDays(terms, new Set(), jan20);
  assert.ok(!off.some((e) => /full-(semester|term)/.test(e.text)) && off.some((e) => e.text === 'Classes end'));
  const t = C.acadDays(terms, new Set(['T']), jan20).filter((e) => e.code === 'T');
  assert.deepEqual(t.map((e) => [e.d, e.text, e.at]), [['2027-02-01', 'T-term classes begin', ''], ['2027-02-02', 'Last day to add or drop a T-term class online', '11:59 PM'],
    ['2027-02-08', 'Last day to drop a T-term class without a W, or switch to credit/no credit', '11:59 PM'], ['2027-02-24', 'Last day to drop a T-term class with a W', '11:59 PM'],
    ['2027-03-12', 'Last day of T-term classes', ''], ['2027-03-13', 'Final exams for T-term classes', '']]);
  assert.ok(t.every((e) => e.term === 'Spring 2027'));
  assert.deepEqual(C.acadDays(terms, new Set(['T']), new Date(2027, 2, 15)).filter((e) => e.code === 'T').map((e) => [e.d, e.to]), [['2027-03-13', '2027-03-19']]); // past dropped, exam week still on
});

test('acadAuto: a course whose Canvas dates match a part of term ticks it; acadOk drops junk; acadUrls: this year and next', () => {
  const terms = C.acad(F.acadPage()), D = require('../src/docket.js');
  assert.deepEqual([...C.acadAuto(terms, Object.values(D.courseMap(F.rawCourses)).map((c) => c.span).filter(Boolean))], ['U']); // course 105
  assert.deepEqual([...C.acadAuto(terms, [['2026-08-24T04:00:00Z', '2026-12-12T04:59:00Z']])], []); // a full-semester course: Full term is already on
  assert.deepEqual([...C.acadAuto(terms, [])], []);
  assert.deepEqual(C.acadOk(terms), terms);
  assert.equal(C.acadOk('junk'), null);
  assert.deepEqual(C.acadOk([{ id: 'X', kind: 'Autumn', keys: [], parts: [] }, 'junk', null, { id: 'Spring 2027', kind: 'Spring',
    keys: [{ d: ['2027-1-5'], text: 'bad day' }, { d: ['2027-01-05'], text: 'Kept', at: '<b>' }],
    parts: [{ code: 'TT', span: 'x', begin: ['2027-02-01'] }, { code: 'T', span: 'First 6 weeks', begin: ['2027-02-01', null], w: 'bad' }] }]),
  [{ id: 'Spring 2027', kind: 'Spring', keys: [{ d: ['2027-01-05', null], text: 'Kept', at: '' }], parts: [{ code: 'T', span: 'First 6 weeks', begin: ['2027-02-01', null] }] }]);
  const u = (y) => [`${C.ACAD}${y}-${y + 1}.html`, `${C.ACAD}${y + 1}-${y + 2}.html`, `${C.ACAD}future-calendars/${y + 1}-${y + 2}.html`];
  assert.deepEqual(C.acadUrls(new Date(2026, 11, 15)), u(2026));
  assert.deepEqual(C.acadUrls(new Date(2027, 2, 1)), u(2026));
  assert.deepEqual(C.acadUrls(new Date(2027, 6, 1)), u(2026)); // July: Summer 2027 is still on the old year's page
  assert.deepEqual(C.acadUrls(new Date(2027, 7, 1)), [...u(2027), `${C.ACAD}2026-2027.html`]); // August: last year's too, for break mode (spring just ended)
  assert.deepEqual(C.acadUrls(new Date(2027, 8, 1)), u(2027));
  // qa76: a forged term id or an impossible day is dropped; a part already over never auto-ticks; today is Oxford's day, not the device's
  assert.deepEqual(C.acadOk([{ id: '(Fall 2026', kind: 'Fall', keys: [], parts: [] }, { id: 'Spring 2027', kind: 'Spring', keys: [{ d: ['2027-13-99'], text: 'x' }], parts: [] }]), [{ id: 'Spring 2027', kind: 'Spring', keys: [], parts: [] }]);
  const s105 = Object.values(D.courseMap(F.rawCourses)).map((c) => c.span).filter(Boolean);
  assert.deepEqual([...C.acadAuto(terms, s105, new Date(2026, 11, 1))], ['U']);
  assert.deepEqual([...C.acadAuto(terms, s105, new Date(2026, 11, 15))], []); // Fall U ended Dec 4: Spring's U deadlines aren't this student's
  assert.ok(C.acadDays(terms, new Set(['']), new Date('2027-01-06T18:00:00Z')).some((e) => e.d === '2027-01-06')); // 1 PM ET Jan 6 is Jan 7 in UTC+8: still open
});

test('For you: areaOf guesses an area from course codes, on the device', () => {
  assert.strictEqual(C.areaOf(['ECE 287', 'CSE 174', 'ENG 313', 'MTH 251']), 'Engineering & Computing');
  assert.strictEqual(C.areaOf(['ACC 221', 'FIN 301 A']), 'Business');
  assert.strictEqual(C.areaOf(['XYZ 100', 'MTH 151', 'STA 261', 'Personal']), 'Undecided'); // MTH and STA count for no area
  assert.strictEqual(C.areaOf([]), 'Undecided');
  assert.strictEqual(C.areaOf(['PSY 111', 'BIO 115']), 'Health & Sciences'); // a tie goes to the earlier area in the list
  assert.deepStrictEqual(C.AREAS, ['Engineering & Computing', 'Business', 'Health & Sciences', 'Arts & Humanities', 'Social Sciences', 'Education', 'Undecided']);
});

test('For you: forYou says why a club or event fits, or nothing', () => {
  const club = { name: 'Robotics Club', type: 'Registered Student Organization', cats: ['Academic', 'Engineering and Technology Career Cluster'], mission: '' };
  assert.strictEqual(C.forYou(club, 'Engineering & Computing'), 'Engineering and Technology'); // the category, before name words
  assert.strictEqual(C.forYou(club, 'Business'), '');
  assert.strictEqual(C.forYou({ name: 'Society of Women in Computing', type: '', cats: ['Career/Professional'] }, 'Engineering & Computing'), 'mentions computing');
  assert.strictEqual(C.forYou({ name: 'Quiet Hours', type: '', cats: ['Health and Wellness'] }, 'Health & Sciences'), ''); // wellness isn't science
  assert.strictEqual(C.forYou({ title: 'Recital', type: 'Lectures', tags: ['Lectures', 'Performing arts'], org: '' }, 'Arts & Humanities'), 'Performing arts');
  assert.strictEqual(C.forYou({ title: 'Engineering Research Talk', type: '', tags: [], org: '' }, 'Engineering & Computing'), 'mentions engineering');
  assert.strictEqual(C.forYou({ title: 'Start the semester strong', type: '', tags: [], org: '' }, 'Arts & Humanities'), ''); // "art" in "start": whole words only
  assert.strictEqual(C.forYou({ title: 'Open studio: art night', type: '', tags: [], org: '' }, 'Arts & Humanities'), 'mentions art');
  assert.strictEqual(C.forYou({ title: 'Info Session', type: '', tags: [], org: 'Center for Career Exploration' }, 'Undecided'), 'mentions career exploration');
  assert.strictEqual(C.forYou({ title: 'Engineering Research Talk', tags: [] }, 'Nope'), '');
  const [e] = C.fromLocalist({ events: [{ event: { id: 1, title: 'Design Showcase', status: 'live', filters: { departments: [{ name: 'College of Engineering and Computing' }] },
    event_instances: [{ event_instance: { id: 2, start: '2026-12-15T15:00:00-05:00' } }] } }] });
  assert.strictEqual(C.forYou(e, 'Engineering & Computing'), 'Engineering and Computing'); // Localist departments count for For you
  assert.ok(!e.tags.includes('College of Engineering and Computing')); // but never as tags (kind chips)
});

test('For you: department names do not mislead, odd inputs do not throw', () => {
  const ev = (d) => ({ title: 'Talk', type: '', tags: [], depts: [d], org: '' });
  assert.strictEqual(C.forYou(ev('College of Arts and Science'), 'Arts & Humanities'), '');
  assert.strictEqual(C.forYou(ev('Information Technology Services'), 'Engineering & Computing'), '');
  assert.strictEqual(C.forYou(ev('Farmer School of Business'), 'Business'), 'Farmer School of Business');
  assert.strictEqual(C.areaOf('ECE 287'), 'Undecided');
  assert.deepStrictEqual(C.fromCache([{ title: 'x', start: '2026-12-15', depts: [1] }])[0].depts, ['1']);
});
