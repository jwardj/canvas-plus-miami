// Synthetic Canvas planner items shaped like GET /api/v1/planner/items, dated relative to "now"
// so the dev page always looks current. No real student data lives in this repo.
(function (root) {
  const courses = { 101: { code: 'ECE 287' }, 102: { code: 'ECE 304' }, 103: { code: 'ECE 306' }, 104: { code: 'ECE 345' }, 105: { code: 'ENG 313' } };
  const colors = { course_101: '#2F6FB3', course_102: '#2E8A6A', course_103: '#B5651D', course_104: '#7A4FA0', course_105: '#A3366B' };
  const at = (now, days, h, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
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
      item(101, 'assignment', 'Lab 10 prelab: UART receiver', at(now, -1, 8), 10),
      item(105, 'assignment', 'Proposal memo, final draft', at(now, 0, 17), 50),
      item(103, 'discussion_topic', 'Final exam reflection post', at(now, 0, 23, 59), 5),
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
      item(105, 'calendar_event', 'Reading day, no classes', at(now, 1, 0), null, {}, { plannable: { title: 'Reading day, no classes', all_day: true } }),
      item(null, 'planner_note', 'Email Prof. about final grade', at(now, 12, 12), null, {}, { context_type: undefined, context_name: undefined }),
      item(101, 'assignment', 'Optional: FPGA timing bonus challenge', null, 5),
      item(103, 'assignment', 'Problem set 12: DTFT', at(now, -3, 23, 59), 20, { submitted: true, graded: true }),
      item(102, 'quiz', 'Quiz 8: BJT biasing', at(now, -6, 9), 15, { submitted: true }),
      item(105, 'assignment', 'Reading response 9', at(now, -1, 23, 59), 10, { submitted: true, late: true }),
    ];
  }
  const api = Object.assign(fixture, { courses, colors });
  if (typeof module !== 'undefined') module.exports = api; else root.DocketFixture = api;
})(typeof window !== 'undefined' ? window : globalThis);
