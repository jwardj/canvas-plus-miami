// Campus events from Miami's two public calendars: events.miamioh.edu (Localist JSON) and Miami Central (CampusGroups .ics, where student
// orgs post). Read-only, no cookies, nothing about the student is sent. Parsing and filtering only (bg.js fetches); no DOM.
(function (root) {
  const DAY = 864e5;
  const LOCALIST = 'https://events.miamioh.edu/api/2/events';
  const CENTRAL = 'https://miamicentral.miamioh.edu/ical/miamioh/ical_miamioh.ics';
  const DATES = 'https://events.miamioh.edu/api/2/events?group_id=31272005967183&days=60&pp=100'; // the Provost's academic calendar
  const https = (u) => (typeof u === 'string' && /^https:\/\/[^/\\]/i.test(u) ? u : null); // links open off Canvas, so only plain https
  // Event photos: only Localist's image server, over https (Canvas pages load it, so nothing else). "/huge/" is ~10x "/big/".
  const PHOTOS = 'https://localist-images.azureedge.net';
  const photo = (u) => { try { const x = new URL(u); return x.origin === PHOTOS ? PHOTOS + x.pathname.replace('/huge/', '/big/') + x.search : null; } catch { return null; } };
  // Compact cards: Localist's square_300 crop of the same photo (banners keep photo()'s "big"). null off Localist.
  const thumb = (u) => { const p = photo(u); return p && p.replace(/\/(big|huge)\/(?=[^/]+$)/, '/square_300/'); };
  // Events search: the query (case-insensitive) inside the title, club or place. Blank matches everything.
  const match = (e, q) => { const s = String(q ?? '').trim().toLowerCase(); return !s || [e.title, e.org, e.place].some((x) => String(x ?? '').toLowerCase().includes(s)); };
  // Standouts (the banners): up to n events from list() that have a photo not known broken, food provided first, then soonest.
  const standouts = (evs, n = 3, bad = new Set()) => evs.filter((e) => e.photo && !bad.has(e.photo)).sort((a, b) => b.kinds.includes('food') - a.kinds.includes('food') || a.start - b.start).slice(0, n);
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const nextDay = (d) => { const x = startOfDay(d); x.setDate(x.getDate() + 1); return x; }; // the next calendar midnight (a DST day is 23 or 25 h)
  // Miami Central has no all-day flag: a 12:00 AM start with no end (or ending at midnight) is an all-day listing.
  // Localist says all_day itself, so its 12:00 AM events ("Late Night Skate") keep their time.
  const midnight = (d) => d && d.getHours() === 0 && d.getMinutes() === 0;
  const isAllDay = (e, start = new Date(e.start), end = e.end ? new Date(e.end) : null) => !!e.allDay || (e.src !== 'mu' && midnight(start) && (!end || midnight(end)));
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const iso = (d) => (d && !isNaN(d) ? d.toISOString() : null);
  // Events meant for employees, or closed to most students.
  const STAFF = /^(faculty|staff)\b|\bfaculty (and|&) staff\b|\bemployees? only\b/i;
  const CLOSED = /^(invitation only|staff\/faculty)$/i;
  // Quick filters a student actually picks by. Each matches Miami Central tags and types, and Localist types.
  const KINDS = [
    ['food', 'Food provided', /food provided|free food/i],
    ['people', 'Meet people', /meet new people|social|reception/i],
    ['career', 'Career', /career|workshop|training|networking/i],
    ['arts', 'Arts', /arts|performing|entertainment|music|theat/i],
    ['sports', 'Sports', /athletic|recreation|sport/i],
    ['wellness', 'Wellness', /wellness|health/i],
  ];
  const kinds = (e) => KINDS.filter(([, , re]) => [e.type, ...(e.tags || [])].some((t) => re.test(t))).map(([k]) => k);

  // Localist: one entry per instance (a recurring event has several).
  function fromLocalist(json) {
    const out = [];
    for (const { event: e } of json?.events || []) {
      if (!e || e.private || e.status !== 'live') continue;
      const type = e.filters?.event_types?.[0]?.name || '';
      const tags = [...(e.filters?.event_types || []).map((t) => t.name), ...(e.tags || []), ...(e.keywords || [])].map(String);
      for (const { event_instance: i } of e.event_instances || []) {
        if (!i) continue;
        // All-day dates are Oxford calendar days ("2026-12-12T00:00:00-05:00"): keep the wall date, drop the offset,
        // so a laptop in another zone still lists and exports Dec 12.
        const day = (v) => {
          const m = i.all_day && /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?/.exec(v || '');
          return m ? new Date(m[1], m[2] - 1, m[3], m[4] || 0, m[5] || 0, m[6] || 0).toISOString() : v;
        };
        out.push({
          id: `mu:${i.id}`, title: String(e.title || '').trim(), start: day(i.start), end: day(i.end) || null, allDay: !!i.all_day,
          place: [e.location_name, e.room_number].filter(Boolean).join(', '), org: '', type, tags, url: https(e.localist_url), photo: photo(e.photo_url), src: 'mu',
        });
      }
    }
    return out;
  }

  // Oxford wall time -> instant, on any laptop zone. The New York offset at a guess, then again at the result (DST).
  const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const nyOff = (u) => { const p = Object.fromEntries(NY.formatToParts(u).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - u; };
  const eastern = (wall) => new Date(wall - nyOff(wall - nyOff(wall)));

  // iCalendar date: 20261211T230000Z (UTC), 20261211T180000 (floating = Oxford, Eastern), 20261211 (all day, local date).
  function icsDate(v) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(v || '');
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m;
    if (h === undefined) return { date: new Date(y, mo - 1, d), allDay: true };
    return { date: z ? new Date(Date.UTC(y, mo - 1, d, h, mi, s)) : eastern(Date.UTC(y, mo - 1, d, h, mi, s)), allDay: false };
  }
  const unescape = (v) => String(v ?? '').replace(/\\([,;\\nN])/g, (_, c) => (c === 'n' || c === 'N' ? ' ' : c)).trim();

  // Miami Central's feed is the whole semester (about 2 MB), so keep only what overlaps [from, to).
  function fromIcs(text, from, to) {
    const out = [];
    let ev = null;
    for (const line of String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) { // unfold continuation lines
      if (line === 'BEGIN:VEVENT') { ev = {}; continue; }
      if (line === 'END:VEVENT') { if (ev) add(ev); ev = null; continue; }
      const m = ev && /^([A-Z-]+)((?:;(?:[^:";]|"[^"]*")*)*):(.*)$/.exec(line); // NAME;PARAM="a:b":value
      if (!m) continue;
      const [, key, params, value] = m;
      if (key === 'CATEGORIES') { const c = /X-CG-CATEGORY=(\w+)/.exec(params); if (c) ev[c[1]] = (ev[c[1]] ? `${ev[c[1]]},` : '') + value; }
      else if (key === 'ORGANIZER') { const c = /CN=(?:"([^"]*)"|([^;:]*))/.exec(params) || []; ev.org = decode(c[1] ?? c[2] ?? '').trim(); } // CN="Arts &amp; Crafts Club"
      else ev[key] = value;
    }
    function add(e) {
      const s = icsDate(e.DTSTART), f = icsDate(e.DTEND);
      if (!s || isNaN(s.date)) return;
      let end = f && f.date > s.date ? f.date : null; // Miami Central sometimes writes an end before the start
      if (s.allDay && end) end = new Date(+end - 1); // DTEND is exclusive for all-day events
      if ((end || s.date) < from || s.date >= to) return;
      const place = unescape(e.LOCATION); // "Goggin Ice Center, 501 E. High St, ..." shows as "Goggin Ice Center"
      const tags = String(e.event_tags || '').split(',').map((t) => t.trim()).filter(Boolean);
      if (tags.some((t) => CLOSED.test(t))) return;
      out.push({
        id: `mc:${e.UID || `${e.DTSTART}:${e.SUMMARY}`}`, title: unescape(e.SUMMARY), start: iso(s.date), end: iso(end), allDay: s.allDay,
        place: /sign in to/i.test(place) ? '' : place.replace(/\s*,\s*\d+\s.*$/, ''), org: e.org || '', type: e.event_type || '', tags, url: https(e.URL), src: 'mc',
      });
    }
    return out;
  }

  // What a student sees for the next `days` days: events that start today or later and aren't over, staff-only events dropped, repeats
  // folded into their first upcoming date ("+3 more dates"), and an event both calendars list shown once. Week-long drives that started
  // earlier are left out: they'd sit at the top of every day.
  function list(events, now, days = 7) {
    const today = startOfDay(now), to = new Date(today); to.setDate(to.getDate() + days);
    const evs = (events || []).map((e) => {
      const start = new Date(e.start), end = e.end ? new Date(e.end) : null, allDay = isAllDay(e, start, end);
      return { ...e, start, end, allDay, kinds: Array.isArray(e.kinds) ? e.kinds : kinds(e) }; // saved copies carry their kinds
    })
      .filter((e) => { if (!e.title || isNaN(e.start) || STAFF.test(e.title) || e.start < today || e.start >= to) return false;
        const over = e.end || (e.allDay ? new Date(+nextDay(e.start) - 1) : new Date(+e.start + 36e5)); // no end: assume an hour
        return over >= now && over - e.start <= 2 * DAY; })
      .sort((a, b) => a.start - b.start || a.title.localeCompare(b.title));
    const first = new Map(), at = new Set(), out = [];
    for (const e of evs) {
      const same = `${norm(e.title)}|${+e.start}`; // listed by both calendars at the same minute
      if (at.has(same)) continue;
      at.add(same);
      const k = e.allDay && `${norm(e.title)}|${norm(e.org)}`; // an all-day listing repeated daily (exhibit, break): show once
      if (k && first.has(k)) { first.get(k).more++; continue; }
      const kept = { ...e, more: 0 };
      if (k) first.set(k, kept);
      out.push(kept);
    }
    return out;
  }

  // Academic dates (classes begin, final exam week, breaks) from fromLocalist(): a daily all-day repeat folds into one
  // range by title. Kept: not over before today, first day within 30 days. Idempotent, so ui can re-run it on saved output.
  function dates(events, now, n = 3) {
    const today = startOfDay(now), until = +today + 30 * DAY, open = new Map(), out = [];
    const evs = (events || []).map((e) => ({ e, s: new Date(e.start) })).filter(({ e, s }) => e.title && !isNaN(s)).sort((a, b) => a.s - b.s);
    for (const { e, s } of evs) {
      // a folded range carries its last day in end; a timed event is over at its end (or an hour in)
      const last = e.allDay ? new Date(e.end || e.start) : new Date(e.end || +s + 36e5);
      if (isNaN(last)) continue;
      const k = `${norm(e.title)}|${!!e.allDay}`, g = open.get(k);
      // extend only a run of consecutive days: "University Closed" Dec 24-25 and Jan 1 stay two entries
      if (g && e.allDay && startOfDay(s) - startOfDay(g.last) <= DAY + 36e5) { if (last > g.last) g.last = last; continue; }
      const ng = { id: e.id, title: e.title, s, last, allDay: !!e.allDay, url: https(e.url) };
      open.set(k, ng); out.push(ng);
    }
    return out.filter((g) => (g.allDay ? g.last >= today : g.last >= now) && +g.s < until).slice(0, n)
      .map((g) => ({ id: g.id, title: g.title, start: iso(g.s), end: g.allDay ? (+startOfDay(g.last) > +startOfDay(g.s) ? iso(g.last) : null) : iso(g.last), allDay: g.allDay, url: g.url }));
  }
  // Miami's exam week is on today: an all-day "Final Exam Week" / "Finals week" range from the full dates list, never "No class: exam week".
  const examWeek = (ds, now) => dates(ds, now, Infinity).some((d) => d.allDay && /\b(final )?exams? week\b|\bfinals week\b/i.test(d.title) && !/^\s*no[-\s]+class/i.test(d.title)
    && +startOfDay(new Date(d.start)) <= +now && +now < +startOfDay(new Date(d.end || d.start)) + DAY);

  // Fetch both calendars (bg.js passes its fetch). One failing still shows the other.
  async function load(fetchFn, now = new Date()) {
    const from = startOfDay(now), to = new Date(+from + 15 * DAY);
    const get = async (u) => { const r = await fetchFn(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };
    const [mu, mc, pv] = await Promise.allSettled([
      (async () => {
        const out = [];
        for (let p = 1; p <= 5; p++) { // 100 per page; a busy semester week is a few hundred instances
          const j = await (await get(`${LOCALIST}?days=14&pp=100&page=${p}`)).json();
          out.push(...fromLocalist(j));
          if (!(j.page?.total > p)) break;
        }
        return out;
      })(),
      get(CENTRAL).then((r) => r.text()).then((t) => fromIcs(t, from, to)),
      get(DATES).then((r) => r.json()).then(fromLocalist), // optional: failing just hides the dates
    ]);
    if (mu.status === 'rejected' && mc.status === 'rejected') throw new Error(String(mu.reason?.message || mu.reason));
    return {
      events: [...(mu.value || []), ...(mc.value || [])], // Miami dates are taken out at render (notDates), so they survive a failed dates feed
      dates: dates(pv.value, now, Infinity), // all of them: examWeek reads the full list, the band shows 3
      partial: mu.status === 'rejected' ? "Miami's events calendar" : mc.status === 'rejected' ? 'Miami Central' : '',
    };
  }

  // Campus events saved in sessionStorage (any script on the page can write there): not an array -> null (refetch);
  // entries without a string title and start are dropped; links re-checked as plain https; tags forced to strings.
  const fromCache = (evs) => (Array.isArray(evs) ? evs.filter((e) => e && typeof e.title === 'string' && typeof e.start === 'string')
    .map((e) => ({ ...e, url: https(e.url), photo: photo(e.photo), tags: Array.isArray(e.tags) ? e.tags.map(String) : [] })) : null);

  // Saved events live in localStorage (any page script can write there): bad JSON or shapes are dropped, links
  // re-checked, and anything over before today (its end, or start if none) pruned so storage doesn't grow.
  const KEYS = new Set(KINDS.map(([k]) => k));
  const str = (v) => (typeof v === 'string' ? v : '');
  const when = (v) => (typeof v === 'string' && !isNaN(new Date(v)) ? v : null);
  function fromSaved(raw, now) {
    let a = null;
    try { a = JSON.parse(raw); } catch { /* unreadable: nothing saved */ }
    return (Array.isArray(a) ? a : []).filter((e) => e && typeof e.id === 'string' && typeof e.title === 'string' && when(e.start))
      .map((e) => ({ id: e.id, key: str(e.key) || e.id, until: when(e.until), title: e.title, start: e.start, end: when(e.end), allDay: e.allDay === true, url: https(e.url), org: str(e.org), place: str(e.place),
        kinds: Array.isArray(e.kinds) ? e.kinds.filter((k) => KEYS.has(k)) : [] }))
      .filter((e) => new Date(e.until || e.end || e.start) >= startOfDay(now));
  }
  // What "saved" matches on: the id, but an all-day repeat by title and org, since each day has its own id.
  const savedKey = (e) => (e.allDay ? `day|${norm(e.title)}|${norm(e.org)}` : e.id);
  // The minimal copy kept for an event as list() returns it, so it still shows if the feed drops it; a folded repeat ("3 days") until its last day.
  const savedCopy = (e) => ({ id: e.id, key: savedKey(e), until: e.more ? iso(new Date(+startOfDay(new Date(e.start)) + (e.more + 1) * DAY - 1)) : null, title: e.title, start: iso(new Date(e.start)), end: e.end ? iso(new Date(e.end)) : null, allDay: !!e.allDay,
    url: https(e.url), org: e.org || '', place: e.place || '', kinds: e.kinds || [] });
  // Feed events plus saved copies the feed no longer lists; the feed's version wins.
  const withSaved = (feed, saved) => { const ids = new Set((feed || []).map((e) => e.id)); return [...(feed || []), ...saved.filter((e) => !ids.has(e.id))]; };

  // Events already shown as Miami dates (dates() output): same id, or same title on a day the date covers.
  const day0 = (v) => +startOfDay(new Date(v));
  const notDates = (events, ds) => (events || []).filter((e) => !(ds || []).some((d) => d.id === e.id
    || (norm(d.title) === norm(e.title) && day0(e.start) >= day0(d.start) && day0(e.start) <= day0(d.end || d.start))));

  // One event (as list() returns it) as an RFC 5545 file for the student's own calendar app; a repeat holds its first date. Nothing is sent.
  const txt = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r\n|[\r\n]/g, '\\n');
  const utc = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const fold = (line) => { // 75 octets a line, never splitting a UTF-8 character
    let out = '', n = 0;
    for (const ch of line) {
      const c = ch.codePointAt(0), b = c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
      if (n + b > 75) { out += '\r\n '; n = 1; }
      out += ch; n += b;
    }
    return out;
  };
  function toIcs(e, stamp = new Date()) {
    const ended = e.end && e.end > e.start ? e.end : null, last = startOfDay(ended ? new Date(+ended - 1) : e.start); // an end at midnight: the day before
    const when = e.allDay ? [`DTSTART;VALUE=DATE:${ymd(e.start)}`, `DTEND;VALUE=DATE:${ymd(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1))}`] // DTEND is exclusive
      : [`DTSTART:${utc(e.start)}`, `DTEND:${utc(ended || new Date(+e.start + 36e5))}`]; // no end: an hour
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Docket//Campus events//EN', 'BEGIN:VEVENT',
      `UID:${txt(e.id)}@docket`, `DTSTAMP:${utc(stamp)}`, ...when, `SUMMARY:${txt(e.title)}`,
      e.place ? `LOCATION:${txt(e.place)}` : '', e.org ? `DESCRIPTION:${txt(`Hosted by ${e.org}`)}` : '', e.url ? `URL:${e.url.replace(/[\x00-\x1f\x7f]/g, '')}` : '',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).map(fold).join('\r\n') + '\r\n';
  }

  // A safe download name: no path or control characters, no half emoji, "event.ics" when nothing is left.
  const icsName = (title) => `${Array.from(String(title ?? '').replace(/[\\/:*?"<>|\s\p{C}]+/gu, '-')).slice(0, 60).join('').replace(/^[-.]+|[-.]+$/g, '') || 'event'}.ics`;

  // Club finder: Miami Central's public directory, one server-rendered page with every group (club_signup?view=all, ~4 MB).
  // bg.js fetches it with no cookies at most daily; parsing is plain string work here, and searching happens on the device.
  const MC = 'https://miamicentral.miamioh.edu', CLUBS = `${MC}/club_signup?view=all`;
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const decode = (s) => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
  // HTML -> plain text (scripts and tags dropped, entities decoded, whitespace collapsed), at most n characters. ui.js escapes it.
  const plainText = (s, n) => decode(String(s ?? '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, n);
  // Logos: only Miami Central's own /upload/ files, over https. The default "No image provided" picture and anything else: none.
  const logo = (src) => { try { const u = new URL(decode(String(src ?? '')), MC); return u.origin === MC && u.pathname.startsWith('/upload/') ? u.href : null; } catch { return null; } };
  // Chips: the directory's own types and categories folded into the few a student picks by.
  const CLUB_KINDS = [['Academic', /^academic$/i], ['Arts', /arts and performance|^music$|student media/i], ['Career', /career|business/i], ['Cultural', /cultural/i],
    ['Faith', /religious/i], ['Greek', /fraternity|sorority|interfraternity|pan-?hellenic/i], ['Service', /service|philanthropy|civic|environmental/i],
    ['Sports', /club sport|recreation/i], ['Wellness', /health and wellness/i]];
  const CAMPUS = /^(oxford|regionals?|hamilton|middletown|west chester|luxembourg)$/i;
  // One club from parsed or stored plain-text fields: id digits and a name or it's dropped; every field a capped string; chips recomputed.
  const cap = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  function club(c) {
    const id = String(c?.id ?? ''), name = cap(c?.name, 120);
    if (!/^\d{1,12}$/.test(id) || !name) return null;
    const type = cap(c.type, 120), cats = (Array.isArray(c.cats) ? c.cats : []).map((x) => cap(x, 80)).filter(Boolean).slice(0, 8);
    return { id, name, type, cats, kinds: CLUB_KINDS.filter(([, re]) => [type, ...cats].some((t) => re.test(t))).map(([k]) => k),
      logo: logo(c.logo), mission: cap(c.mission, 1500) };
  }
  // The directory page -> clubs. Each group is an <li class="list-group-item">; fields are read inside it only (the page header has a logo too).
  function clubs(html) {
    const out = [];
    const seen = new Set(); // featured groups are listed twice: the first copy wins
    for (const li of String(html ?? '').split(/<li class="list-group-item"/).slice(1)) {
      const get = (re) => (re.exec(li) || [])[1] || '';
      // "Affiliated Student Organization - Oxford - Health and Wellness, Academic": the type (with its campus), then categories
      const parts = plainText(get(/<p[^>]*grey-element[^>]*>([\s\S]*?)<\/p>/), 400).split(/\s+-\s+/), n = CAMPUS.test(parts[1] || '') ? 2 : 1;
      const c = club({ id: get(/id="cb_club_(\d+)"/), name: plainText(get(/<h2[^>]*media-heading[^>]*>([\s\S]*?)<\/h2>/), 400), type: parts.slice(0, n).join(' - '),
        cats: parts.slice(n).join(' - ').split(','), logo: get(/<img[^>]*class="media-object[^"]*"[^>]*?\ssrc="([^"]*)"/),
        mission: plainText(get(/<p[^>]*id="club_\d+"[^>]*>([\s\S]*?)<\/p>/), 2000).replace(/^Mission\s*/i, '') });
      if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); }
    }
    return out;
  }
  // A stored list (chrome.storage.local): not an array -> null (refetch); every entry rebuilt through club(), bad ones dropped.
  const clubsOk = (a) => (Array.isArray(a) ? a.map(club).filter(Boolean) : null);
  // Club search: the query inside the name, type, a category or the mission, compared as norm() text (punctuation, spacing and
  // curly quotes don't matter, so an event's organizer finds its club). Name hits first; blank matches everything.
  const findClubs = (list, q, kind = '') => {
    const s = norm(q), has = (x) => norm(x).includes(s);
    return list.filter((c) => (!kind || c.kinds.includes(kind)) && (!s || [c.name, c.type, c.mission, ...c.cats].some(has))).sort((a, b) => !s ? 0 : has(b.name) - has(a.name));
  };
  // The club's soonest event not started yet (all-day, flagged or inferred as in list(): until its day ends) in the Miami Central feed, its ORGANIZER CN matched on the name.
  const nextMeeting = (c, events, now) => (events || []).filter((e) => e.org && norm(e.org) === norm(c.name)).map((e) => ({ ...e, allDay: isAllDay(e) }))
    .filter((e) => (e.allDay ? +nextDay(e.start) : +new Date(e.start)) > +now).sort((a, b) => new Date(a.start) - new Date(b.start))[0] || null;

  // Greek life. Social chapters: Miami's official chapters page (public, ~340 KB; bg.js fetches it daily, no cookies). Sections id="IFC" etc.
  // (the last of each id; earlier ones are jump links); one accordion per chapter: name label, a photo, "About Us", a table of <strong>Key</strong> rows.
  // Only the rows named in ROWS are read: officer rows (President, Advisor, Recruitment Chair, Intake Contact) and their emails never are.
  const FSL = 'https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/', CHAPTERS = `${FSL}join-our-community/chapters/`;
  const COUNCILS = ['IFC', 'Panhellenic', 'NPHC', 'MGC'];
  const ROWS = { addr: ['Address', 'Suite'], gpa: ['Average GPA', 'GPA'], founded: ['Chapter Founding', 'Local Founding'], join: ['GPA Required to Join'],
    members: ['Membership'], phil: ['National Philanthropy'], nick: ['Nickname'], social: ['Social Media'] }, WANT = new Set(Object.values(ROWS).flat());
  const fslPhoto = (src) => { try { const u = new URL(decode(String(src ?? '')), CHAPTERS); return u.href.startsWith(FSL) && /\.(jpe?g|png|webp)$/i.test(u.pathname) ? u.href : null; } catch { return null; } }; // an image file only (src="" is the page)
  const insta = (h) => { try { const u = new URL(decode(String(h ?? ''))); return u.protocol === 'https:' && /^(www\.)?instagram\.com$/.test(u.hostname) ? u.href : null; } catch { return null; } };
  // One chapter from parsed or stored fields: a name and a known council or it's dropped; links re-checked; every field a capped string.
  function chapter(c) {
    const name = cap(c?.name, 120);
    if (!name || !COUNCILS.includes(c.council)) return null;
    const o = { name, council: c.council, photo: fslPhoto(c.photo), insta: insta(c.insta), about: cap(c.about, 2000) };
    for (const k of ['nick', 'addr', 'members', 'gpa', 'join', 'founded', 'phil']) o[k] = cap(c[k], 120);
    return o;
  }
  function chapters(html) {
    html = String(html ?? '');
    const at = COUNCILS.map((k) => [k, html.lastIndexOf(`id="${k}"`)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]), out = [];
    at.forEach(([council, i], n) => {
      for (const part of html.slice(i, at[n + 1]?.[1]).split('<span class="accordion-primary__button-label">').slice(1)) {
        const e = part.indexOf('</span>'); if (e < 0) continue;
        const panel = part.slice(e).split('</accordion-container-panel>')[0], rows = {};
        for (const [, k, v] of panel.matchAll(/<td[^>]*>\s*<strong>([\s\S]*?)<\/strong>\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) {
          const key = plainText(k, 60).replace(/\s*:$/, '');
          if (WANT.has(key)) rows[key] ??= v;
        }
        const row = (k) => ROWS[k].map((x) => plainText(rows[x], 300)).find((v) => v && !/^n\/?a$/i.test(v)) || '';
        const c = chapter({ name: plainText(part.slice(0, e), 200), council, photo: (/<img[^>]*\ssrc="([^"]*)"/.exec(panel) || [])[1],
          about: /<table/i.test(panel) ? plainText(panel.split(/<table/i)[0], 3000).replace(/^About Us\s*/i, '').replace(/\S+@\S+/g, '').replace(/\s+/g, ' ').trim() : '', // no table: not a real panel
          insta: [...String(rows['Social Media'] ?? '').matchAll(/href="([^"]*)"/g)].map((m) => insta(m[1])).find(Boolean),
          ...Object.fromEntries(['nick', 'addr', 'members', 'gpa', 'join', 'founded', 'phil'].map((k) => [k, row(k)])) });
        if (c) out.push(c);
      }
    });
    return out;
  }
  const chaptersOk = (a) => (Array.isArray(a) ? a.map(chapter).filter(Boolean) : null);
  // Business and professional frats: the club directory's Registered Student Organizations named with two or three Greek letters, in a
  // professional category, without "Honor", that aren't a social chapter. tag: "Business" (Business or Accounting, not Engineering), else the field.
  const GW = 'alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|omicron|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega', GREEK_NAME = new RegExp(`^(?:${GW})\\s+(?:${GW})\\b`, 'i');
  const proGreek = (cl, chs) => {
    const social = new Set((chs || []).map((c) => norm(c.name)));
    return (cl || []).filter((c) => /^Registered Student Organization/.test(c.type) && GREEK_NAME.test(c.name) && !/honor/i.test(c.name) && !social.has(norm(c.name))
      && c.cats.some((x) => /^(Professional Greek Letter Organizations|Business|Career\/Professional)$/.test(x)))
      .map((c) => { const has = (re) => c.cats.some((x) => re.test(x)), f = c.cats.find((x) => / Career Cluster$/.test(x));
        return { ...c, tag: has(/^business$|accounting/i) && !has(/engineering/i) ? 'Business' : f ? f.replace(/ Career Cluster$/, '') : 'Professional' }; });
  };
  // Greek chips; search on name, nickname, philanthropy, about or mission; sort A to Z, most members or highest GPA (missing numbers last).
  const GREEK = [['IFC', 'Fraternities (IFC)'], ['Panhellenic', 'Sororities (Panhellenic)'], ['NPHC', 'NPHC'], ['MGC', 'Multicultural (MGC)'], ['biz', 'Business frats'], ['pro', 'Other professional']];
  const gkind = (c) => c.council || (c.tag === 'Business' ? 'biz' : 'pro'), num = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(n) ? -1 : n; };
  const findGreek = (list, q, kind = '', by = 'az') => { const s = norm(q), k = { members: 'members', gpa: 'gpa' }[by];
    return list.filter((c) => (!kind || gkind(c) === kind) && (!s || [c.name, c.nick, c.phil, c.about, c.mission].some((x) => norm(x).includes(s))))
      .sort((a, b) => !a.council - !b.council || (k ? num(b[k]) - num(a[k]) : 0) || a.name.localeCompare(b.name)); }; // chapters first

  // Sports. Club sports are the directory's "Club Sport" groups; sportTags reads gender and division off the name, and the sport is what's left.
  const sportTags = (name) => {
    const s = String(name ?? '').replace(/\u2019/g, "'"), G = /\b(wo)?men'?s'?(?!\w)/gi, gs = [...s.matchAll(G)].map((m) => (m[1] ? "Women's" : "Men's")), d = /\bD([1-3])\b/.exec(s);
    const sport = s.replace(/\bmiami university\b|\bclub\b|\bD[1-3]\b|[()]/gi, ' ').replace(G, ' ').replace(/(^|\s)(and|&)(?=\s)/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s,'-]+|[\s,'-]+$/g, '');
    return { sport: sport || s.trim(), gender: new Set(gs).size > 1 ? 'Co-ed' : gs[0] || '', div: d ? `D${d[1]}` : '' };
  };
  // Intramurals: Miami Rec's two public pages (bg.js fetches them daily, no cookies). Sign-up is on IMLeagues, only ever linked, never fetched.
  const REC = 'https://miamioh.edu/athletics-recreation/', IM_REC = `${REC}recreation/programs/intramural-sports/`, IM_ICE = `${REC}goggin-ice-center/intramural-sports/`;
  const IML = { rec: 'https://www.imleagues.com/spa/intramural/b647ae01aa324396a6e7d7ebd2e1b3a6/home', ice: 'https://www.imleagues.com/spa/intramural/0c4e992963b942c4b0fd97791e7d3abf/home' };
  const CLUB_SPORTS = `${REC}recreation/programs/club-sports.html`, semOf = (now) => (now.getMonth() < 5 || now.getMonth() === 11 ? 'Spring' : 'Fall'); // December: Fall play is over, Spring sign-up is open
  // One sport or league from parsed or stored fields: a name or it's dropped; sem Fall, Spring or '' (both); levels and registration lines capped strings.
  function im(x) {
    const name = cap(x?.name, 80);
    return name ? { name, sem: ['Fall', 'Spring'].includes(x.sem) ? x.sem : '', levels: (Array.isArray(x.levels) ? x.levels : []).map((l) => cap(l, 60)).filter(Boolean).slice(0, 8),
      fall: cap(x.fall, 200), spring: cap(x.spring, 200) } : null;
  }
  const imOk = (a) => (Array.isArray(a) ? a.map(im).filter(Boolean) : null);
  // Rec page: <toggle-campus-panel panel-title="Fall Semester"> (and Spring), each a list of sport names.
  const imRec = (html) => [...String(html ?? '').matchAll(/<toggle-campus-panel[^>]*panel-title="(Fall|Spring) Semester"[^>]*>([\s\S]*?)<\/toggle-campus-panel>/g)]
    .flatMap(([, sem, body]) => [...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].filter(([, li]) => !/<(ul|ol|strong)\b/i.test(li)).map(([, li]) => im({ name: plainText(li, 80), sem }))).filter(Boolean); // a note or nested list isn't a sport
  // Ice page: one accordion per league (its levels are the <strong> labels in its list), Curling named only in the text, and registration lines
  // ("<strong>Spring:</strong> Monday, November 16, 2026 – Friday January 29, 2027") under "Registration Dates".
  function imIce(html) {
    html = String(html ?? '');
    const r = html.search(/Registration Dates/i), reg = {};
    if (r >= 0) for (const [, k, v] of html.slice(r).matchAll(/<li>\s*<strong>\s*(Fall|Spring):?\s*<\/strong>([\s\S]*?)<\/li>/g)) reg[k.toLowerCase()] ??= plainText(v, 200).replace(/^:\s*/, '');
    const out = html.split('<span class="accordion-primary__button-label">').slice(1).map((part) => {
      const e = part.indexOf('</span>'); if (e < 0) return null;
      const panel = part.slice(e).split('</accordion-container-panel>')[0];
      return im({ name: plainText(part.slice(0, e), 80), levels: [...panel.matchAll(/<li>\s*<strong>([\s\S]*?)<\/strong>/g)].map(([, l]) => plainText(l, 60).replace(/\s*:$/, '')), ...reg });
    }).filter(Boolean);
    // ponytail: Curling has no accordion on Miami's page, only a mention; add it from the text until it gets one.
    if (out.length && /\bcurling\b/i.test(plainText(html, 1e6)) && !out.some((x) => /curling/i.test(x.name))) out.push(im({ name: 'Curling', ...reg }));
    return out;
  }
  // "Registration open" only when now is inside a window of two parsed dates (end day included) under 6 months long; a typo'd year or no dates: false.
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const regOpen = (line, now) => {
    const d = [...String(line ?? '').matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/gi)].map(([, m, day, y]) => new Date(+y, MON.indexOf(m.toLowerCase()), +day));
    if (d.length !== 2) return false;
    const end = nextDay(d[1]), six = new Date(d[0]); six.setMonth(six.getMonth() + 6);
    return d[0] <= end && end <= six && d[0] <= now && now < end;
  };

  const api = { sportTags, IM_REC, IM_ICE, IML, CLUB_SPORTS, semOf, imOk, imRec, imIce, regOpen,
    LOCALIST, DATES, MC, CLUBS, CLUB_KINDS: CLUB_KINDS.map(([k]) => k), clubs, clubsOk, findClubs, nextMeeting, CHAPTERS, GREEK, chapters, chaptersOk, proGreek, findGreek, dates, examWeek, KINDS: KINDS.map(([k, label]) => ({ k, label })), https, photo, thumb, match, standouts, notDates, fromCache, fromSaved, savedCopy, savedKey, withSaved, fromLocalist, fromIcs, icsDate, list, load, toIcs, icsName };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Campus = api;
})(typeof self !== 'undefined' ? self : globalThis);
