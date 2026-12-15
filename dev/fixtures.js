// Dev-only fixtures: the sample week's Canvas data (src/sample.js, re-exported) plus synthetic campus pages.
// No real student data lives in this repo.
(function (root) {
  const S = typeof module !== 'undefined' ? require('../src/sample.js') : root.DocketSample;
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
      lo('Senior Design Showcase', t(2, 13), 120, 'McVey Data Science Building', 'Exhibits', { filters: { event_types: [{ name: 'Exhibits' }], departments: [{ name: 'College of Engineering and Computing' }] } }),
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
    return { localist, ics };
  }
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
  // Canvas's profile with a made-up calendar feed on a made-up Canvas host (the dev page is file://, so it passes that origin to the checker).
  const canvasOrigin = 'https://canvas.example.edu', profile = { calendar: { ics: `${canvasOrigin}/feeds/calendars/user_Zq8mDemoT0ken4kP2xW.ics` } };
  const api = Object.assign((now) => S(now), S, { canvasOrigin, profile, acadPage, campus, clubPage, chapterPage, imRecPage, imIcePage });
  if (typeof module !== 'undefined') module.exports = api; else root.DocketFixture = api;
})(typeof window !== 'undefined' ? window : globalThis);
