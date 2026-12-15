// node scripts/shot.js <out.png> [query] [width] [height]
// Headless Edge (or Chrome) screenshot of dev/index.html. e.g. node scripts/shot.js docs/screens/x-dark.png theme=dark
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { pathToFileURL } = require('url');
const [out, q = '', w = '1280', h = '1500'] = process.argv.slice(2);
if (!out) { console.error('usage: node scripts/shot.js <out.png> [query] [width]'); process.exit(2); }
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
const file = path.resolve(out);
fs.rmSync(file, { force: true });
const url = pathToFileURL(path.join(__dirname, '..', 'dev', 'index.html')).href + (q ? `?${q}` : '');
spawn(exe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=3000',
  `--user-data-dir=${path.join(os.tmpdir(), 'docket-shot')}`, `--window-size=${w},${h}`, `--screenshot=${file}`, url],
  { detached: true, stdio: 'ignore' }).unref();
const t0 = Date.now(); // headless Edge detaches on Windows, so poll for the file
(function poll() {
  if (fs.existsSync(file) && fs.statSync(file).size) return console.log(file);
  if (Date.now() - t0 > 120000) { console.error('no screenshot after 120s'); process.exit(1); } // ?photos=hang waits on the OS connect timeout
  setTimeout(poll, 300);
})();
