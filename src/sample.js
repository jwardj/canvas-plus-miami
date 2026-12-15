// Docket's sample week: synthetic Canvas data (planner items, missing work, courses, instructors, Peek details) dated relative to "now".
// It ships in the extension for "Preview a busy week" and feeds the dev page. Pure data: no DOM, no network, no storage.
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
  const api = Object.assign(fixture, { courses, rawCourses, colors, missing, users, syllabi, details });
  if (typeof module !== 'undefined') module.exports = api; else root.DocketSample = api;
})(typeof window !== 'undefined' ? window : globalThis);
