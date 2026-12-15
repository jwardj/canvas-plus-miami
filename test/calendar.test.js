// Your deadlines in your own calendar: the feed checker and the three subscribe links.
const test = require('node:test');
const assert = require('node:assert');
const D = require('../src/docket.js');
const O = 'https://miamioh.instructure.com', good = `${O}/feeds/calendars/user_Ab12Cd34.ics`;

test('calendar: the feed checker keeps only this Canvas host\'s https .ics feed', () => {
  assert.strictEqual(D.calFeed(good, O), good);
  for (const bad of ['https://evil.example.com/feeds/calendars/user_Ab12Cd34.ics', 'https://miamioh.instructure.com.evil.com/feeds/calendars/user_A.ics',
    'http://miamioh.instructure.com/feeds/calendars/user_Ab12Cd34.ics', `${O}/api/v1/users/self.ics`, `${O}/feeds/calendars/user_Ab12Cd34.txt`,
    `${O}/feeds/calendars/user_Ab12Cd34`, `${O}/feeds/calendars/../../x.ics`, `${O}/feeds/calendars/a/b.ics`, `${good}?x=1`, `${good}#x`,
    'https://u:p@miamioh.instructure.com/feeds/calendars/user_A.ics', 'javascript:alert(1)//feeds/calendars/a.ics', 'webcal://miamioh.instructure.com/feeds/calendars/user_A.ics',
    '/feeds/calendars/user_A.ics', '', null, undefined, {}, 5]) assert.strictEqual(D.calFeed(bad, O), null, String(bad));
});

test('calendar: Google, Outlook and webcal links from the checked feed', () => {
  assert.strictEqual(D.webcal(good), 'webcal://miamioh.instructure.com/feeds/calendars/user_Ab12Cd34.ics');
  assert.strictEqual(D.googleCal(good), 'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fmiamioh.instructure.com%2Ffeeds%2Fcalendars%2Fuser_Ab12Cd34.ics');
  assert.strictEqual(D.outlookCal(good), 'https://outlook.office.com/calendar/0/addfromweb?url=https%3A%2F%2Fmiamioh.instructure.com%2Ffeeds%2Fcalendars%2Fuser_Ab12Cd34.ics&name=Canvas%20deadlines');
});
