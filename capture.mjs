// capture.mjs — flies the record headlessly and stages the 4 shots.
// Runs the game's own deterministic autopilot (the same flight-model +
// mission code a player uses), captures each ?shot= moment with a real
// headless Chromium, and writes screenshots/ + record.json + checks.json.
// Usage: node capture.mjs   (run from this directory)

import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// playwright-core lives in the scratch dir (installed there so the repo stays
// clean); loaded by absolute path, never by copying it into the repo.
const { chromium } = require('/tmp/v15-capture/node_modules/playwright-core');
import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = fileURLToPath(new URL('.', import.meta.url));
const gameDir = join(here, 'game');
const shotDir = join(here, 'screenshots');
mkdirSync(shotDir, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]);
      const p = join(gameDir, url === '/' ? 'index.html' : url);
      if (!p.startsWith(gameDir) || !existsSync(p) || !statSync(p).isFile()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[extname(p)] || 'application/octet-stream' });
      createReadStream(p).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const SHOTS = [
  { name: '01-cover.jpg', shot: 'cover' },
  { name: '02-cockpit.jpg', shot: 'cockpit' },
  { name: '03-board.jpg', shot: 'board' },
  { name: '04-title.jpg', shot: 'title' },
];

const checks = { shots: [], record: null, failures: [] };
const server = await serve();
const port = server.address().port;
const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

let record = null;
for (const s of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/?shot=${s.shot}&seed=1`, { waitUntil: 'load', timeout: 60000 });
  try {
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 90000 });
  } catch (e) {
    checks.failures.push(`${s.shot}: __shotReady never fired (${e.message})`);
  }
  const out = join(shotDir, s.name);
  await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
  const rec = await page.evaluate(() => window.__record || null).catch(() => null);
  if (rec) record = rec;
  const st = statSync(out);
  checks.shots.push({ name: s.name, shot: s.shot, bytes: st.size, ok_bytes: st.size <= 262144, page_errors: errors });
  if (st.size > 262144) checks.failures.push(`${s.name}: ${st.size} bytes > 256 KiB`);
  if (errors.length) checks.failures.push(`${s.shot}: page errors: ${errors.slice(0, 3).join(' | ')}`);
  console.log(`${s.name}: ${st.size} bytes${errors.length ? ' — ERRORS: ' + errors.slice(0, 2).join(' | ') : ''}`);
  await page.close();
}
await browser.close();
server.close();

checks.record = record;
if (record) writeFileSync(join(here, 'record.json'), JSON.stringify(record, null, 2) + '\n');
writeFileSync(join(here, 'checks.json'), JSON.stringify(checks, null, 2) + '\n');
console.log('record:', record ? `score ${record.score} · rescued ${record.rescued}/5 · stars ${record.stars}/15 · flight ${record.flight_clock} · fuel ${record.fuel_pct}% · airframe ${record.airframe_pct}% · flood ${record.flood_clock} · water +${record.water_m} m` : 'NONE');

// contact sheet (cover on top, the other three beneath) for the eye-check
try {
  execFileSync('python3', [join(here, 'contact-sheet.py')], { stdio: 'inherit' });
} catch (e) {
  checks.failures.push('contact-sheet.py failed: ' + e.message);
  writeFileSync(join(here, 'checks.json'), JSON.stringify(checks, null, 2) + '\n');
}
console.log(checks.failures.length ? `FAILURES:\n- ${checks.failures.join('\n- ')}` : '0 failures');
