// The packed extension (scripts/pack.ps1 zips manifest.json + src/) must load cleanly: every file it names exists, and it only runs on the dashboard.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

test('manifest: MV3, files exist and live under src/', () => {
  assert.strictEqual(m.manifest_version, 3);
  assert.match(m.version, /^\d+\.\d+\.\d+$/);
  assert.ok(m.description.length <= 132, 'store limit');
  const files = [m.background.service_worker, ...Object.values(m.icons), ...m.content_scripts.flatMap((c) => c.js), ...m.web_accessible_resources.flatMap((w) => w.resources)];
  for (const f of files) { assert.ok(f.startsWith('src/'), f); assert.ok(fs.existsSync(path.join(root, f)), f); }
  const png = fs.readFileSync(path.join(root, m.icons['128']));
  assert.deepStrictEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [128, 128]);
});

test('manifest: content script only on the Canvas dashboard', () => {
  assert.deepStrictEqual(m.content_scripts.map((c) => c.matches), [['https://*.instructure.com/', 'https://*.instructure.com/?*']]);
  // web_accessible_resources match patterns must use the /* path, or Chrome refuses to load the extension.
  for (const w of m.web_accessible_resources) for (const p of w.matches) assert.match(p, /^https:\/\/[^/]+\/\*$/);
  // Miami Central's .ics redirects to static-prod-us-east-1.campusgroups.com with no CORS header, so that host stays.
  assert.ok(m.host_permissions.includes('https://*.campusgroups.com/*'));
  assert.deepStrictEqual([...m.permissions].sort(), ['alarms', 'notifications', 'storage']);
});

test('manifest: extension pages run only packaged scripts', () => {
  assert.deepStrictEqual(m.content_security_policy, { extension_pages: "script-src 'self'; object-src 'self'" });
});

test('manifest: Miami hosts only the paths Docket reads', () => {
  assert.deepStrictEqual(m.host_permissions, ['https://events.miamioh.edu/*', 'https://miamicentral.miamioh.edu/*', 'https://miamioh.edu/life-at-miami/student-involvement/fraternity-sorority-life/*',
    'https://miamioh.edu/athletics-recreation/recreation/programs/intramural-sports/*', 'https://miamioh.edu/athletics-recreation/goggin-ice-center/intramural-sports/*', 'https://miamioh.edu/academic-programs/academic-calendar/*', 'https://*.campusgroups.com/*']);
});
