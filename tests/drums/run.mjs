// Ba-Dum test runner. Usage: node tests/drums/run.mjs [--quick] [--no-maps] [--query=hit=peak]
// Serves the repo with python3 -m http.server, drives /drums/ in headless Chromium (SwiftShader),
// feeds simulated poses through window.__bd.processPose and writes screenshots + report to tests/drums/out/.
import { createRequire } from 'module';
import { execSync, spawn } from 'child_process';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import net from 'net';

const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..'), OUT = join(HERE, 'out');
const QARG = (process.argv.find(a => a.startsWith('--query=')) || '').slice(8);
const QUICK = process.argv.includes('--quick'), MAPS = !process.argv.includes('--no-maps') && !QUICK;
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });

const results = [], notes = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const note = (name, detail) => { notes.push({ name, detail }); console.log(`INFO  ${name}  ${detail}`); };

const port = await new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '-d', ROOT], { stdio: 'ignore' });
const URL = `http://127.0.0.1:${port}/drums/`;
for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await new Promise(r => setTimeout(r, 100)); } }

const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const VIEWPORTS = [
  { name: 'laptop', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  { name: 'iphone-landscape', viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'iphone-portrait', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
];

async function openPage(vp) {
  const ctx = await browser.newContext({ viewport: vp.viewport, deviceScaleFactor: vp.deviceScaleFactor, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
  const page = await ctx.newPage(), errors = [];
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); // no external network here; fallback fonts
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(URL + (QARG ? '?' + QARG : ''));
  await page.waitForFunction(() => window.__bd);
  await page.addScriptTag({ path: join(HERE, 'sim.js') });
  return { ctx, page, errors };
}
const shot = (page, name) => page.screenshot({ path: join(OUT, name + '.png') });
const ev = (page, fn, arg) => page.evaluate(fn, arg);

// ---------- per viewport: load, layout, touch ----------
for (const vp of VIEWPORTS) {
  const { ctx, page, errors } = await openPage(vp);
  await page.waitForTimeout(400); await shot(page, `${vp.name}-1-intro`);
  if (vp.hasTouch) await page.tap('#goTouch'); else await page.click('#goTouch');
  await page.waitForTimeout(200);
  const L = await ev(page, () => __sim.layout());
  const off = Object.entries(L.pieces).filter(([, p]) => p.left < 0 || p.right > L.W).map(([id]) => id);
  check(`${vp.name}: whole kit fits across the screen`, !off.length, off.length ? 'cut off: ' + off.join(', ') : '');
  const under = Object.entries(L.pieces).filter(([, p]) => p.top < L.barBottom).map(([id]) => id);
  check(`${vp.name}: no piece under the control bar`, !under.length, under.length ? under.join(', ') + ` (bar bottom ${Math.round(L.barBottom)}px)` : '');
  const underHint = Object.entries(L.pieces).filter(([, p]) => p.top < L.hintBottom).map(([id]) => id);
  if (underHint.length) note(`${vp.name}: hint text overlaps`, underHint.join(', '));

  // touch: tap each piece centre (kick at its full-zone centre)
  const wrong = [];
  for (const id of Object.keys(L.pieces)) {
    const p = L.pieces[id];
    const n0 = await ev(page, () => __bd.log.length);
    if (vp.hasTouch) await page.touchscreen.tap(p.cx, p.cy); else await page.mouse.click(p.cx, p.cy);
    const got = await ev(page, n => __bd.log.slice(n), n0);
    if (got.length !== 1 || got[0] !== id) wrong.push(`${id}->${got.join('+') || 'nothing'}`);
  }
  check(`${vp.name}: tapping each drum centre plays that drum`, !wrong.length, wrong.join(', '));

  if (!vp.hasTouch) {
    const KEYS = { ' ': 'kick', f: 'snare', h: 'hat', j: 'tom1', k: 'tom2', l: 'floor', g: 'crash', ';': 'ride' }, bad = [];
    for (const [k, id] of Object.entries(KEYS)) {
      const n0 = await ev(page, () => __bd.log.length);
      await page.keyboard.press(k === ' ' ? 'Space' : k === ';' ? 'Semicolon' : 'Key' + k.toUpperCase());
      const got = await ev(page, n => __bd.log.slice(n), n0);
      if (got.length !== 1 || got[0] !== id) bad.push(`${k}->${got.join('+') || 'nothing'}`);
    }
    check(`${vp.name}: keyboard keys play the right drums`, !bad.length, bad.join(', '));
  }
  await page.waitForTimeout(150); await shot(page, `${vp.name}-2-kit`);

  // sticks on screen: hover over snare and hi-hat, then strike the snare so the flash shows
  await ev(page, () => {
    const t = __sim.targets(), Ls = __sim.strokeAt('L', t.hat), Rs = __sim.strokeAt('R', t.snare);
    return __sim.run({ dur: 290, L: __sim.seq([Ls]), R: __sim.seq([Rs]) }).events;
  });
  await page.waitForTimeout(60); await shot(page, `${vp.name}-3-sticks`);
  check(`${vp.name}: no page errors`, !errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---------- camera simulation (viewport independent; run at laptop size) ----------
const { ctx, page, errors } = await openPage(VIEWPORTS[0]);
await page.click('#goTouch');
const map = await ev(page, () => __sim.probe());
note('grip mapping learned from app', `kit x = ${map.ax.toFixed(3)}*u + ${map.bx.toFixed(3)}, kit y = ${map.ay.toFixed(3)}*v + ${map.by.toFixed(3)}`);
const IDS = await ev(page, () => Object.keys(__bd.PMAP));

// A. a stroke peaking on each drum's centre plays that drum, exactly once
const combos = [];
for (const fps of QUICK ? [30] : [30, 20]) for (const p of QUICK ? ['normal'] : ['normal', 'big']) for (const hand of ['L', 'R']) combos.push({ fps, p, hand });
for (const c of combos) {
  const r = await ev(page, ({ fps, p, hand, IDS }) => {
    const t = __sim.targets(), out = {};
    for (const id of IDS) {
      const s = __sim.strokeAt(hand, t[id], 150, p, fps), res = __sim.run({ fps, dur: 800, [hand]: __sim.seq([s]) });
      const pk = __sim.peakTip(res.trace, hand);
      out[id] = { ids: res.events.map(e => e.id), miss: Math.hypot(pk.tx - t[id].x, pk.ty - t[id].y) };
    }
    return out;
  }, { ...c, IDS });
  const bad = Object.entries(r).filter(([id, v]) => v.ids.length !== 1 || v.ids[0] !== id).map(([id, v]) => `${id}->${v.ids.join('+') || 'nothing'}`);
  const aimErr = Math.max(...Object.values(r).map(v => v.miss));
  check(`strokes on each centre, ${c.hand} hand, ${c.p}, ${c.fps} fps`, !bad.length, (bad.join(', ') + `  (peak within ${aimErr.toFixed(2)} of centre)`).trim());
}

// B. sensitivity report: gentle strokes (not pass/fail)
for (const hand of ['L', 'R']) {
  const r = await ev(page, ({ hand, IDS }) => {
    const t = __sim.targets(), out = [];
    for (const id of IDS) { const res = __sim.run({ dur: 800, [hand]: __sim.seq([__sim.strokeAt(hand, t[id], 150, 'gentle')]) }); out.push(`${id}:${res.events.map(e => e.id).join('+') || '-'}`); }
    return out.join(' ');
  }, { hand, IDS });
  note(`gentle strokes (0.5 travel, 180 ms), ${hand} hand`, r);
}

// C. big follow-through on cymbals: one hit, the cymbal
for (const hand of ['L', 'R']) for (const p of ['big', 'huge']) for (const id of ['crash', 'ride']) {
  const ids = await ev(page, ({ hand, p, id }) => __sim.run({ dur: 1000, [hand]: __sim.seq([__sim.strokeAt(hand, __sim.targets()[id], 150, p)]) }).events.map(e => e.id), { hand, p, id });
  check(`${p} strike on ${id}, ${hand} hand: one hit, the ${id}`, ids.length === 1 && ids[0] === id, ids.join('+') || 'nothing');
}

// D. fast repeats on one drum
for (const period of [300, 250, 200]) {
  const ids = await ev(page, period => {
    const t = __sim.targets(), p = { down: period * .4, travel: .8, hold: period * .1, up: period * .45 }, list = [];
    for (let i = 0; i < 8; i++) list.push(__sim.strokeAt('R', t.snare, 150 + i * period, p));
    return __sim.run({ dur: 150 + 8 * period + 400, R: __sim.seq(list) }).events.map(e => e.id);
  }, period);
  const ok = ids.length === 8 && ids.every(i => i === 'snare');
  if (period >= 250) check(`8 snare strokes ${period} ms apart give 8 snare hits`, ok, `${ids.length} hits ${[...new Set(ids)].join('/')}`);
  else note(`8 snare strokes ${period} ms apart`, `${ids.length} hits ${[...new Set(ids)].join('/')}`);
}

// E. a groove: L hand hi-hat 8ths, R hand snare on 2 and 4, foot kick on 1 and 3, 100 bpm, 2 bars
{
  const r = await ev(page, () => {
    const t = __sim.targets(), b = 600, e = 300, hat = [], sn = [], kickAt = [];
    for (let i = 0; i < 16; i++) hat.push(__sim.strokeAt('L', t.hat, 200 + i * e, { down: 110, travel: .7, hold: 30, up: 150 }));
    for (let i = 0; i < 8; i++) (i % 2 ? sn.push(__sim.strokeAt('R', t.snare, 200 + i * b)) : kickAt.push(200 + i * b));
    const foot = tt => { let y = 3.2; for (const k of kickAt) { const d = tt - k; if (d >= -200 && d < 0) y = 3.2 - .3 * (d + 200) / 200; else if (d >= 0 && d < 90) y = 2.9 + .3 * d / 90; } return [y, 3.2]; };
    return __sim.run({ dur: 200 + 16 * e + 500, L: __sim.seq(hat), R: __sim.seq(sn), feet: foot }).events;
  });
  const count = id => r.filter(x => x.id === id).length;
  const other = r.filter(x => !['hat', 'snare', 'kick'].includes(x.id)).map(x => x.id);
  check('groove: 16 hi-hats, 4 snares, 4 foot kicks, nothing else', count('hat') === 16 && count('snare') === 4 && count('kick') === 4 && !other.length,
    `hat ${count('hat')}, snare ${count('snare')}, kick ${count('kick')}${other.length ? ', other ' + other.join('+') : ''}`);
}

// F. hands held still with tracking noise
for (const px of [2, 4, 8]) {
  const ids = await ev(page, px => {
    __sim.reseed(7); const t = __sim.targets();
    return __sim.run({ dur: 5000, L: () => ({ x: t.snare.x + .2, y: t.snare.y + .6 }), R: () => ({ x: t.tom2.x - .3, y: t.tom2.y + .6 }), opts: () => ({ noise: px }) }).events.map(e => e.id);
  }, px);
  const name = `hands still for 5 s with ${px} px noise (camera 960 px wide)`;
  if (px <= 4) check(`${name}: no hits`, !ids.length, ids.join('+')); else note(name, `${ids.length} false hits ${ids.join('+')}`);
}

// G. slow sweeps across the kit
{
  const ids = await ev(page, () => __sim.run({ dur: 4000,
    L: t => ({ x: -3 + 4 * t / 4000, y: -1.5 + 1.2 * Math.sin(t / 4000 * Math.PI * 2) }),
    R: t => ({ x: 3 - 4 * t / 4000, y: .2 - 1.2 * Math.sin(t / 4000 * Math.PI * 2) }) }).events.map(e => e.id));
  check('slow sweeps across the kit: no hits', !ids.length, ids.join('+'));
}

// H. hand appears suddenly inside a drum and stays still
{
  const ids = await ev(page, () => { const t = __sim.targets(); return __sim.run({ dur: 1500, R: tt => tt < 400 ? null : { x: t.snare.x, y: t.snare.y + 1 } }).events.map(e => e.id); });
  check('hand appearing over a drum does not trigger a hit', !ids.length, ids.join('+'));
}

// I. tracking drops out mid-stroke, then a normal stroke
{
  const r = await ev(page, () => {
    const t = __sim.targets();
    const res = __sim.run({ dur: 1600, R: __sim.seq([__sim.strokeAt('R', t.tom1, 150), __sim.strokeAt('R', t.tom2, 900)]), opts: tt => ({ shoulderVis: tt > 180 && tt < 500 ? 0 : 1 }) });
    return res.events.map(e => e.t + ':' + e.id);
  });
  const late = r.filter(s => +s.split(':')[0] > 800);
  check('tracking dropout mid-stroke: no crash, next stroke hits', late.length === 1 && late[0].endsWith('tom2'), r.join(' ') || 'nothing');
}

// J. hit maps
if (MAPS) for (const hand of ['L', 'R']) {
  const pts = [];
  for (const y of await ev(page, () => __sim.MAP_ROWS(.15))) pts.push(...await ev(page, ({ hand, y }) => __sim.hitMapRow(hand, y, 'normal', .15), { hand, y }));
  writeFileSync(join(OUT, `hitmap-${hand}.json`), JSON.stringify(pts));
  const dbl = pts.filter(q => q.ids.length > 1).length, hits = pts.filter(q => q.ids.length).length;
  note(`hit map ${hand} hand`, `${pts.length} strokes, ${hits} sounded, ${dbl} double hits`);
  await ev(page, ({ pts, hand }) => __sim.drawMap(pts, `${hand} hand, normal strokes`), { pts, hand });
  await page.waitForTimeout(100); await shot(page, `laptop-4-hitmap-${hand}`);
  await ev(page, () => __sim.clearMap());
}
check('camera simulation: no page errors', !errors.length, errors.slice(0, 3).join(' | '));
{ // the hit-after-peak timer used by the ?debug overlay records each stick hit
  const lag = await ev(page, () => { __bd.dbg.hitLag.length = 0; const t = __sim.targets(); __sim.run({ dur: 800, R: __sim.seq([__sim.strokeAt('R', t.snare)]) }); return __bd.dbg.hitLag.slice(); });
  check('debug timer records hit delay after peak speed', lag.length === 1 && lag[0] >= 0 && lag[0] < 300, lag.map(x => Math.round(x) + ' ms').join(', '));
}
await ctx.close();

// ?debug overlay appears and the page still works
{
  const c = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await c.newPage(), errs = [];
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(URL + '?debug' + (QARG ? '&' + QARG : '')); await p.tap('#goTouch'); await p.waitForTimeout(1300);
  const txt = await p.evaluate(() => (document.getElementById('bd-debug') || {}).textContent || '');
  // MediaPipe's WebAssembly glue looks up names like dbg() globally; element ids become globals too
  const clash = await p.evaluate(names => names.filter(n => { try { return (0, eval)('typeof ' + n) !== 'undefined'; } catch { return false; } }),
    ['dbg', 'out', 'Module', 'abort', 'assert', 'printErr', 'readAsync', 'quit_', 'run', 'ready', 'wasmMemory', 'wasmBinary', 'HEAP8', 'HEAPU8', 'HEAP32', 'HEAPF32', 'UTF8ToString', 'stackSave', 'callMain', 'locateFile', 'scriptDirectory', 'thisProgram', 'arguments_', 'moduleOverrides', 'ENVIRONMENT_IS_WEB', 'ENVIRONMENT_IS_WORKER', 'ENVIRONMENT_IS_NODE']);
  check('?debug: no page globals clash with MediaPipe names', !clash.length, clash.join(', '));
  check('?debug shows the speed overlay', /tracked fps/.test(txt) && /inference ms/.test(txt), txt.split('\n')[0]);
  await p.screenshot({ path: join(OUT, 'iphone-landscape-5-debug.png') });
  check('?debug: no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await c.close();
}
{ // without ?debug there is no overlay
  const c = await browser.newContext(); const p = await c.newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.goto(URL + (QARG ? '?' + QARG : '')); await p.waitForTimeout(1200);
  check('no overlay without ?debug', !(await p.evaluate(() => !!document.getElementById('bd-debug'))));
  await c.close();
}
{ // camera start never hangs silently: a camera that never answers gives a clear message
  const c = await browser.newContext(); const p = await c.newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => new Promise(() => {}); });
  await p.goto(URL + '?camwait=1500'); await p.click('#goCam');
  await p.waitForTimeout(300); const during = await p.textContent('#goCam');
  await p.waitForTimeout(2000); const err = await p.textContent('#err'), btn = await p.textContent('#goCam');
  check('camera that never answers: progress shown, then a clear message', /Starting camera/.test(during) && /camera did not start.*Close other tabs/.test(err) && btn === 'Start with camera', `"${during}" then "${err.slice(0, 70)}…"`);
  await c.close();
}
{ // fake camera works, tracking download blocked: shows the loading timer, then an error
  const c = await browser.newContext({ permissions: ['camera'] }); const p = await c.newPage();
  await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, r => setTimeout(() => r.abort(), 2500));
  await p.goto(URL); await p.click('#goCam');
  await p.waitForFunction(() => /Loading body tracking/.test(document.getElementById('goCam').textContent), null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(1600); const mid = await p.textContent('#goCam');
  await p.waitForFunction(() => document.getElementById('err').textContent.length > 0, null, { timeout: 15000 }).catch(() => {});
  const err = await p.textContent('#err');
  check('camera starts, download fails: timer shown, then an error', /Loading body tracking.* [1-9]\d* s/.test(mid) && /could not start/.test(err), `"${mid}" then "${err.slice(0, 60)}…"`);
  await c.close();
}
{ // hand check page: open/fist classifier on synthetic hands, and a clear message when tracking cannot load
  const c = await browser.newContext({ permissions: ['camera'] }); const p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.route(/cdn\.jsdelivr\.net|storage\.googleapis\.com/, r => r.abort());
  await p.goto(URL.replace('/drums/', '/drums/handcheck/'));
  const cls = await p.evaluate(() => {
    // 21 landmarks: wrist 0; per finger knuckle (MCP), two joints, tip. Open = fingers straight up; fist = tips curled back near the knuckles.
    const hand = curl => { const lm = Array.from({ length: 21 }, () => ({ x: .5, y: .5, z: 0 })); lm[0] = { x: .5, y: .8, z: 0 };
      [[1, .42], [5, .45], [9, .5], [13, .55], [17, .6]].forEach(([b, x], f) => { for (let k = 0; k < 4; k++) { const up = f === 0 ? .04 * (k + 1) : .12 + .06 * k * (1 - curl) - (curl && k === 3 ? .02 : 0); lm[b + k] = { x: x + (f === 0 ? -.03 * k : 0), y: .8 - (k === 0 ? .12 : up + (curl ? 0 : .06)), z: 0 }; } });
      return lm; };
    const o = __hc.handRatio(hand(0), 640, 480), f = __hc.handRatio(hand(1), 640, 480);
    return { open: __hc.classify(o), fist: __hc.classify(f), ro: o.ratio.toFixed(2), rf: f.ratio.toFixed(2) };
  });
  check('hand check: classifier tells a synthetic open hand from a fist', cls.open === 'open' && cls.fist === 'fist', `open ratio ${cls.ro}, fist ratio ${cls.rf}`);
  await p.click('#go');
  await p.waitForFunction(() => /Could not start/.test(document.getElementById('st').textContent), null, { timeout: 15000 }).catch(() => {});
  check('hand check: tracking that cannot load gives a clear message', /Could not start/.test(await p.textContent('#st')), await p.textContent('#st'));
  check('hand check: no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  await p.screenshot({ path: join(OUT, 'handcheck.png') });
  await c.close();
}
await browser.close(); server.kill();

const failed = results.filter(r => !r.ok);
const md = [`# Ba-Dum test report`, ``, `${results.length - failed.length}/${results.length} checks passed${QUICK ? ' (quick run)' : ''}.`, ``,
  `| | Check | Detail |`, `|---|---|---|`, ...results.map(r => `| ${r.ok ? 'PASS' : 'FAIL'} | ${r.name} | ${r.detail.replace(/\|/g, '/')} |`), ``,
  `## Notes (not pass/fail)`, ``, ...notes.map(n => `- ${n.name}: ${n.detail}`), ``].join('\n');
writeFileSync(join(OUT, 'report.md'), md); writeFileSync(join(OUT, 'report.json'), JSON.stringify({ results, notes }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} passed. Report and screenshots in ${OUT}`);
process.exit(failed.length ? 1 : 0);
