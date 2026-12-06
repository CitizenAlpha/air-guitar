// Content Security Policy check for every page. Each scenario runs twice: once with the page's CSP removed and once
// as published. It passes when the policy causes no violations and the page ends in the same state both times.
// External libraries are served from a local npm copy at their real CDN addresses, so the browser applies the policy
// to the real URLs. Usage:
//   npm i --prefix /tmp/cdnmirror @mediapipe/tasks-vision@0.10.14 three@0.160.0 hls.js@1.7.4
//   CDN_MIRROR=/tmp/cdnmirror/node_modules node tests/csp.mjs
// Also needs python3, Playwright + Chromium and `npm i peer` (as for tests/drums/tvmode.mjs).
// Not covered: the tracking models (Google storage) are answered with 404, so tracking itself is not run here.
import { createRequire } from 'module';
import { execSync, spawn } from 'child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, cpSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve, extname } from 'path';
import { fileURLToPath } from 'url';
import net from 'net';

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '..');
const MIRROR = process.env.CDN_MIRROR || '/home/claude/cdnmirror/node_modules';
if (!existsSync(join(MIRROR, 'three'))) { console.error('CDN mirror not found: see the usage note at the top of this file'); process.exit(2); }
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const webPort = await freePort(), rawPort = await freePort(), sigPort = await freePort();
// a copy of the site with every CSP removed, for the comparison run (served, not rewritten in the browser, so Chrome
// still treats it as a local page that may reach the local pairing server)
const RAW = mkdtempSync(join(tmpdir(), 'csp-raw-'));
cpSync(ROOT, RAW, { recursive: true, filter: f => !/\/(\.git|node_modules|out)(\/|$)/.test(f) });
for (const f of execSync(`find ${RAW} -name '*.html'`).toString().trim().split('\n')) writeFileSync(f, readFileSync(f, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i, ''));
const peerBin = process.env.PEER_BIN || [join(ROOT, 'node_modules/.bin/peerjs'), join(execSync('npm root -g').toString().trim(), '.bin/peerjs'), '/home/claude/peersrv/node_modules/.bin/peerjs'].find(existsSync);
if (!peerBin) { console.error('peer server not found: run `npm i peer` or set PEER_BIN'); process.exit(2); }
const web = spawn('python3', ['-m', 'http.server', String(webPort), '--bind', '127.0.0.1', '-d', ROOT], { stdio: 'ignore' });
const raw = spawn('python3', ['-m', 'http.server', String(rawPort), '--bind', '127.0.0.1', '-d', RAW], { stdio: 'ignore' });
const sig = spawn(peerBin, ['--port', String(sigPort), '--host', '127.0.0.1'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1500));
let BASE = `http://127.0.0.1:${webPort}`;
const SITE = { with: BASE, without: `http://127.0.0.1:${rawPort}` }, SIG = `signal=127.0.0.1:${sigPort}`;
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };

const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });

async function ctx(stripCsp, opts = {}) {
  const c = await browser.newContext({ permissions: ['camera', 'microphone'], ...opts });
  await c.route('https://cdn.jsdelivr.net/npm/**', r => {
    const m = /\/npm\/(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/.exec(new URL(r.request().url()).pathname);
    const f = m && join(MIRROR, m[1], m[2]);
    if (!f || !existsSync(f)) return r.fulfill({ status: 404, body: 'not in mirror' });
    r.fulfill({ status: 200, body: readFileSync(f), headers: { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'access-control-allow-origin': '*' } });
  });
  await c.route(/fonts\.googleapis\.com/, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  for (const host of [/storage\.googleapis\.com/, /akamaized\.net/, /0\.peerjs\.com/]) await c.route(host, r => r.fulfill({ status: 404, body: '', headers: { 'access-control-allow-origin': '*' } }));
  await c.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.effectiveDirective + ' ' + e.blockedURI)); });
  return c;
}
function watch(page, sink) {
  page.on('pageerror', e => sink.push('error: ' + e.message.slice(0, 120)));
  page.on('console', m => { if (/Content.Security.Policy|Refused to/i.test(m.text())) sink.push('console: ' + m.text().slice(0, 160)); });
  page.on('worker', w => w.on('console', m => { if (/Content.Security.Policy|Refused to/i.test(m.text())) sink.push('worker: ' + m.text().slice(0, 160)); }));
}
const viol = async p => (await p.evaluate(() => window.__csp).catch(() => [])) || [];
const txt = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').trim().replace(/\d+(\.\d+)? ?(s|ms)\b/g, 'N$2').slice(0, 90);

const SCENARIOS = {
  'Air Guitar: camera start loads tracking code': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/`); await p.click('#goCam'); await p.waitForTimeout(6000);
    return { state: (await txt(p, '#err')) || (await txt(p, '#hint')), v: await viol(p) };
  },
  'Ba-Dum: camera start loads tracking code': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/drums/`); await p.click('#goCam'); await p.waitForTimeout(6000);
    return { state: (await txt(p, '#err')) || (await txt(p, '#hint')), v: await viol(p) };
  },
  'Hand check: start loads tracking code': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/drums/handcheck/`); await p.click('#go'); await p.waitForTimeout(6000);
    return { state: await txt(p, '#st'), v: await viol(p) };
  },
  'Ba-Dum TV: /tv redirect, public pairing server address allowed': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/tv/`); await p.waitForTimeout(3000);
    return { state: new URL(p.url()).pathname + new URL(p.url()).search + ' | ' + (await txt(p, '#pairState')).replace(/[A-Z0-9]{4} [A-Z0-9]{4}/, 'CODE'), v: await viol(p) };
  },
  'Ba-Dum TV: phone links to TV and plays': async (c, sink) => {
    const tv = await c.newPage(); watch(tv, sink); await tv.goto(`${BASE}/drums/?tv&${SIG}`);
    await tv.waitForFunction(() => window.__bd && __bd.net.code && /scan/.test(document.getElementById('pairState').textContent), null, { timeout: 15000 });
    const url = await tv.evaluate(() => __bd.net.phoneUrl);
    const ph = await c.newPage(); watch(ph, sink); await ph.goto(url + '&nocam'); await ph.click('#goLink');
    await ph.waitForFunction(() => __bd.net.linked, null, { timeout: 15000 }).catch(() => {});
    await ph.addScriptTag({ path: join(HERE, 'drums/sim.js') });
    await ph.evaluate(() => { const t = __sim.targets(); __sim.run({ dur: 800, R: __sim.seq([__sim.strokeAt('R', t.snare)]) }); });
    await tv.waitForTimeout(600);
    return { state: `linked ${await ph.evaluate(() => __bd.net.linked)}, TV heard ${JSON.stringify(await tv.evaluate(() => __bd.log.slice(-1)))}`, v: [...await viol(tv), ...await viol(ph)] };
  },
  'TV check: phone links and measures': async (c, sink) => {
    const tv = await c.newPage(); watch(tv, sink); await tv.goto(`${BASE}/drums/tvcheck/?${SIG}`);
    await tv.waitForFunction(() => window.__tvcheck && /PASS|FAIL/.test(window.__tvcheck.results.signal || ''), null, { timeout: 15000 });
    const url = await tv.evaluate(() => window.__tvcheck.phoneUrl);
    const ph = await c.newPage(); watch(ph, sink); await ph.goto(url + '&n=20'); await ph.click('#go');
    await ph.waitForFunction(() => /quick enough|slow or patchy/.test(window.__phone.state.st), null, { timeout: 20000 }).catch(() => {});
    return { state: `signal ${(await tv.evaluate(() => window.__tvcheck.results.signal)).slice(0, 4)}, phone ${(await tv.evaluate(() => window.__tvcheck.results.phone || '')).slice(0, 4)}, linked ${await ph.evaluate(() => window.__phone.state.linked)}`, v: [...await viol(tv), ...await viol(ph)] };
  },
  'H&H Travel Sim: drive starts, BBC radio tries to play': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/trucks/`);
    await p.waitForFunction(() => window.__hh, null, { timeout: 15000 });
    await p.evaluate(() => { const j = __hh.jobs('de'); __hh.startGame('de', j[0]); });
    await p.waitForFunction(() => __hh.G && __hh.world, null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(1500); await p.keyboard.press('KeyR'); await p.waitForTimeout(2500);
    return { state: `world ${!!(await p.evaluate(() => __hh.world))}, loading "${await txt(p, '#loading')}", radio ${await p.evaluate(() => __hh.radio.net)}`, v: await viol(p) };
  },
  'H&H Travel Sim classic: drive starts': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/trucks-classic/`);
    await p.waitForFunction(() => window.__hh, null, { timeout: 15000 });
    await p.evaluate(() => __hh.show('play')); await p.waitForTimeout(800);
    await p.evaluate(() => document.getElementById('startDrive').click());
    await p.waitForFunction(() => __hh.G && __hh.world, null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
    return { state: `game ${!!(await p.evaluate(() => __hh.G))}, world ${!!(await p.evaluate(() => __hh.world))}`, v: await viol(p) };
  },
  'Privacy page': async (c, sink) => {
    const p = await c.newPage(); watch(p, sink); await p.goto(`${BASE}/privacy.html`);
    return { state: await txt(p, 'h1'), v: await viol(p) };
  },
};

let failed = 0;
for (const [name, run] of Object.entries(SCENARIOS)) {
  const out = {};
  for (const mode of ['without', 'with']) {
    BASE = SITE[mode];
    const sink = [], c = await ctx(mode === 'without', name.startsWith('Ba-Dum TV: phone') || name.startsWith('TV check') ? { viewport: { width: 1280, height: 720 } } : {});
    try { out[mode] = await run(c, sink); } catch (e) { out[mode] = { state: 'threw: ' + e.message.slice(0, 100), v: [] }; }
    out[mode].log = sink; await c.close();
  }
  const same = out.with.state === out.without.state, clean = !out.with.v.length && !out.with.log.some(l => /Content.Security|Refused/.test(l));
  const newErr = out.with.log.filter(l => l.startsWith('error') && !out.without.log.includes(l));
  const ok = same && clean && !newErr.length; if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}\n      with CSP: ${out.with.state}${same ? '' : `\n      without : ${out.without.state}`}${out.with.v.length ? '\n      violations: ' + [...new Set(out.with.v)].join(' | ') : ''}${newErr.length ? '\n      new errors: ' + newErr.join(' | ') : ''}${out.with.log.filter(l => !l.startsWith('error')).length ? '\n      ' + out.with.log.filter(l => !l.startsWith('error')).slice(0, 3).join('\n      ') : ''}`);
}
await browser.close(); web.kill(); raw.kill(); sig.kill();
console.log(`\n${Object.keys(SCENARIOS).length - failed}/${Object.keys(SCENARIOS).length} passed`);
process.exit(failed ? 1 : 0);
