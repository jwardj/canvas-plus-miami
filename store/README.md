# Chrome Web Store kit

Everything needed to submit Canvas+ for Miami. Runs keep this file true to what ships.

## Josh's steps (about 20 minutes)

1. **Developer account (once).** Go to https://chrome.google.com/webstore/devconsole, sign in with the Google account you want to publish under, and pay the one-time $5 registration fee. Choose "non-trader" (a free student project).
2. **Privacy policy URL.** Done: https://docs.google.com/document/d/1XuOJ4tyL6eYOl6QyDCQykLF82mDZSaa3iE4xcP6N6z8/view (a Google Doc in your Miami Drive, anyone with the link can view).
3. **Build the zip.** In PowerShell from the `docket` folder: `powershell -File scripts/pack.ps1`. It makes `dist/docket-<version>.zip`.
4. **Upload.** In the dashboard: Add new item > upload the zip.
5. **Store listing tab.** Paste the fields under "Listing" below. Icon: `src/icon.png` (128x128). Screenshots, in this order: `store/screen-1.png` (work and campus column), `screen-2` (the work list), `screen-3` (Peek), `screen-4` (dark), `screen-5` (campus search); all 1280x800, synthetic data. Small promo tile: `store/promo-440x280.png`.
6. **Privacy tab.** Paste the fields under "Privacy" below, and the privacy policy link from step 2.
7. **Distribution tab.** Free. Visibility: start with **Unlisted** (only people with the link can install it) so you and friends can try it on real Canvas first; switch to Public once it's solid. Regions: all.
8. **Submit for review.** Google reviews every new extension; expect a few days, sometimes longer for extensions that read a site like Canvas.

Before step 4, load it unpacked once (chrome://extensions > Developer mode > Load unpacked > the `docket` folder) and check it on your real Canvas dashboard.

## Listing

- **Name:** Canvas+ for Miami (Unofficial)
- **Summary (132 max):** Everything due across your Canvas courses in one list, plus campus events. Your Canvas data stays in your browser.
- **Category:** Education
- **Language:** English (United States)
- **Description:**

> Canvas+ for Miami puts everything you have due, across all of your Canvas courses, in one list at the top of your Canvas dashboard.
>
> - One list for every course: overdue, today, tomorrow and the days ahead, with points and how late anything is.
> - Do this now: one pick for what to work on next, with Open, Mark done and Not now.
> - The next 14 days in one strip: exams on their day, due work sized by points, and the heaviest day called out. Click a day to see only that day.
> - Your courses: current grade, what you need for your target grade, and your professor and TAs one click away by email or Canvas Inbox.
> - What changed since you last looked: new work, moved due dates, new grades and feedback.
> - Search, filters and Peek, to read an item without leaving the list.
> - Preview a busy week: in Settings, fill it with a sample semester week to see everything it does, even over break. Your Canvas is never touched.
> - Optional desktop reminders 24 hours and 3 hours before unsubmitted work is due.
> - Your deadlines in your own calendar: one click subscribes Google Calendar, Outlook or Apple Calendar to Canvas's own private calendar feed.
> - For Miami University students: campus events in their own column beside your work, with search, photos, food, clubs, sports and arts, "Add to calendar" and Save, plus a club finder: search every group on Miami Central by name, category or mission, see its next event, and open its page; and a Greek life finder: every fraternity and sorority chapter by council (photo, house, members, GPA, philanthropy, Instagram) plus business and professional frats, searchable and sortable; and a sports finder: club sports grouped by sport with their next practice or game, and this semester's intramurals at the Rec Center and Goggin Ice Center with registration dates and a link to sign up on IMLeagues.
>
> On a laptop, Canvas+ for Miami hides Canvas's own To Do sidebar, which repeats the same work, so the list gets the width. "Show Canvas sidebar" brings it back.
>
> Private by design: Canvas+ for Miami has no servers. It reads your Canvas with the login you already have and keeps everything in your browser. The only change it makes in Canvas is the planner's own "done" mark when you tick an item.
>
> Canvas+ for Miami is an unofficial tool made by a student. It is not affiliated with, endorsed by or sponsored by Instructure or Miami University. Canvas is a trademark of Instructure, Inc.

## Privacy

- **Single purpose:** Show a student everything due across their Canvas courses in one list on the Canvas dashboard, with their school's public campus events beside it.
- **Permission justifications:**
  - `storage`: remembers the student's settings, saved events, Miami Central's public club directory (refreshed daily in the background, kept up to 7 days), Miami Central's quick club pages, Miami's public Greek chapters page and Miami Rec's two public intramurals pages (each refreshed at most once a day), Miami's public academic calendar dates (refreshed at most once a week), and (only if they turn reminders on) the list of upcoming work that reminders are built from, on this device.
  - `alarms`: schedules the optional reminders 24 hours and 3 hours before unsubmitted work is due, and the daily background refresh of Miami Central's public club directory (about 4 MB, which Miami Central sends slowly), so Clubs opens without waiting for it.
  - `notifications`: shows those reminders.
  - Content script on `https://*.instructure.com/` and `https://*.instructure.com/?*` (the Canvas dashboard only): Canvas schools live on instructure.com. Canvas+ for Miami runs on the dashboard page and reads the student's own courses and assignments from that same Canvas site with their existing login.
  - Hosts `events.miamioh.edu`, `miamicentral.miamioh.edu`, `*.campusgroups.com`: download Miami University's public event calendars and Miami Central's public club directory (one page, refreshed once a day in the background) and a few of its short listing pages (the first page, club sports, professional Greek groups; each at most once a day), without cookies; club logos load from miamicentral.miamioh.edu with no referrer. Club searches run on the device: no keyword is sent. Miami Central's calendar file redirects to campusgroups.com, which sends no CORS header, so that host is needed to read it.
  - Host `miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/*` (that path only, not the rest of miamioh.edu): downloads Miami's public Fraternity and Sorority Life chapters page (one page, at most once a day, no cookies) for the Greek life finder; chapter photos load from the same path with no referrer. Only chapter facts are kept (name, council, address, members, GPAs, philanthropy, Instagram, About); officer and advisor names and emails are never read or stored.
  - Hosts `miamioh.edu/athletics-recreation/recreation/programs/intramural-sports/*` and `miamioh.edu/athletics-recreation/goggin-ice-center/intramural-sports/*` (those paths only): download Miami Rec's two public intramurals pages (at most once a day each, no cookies) for the sports finder's list of intramural sports, ice leagues and registration dates. IMLeagues, where students sign up, is only linked, never contacted.
  - Host `miamioh.edu/academic-programs/academic-calendar/*` (that path only): download Miami's public academic calendar year pages (at most once a week, no cookies) for the Miami dates block: term dates and the add, drop and withdraw deadlines for each part of term (Q, T, U, V, W). Matching parts of term to the student's courses uses their Canvas course dates on the device only.
- **Host permission justification (the dashboard's single box, 1,000 characters max; this is 826):**

  > *.instructure.com (dashboard page only): Canvas schools live there; the extension reads the student's own courses and assignments from that Canvas site with their existing login.
  > All other hosts are Miami University's public pages, read without cookies, cached on the device, and used only to show campus info beside the work list:
  > - events.miamioh.edu: public event calendar.
  > - miamicentral.miamioh.edu: public club directory, calendar and club logos.
  > - *.campusgroups.com: Miami Central's calendar file redirects there.
  > - miamioh.edu, only these paths: Fraternity and Sorority Life chapters page, the two intramural sports pages, and the academic calendar (term dates and add/drop deadlines).
  > No other part of miamioh.edu is requested. Searches run on the device, and nothing about the student is sent to any of these hosts.

- **Remote code:** No. All code is in the package, and the manifest's content security policy only lets extension pages run the extension's own scripts.
- **Data usage:** tick **Personally identifiable information** (instructor names and emails shown from Canvas; the Canvas user id kept on the device) and **Website content** (assignment titles, due dates and grades read from Canvas). All of it is handled on the device and never sent to the developer. Canvas's private calendar feed address is read from the student's Canvas profile and is never fetched by Canvas+ for Miami; it goes to Google Calendar, Outlook or another calendar only when the student clicks to subscribe there (or copies it).
- **Certify all three:** not sold or transferred to third parties; not used for purposes unrelated to the single purpose; not used for creditworthiness or lending.

## Test instructions (the dashboard's Test instructions tab, for the reviewer)

> Canvas+ for Miami runs on a Canvas dashboard (any *.instructure.com school; a free account at canvas.instructure.com works). No account with us is needed. To see it with work in it, click Settings in the red header, then "Preview a busy week": it fills the page with a sample week and never reads or changes Canvas. Reload the page to end the preview. The campus column (events, clubs, Greek life, sports, Miami dates) loads Miami University's public pages and works without any login.

## Remaking the images

- Screens 1, 3, 4, 5: `node scripts/shot.js store/screen-1.png theme=light 1280 800` (3: `theme=light&peek=9`, 4: `theme=dark`, 5: `theme=light&cq=pizza`).
- Screen 2: a 1280x2600 light shot cropped at y=800 to 1280x800, saved as 24-bit RGB (the store rejects alpha).
- Promo tile: `store/promo.html` rendered at 880x560 in headless Edge and scaled to 440x280.
