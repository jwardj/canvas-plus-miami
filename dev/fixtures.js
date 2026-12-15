// Synthetic Canvas planner items shaped like GET /api/v1/planner/items, dated relative to "now"
// so the dev page always looks current. No real student data lives in this repo.
(function (root) {
  const courses = { 101: { code: 'ECE 287' }, 102: { code: 'ECE 304' }, 103: { code: 'ECE 306' }, 104: { code: 'ECE 345' }, 105: { code: 'ENG 313' }, 106: { code: 'ECE 306', section: 'L' } };
  const colors = { course_101: '#008400', course_102: '#0B874B', course_103: '#0076B8', course_104: '#254284', course_105: '#177B63', course_106: '#1770AB' }; // Canvas-default-like greens and blues, too close: Docket's palette takes over
  const at = (now, days, h, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
  // ponytail: Eastern midnight as EST (05:00Z); fixtures are December, add EDT if they ever move.
  const eastern = (now, days) => { const d = new Date(now); d.setDate(d.getDate() + days); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 5)).toISOString(); };
  let n = 0;
  const item = (course, type, title, due, pts, sub = {}, extra = {}) => ({
    plannable_id: ++n, plannable_type: type, course_id: course, context_type: 'Course', context_name: courses[course]?.code,
    plannable_date: due, html_url: `/courses/${course}/${type}s/${n}`, planner_override: null,
    submissions: type === 'assignment' || type === 'quiz' || type === 'discussion_topic' ? { submitted: false, graded: false, missing: false, late: false, excused: false, ...sub } : false,
    plannable: { id: n, title, due_at: due, points_possible: pts }, ...extra,
  });
  function fixture(now = new Date()) {
    n = 0;
    return [
      item(104, 'assignment', 'Homework 11: Joint distributions', at(now, -2, 23, 59), 30, { missing: true }),
      // Overdue triage: Canvas still takes Lab 10 until tomorrow night and Lab 12 until tonight; Homework 11 has no close date. Lab 9 (below) is closed.
      item(101, 'assignment', 'Lab 10 prelab: UART receiver', at(now, -1, 8), 10, {}, { plannable: { id: 2, title: 'Lab 10 prelab: UART receiver', due_at: at(now, -1, 8), points_possible: 10, lock_at: at(now, 1, 23, 59) } }),
      item(105, 'assignment', 'Proposal memo, final draft', at(now, 0, 17), 50),
      item(103, 'discussion_topic', 'Final exam reflection post', at(now, 0, 23, 59), 5, {}, { plannable: { id: 4, title: 'Final exam reflection post', due_at: at(now, 0, 23, 59), points_possible: 5, unread_count: 3 } }),
      item(102, 'quiz', 'Quiz 9: MOSFET small-signal model', at(now, 1, 9), 15),
      item(101, 'assignment', 'Final demo video and bitstream upload', at(now, 2, 23, 59), 40),
      item(104, 'assignment', 'Homework 12: Central limit theorem', at(now, 3, 23, 59), 30),
      item(102, 'assignment', 'Lab 11 report: Common-source amplifier', at(now, 4, 23, 59), 50),
      item(103, 'assignment', 'Problem set 13: Z-transform and ROC', at(now, 5, 11, 59), 20),
      item(105, 'assessment_request', 'Peer review: two proposal memos', at(now, 6, 23, 59), null),
      item(101, 'assignment', 'Final project report', at(now, 9, 23, 59), 100),
      item(104, 'calendar_event', 'Final exam, Benton 102', at(now, 10, 8), null),
      // Events and announcements never count as overdue: a past lecture drops out, an announcement never shows.
      item(103, 'calendar_event', 'Lecture: review session', at(now, -1, 9), null),
      item(102, 'announcement', 'Lab 11 room change', at(now, -1, 9), null),
      // All-day, no all_day_date: Canvas sends midnight in the student's Canvas zone (Eastern), e.g. 2026-12-14T05:00:00Z.
      item(105, 'calendar_event', 'Reading day, no classes', eastern(now, 3), null, {}, { plannable: { title: 'Reading day, no classes', all_day: true } }),
      item(101, 'calendar_event', 'ECE 287 Final Exam', at(now, 0, 10), null, {}, { plannable: { title: 'ECE 287 Final Exam', start_at: at(now, 0, 10), end_at: at(now, 0, 12), location_name: 'Benton 102' } }),
      item(null, 'planner_note', 'Email Prof. about final grade', at(now, 12, 12), null, {}, { context_type: undefined, context_name: undefined, html_url: '/api/v1/planner_notes/42' }),
      item(101, 'assignment', 'Optional: FPGA timing bonus challenge', null, 5),
      item(103, 'assignment', 'Problem set 12: DTFT', at(now, -3, 23, 59), 20, { submitted: true, graded: true, has_feedback: true, submitted_at: at(now, -3, 21, 42), score: 18 }, { new_activity: true }),
      item(102, 'quiz', 'Quiz 8: BJT biasing', at(now, -6, 9), 15, { submitted: true }),
      item(105, 'assignment', 'Reading response 9', at(now, -1, 23, 59), 10, { submitted: true, late: true, submitted_at: at(now, 0, 1, 15) }),
      item(102, 'quiz', 'Quiz 10: Frequency response', at(now, 0, 0, 30), 10, { submitted: true, submitted_at: at(now, 0, 0, 20) }), // done this week
      // An exam inside the runway: 4 days out, same day as Lab 11, so it's the heaviest day.
      item(102, 'quiz', 'Midterm 2: Amplifiers and frequency response', at(now, 4, 18), 100),
      // qa30: an event at exactly midnight starts that day (12:00 AM tomorrow, not "Midnight" today); a take-home exam running since yesterday stays "today".
      item(102, 'calendar_event', 'Take-home exam window opens', at(now, 1, 0), null, {}, { plannable: { title: 'Take-home exam window opens', start_at: at(now, 1, 0), end_at: at(now, 1, 2) } }),
      item(103, 'calendar_event', 'Take-home midterm exam', at(now, -1, 9), null, {}, { plannable: { title: 'Take-home midterm exam', start_at: at(now, -1, 9), end_at: at(now, 1, 9) } }),
      // Closed: lock date passed, so it folds into "old or closed" with Lab 4 (missing_submissions, 40 days late).
      item(101, 'assignment', 'Lab 9 prelab: SPI master', at(now, -5, 23, 59), 10, { missing: true }, { plannable: { id: 26, title: 'Lab 9 prelab: SPI master', due_at: at(now, -5, 23, 59), points_possible: 10, lock_at: at(now, -2, 23, 59) } }),
      // Personal calendar events: no course, and Canvas puts the student's own name in context_name. Two finals, two Study first rows.
      item(null, 'calendar_event', 'CHM 141 Final Exam', at(now, 8, 8), null, {}, { context_type: 'User', context_name: 'Alex Rivera', html_url: '/calendar?event_id=27' }),
      item(null, 'calendar_event', 'PHY 191 Final Exam', at(now, 9, 13), null, {}, { context_type: 'User', context_name: 'Alex Rivera', html_url: '/calendar?event_id=28' }),
      // The school's own calendar (an Account event) keeps its name; an exam Canvas gave no end time stays listed 3 h after it starts.
      item(null, 'calendar_event', 'Residence halls close for winter break', at(now, 11, 12), null, {}, { context_type: 'Account', context_name: 'Miami University', html_url: '/calendar?event_id=30' }),
      item(null, 'calendar_event', 'STA 261 Final Exam', at(now, 12, 8), null, {}, { context_type: 'User', context_name: 'Alex Rivera', html_url: '/calendar?event_id=31' }),
      // qa37: the ECE 306 lab shares the lecture's short code ("ECE 306 L FS26" vs "ECE 306 A FS26"): its own course everywhere.
      // Its prelab was due at 6 AM today, still open: one more overdue, never in the week bar. Lab 11 was done this week.
      item(106, 'assignment', 'Lab 12 prelab: DFT in MATLAB', at(now, 0, 6), 10, {}, { plannable: { id: 29, title: 'Lab 12 prelab: DFT in MATLAB', due_at: at(now, 0, 6), points_possible: 10, lock_at: at(now, 0, 23, 59) } }),
      item(106, 'assignment', 'Lab 11 writeup: Sampling', at(now, -2, 17), 20, { submitted: true, submitted_at: at(now, -2, 16, 5) }),
    ];
  }
  // GET /api/v1/users/self/missing_submissions: Assignment objects. One is older than the planner's 28-day window,
  // one (id 1) is Homework 11, already in the planner, so it must show once.
  const missing = (now = new Date()) => [
    { id: 1, name: 'Homework 11: Joint distributions', due_at: at(now, -2, 23, 59), points_possible: 30, course_id: 104, html_url: '/courses/104/assignments/1', submission_types: ['online_upload'] },
    { id: 900, name: 'Lab 4 report: Op-amp filters', due_at: at(now, -40, 23, 59), points_possible: 25, course_id: 102, html_url: '/courses/102/assignments/900', submission_types: ['online_upload'] },
  ];
  // Synthetic campus calendars in the two real formats: Localist JSON (events.miamioh.edu) and the
  // CampusGroups .ics that Miami Central publishes. Made-up events, real shapes.
  function campus(now = new Date()) {
    const t = (days, h, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d; };
    const z = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); // 20261211T230000Z
    let id = 0;
    const lo = (title, start, mins, place, type, extra = {}) => ({ event: {
      id: ++id, title, status: 'live', private: false, location_name: place, room_number: '', localist_url: `https://events.miamioh.edu/event/demo-${id}`,
      filters: { event_types: type ? [{ name: type }] : [] }, tags: [], keywords: [],
      event_instances: [{ event_instance: { id: 1000 + id, start: start.toISOString(), end: mins ? new Date(+start + mins * 6e4).toISOString() : null, all_day: false } }], ...extra } });
    const localist = { events: [
      lo('Winter Jazz Ensemble Concert', t(0, 19, 30), 90, 'Hall Auditorium', 'Arts & Entertainment'),
      lo('Career Fair Prep: Resume Review Drop-ins', t(1, 13), 120, 'Armstrong Student Center, 3020', 'Career'),
      lo('Faculty and Staff: Benefits Q&A', t(1, 10), 60, 'Roudebush Hall', 'Meetings & Conferences'),
      lo('Public Skate', t(2, 15, 15), 105, 'Goggin Ice Center', 'Reception & Social'),
      lo("Women's Basketball vs. Ball State", t(3, 19), 120, 'Millett Hall', 'Athletics'),
      lo('Mindful Monday Yoga', t(4, 12, 10), 30, 'Rec Center Studio B', 'Health & Wellness'),
      lo('Engineering Research Talk: Low-Power Sensors', t(5, 16), 60, 'Benton Hall 102', 'Lectures & Presentations'),
    ] };
    const ve = (uid, title, start, mins, org, place, type, tags) => ['BEGIN:VEVENT', `ORGANIZER;CN="${org}":mailto:noreply@example.edu`,
      'CATEGORIES;X-CG-CATEGORY=club_acronym:DEMO', `CATEGORIES;X-CG-CATEGORY=event_type:${type}`, `CATEGORIES;X-CG-CATEGORY=event_tags:${tags}`,
      `DTSTART:${z(start)}`, `DTEND:${z(new Date(+start + mins * 6e4))}`, `UID:demo-${uid}@example`, `SUMMARY;ENCODING=QUOTED-PRINTABLE:${title}`,
      `LOCATION:${place}`, `URL:https://miamicentral.miamioh.edu/rsvp?id=${uid}`, 'END:VEVENT'].join('\r\n');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0',
      ve(1, 'General Body Meeting', t(0, 18), 60, 'Robotics Club', 'Benton Hall 006, 501 E. High Street, Oxford, OH 45056, United States', 'Meeting', 'Open to all students,Meet new people'),
      ve(2, 'Pizza and Board Games Night', t(0, 20), 120, 'Tabletop Gaming Society', 'Armstrong Room 1082 , 501 E. High Street, Oxford, OH 45056, United States', 'Social event', 'Free,Food provided,Meet new people'),
      ve(3, 'Hackathon Kickoff', t(1, 17), 180, 'Society of Women in Computing', 'McVey Data Science Building', 'Workshops and Training', 'Career oriented,Food provided'),
      ve(4, 'Officer Retreat', t(1, 9), 240, 'Student Government', 'Sign in to download the location', 'Meeting', 'Invitation only'),
      ve(5, 'Service Saturday: Oxford Food Pantry', t(2, 10), 180, 'Volunteer Corps', 'Oxford Community Choice Pantry', 'Service and Fundraising', 'Service/ volunteer,Meet new people'),
      ve(6, 'Open Mic Night', t(3, 21), 120, 'Poetry Collective', 'Brick Street Commons', 'Arts and Entertainment', 'Performing arts,Free'),
      ve(7, 'Intramural Broomball', t(4, 22), 60, 'Recreational Sports', 'Goggin Ice Center, 501 E. High Street, Oxford, OH 45056, United States', 'Athletics and Recreation', 'Open to all students'),
      ve(8, 'Info Session: Co-op and Internship Search', t(5, 17, 30), 60, 'Center for Career Exploration', 'Armstrong Pavilion', 'Workshops and Training', 'Career oriented,Food provided'),
      ve(10, 'Chapter Meeting', t(2, 19), 60, 'Kappa Omicron Tau', 'Farmer School of Business 1000', 'Meeting', 'Open to all students'),
      ve(9, 'Late Night Study Break', t(6, 22), 120, 'Student Engagement and Activities', 'King Library', 'Social event', 'Free,Food provided'),
      'END:VCALENDAR'].join('\r\n');
    // The Provost's academic calendar (same Localist shape): all-day dates are one instance per day, wall date with Oxford's offset.
    const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T00:00:00-05:00`;
    const days = (title, from, to) => ({ event: { id: ++id, title, status: 'live', private: false, localist_url: `https://events.miamioh.edu/event/demo-${id}`,
      event_instances: Array.from({ length: to - from + 1 }, (_, i) => ({ event_instance: { id: 1000 * id + i, start: ymd(t(from + i, 0)), end: null, all_day: true } })) } });
    const provost = { events: [
      days('Last Day of Fall Semester Classes', -10, -10),
      days('Final Exam Week', 0, 3),
      days('Winter Break for Students', 5, 20),
      lo('Fall Commencement Ceremony', t(2, 15), 120, 'Millett Hall', ''),
    ] };
    return { localist, ics, provost };
  }
  // GET /api/v1/courses/:id/users?enrollment_type[]=teacher&enrollment_type[]=ta&include[]=email&include[]=enrollments, made-up people.
  // ECE 304's professor hides his email (the syllabus has it); ECE 345 has no address anywhere (Message in Canvas only).
  const u = (id, name, type, email) => ({ id, name, sortable_name: name.split(' ').reverse().join(', '), ...(email ? { email } : {}), enrollments: [{ type }] });
  const users = {
    101: [u(201, 'Dana Whitfield', 'TeacherEnrollment', 'whitfid@miamioh.edu'), u(202, 'Marcus Bell', 'TaEnrollment', 'bellm4@miamioh.edu'), u(203, 'Ines Ortega', 'TaEnrollment', 'ortegai@miamioh.edu')],
    102: [u(204, 'Rahul Mehta', 'TeacherEnrollment'), u(205, 'Grace Lin', 'TaEnrollment', 'ling7@miamioh.edu')],
    103: [u(206, 'Tom Becker', 'TeacherEnrollment', 'beckert@miamioh.edu')],
    104: [u(207, 'Elena Petrova', 'TeacherEnrollment'), u(208, 'Sam Okafor', 'TaEnrollment')],
    105: [u(209, 'Claire Hughes', 'TeacherEnrollment', 'hughesc@miamioh.edu')],
  };
  // GET /api/v1/courses/:id?include[]=syllabus_body
  const syllabi = {
    102: '<h2>ECE 304 Electronics</h2><p>Instructor: Dr. Rahul Mehta, EGB 251. Email: <a href="mailto:mehtar@miamioh.edu">mehtar@miamioh.edu</a></p><p>Department office: eceoffice@miamioh.edu</p>',
    104: '<p>Instructor: Dr. Elena Petrova. Message me through Canvas Inbox.</p><p>Registration questions: eceoffice@miamioh.edu</p>',
  };
  // GET /api/v1/courses?enrollment_state=active&include[]=total_scores: one per Study first state. ECE 287 sits near the B line,
  // ECE 304 well above it, ECE 306 hides totals (no score fields), ECE 345 is far below. The null and junk entries must be skipped.
  const en = (score, grade) => [{ type: 'student', enrollment_state: 'active', ...(score === undefined ? {} : { computed_current_score: score, computed_current_grade: grade }) }];
  const scores = { 101: en(78.6, 'C+'), 102: en(91.2, 'A-'), 103: en(), 104: en(55, 'F'), 105: en(86.4, 'B') };
  const rawCourses = [...Object.entries(courses).map(([id, c]) => ({ id: +id, course_code: `${c.code} ${c.section || 'A'} FS26`, name: c.code, enrollments: scores[id], ...(id === '105' ? { start_at: '2026-10-21T04:00:00Z', end_at: '2026-12-11T04:59:00Z' } : {}) })), null, 'junk'];
  // Peek: GET /api/v1/courses/:c/assignments/:id?include[]=submission (or the quiz / discussion topic), by title. Made-up text in Canvas's
  // own HTML (an image, an inline style and a script the cleaner must drop); anything not listed answers with no instructions.
  const crit = (description, points) => ({ id: `_${points}${description.length}`, description, long_description: '', points, ratings: [] });
  const details = {
    'Lab 11 report: Common-source amplifier': { id: 8, points_possible: 50, submission_types: ['online_upload'], lock_at: null, submission: { workflow_state: 'unsubmitted', score: null },
      description: '<h3>What to turn in</h3><p>One PDF report for the <strong>common-source amplifier</strong> lab. Use the <a href="https://example.edu/ece304/report-template">report template</a> and keep it under 6 pages.</p>'
        + '<ul><li>Measured and simulated gain at 1 kHz, in one table</li><li>Bode plot from 100 Hz to 1 MHz, with the &minus;3&nbsp;dB points marked</li><li>Two paragraphs on why the measured gain is lower</li></ul>'
        + '<p style="color:red">Late reports lose 10% per day.</p><img src="https://example.edu/tracker.png" alt=""><script>alert(1)</script>'
        + '<p>Your lab data sheet: <a class="instructure_file_link" href="/courses/102/files/77/download">lab11-datasheet.xlsx</a></p>',
      rubric: [crit('Gain table: measured vs simulated', 15), crit('Bode plot with -3 dB points', 15), crit('Discussion of the gain gap', 15), crit('Formatting and figures', 5)] },
    'Final exam reflection post': { id: 4, title: 'Final exam reflection post', message: '<p>Before the final, post <em>one</em> topic you feel solid on and one you want to review. Reply to two classmates.</p><p>Use the prompts sheet if you are stuck.</p>',
      attachments: [{ id: 501, display_name: 'reflection-prompts.pdf', filename: 'reflection-prompts.pdf', url: '/files/501/download' }],
      assignment: { id: 41, points_possible: 5, submission_types: ['discussion_topic'], rubric: [crit('Original post names two topics', 3), crit('Two replies', 2)] } },
    'Quiz 9: MOSFET small-signal model': { id: 5, title: 'Quiz 9: MOSFET small-signal model', points_possible: 15, time_limit: 30, allowed_attempts: 1,
      description: '<p>Ten questions on the small-signal model. 30 minutes, one attempt. A formula sheet is <b>not</b> allowed.</p>' },
    'Homework 11: Joint distributions': { id: 1, points_possible: 30, submission_types: ['online_upload', 'online_text_entry'], submission: { workflow_state: 'unsubmitted', missing: true },
      description: '<p>Problems 5.2, 5.7, 5.11 and 5.19 from the textbook. Show your work; a final answer alone gets no credit.</p><ol><li>Scan to one PDF</li><li>Upload it here</li></ol>' },
  };
  // Miami Central's club directory (club_signup?view=all) in its real markup: one <li> per group. Made-up groups and people.
  // Five share a name with an organizer in campus().ics, so their "Next meeting" shows. Some have no logo (the default picture).
  function clubPage() {
    const h = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const mine = [
      ['Robotics Club', 'Registered Student Organization', 'Academic, Engineering and Technology Career Cluster', 'We design, build and program robots for regional competitions. No experience needed: new members learn soldering, CAD and embedded C in the fall build season, then pick a subteam. Meetings are open to every major.', 1],
      ['Tabletop Gaming Society', 'Registered Student Organization', 'Recreation, Social', 'Board games, card games and tabletop role-playing every week. Bring a game or learn one of ours; the shelf has over two hundred titles and someone is always happy to teach the rules.', 0],
      ['Volunteer Corps', 'Registered Student Organization', 'Service and Philanthropy, Civic Engagement', 'Weekend service projects with local partners: the food pantry, park cleanups and after-school tutoring. Sign up for one shift or lead a project of your own.', 2],
      ['Poetry Collective', 'Registered Student Organization', 'Arts and Performance', 'A workshop for writers of every kind of verse. We share drafts, host open mic nights and publish a small chapbook each spring.', 0],
      ['Club Ultimate Frisbee', 'Club Sport', 'Club Sport', 'Competitive and recreational ultimate. Practices three nights a week at the turf fields; we travel to tournaments in the spring.', 3],
      ['Society of Women in Computing', 'Registered Student Organization', 'Career/Professional, Academic', 'Mentoring, resume nights and company visits for students in computing majors and anyone interested in tech careers.', 1],
      ['Gamma Delta Rho', 'Fraternity & Sorority Organization', 'Interfraternity Council', 'A social fraternity focused on scholarship and service.', 0],
      ['Lantern Festival Association', 'Registered Student Organization', 'Cultural and Diversity', 'Celebrating East Asian culture through food, dance and the yearly lantern festival on the hub.', 2],
      ['Quiet Hours Meditation Group', 'Registered Student Organization', 'Health and Wellness, Religious Spiritual and Secular', 'Guided meditation twice a week, open to all faiths and none. Mats provided.', 0],
      ['Campus Radio Collective', 'Student Media', '', 'Student-run radio: shows, live sets and campus news. Training starts every semester.', 3],
      ['Entrepreneurship Club', 'Registered Student Organization', 'Business, Career/Professional', 'Pitch nights, founder talks and a spring startup weekend.', 1],
      ['Undergraduate Math Circle', 'Registered Student Organization', 'Academic', '', 0],
      // Greek life's business and professional frats come from here (made-up letters); the last two never show there (honor society, a social chapter).
      ['Kappa Omicron Tau', 'Registered Student Organization', 'Career/Professional, Business, Professional Greek Letter Organizations', 'A co-ed business fraternity: case competitions, resume reviews and alumni mentors in finance, marketing and supply chain. Rush is open to every major each fall and spring.', 2],
      ['Rho Xi Beta', 'Registered Student Organization', 'Academic, Business, Accounting and Financial Services Career Cluster', 'The accounting and finance honorary fraternity in all but name: firm visits every Friday and a CPA exam study group.', 1],
      ['Theta Zeta Nu', 'Registered Student Organization', 'Career/Professional, Engineering and Technology Career Cluster, Business', 'A professional engineering fraternity. Members build a service project each year and tour plants across Ohio.', 3],
      ['Upsilon Psi Mu', 'Registered Student Organization', 'Professional Greek Letter Organizations, Health and Science Career Cluster', 'Pre-health students preparing for medical, dental and physician assistant programs together.', 0],
      ['Omicron Lambda Honor Society', 'Registered Student Organization', 'Career/Professional, Academic', 'Invitation only.', 0],
      ['Gamma Epsilon Xi', 'Registered Student Organization', 'Career/Professional', 'Also listed on the chapters page as a social fraternity.', 0],
    ];
    const topics = ['Astronomy', 'Birding', 'Chess', 'Climbing', 'Cycling', 'Debate', 'Film', 'Fencing', 'Gardening', 'Hiking', 'Improv', 'Jazz', 'Knitting', 'Linguistics', 'Mock Trial', 'Origami', 'Photography', 'Rowing', 'Sailing', 'Sketching', 'Swing Dance', 'Trivia', 'Ukulele', 'Woodworking'];
    // Club sports (made-up teams): three hockey teams that group together, names spelled the ways Miami Central's are (Mens, Women's, a division).
    const sports = [["Men's Club Ice Hockey D2", 'Two leagues of club hockey, home games at the ice arena on Friday nights.', 1], ['Mens Club Ice Hockey D3', 'A developmental hockey team for players moving up from high school club play.', 0],
      ["Miami University Women's Ice Hockey Club", 'Competitive women\'s hockey with a full fall and spring schedule.', 2], ['Club Rugby', 'Fifteens in the fall and sevens in the spring. No experience needed.', 3],
      ['Womens Club Volleyball D1', 'Travels to regional tournaments; tryouts each fall.', 0]].map(([n, m, l]) => [n, 'Club Sport', 'Club Sport', m, l]);
    const all = [...mine, ...topics.map((t, i) => [`${t} Club`, 'Registered Student Organization', i % 3 ? 'Recreation' : 'Arts and Performance', `Students who enjoy ${t.toLowerCase()} meet weekly. Beginners welcome.`, i % 4]), ...sports];
    const li = ([name, type, cats, mission, logo], i) => `<li class="list-group-item">
      <div class="media"><input type="checkbox" class="cb_club" id="cb_club_${7000 + i}" name="cb_club" value="${7000 + i}">
      <div class="media-left"><img class="media-object media-object--bordered" width="80px" height="80px" alt="${logo ? h(name) : 'No image provided'}" src="${logo ? `/upload/miamioh/2026/demo_logo_${i}.png` : '/images/listing-default.png'}" onError="this.src='/images/listing-default.png'"></div>
      <div class="media-body"><h2 class="media-heading header-cg--h4"><a href="https://miamicentral.miamioh.edu/student_community?a=1&club_id=${7000 + i}">
        ${h(name)}
      </a></h2>
      <p class="h5 media-heading grey-element">
        ${h(type)} - Oxford
        ${cats ? `
        - ${h(cats)}` : ''}
      </p>
      ${mission ? `<p style="display:none" class="noOutlineOnFocus" tabindex="0" id="club_${7000 + i}"> <strong>Mission</strong><br> ${h(mission)} </p>` : ''}
      Contact: <a title="Send a Message to Demo Officer ${i}" href="#">Demo Officer ${i}</a></div></div></li>`;
    return `<html><body><img src="/upload/miamioh/MiamiCentralLogo_demo.png"><ul class="list-group">${all.map(li).join('\n')}</ul></body></html>`;
  }
  // Miami's Greek chapters page in its real markup: council sections (each id twice: a jump link, then the section), one accordion per chapter,
  // a photo, About Us and a table. Made-up chapters, addresses and people; officer rows are there so they can be shown never to leak.
  function chapterPage() {
    const ch = ([name, rows, about, img]) => `<div class="accordion-primary__accordion"><h3><accordion-container-header-button class="accordion-primary__button">
      <span class="accordion-primary__button-label">${name}</span></accordion-container-header-button></h3><accordion-container-panel><div class="accordion-primary--body">
      ${img ? `<p><img alt="${name} members." class="leftImage" src="../../_images/chapters/${img}.jpg"/></p>` : '<p>&#160;</p>'}${about ? `<h3>About Us</h3><p>${about}</p>` : ''}
      <table class="footable"><caption>About ${name}</caption><tbody>${Object.entries(rows).map(([k, v]) => `<tr>\n<td><strong>${k}</strong></td>\n<td>${v}</td>\n</tr>`).join('')}
      <tr><td><strong>President</strong></td><td>Demo Officer, <a href="mailto:officer@example.edu">officer@example.edu</a></td></tr></tbody></table></div></accordion-container-panel></div>`;
    const sec = (id, title, list) => `<h2><a id="${id}"></a>${title}</h2><section class="accordion-primary">${list.map(ch).join('')}</section>`;
    const ig = (h) => `<a href="https://www.instagram.com/${h}/" target="_blank">Instagram</a>`;
    return `<html><body><nav>${['IFC', 'Panhellenic', 'NPHC', 'MGC'].map((k) => `<a id="${k}" href="#${k}">${k}</a>`).join('')}</nav>
      ${sec('IFC', 'Interfraternity Council (IFC) Fraternity Chapters', [
        ['Gamma Epsilon Xi', { Address: '12 Demo Lane', 'Chapter Founding': '1902', Nickname: 'Gex', 'Average GPA': '3.21', 'GPA Required to Join': '2.5', Membership: '96', 'National Philanthropy': 'Lakeside Reading Project', 'Social Media': ig('demo_gex') }, 'Brothers since 1902 in the white house by the lake. We run a reading program for local schools every spring and an intramural team in every season.', 'gex'],
        ['Iota Nu Rho', { Address: '40 Sample Street', 'Local Founding': '1968', 'Average GPA': '3.05', 'GPA Required to Join': '2.5', Membership: '142', 'National Philanthropy': 'Food Bank Partners', 'Social Media': ig('demo_inr') }, 'A brotherhood built on service and fun. Ask us about our fall cookout.', 'inr'],
      ])}
      ${sec('Panhellenic', 'Panhellenic Association Sorority Chapters', [
        ['Sigma Omicron Pi', { Suite: '120 Example Hall', 'Chapter Founding': '1931', Nickname: 'Sigma O', GPA: '3.48', 'GPA Required to Join': '2.8', Membership: '204', 'National Philanthropy': "Children's Literacy Fund", 'Social Media': ig('demo_sop') }, 'Sisters who lead across campus: student government, research labs and the dance marathon. Our literacy drive has filled three school libraries.', 'sop'],
        ['Zeta Kappa Lambda', { Suite: '122 Example Hall', 'Chapter Founding': '1949', GPA: '3.37', 'GPA Required to Join': '2.7', Membership: '188', 'National Philanthropy': 'Heart Health Alliance' }, 'Friendship, scholarship and a yearly 5K for heart health.', null],
      ])}
      ${sec('NPHC', 'National Pan-Hellenic (NPHC) Chapters', [
        ['Psi Tau Omega Fraternity, Inc.', { Suite: '15 Example Hall', 'Local Founding': 'April 2, 1975', 'Average GPA': '3.10', 'GPA Required to Join': '2.75', Membership: '9', 'Social Media': ig('demo_pto') }, 'Achievement in every field of human endeavor, and the stroll team on the hub.', 'pto'],
      ])}
      ${sec('MGC', 'Multicultural Greek Council (MGC) Chapters', [
        ['Lambda Upsilon Delta', { Suite: '18 Example Hall', 'Chapter Founding': '2008', GPA: 'N/A', 'GPA Required to Join': '2.5', Membership: '14', 'National Philanthropy': 'First Generation Scholars' }, 'A Latina-based sorority open to all, mentoring first generation students.', 'lud'],
      ])}<footer>Footer text</footer></body></html>`;
  }
  // Miami Rec's intramurals page in its markup shape: a toggle panel per semester, each a list of sports (made-up list).
  const imRecPage = () => `<html><body><a href="https://www.imleagues.com/spa/intramural/demo/home">Sign Up</a><switch-tabinfo>${[['Fall', ['Basketball', 'Flag Football', 'Kickball Tournament', 'Soccer', 'Volleyball']],
    ['Spring', ['Basketball', 'Mini Soccer Tournament', 'Softball', 'Wiffle Ball Tournament']]].map(([sem, l]) => `<toggle-campus-panel panel-title="${sem} Semester" class="tabs-info__panel">
    <img alt="" src="_images/demo.jpg"><div class="tabs-info__content-copy"><ul>\n${l.map((x) => `<li>${x}</li>`).join('\n')}\n</ul></div></toggle-campus-panel>`).join('')}</switch-tabinfo></body></html>`;
  // The Goggin Ice Center's page: league accordions with <strong> levels, Curling only named, and registration lines. Spring's window is open around t;
  // Fall's ends a year late, the way a typo'd year would, so it shows as written.
  function imIcePage(t) {
    const f = (d) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), y = t.getFullYear();
    const lg = (name, levels) => `<span class="accordion-primary__button-label">${name}</span></accordion-container-header-button></h3><accordion-container-panel><ul>
      ${levels.map((l) => `<li><strong>${l}:&#160;</strong>About this level.</li>`).join('')}</ul><p><strong>Note:</strong> One team per player.</p></accordion-container-panel>`;
    return `<html><body><p>Leagues in hockey, broomball, and curling.</p>${lg('Ice Hockey', ['Beginner', 'Intermediate', 'Advanced'])}${lg('Broomball', ['Beginner Co-Rec', 'Men&#8217;s', 'Women&#8217;s'])}
      <h2>Registration Dates for the ${y}&#8211;${y + 1} Academic Year</h2><ul><li><strong>Fall:</strong> ${f(new Date(y, 7, 24))} &#8211; ${f(new Date(y + 1, 8, 4))}</li>
      <li><strong>Spring:</strong> ${f(new Date(+t - 28 * 864e5))} &#8211; ${f(new Date(+t + 46 * 864e5))}</li></ul></body></html>`;
  }
  // Miami's academic calendar page, synthetic (made-up rows, same table shapes): a key-dates table and a part-of-term deadlines table per term.
  const acadPage = () => {
    const key = (cap, rows) => `<table><caption>${cap}</caption><thead><tr><th colspan="3" scope="colgroup">Date</th><th scope="col">Description</th></tr></thead><tbody>${rows.map(([m, d, w, t]) => `<tr>${m ? `<th scope="row">${m}</th>` : ''}<td>${d}</td><td>${w}</td><td>${t}</td></tr>`).join('')}</tbody></table>`;
    const dl = (cap, rows) => `<table><caption>${cap} Dates and Deadlines</caption><thead><tr><th scope="col">Class Duration</th><th scope="col">Classes Begin</th><th scope="col">Last Day to Web Register (Add/Drop) (11:59 p.m. ET)</th><th scope="col">Last Day for Departments to Add Students</th><th scope="col">Last Day to Drop a Class Without a Grade (11:59 p.m. ET)<br/><hr/>Credit/No Credit Change Deadline</th><th scope="col"><p>Last Day to Drop from a Course with "W" (11:59 p.m. ET)</p></th><th scope="col">Last Possible Day of Classes</th><th scope="col">Final Exam Week</th><th scope="col">Submit Grades by Noon</th><th scope="col">Grades Viewable to Students</th></tr></thead><tbody>${rows.map(([n, ...c]) => `<tr><th scope="row">${n}</th>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return `<html><body><h1>Academic Calendar (synthetic)</h1>
      ${key('Fall Semester 2026 (202710)', [['August', 24, 'Mon', 'Classes begin'], ['December', 4, 'Fri', 'Classes end'], ['', '7-11', 'Mon-Fri', 'Final examination week'], ['', 15, 'Tue', 'Faculty grade submission deadline (noon ET)']])}
      ${dl('Fall Semester 2026', [['Full-Term', 'Mon<br/>Aug 24', 'Wed<br/>Aug 26', 'Fri<br/>Aug 28', 'Fri<br/>Sep 11', 'Mon<br/>Oct 26', 'Fri<br/>Dec 4', 'Mon&#8211;Fri<br/>Dec 7&#8211;11', 'Tue<br/>Dec 15', 'Thu<br/>Dec 17'],
        ['Last 6 weeks<br/>U', 'Wed<br/>Oct 21', 'Thu<br/>Oct 22', 'Thu<br/>Oct 22', 'Wed<br/>Oct 28', 'Fri<br/>Nov 13', 'Fri<br/>Dec 4', 'Mon&#8211;Fri<br/>Dec 7&#8211;11', 'Tue<br/>Dec 15', 'Thu<br/>Dec 17']])}
      ${key('Winter Term 2027 (202715)', [['January', 2, 'Sat', 'First possible day of classes'], ['', 6, 'Wed', 'Deadline to drop a full-term class with a full refund (11:59 p.m. ET)'], ['', 7, 'Thu', 'Winter Term invoice due'], ['', 22, 'Fri', 'Classes end']])}
      ${dl('Winter Term 2027', [['Full-Term', 'Sat<br/>Jan 2', 'Mon<br/>Jan 4', 'Mon<br/>Jan 4', 'Wed<br/>Jan 6', 'Wed<br/>Jan 13', 'Fri<br/>Jan 22', 'See syllabus', 'Tue<br/>Jan 26', 'Thu<br/>Jan 28']])}
      ${key('Spring Semester 2027 (202720)', [['January', 7, 'Thu', 'Spring Semester invoice due'], ['', 25, 'Mon', 'Classes begin'], ['', 29, 'Fri', 'Deadline to drop a full-semester class with a full refund (11:59 p.m. ET)'],
        ['March', '22-28', 'Mon-Sun', 'Spring Break (no classes; campuses open)'], ['', 29, 'Mon', 'Classes resume<br/>Fall registration time tickets available online'], ['April', 19, 'Mon', 'Last day to withdraw from the University (5 p.m. ET)'], ['May', 7, 'Fri', 'Classes end'], ['', '10-14', 'Mon-Fri', 'Final examination week']])}
      ${dl('Spring Semester 2027', [['Full-Term', 'Mon<br/>Jan 25', 'Wed<br/>Jan 27', 'Fri<br/>Jan 29', 'Thu<br/>Feb 11', 'Mon<br/>Apr 5', 'Fri<br/>May 7', 'Mon&#8211;Fri<br/>May 10&#8211;14', 'Tue<br/>May 18', 'Thu<br/>May 20'],
        ['Last 12 weeks<br/>Q', 'Mon<br/>Feb 8', 'Tue<br/>Feb 9', 'Tue<br/>Feb 9', 'Tue<br/>Feb 23', 'Mon<br/>Apr 5', 'Fri<br/>May 7', 'Mon&#8211;Fri<br/>May 10&#8211;14', 'Tue<br/>May 18', 'Thu<br/>May 20'],
        ['First 6 weeks<br/>T', 'Mon<br/>Feb 1', 'Tue<br/>Feb 2', 'Tue<br/>Feb 2', 'Mon<br/>Feb 8', 'Wed<br/>Feb 24', 'Fri<br/>Mar 12', 'Sat&#8211;Fri<br/>Mar 13&#8211;19', 'Tue<br/>Mar 23', 'Wed<br/>Mar 24'],
        ['Last 6 weeks<br/>U', 'Mon<br/>Mar 29', 'Tue<br/>Mar 30', 'Tue<br/>Mar 30', 'Mon<br/>Apr 5', 'Wed<br/>Apr 21', 'Fri<br/>May 7', 'Mon&#8211;Fri<br/>May 10&#8211;14', 'Tue<br/>May 18', 'Thu<br/>May 20'],
        ['First 8 weeks<br/>V', 'Mon<br/>Feb 1', 'Tue<br/>Feb 2', 'Tue<br/>Feb 2', 'Wed<br/>Feb 10', 'Thu<br/>Mar 4', 'Fri<br/>Apr 2', 'Sat&#8211;Fri<br/>Apr 3&#8211;9', 'Tue<br/>Apr 13', 'Thu<br/>Apr 15'],
        ['Last 8 weeks<br/>W', 'Mon<br/>Mar 8', 'Tue<br/>Mar 9', 'Tue<br/>Mar 9', 'Wed<br/>Mar 17', 'Thu<br/>Apr 15', 'Fri<br/>May 7', 'Mon&#8211;Fri<br/>May 10&#8211;14', 'Tue<br/>May 18', 'Thu<br/>May 20'],
        ['Some other row', 'Mon<br/>Feb 1', '', '', '', '', '', '', '', '']])}</body></html>`;
  };
  const api = Object.assign(fixture, { acadPage, courses, rawCourses, colors, campus, missing, users, syllabi, details, clubPage, chapterPage, imRecPage, imIcePage });
  if (typeof module !== 'undefined') module.exports = api; else root.DocketFixture = api;
})(typeof window !== 'undefined' ? window : globalThis);
