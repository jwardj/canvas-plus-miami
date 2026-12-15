// Miami's public campus data (event calendars, clubs, Greek chapters, intramurals): parsing and filtering only, no DOM; bg.js fetches, no cookies.
(function (root) {
  const DAY = 864e5;
  const LOCALIST = 'https://events.miamioh.edu/api/2/events';
  const CENTRAL = 'https://miamicentral.miamioh.edu/ical/miamioh/ical_miamioh.ics';
  const https = (u) => (typeof u === 'string' && /^https:\/\/[^/\\]/i.test(u) ? u : null); // links open off Canvas, so only plain https
  // Event photos: only Localist's image server, over https (Canvas pages load it, so nothing else). "/huge/" is ~10x "/big/".
  const PHOTOS = 'https://localist-images.azureedge.net';
  const photo = (u) => { try { const x = new URL(u); return x.origin === PHOTOS ? PHOTOS + x.pathname.replace('/huge/', '/big/') + x.search : null; } catch { return null; } };
  // Compact cards: Localist's square_300 crop of the same photo (banners keep photo()'s "big"). null off Localist.
  const thumb = (u) => { const p = photo(u); return p && p.replace(/\/(big|huge)\/(?=[^/]+$)/, '/square_300/'); };
  const match = (e, q) => { const s = String(q ?? '').trim().toLowerCase(); return !s || [e.title, e.org, e.place].some((x) => String(x ?? '').toLowerCase().includes(s)); };
  const standouts = (evs, n = 3, bad = new Set()) => evs.filter((e) => e.photo && !bad.has(e.photo)).sort((a, b) => b.kinds.includes('food') - a.kinds.includes('food') || a.start - b.start).slice(0, n);
  // Failed photos, {url: day it failed (days since 1970), or 0 once it failed again on a later day: dropped for good}, the newest 300. phSkip: what not to try on day.
  const phSeen = (raw) => { try { const o = JSON.parse(raw);
    return Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([, v]) => Number.isInteger(v) && v >= 0).slice(-300)); } catch { return {}; } };
  const phSkip = (seen, day) => new Set(Object.keys(seen).filter((u) => seen[u] === 0 || seen[u] === day)); // dropped, or failed today; the rest get one more try
  const phFail = (seen, url, day) => { const s = { ...seen }; delete s[url]; s[url] = seen[url] < day ? 0 : day; return s; }; // newest last
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const nextDay = (d) => { const x = startOfDay(d); x.setDate(x.getDate() + 1); return x; }; // the next calendar midnight (a DST day is 23 or 25 h)
  // Miami Central has no all-day flag: add() makes a 12:00 AM Oxford start with no end (or a midnight end) all day, on any laptop zone. Localist says all_day itself.
  const wall = (d) => new Date(+d + nyOff(+d)), midnight = (d) => d && !(wall(d).getUTCHours() || wall(d).getUTCMinutes()); // wall: Eastern, read as UTC
  const eday = (d) => { const w = wall(d); return new Date(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate()); }; // its Oxford date, local midnight
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const iso = (d) => (d && !isNaN(d) ? d.toISOString() : null);
  const STAFF = /^(faculty|staff)\b|\bfaculty (and|&) staff\b|\bemployees? only\b/i;
  const CLOSED = /^(invitation only|staff\/faculty)$/i;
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
      const tags = [...(e.filters?.event_types || []).map((t) => t.name), ...(e.tags || []), ...(e.keywords || [])].map(String), depts = (e.filters?.departments || []).map((t) => String(t.name)); // depts: For you only, never kind chips
      for (const { event_instance: i } of e.event_instances || []) {
        if (!i) continue;
        // All-day dates keep their Oxford wall date ("2026-12-12T00:00:00-05:00" is Dec 12 in any laptop zone).
        const day = (v) => {
          const m = i.all_day && /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2}))?/.exec(v || '');
          return m ? new Date(m[1], m[2] - 1, m[3], m[4] || 0, m[5] || 0, m[6] || 0).toISOString() : v;
        };
        out.push({
          id: `mu:${i.id}`, title: String(e.title || '').trim(), start: day(i.start), end: day(i.end) || null, allDay: !!i.all_day,
          place: [e.location_name, e.room_number].filter(Boolean).join(', '), org: '', type, tags, depts, url: https(e.localist_url), photo: photo(e.photo_url), src: 'mu',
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
      let s = icsDate(e.DTSTART), f = icsDate(e.DTEND);
      if (!s || isNaN(s.date)) return;
      if (!s.allDay && midnight(s.date) && (!f || midnight(f.date))) { s = { date: eday(s.date), allDay: true }; f = f && { date: eday(f.date) }; } // the day itself, as Localist's copy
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

  // The next `days` days: started today or later, not over, no staff-only; daily all-day repeats folded ("+3 more"); one copy per event.
  function list(events, now, days = 7) {
    const today = startOfDay(now), to = new Date(today); to.setDate(to.getDate() + days);
    const evs = (events || []).map((e) => ({ ...e, start: new Date(e.start), end: e.end ? new Date(e.end) : null, allDay: !!e.allDay,
      kinds: Array.isArray(e.kinds) ? e.kinds : kinds(e) })) // saved copies carry their kinds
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

  async function load(fetchFn, now = new Date()) {
    const from = startOfDay(now), to = new Date(+from + 15 * DAY);
    const get = async (u) => { const r = await fetchFn(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };
    const [mu, mc] = await Promise.allSettled([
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
    ]);
    if (mu.status === 'rejected' && mc.status === 'rejected') throw new Error(String(mu.reason?.message || mu.reason));
    return {
      events: [...(mu.value || []), ...(mc.value || [])],
      partial: mu.status === 'rejected' ? "Miami's events calendar" : mc.status === 'rejected' ? 'Miami Central' : '',
    };
  }

  // Cached events (sessionStorage, page-writable): not an array -> null; no string title and start: dropped; links re-checked; tags strings.
  const fromCache = (evs) => (Array.isArray(evs) ? evs.filter((e) => e && typeof e.title === 'string' && typeof e.start === 'string')
    .map((e) => ({ ...e, url: https(e.url), photo: photo(e.photo), tags: Array.isArray(e.tags) ? e.tags.map(String) : [], depts: Array.isArray(e.depts) ? e.depts.map(String) : [] })) : null);
  // Saved events (localStorage, page-writable): bad JSON or shapes dropped, links re-checked, anything over before today pruned.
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
  const withSaved = (feed, saved) => { const ids = new Set((feed || []).map((e) => e.id)); return [...(feed || []), ...saved.filter((e) => !ids.has(e.id))]; };
  // One event (as list() returns it) as an RFC 5545 file for the student's own calendar app; a repeat holds its first date. Nothing is sent.
  const txt = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r\n|[\r\n]/g, '\\n');
  const utc = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const ymd = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const utf8 = new TextEncoder(), fold = (line) => { let out = '', n = 0; // 75 octets a line, never splitting a UTF-8 character
    for (const ch of line) { const b = utf8.encode(ch).length; if (n + b > 75) { out += '\r\n '; n = 1; } out += ch; n += b; }
    return out; };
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
  // Club finder: Miami Central's public directory (club_signup?view=all, ~4 MB sent over ~45 s), kept 7 days by bg.js and refreshed daily; searched on the device.
  // Quick pages (30 groups each, a second or two): the default page, club sports A to Z and Z to A, professional Greek's 3 categories both ways.
  const MC = 'https://miamicentral.miamioh.edu', CLUBS = `${MC}/club_signup?view=all`, CLUBS0 = `${MC}/club_signup`, AZ = (q) => ['asc', 'desc'].map((o) => `${MC}/club_signup?${q}&order=name_${o}`);
  const SPORTS = AZ('group_type=86658'), PRO_GREEK = [6551678, 6551662, 2178290].flatMap((id) => AZ(`category_tags=${id}&group_type=25437`));
  const byId = (lists) => { const seen = new Set(); return lists.flat().filter((c) => !seen.has(c.id) && seen.add(c.id)); }; // first copy wins
  const dirAge = (at, now) => (!Number.isFinite(at) || at < 0 || at > now ? 'none' : now - at < DAY ? 'fresh' : now - at < 7 * DAY ? 'stale' : 'old'); // stale: answer now, refresh behind
  const mbText = (got, total) => { const g = Number.isFinite(got) && got > 0 ? got : 0, t = Math.max(Number.isFinite(total) && total > 0 ? total : 4e6, g); // gzip: content-length can be under the bytes read
    return `${(g / 1e6).toFixed(1)} of about ${Math.max(1, Math.round(t / 1e6))} MB`; };
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const decode = (s) => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (m, e) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  });
  const url = (s, base) => { try { return new URL(decode(String(s ?? '')), base); } catch { return null; } }; // an HTML attribute's link, or null
  // HTML -> plain text (scripts and tags dropped, entities decoded, whitespace collapsed), at most n characters. ui.js escapes it.
  const plainText = (s, n) => decode(String(s ?? '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, n);
  // Logos: only Miami Central's own /upload/ files, over https. The default "No image provided" picture and anything else: none.
  const logo = (src) => { const u = url(src, MC); return u?.origin === MC && u.pathname.startsWith('/upload/') ? u.href : null; };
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
    const out = [], seen = new Set(); // featured groups are listed twice: the first copy wins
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
  // Club search: the query in name, type, category or mission as norm() text (so an event's organizer finds its club). Name hits first.
  const findClubs = (list, q, kind = '') => {
    const s = norm(q), has = (x) => norm(x).includes(s);
    return list.filter((c) => (!kind || c.kinds.includes(kind)) && (!s || [c.name, c.type, c.mission, ...c.cats].some(has))).sort((a, b) => !s ? 0 : has(b.name) - has(a.name));
  };
  // For you: [area, Miami subject codes (MTH and STA serve every area, so they count for none), category/tag pattern, whole-word name/title words].
  const FY = [['Engineering & Computing', 'ECE CSE MME CPB CEC', /engineering|computing|computer science/i, 'engineering|engineers?|robotics|computing|computers?|coding|programming|hackathons?|software|cybersecurity'],
    ['Business', 'ACC FIN MGT MKT ISA ECO BUS ESP BLS', /^business$|farmer school|accounting|financ|marketing|entrepreneur/i, 'business|finance|financial|accounting|marketing|entrepreneurs?(hip)?|investing|investment|consulting|startups?|economics|supply chain'],
    ['Health & Sciences', 'BIO CHM KNH NSG PHY MBI', /health and science|^(natural |life |physical )?sciences?$|\bstem\b|pre-?(health|med)|nursing/i, 'biology|chemistry|physics|neuroscience|microbiology|nursing|medical|medicine|pre-?med|pre-?health|kinesiology'],
    ['Arts & Humanities', 'ENG HST ART ARC MUS THE FRE SPN PHL REL CLS COM JRN MJF', /\barts?\b(?! and science)|performing|music|theat|humanities|literature/i, 'arts?|artists?|music|musical|theatre|theater|concerts?|poetry|film|dance|choir|orchestra|jazz|gallery|history|philosophy|literature'],
    ['Social Sciences', 'ATH SOC PSY POL GEO CJS GTY FSW', /social science|psycholog|sociolog|anthropolog|political/i, 'psychology|sociology|anthropology|political|politics|geography|criminology|criminal justice|gerontology|pre-?law|model un'],
    ['Education', 'EDL EDP EDT TCE', /education|teaching/i, 'education|teaching|teachers?|tutoring|tutors?'],
    ['Undecided', '', /exploratory|advising|major exploration|career exploration/i, 'advising|undecided|exploratory|major exploration|exploring majors|choosing a major|career exploration']]
    .map(([a, codes, tag, w]) => [a, codes.split(' '), tag, new RegExp(`\\b(${w})\\b`, 'i')]);
  const AREAS = FY.map(([a]) => a);
  // Course codes ("ECE 287") -> the area with the most courses (ties: list order); no known subject: Undecided. On the device only.
  const areaOf = (codes) => { const n = FY.map(([, cs]) => (Array.isArray(codes) ? codes : []).filter((c) => cs.includes(String(c).trim().toUpperCase().split(/[^A-Z]/)[0])).length);
    return Math.max(...n) ? AREAS[n.indexOf(Math.max(...n))] : 'Undecided'; };
  // Why a club (cats, type, name) or an event (type, tags, depts, title, org) fits an area: the category, tag or department ("Engineering and Technology"), else "mentions robotics", else ''.
  const forYou = (x, area) => { const [a, , tag, word] = FY.find(([k]) => k === area) || [];
    if (!a) return ''; const t = [x.type, ...(x.cats || x.tags || []), ...(x.depts || [])].find((s) => tag.test(s || ''));
    const w = !t && [x.name, x.title, x.org].map((s) => word.exec(s || '')).find(Boolean);
    return t ? t.replace(/ Career Cluster$|^College of /g, '') : w ? `mentions ${w[0].toLowerCase()}` : ''; };
  // The club's soonest event not started yet (all-day, flagged or inferred as in list(): until its day ends) in the Miami Central feed, its ORGANIZER CN matched on the name.
  const nextMeeting = (c, events, now) => (events || []).filter((e) => e.org && norm(e.org) === norm(c.name)).map((e) => ({ ...e, allDay: !!e.allDay }))
    .filter((e) => (e.allDay ? +nextDay(e.start) : +new Date(e.start)) > +now).sort((a, b) => new Date(a.start) - new Date(b.start))[0] || null;

  // Greek life: Miami's chapters page, sections id="IFC" etc. (the last of each id), one accordion per chapter. Only ROWS keys: no officers or emails.
  const FSL = 'https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/', CHAPTERS = `${FSL}join-our-community/chapters/`;
  const COUNCILS = ['IFC', 'Panhellenic', 'NPHC', 'MGC'];
  const ROWS = { addr: ['Address', 'Suite'], gpa: ['Average GPA', 'GPA'], founded: ['Chapter Founding', 'Local Founding'], join: ['GPA Required to Join'],
    members: ['Membership'], phil: ['National Philanthropy'], nick: ['Nickname'] }, F = Object.keys(ROWS), WANT = new Set([...Object.values(ROWS).flat(), 'Social Media']);
  const fslPhoto = (src) => { const u = url(src, CHAPTERS); return u?.href.startsWith(FSL) && /\.(jpe?g|png|webp)$/i.test(u.pathname) ? u.href : null; }; // an image file only (src="" is the page)
  const insta = (h) => { const u = url(h); return u?.protocol === 'https:' && /^(www\.)?instagram\.com$/.test(u.hostname) ? u.href : null; };
  // One chapter from parsed or stored fields: a name and a known council or it's dropped; links re-checked; every field a capped string.
  function chapter(c) {
    const name = cap(c?.name, 120);
    if (!name || !COUNCILS.includes(c.council)) return null;
    return { name, council: c.council, photo: fslPhoto(c.photo), insta: insta(c.insta), about: cap(c.about, 2000), ...Object.fromEntries(F.map((k) => [k, cap(c[k], 120)])) };
  }
  const accordions = (html) => html.split('<span class="accordion-primary__button-label">').slice(1).map((p) => { const e = p.indexOf('</span>');
    return e < 0 ? null : [p.slice(0, e), p.slice(e).split('</accordion-container-panel>')[0]]; }).filter(Boolean);
  function chapters(html) {
    html = String(html ?? '');
    const at = COUNCILS.map((k) => [k, html.lastIndexOf(`id="${k}"`)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]), out = [];
    at.forEach(([council, i], n) => {
      for (const [label, panel] of accordions(html.slice(i, at[n + 1]?.[1]))) {
        const rows = {};
        for (const [, k, v] of panel.matchAll(/<td[^>]*>\s*<strong>([\s\S]*?)<\/strong>\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g)) {
          const key = plainText(k, 60).replace(/\s*:$/, '');
          if (WANT.has(key)) rows[key] ??= v;
        }
        const row = (k) => ROWS[k].map((x) => plainText(rows[x], 300)).find((v) => v && !/^n\/?a$/i.test(v)) || '';
        const c = chapter({ name: plainText(label, 200), council, photo: (/<img[^>]*\ssrc="([^"]*)"/.exec(panel) || [])[1],
          about: /<table/i.test(panel) ? plainText(panel.split(/<table/i)[0], 3000).replace(/^About Us\s*/i, '').replace(/\S+@\S+/g, '').replace(/\s+/g, ' ').trim() : '', // no table: not a real panel
          insta: [...String(rows['Social Media'] ?? '').matchAll(/href="([^"]*)"/g)].map((m) => insta(m[1])).find(Boolean),
          ...Object.fromEntries(F.map((k) => [k, row(k)])) });
        if (c) out.push(c);
      }
    });
    return out;
  }
  const GW = 'alpha|beta|gamma|delta|epsilon|zeta|eta|theta|iota|kappa|lambda|mu|nu|xi|omicron|pi|rho|sigma|tau|upsilon|phi|chi|psi|omega', GREEK_NAME = new RegExp(`^(?:${GW})\\s+(?:${GW})\\b`, 'i');
  const proGreek = (cl, chs) => {
    const social = new Set((chs || []).map((c) => norm(c.name)));
    return (cl || []).filter((c) => /^Registered Student Organization/.test(c.type) && GREEK_NAME.test(c.name) && !/honor/i.test(c.name) && !social.has(norm(c.name))
      && c.cats.some((x) => /^(Professional Greek Letter Organizations|Business|Career\/Professional)$/.test(x)))
      .map((c) => { const has = (re) => c.cats.some((x) => re.test(x)), f = c.cats.find((x) => / Career Cluster$/.test(x));
        return { ...c, tag: has(/^business$|accounting/i) && !has(/engineering/i) ? 'Business' : f ? f.replace(/ Career Cluster$/, '') : 'Professional' }; });
  };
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
  // A stored list (chrome.storage.local): not an array -> null (refetch); every entry rebuilt through club(), chapter() or im(), bad ones dropped.
  const listOk = (f) => (a) => (Array.isArray(a) ? a.map(f).filter(Boolean) : null);
  // Rec page: <toggle-campus-panel panel-title="Fall Semester"> (and Spring), each a list of sport names.
  const imRec = (html) => [...String(html ?? '').matchAll(/<toggle-campus-panel[^>]*panel-title="(Fall|Spring) Semester"[^>]*>([\s\S]*?)<\/toggle-campus-panel>/g)]
    .flatMap(([, sem, body]) => [...body.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].filter(([, li]) => !/<(ul|ol|strong)\b/i.test(li)).map(([, li]) => im({ name: plainText(li, 80), sem }))).filter(Boolean); // a note or nested list isn't a sport
  // Ice page: one accordion per league (levels: its <strong> labels) and "<strong>Spring:</strong> <dates>" lines under Registration Dates.
  function imIce(html) {
    html = String(html ?? '');
    const r = html.search(/Registration Dates/i), reg = {};
    if (r >= 0) for (const [, k, v] of html.slice(r).matchAll(/<li>\s*<strong>\s*(Fall|Spring):?\s*<\/strong>([\s\S]*?)<\/li>/g)) reg[k.toLowerCase()] ??= plainText(v, 200).replace(/^:\s*/, '');
    const out = accordions(html).map(([label, panel]) => im({ name: plainText(label, 80),
      levels: [...panel.matchAll(/<li>\s*<strong>([\s\S]*?)<\/strong>/g)].map(([, l]) => plainText(l, 60).replace(/\s*:$/, '')), ...reg })).filter(Boolean);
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

  // Miami's academic calendar (public year pages): each term's key dates and its part-of-term deadlines table. Dates are Oxford days, 'yyyy-mm-dd'.
  const ACAD = 'https://miamioh.edu/academic-programs/academic-calendar/';
  const acadUrls = (now) => { const y = now.getFullYear() - (now.getMonth() < 7); return [`${ACAD}${y}-${y + 1}.html`, `${ACAD}${y + 1}-${y + 2}.html`, `${ACAD}future-calendars/${y + 1}-${y + 2}.html`, ...(now.getMonth() === 7 ? [`${ACAD}${y - 1}-${y}.html`] : [])]; }; // this year (from August: summer is on the old year's page) and the next, wherever Miami keeps it; in August also last year's, so break mode knows spring ended
  const COLS = [['begin', /classes begin/i], ['add', /web register/i], ['drop', /without a grade/i], ['w', /with\s*"?w"?/i], ['last', /last possible day/i], ['exams', /final exam/i]];
  const ymdOf = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  // "Mon<br/>Jan 25", "Mon–Fri<br/>May 10–14", "Tue–Mon<br/>Oct 27–Nov 2" -> [from, to]; "See syllabus" -> null. yr(month): the year that month falls in.
  const dayCell = (s, yr) => { const m = plainText(s, 80).match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:\s*[–-]\s*(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(\d{1,2}))?/i);
    if (!m) return null; const a = MON.indexOf(m[1].toLowerCase()), b = m[3] ? MON.indexOf(m[3].toLowerCase()) : a;
    return [ymdOf(yr(a), a, +m[2]), m[4] ? ymdOf(yr(b), b, +m[4]) : null]; };
  function acad(html) {
    const out = new Map(), tables = [...String(html ?? '').matchAll(/<table\b[^>]*>\s*<caption>([\s\S]*?)<\/caption>([\s\S]*?)<\/table>/g)];
    for (const [, cap, body] of tables) {
      const c = plainText(cap, 120).match(/^(Fall|Winter|Spring|Summer)\b.*?\b(20\d\d)\b/i);
      if (!c) continue;
      const kind = c[1][0].toUpperCase() + c[1].slice(1).toLowerCase(), y = +c[2], id = `${kind} ${y}`;
      const yr = (m) => (kind === 'Fall' && m < 6 ? y + 1 : (kind === 'Winter' || kind === 'Spring') && m > 7 ? y - 1 : y);
      const t = out.get(id) || out.set(id, { id, kind, keys: [], parts: [] }).get(id), rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((r) => r[1]);
      if (/dates and deadlines/i.test(cap)) {
        const head = [...(rows[0] || '').matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((h) => plainText(h[1], 300)).slice(1);
        for (const r of rows.slice(1)) {
          const th = r.match(/<th\b[^>]*>([\s\S]*?)<\/th>/), tds = [...r.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((d) => d[1]);
          if (!th || !tds.length) continue;
          const name = plainText(th[1], 60), code = /^full/i.test(name) ? '' : (name.match(/\b([A-Z])$/) || [])[1];
          if (code == null) continue; // a row Miami doesn't label with a code: not guessed
          const p = { code, span: code ? name.slice(0, -1).trim() : 'Full term' };
          for (const [k, re] of COLS) { const i = head.findIndex((h) => re.test(h)), d = i >= 0 && tds[i] ? dayCell(tds[i], yr) : null; if (d) p[k] = d; }
          if (p.begin) t.parts.push(p);
        }
      } else {
        let mon = -1;
        for (const r of rows) {
          const th = r.match(/<th\b[^>]*>([\s\S]*?)<\/th>/), m = th ? MON.indexOf(plainText(th[1], 20).slice(0, 3).toLowerCase()) : -1, tds = [...r.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((d) => d[1]);
          if (m >= 0) mon = m;
          const day = tds.length === 3 && mon >= 0 && plainText(tds[0], 20).match(/^(\d{1,2})(?:\s*[–-]\s*(\d{1,2}))?$/);
          if (!day) continue;
          for (const line of tds[2].split(/<br\s*\/?>/i)) { // "Classes resume<br/>Fall registration time tickets available online": two dates
            const raw = plainText(line, 200), at = (raw.match(/\((\d{1,2}(?::\d\d)?)\s*([ap])\.?m\.?\s*ET\)/i) || []).slice(1), text = raw.replace(/\s*\([^)]*\bET\)/i, '').replace(/^Deadline to /i, 'Last day to ');
            if (text && !/faculty|grade submission/i.test(text)) t.keys.push({ d: [ymdOf(yr(mon), mon, +day[1]), day[2] ? ymdOf(yr(mon), mon, +day[2]) : null], text, at: at.length ? `${at[0]} ${at[1].toUpperCase()}M` : '' });
          }
        }
      }
    }
    return [...out.values()].filter((t) => t.keys.length || t.parts.length);
  }
  // A kept copy (chrome.storage.local) re-checked: shapes and day strings, or the term is dropped.
  const isDay = (d) => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && String(new Date(`${d}T12:00Z`).toJSON()).startsWith(d), span = (v) => Array.isArray(v) && isDay(v[0]) && (v[1] == null || isDay(v[1])) ? [v[0], v[1] ?? null] : null;
  const term = (t) => (t && typeof t.id === 'string' && /^(Fall|Winter|Spring|Summer)$/.test(t.kind) && new RegExp(`^${t.kind} 20\\d\\d$`).test(t.id) && Array.isArray(t.keys) && Array.isArray(t.parts) ? { id: t.id, kind: t.kind,
    keys: t.keys.filter((k) => k && span(k.d) && typeof k.text === 'string').map((k) => ({ d: span(k.d), text: k.text.slice(0, 200), at: /^\d{1,2}(:\d\d)? [AP]M$/.test(k.at) ? k.at : '' })),
    parts: t.parts.filter((p) => p && /^[A-Z]?$/.test(p.code) && typeof p.span === 'string' && span(p.begin)).map((p) => ({ code: p.code, span: p.span.slice(0, 40), ...Object.fromEntries(COLS.map(([k]) => [k, span(p[k])]).filter(([, v]) => v)) })) } : null);
  // The dates that matter from today on, soonest first: key dates (full-term ones only with Full term ticked) and each ticked part's deadlines, in sentences.
  const PART_LINES = { begin: 'classes begin', add: 'Last day to add or drop a % class online', drop: 'Last day to drop a % class without a W, or switch to credit/no credit', w: 'Last day to drop a % class with a W', last: 'Last day of % classes', exams: 'Final exams for % classes' };
  const oxDay = (now) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now); // today in Oxford, 'yyyy-mm-dd': deadlines are ET
  function acadDays(terms, on, now) {
    const today = oxDay(now), seen = new Set(), out = [];
    let t; // the term each line belongs to (Winter 2027), for lines that don't name it
    const add = (d, text, at = '', code = '') => { const k = `${d[0]}|${text.toLowerCase()}`; if ((d[1] || d[0]) >= today && !seen.has(k)) { seen.add(k); out.push({ d: d[0], to: d[1], text, at, code, term: t.id, label: new RegExp(`\\b${t.kind}\\b`, 'i').test(text) ? text : `${t.id}: ${text[0].toLowerCase()}${text.slice(1)}` }); } }; // label: the term named unless the text does ("full-term" doesn't)
    for (t of terms || []) {
      const full = t.kind === 'Fall' || t.kind === 'Spring' ? 'full-semester' : 'full-term';
      for (const k of t.keys) if (on.has('') || !/full-(semester|term)/i.test(k.text)) add(k.d, k.text, k.at);
      for (const p of t.parts) if (on.has(p.code)) for (const k of Object.keys(PART_LINES)) {
        if (!p[k] || (!p.code && (k === 'begin' || k === 'last' || k === 'exams'))) continue; // the key dates already say these for the full term
        const what = p.code ? `${p.code}-term` : full, line = PART_LINES[k].replace('%', what);
        add(p[k], line[0] === 'c' ? `${what[0].toUpperCase()}${what.slice(1)} ${line}` : line, k === 'add' || k === 'drop' || k === 'w' ? '11:59 PM' : '', p.code);
      }
    }
    return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  }
  // Parts of term a course's Canvas dates match (start within 3 days of the part's first class, end within 3 days before to 14 after its last): ticked for the student.
  const acadAuto = (terms, spans, now) => { const today = now ? oxDay(now) : ''; const day = (s) => +new Date(`${String(s).slice(0, 10)}T12:00`), near = (a, b, lo, hi) => a - b >= lo * DAY && a - b <= hi * DAY;
    return new Set((terms || []).flatMap((t) => t.parts.filter((p) => p.code && p.last && (p.last[1] || p.last[0]) >= today && (spans || []).some(([s, e]) => near(day(s), day(p.begin[0]), -3, 3) && near(day(e), day(p.last[0]), -3, 14))).map((p) => p.code))); };
  // Miami's final exam week is on today (Oxford): a term's full-term exam days on the calendar page.
  const examWeek = (terms, now) => (terms || []).some((t) => t.parts.some((p) => !p.code && p.exams && p.exams[0] <= oxDay(now) && oxDay(now) <= (p.exams[1] || p.exams[0])));
  // Break mode: Oxford's today is after a term's last exam (or class) day and before the next term's first class. Winter and Summer only count once a Canvas course
  // (spans: start, end) starts with them. The next term a course starts in is listed, else the terms up to the next one that counts (none ahead: null). A term ends
  // on its last exam or class day, else its "Classes end" date; with none known it never ends. finals: the student's finals are still on Canvas. till, terms: what's listed.
  const TERM = { Fall: ['Fall semester', 'Enjoy the break.'], Spring: ['Spring semester', 'Enjoy the summer.'], Winter: ['Winter Term', 'Rest up before spring.'], Summer: ['Summer term', 'Enjoy the time off before fall.'] }, noon = (d) => Date.parse(`${String(d).slice(0, 10)}T12:00Z`);
  function brk(terms, now, spans = [], finals = false) {
    const today = oxDay(now), end = (p) => (p.exams || p.last)?.filter(Boolean).at(-1);
    const ts = (terms || []).filter((t) => t.parts.length).map((t) => ({ id: t.id, kind: t.kind, from: t.parts.map((p) => p.begin[0]).sort()[0], to: t.parts.map(end).filter(Boolean).sort().at(-1) || t.keys.find((k) => /^classes end/i.test(k.text))?.d[0] || null })).sort((a, b) => (a.from < b.from ? -1 : 1));
    const takes = (x) => spans.some(([s]) => Math.abs(noon(s) - noon(x.from)) <= 3 * DAY), counts = (x) => x.kind === 'Fall' || x.kind === 'Spring' || takes(x);
    const ahead = ts.filter((x) => x.from > today), mine = ahead.find(takes), i = ahead.findIndex(counts), next = mine ? [mine] : i < 0 ? [] : ahead.slice(0, i + 1);
    const done = ts.filter((x) => x.to && x.to < today && counts(x)).sort((a, b) => (a.to < b.to ? -1 : 1)).at(-1);
    if (finals || !done || !next.length || ts.some((x) => x.from <= today && (!x.to || today <= x.to) && counts(x))) return null;
    const day = (d) => new Date(noon(d)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }), n = (d) => Math.round((noon(d) - noon(today)) / DAY);
    return { head: `${TERM[done.kind][0]}'s done. ${TERM[done.kind][1]}`, next: next.map((x) => `${TERM[x.kind][0]} starts ${day(x.from)} (${n(x.from) === 1 ? 'tomorrow' : `${n(x.from)} days`})`), till: next.at(-1).from, terms: next.map((x) => x.id) };
  }

  const api = { ACAD, acadUrls, acad, acadOk: listOk(term), acadDays, acadAuto, brk, sportTags, IM_REC, IM_ICE, IML, CLUB_SPORTS, semOf, imOk: listOk(im), imRec, imIce, regOpen,
    LOCALIST, MC, CLUBS, CLUBS0, SPORTS, PRO_GREEK, byId, dirAge, mbText, CLUB_KINDS: CLUB_KINDS.map(([k]) => k), clubs, clubsOk: listOk(club), findClubs, AREAS, areaOf, forYou, nextMeeting, CHAPTERS, GREEK, chapters, chaptersOk: listOk(chapter), proGreek, findGreek, examWeek, KINDS: KINDS.map(([k, label]) => ({ k, label })), https, photo, thumb, match, standouts, phSeen, phSkip, phFail, fromCache, fromSaved, savedCopy, savedKey, withSaved, fromLocalist, fromIcs, icsDate, list, load, toIcs, icsName };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Campus = api;
})(typeof self !== 'undefined' ? self : globalThis);
