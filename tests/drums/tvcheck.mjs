// End-to-end test of /drums/tvcheck/: TV page and phone page in headless Chromium, paired through a
// local PeerServer (npm package "peer") instead of the PeerJS cloud. Usage: node tests/drums/tvcheck.mjs
// Needs: python3, Playwright + Chromium, and `npm i peer` somewhere on the module path (or PEER_BIN=/path/to/peerjs).
import { createRequire } from 'module';
import { execSync, spawn } from 'child_process';
import { mkdirSync, existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import net from 'net';

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..'), OUT = join(HERE, 'out');
mkdirSync(OUT, { recursive: true });

const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const webPort = await freePort(), sigPort = await freePort();
const peerBin = process.env.PEER_BIN || [join(ROOT, 'node_modules/.bin/peerjs'), join(execSync('npm root -g').toString().trim(), '.bin/peerjs'), '/home/claude/peersrv/node_modules/.bin/peerjs'].find(existsSync);
if (!peerBin) { console.error('peer server not found: run `npm i peer` or set PEER_BIN'); process.exit(2); }
const web = spawn('python3', ['-m', 'http.server', String(webPort), '--bind', '127.0.0.1', '-d', ROOT], { stdio: 'ignore' });
const sig = spawn(peerBin, ['--port', String(sigPort), '--host', '127.0.0.1'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1500));

const results = []; const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`); };
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const tv = await tvCtx.newPage(); tv.on('pageerror', e => errs.push('tv: ' + e));
await tv.goto(`http://127.0.0.1:${webPort}/drums/tvcheck/?signal=127.0.0.1:${sigPort}`);
await tv.waitForFunction(() => window.__tvcheck && /PASS|FAIL/.test(window.__tvcheck.results.signal || ''), null, { timeout: 15000 });
await tv.keyboard.press('Enter'); // the TV remote's OK on the focused "turn on sound" button
await tv.waitForTimeout(4500);    // drawing-speed test runs for 4 s
const tvState = await tv.evaluate(() => ({ code: window.__tvcheck.code, url: window.__tvcheck.phoneUrl, r: window.__tvcheck.results }));
check('TV page: pairing server connects', /^PASS/.test(tvState.r.signal), tvState.r.signal);
check('TV page: WebRTC and WebSocket present', /^PASS/.test(tvState.r.rtc) && /^PASS/.test(tvState.r.ws));
check('TV page: QR code points at the phone page', tvState.url.includes('/drums/tvcheck/phone.html?c=' + tvState.code), tvState.url);
check('TV page: sound turns on with OK', /^PASS/.test(tvState.r.audio), tvState.r.audio);
console.log('INFO  TV drawing speed (headless, software rendering, not the real TV):', tvState.r.canvas);
await tv.waitForFunction(() => /PASS|FAIL|fps/.test(window.__tvcheck.results.webgl || ''), null, { timeout: 15000 }).catch(() => {});
console.log('INFO  TV 3D (headless, software rendering, not the real TV):', (await tv.evaluate(() => window.__tvcheck.results.webgl)) || 'no result');
check('TV page: 3D check reports a result', /fps|no WebGL/.test((await tv.evaluate(() => window.__tvcheck.results.webgl)) || ''));
await tv.screenshot({ path: join(OUT, 'tvcheck-tv-1080p-waiting.png') });

const phCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const ph = await phCtx.newPage(); ph.on('pageerror', e => errs.push('phone: ' + e));
await ph.goto(tvState.url + '&n=60');
await ph.tap('#go');
await ph.waitForFunction(() => /quick enough|slow or patchy/.test(window.__phone.state.st), null, { timeout: 20000 });
for (let i = 0; i < 3; i++) { await ph.tap('#beep'); await ph.waitForTimeout(250); }
await ph.waitForTimeout(800);
const phState = await ph.evaluate(() => window.__phone.state);
const tvAfter = await tv.evaluate(() => window.__tvcheck.results);
check('phone links to TV', phState.linked && /^PASS/.test(tvAfter.phone || ''), tvAfter.phone);
check('no-resend channel opens', phState.fast === 'open', phState.fast);
check('round trip measured and shown on TV', /median/.test(tvAfter.rtt || ''), tvAfter.rtt);
check('beep reaches TV', /^PASS/.test(tvAfter.beep || ''), tvAfter.beep);
check('link path reported', !!tvAfter.path && tvAfter.path !== '-', tvAfter.path);
check('beep round trips reported on phone', /Beep round trips \(3\)/.test(phState.out));
const ph2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const ph2 = await ph2Ctx.newPage(); ph2.on('pageerror', e => errs.push('phone2: ' + e));
await ph2.goto(tvState.url + '&n=60'); await ph2.tap('#go');
await ph2.waitForFunction(() => /already linked/.test(window.__phone.state.st), null, { timeout: 15000 }).catch(() => {});
check('a second phone is turned away while one is linked', /already linked/.test((await ph2.evaluate(() => window.__phone.state)).st) && /^PASS/.test((await tv.evaluate(() => window.__tvcheck.results.phone)) || ''));
await ph2Ctx.close();
check('TV page shows an 8-character code', /^[A-HJ-NP-Z2-9]{8}$/.test(tvState.code), tvState.code);
check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await tv.screenshot({ path: join(OUT, 'tvcheck-tv-1080p-linked.png') });
await ph.screenshot({ path: join(OUT, 'tvcheck-phone.png'), fullPage: true });
await browser.close(); web.kill(); sig.kill();
const failed = results.filter(x => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed. Screenshots in ${OUT}`);
process.exit(failed ? 1 : 0);
