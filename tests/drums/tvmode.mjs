// End-to-end test of Ba-Dum TV mode: TV page (/drums/?tv) at the Hisense's browser size and a phone page
// (/drums/?link=CODE&nocam) paired through a local PeerServer. Simulated strokes on the phone must sound on the TV.
// Usage: node tests/drums/tvmode.mjs   (needs python3, Playwright + Chromium, and `npm i peer` or PEER_BIN)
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
const SIG = `signal=127.0.0.1:${sigPort}`, BASE = `http://127.0.0.1:${webPort}`;

const results = []; const check = (n, ok, d = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`); };
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errs = [];
const quiet = p => p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());

// TV: the Hisense browser reported 1280x720 CSS px at pixel ratio 1.5
const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
const tv = await tvCtx.newPage(); await quiet(tv); tv.on('pageerror', e => errs.push('tv: ' + e));
await tv.goto(`${BASE}/tv/?${SIG}&debug`);
await tv.waitForFunction(() => window.__bd && __bd.net.code && /scan/.test(document.getElementById('pairState').textContent), null, { timeout: 15000 });
const tv0 = await tv.evaluate(() => ({ code: __bd.net.code, url: __bd.net.phoneUrl, focus: document.activeElement && document.activeElement.id, url0: location.href, shown: document.getElementById('pairCode').textContent }));
check('/tv opens the TV receiver', /\/drums\/\?tv/.test(tv0.url0), tv0.url0);
check('TV shows an 8-character code and a QR link to the phone page', /^[A-HJ-NP-Z2-9]{8}$/.test(tv0.code) && tv0.url.includes('/drums/?link=' + tv0.code) && tv0.shown === tv0.code.slice(0, 4) + ' ' + tv0.code.slice(4), tv0.shown + ' ' + tv0.url);
check('TV sound button has focus for the remote OK', tv0.focus === 'tvSound', tv0.focus);
// Code expiry: pretend the code is 6 minutes old; within about 5 s the TV should show a new one
await tv.evaluate(() => { __bd.net.codeAt = performance.now() - 6 * 60 * 1000; });
await tv.waitForFunction(c => __bd.net.code !== c && /scan/.test(document.getElementById('pairState').textContent), tv0.code, { timeout: 12000 }).catch(() => {});
const tvInfo = await tv.evaluate(() => ({ code: __bd.net.code, url: __bd.net.phoneUrl }));
check('an unused code expires and the TV shows a new one', tvInfo.code !== tv0.code && tvInfo.url.includes('?link=' + tvInfo.code), `${tv0.code} -> ${tvInfo.code}`);
const codes = await tv.evaluate(() => { const s = new Set(); for (let i = 0; i < 2000; i++) s.add(__bd.mkCode()); return [...s]; });
check('codes are random 8-character codes', codes.length === 2000 && codes.every(c => /^[A-HJ-NP-Z2-9]{8}$/.test(c)), `${codes.length} unique of 2000`);
await tv.focus('#tvSound');
await tv.keyboard.press('Enter');
await tv.waitForTimeout(500);
check('OK turns the TV sound on', await tv.evaluate(() => document.getElementById('tvSound').hidden));
await tv.screenshot({ path: join(OUT, 'tvmode-tv-waiting.png') });

// Phone: iPhone size, opened from the QR link, no camera in this test (?nocam)
const phCtx = await browser.newContext({ viewport: { width: 414, height: 896 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const ph = await phCtx.newPage(); await quiet(ph); ph.on('pageerror', e => errs.push('phone: ' + e));
await ph.goto(tvInfo.url + `&nocam&debug`);
check('QR link pre-fills the code on the phone', (await ph.inputValue('#tvCode')) === tvInfo.code);
await ph.tap('#goLink');
await ph.waitForFunction(() => __bd.net.linked && document.getElementById('intro').hidden, null, { timeout: 15000 });
await tv.waitForFunction(() => document.getElementById('pair').hidden, null, { timeout: 5000 }).catch(() => {});
check('phone links and the TV hides its pairing screen', await tv.evaluate(() => document.getElementById('pair').hidden));
await tv.waitForFunction(() => /test mode/.test(document.getElementById('hint').textContent), null, { timeout: 3000 }).catch(() => {});
check('phone messages show on the TV', /test mode/.test(await tv.textContent('#hint')), await tv.textContent('#hint'));

// A second phone with the same code is turned away while the first is playing
const ph2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const ph2 = await ph2Ctx.newPage(); await quiet(ph2); ph2.on('pageerror', e => errs.push('phone2: ' + e));
await ph2.goto(tvInfo.url + `&nocam`);
await ph2.tap('#goLink');
await ph2.waitForFunction(() => /already playing/.test(document.getElementById('err').textContent), null, { timeout: 15000 }).catch(() => {});
check('a second phone cannot take over while the first is playing', /already playing/.test(await ph2.textContent('#err')) && !(await ph2.evaluate(() => __bd.net.linked)), await ph2.textContent('#err'));
check('the first phone stays linked', await ph.evaluate(() => __bd.net.linked) && await tv.evaluate(() => document.getElementById('pair').hidden));
await ph2Ctx.close();

// Messages the TV does not expect, or with bad values, are ignored
const hintBefore = await tv.textContent('#hint');
await tv.evaluate(() => { __bd.log.length = 0; });
await ph.evaluate(() => {
  const c = __bd.net.conn, f = __bd.net.fast;
  c.send({ k: 'h', s: 900001, id: '__proto__', v: 1 });
  c.send({ k: 'h', s: 900002, id: 'snare', v: 1e9 });
  c.send({ k: 'h', s: 900003, id: 'nope', v: 0.5 });
  c.send({ k: 'st', s: 900004, a: 'x' });
  c.send({ k: 'hint', t: 'x'.repeat(5000) });
  c.send({ k: 'cal', ms: 1e12 });
  c.send({ k: 'zap' }); c.send('just text'); c.send([1, 2]);
  if (f && f.readyState === 'open') { f.send('{"k":"h","s":900005,"id":"constructor","v":1}'); f.send('not json'); f.send('{"k":"h","s":1,"id":"snare","v":1,"pad":"' + 'y'.repeat(5000) + '"}'); }
});
await tv.waitForTimeout(500);
const bad = await tv.evaluate(() => ({ log: __bd.log.slice(), hint: document.getElementById('hint').textContent, lastSt: __bd.net.lastSt }));
check('bad or unexpected messages are ignored by the TV', bad.log.length === 0 && bad.hint === hintBefore && bad.lastSt < 900004, `log [${bad.log}] hint ${bad.hint.length} chars`);

// Strokes on the phone: one per drum, then check the TV played the same drums once each
await ph.addScriptTag({ path: join(HERE, 'sim.js') });
await ph.evaluate(() => { __sim.aimOffset('R'); __sim.aimOffset('L'); }); // the aiming step plays practice strokes
await tv.waitForTimeout(500);
await tv.evaluate(() => { __bd.log.length = 0; __bd.net.rx.hits = 0; __bd.net.rx.dups = 0; });
const sent = await ph.evaluate(() => {
  const t = __sim.targets(), ids = Object.keys(t), out = [];
  for (const id of ids) { const r = __sim.run({ dur: 800, R: __sim.seq([__sim.strokeAt('R', t[id])]) }); out.push(...r.events.map(e => e.id)); }
  return out;
});
await tv.waitForTimeout(800);
const rx = await tv.evaluate(() => ({ log: __bd.log.slice(), net: __bd.net.rx }));
check('every stroke on the phone sounds once on the TV, same drums in order', JSON.stringify(rx.log) === JSON.stringify(sent), `sent ${sent.join(',')} | TV ${rx.log.join(',')}`);
check('repeated hit messages are dropped on the TV', rx.net.dups === 2 * sent.length && rx.net.hits === sent.length, `hits ${rx.net.hits}, repeats dropped ${rx.net.dups}`);
check('stick positions reach the TV', rx.net.st > 20, `${rx.net.st} stick messages`);

// Mid-stroke picture on the TV
await ph.evaluate(() => { const t = __sim.targets(); __sim.run({ dur: 320, L: __sim.seq([__sim.strokeAt('L', t.hat)]), R: __sim.seq([__sim.strokeAt('R', t.snare)]) }); });
await tv.waitForTimeout(120);
check('TV draws the sticks while the phone tracks', await tv.evaluate(() => __bd.sticks.every(s => s.vis)));
await tv.screenshot({ path: join(OUT, 'tvmode-tv-playing.png') });
await ph.screenshot({ path: join(OUT, 'tvmode-phone.png') });

// Link round trip measured on the phone
await ph.waitForTimeout(2500);
const rtt = await ph.evaluate(() => __bd.net.rtt.slice());
check('phone measures the link round trip', rtt.length >= 2, rtt.map(x => x.toFixed(1)).join(', ') + ' ms');

// Phone goes away: TV shows the pairing screen again
await phCtx.close();
const tLeft = Date.now();
await tv.waitForFunction(() => !document.getElementById('pair').hidden, null, { timeout: 15000 }).catch(() => {});
check('TV returns to its pairing screen when the phone leaves', await tv.evaluate(() => !document.getElementById('pair').hidden), `after ${((Date.now() - tLeft) / 1000).toFixed(1)} s`);
await tv.screenshot({ path: join(OUT, 'tvmode-tv-lost.png') });

// Recovery: after the first phone has gone quiet, a phone can link again with the code still on screen
const ph3Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const ph3 = await ph3Ctx.newPage(); await quiet(ph3); ph3.on('pageerror', e => errs.push('phone3: ' + e));
await ph3.goto(tvInfo.url + `&nocam`);
await ph3.tap('#goLink');
await ph3.waitForFunction(() => __bd.net.linked, null, { timeout: 15000 }).catch(() => {});
await tv.waitForFunction(() => document.getElementById('pair').hidden, null, { timeout: 5000 }).catch(() => {});
check('a phone can link again after the first one drops', await ph3.evaluate(() => __bd.net.linked) && await tv.evaluate(() => document.getElementById('pair').hidden));
await ph3Ctx.close();
check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close(); web.kill(); sig.kill();
const failed = results.filter(x => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed. Screenshots in ${OUT}`);
process.exit(failed ? 1 : 0);
