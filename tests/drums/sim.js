// Ba-Dum test driver. Injected into /drums/ by run.mjs; drives window.__bd.processPose
// with synthetic MediaPipe pose landmarks on a clock we control, so runs are deterministic.
// Hands: 'L' = sticks[0] (screen left, stick tilts right), 'R' = sticks[1].
(() => {
  const bd = window.__bd;
  if (!bd) throw new Error('window.__bd missing');
  const VW = 960, VH = 540;
  const SHX = [405, 555], SHY = 200;            // shoulders in mirrored screen pixels (shoulder width 150)
  const MX = (SHX[0] + SHX[1]) / 2, SWPX = SHX[1] - SHX[0];
  let clock = 100000, map = null;

  // seeded RNG so noise tests repeat exactly
  let seed = 12345;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  const reseed = s => { seed = s; };

  function blank() { return Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: 0 })); }
  function put(lm, i, px, py, vis = 1) { lm[i] = { x: 1 - px / VW, y: py / VH, z: 0, visibility: vis }; }

  // Raw pose from grip positions in shoulder-width units (u right, v down from shoulder midpoint).
  function rawPose(uvL, uvR, o = {}) {
    const lm = blank(), sv = o.shoulderVis == null ? 1 : o.shoulderVis, n = o.noise || 0;
    put(lm, 11, SHX[0], SHY, sv); put(lm, 12, SHX[1], SHY, sv);
    const grip = (uv, w, ix) => {
      if (!uv) return;
      const px = MX + uv[0] * SWPX + n * gauss(), py = SHY + uv[1] * SWPX + n * gauss();
      put(lm, w, px, py); put(lm, ix, px, py);  // index on the wrist: grip = wrist
    };
    grip(uvL, 15, 19); grip(uvR, 16, 20);
    if (o.feet) { put(lm, 27, MX - 40, SHY + o.feet[0] * SWPX); put(lm, 28, MX + 40, SHY + o.feet[1] * SWPX); }
    return lm;
  }

  // Learn the grip mapping (kit = a*uv + b) from the app itself, so retuning AX/AY/calib does not break the tests.
  let A = null;
  function probe() {
    clock += 1000; bd.processPose(rawPose([0, 0], [0, 0]), VW, VH, clock);
    const b = [bd.sticks[0].gx, bd.sticks[0].gy];
    clock += 1000; bd.processPose(rawPose([1, 1], [1, 1]), VW, VH, clock);
    A = { ax: bd.sticks[0].gx - b[0], ay: bd.sticks[0].gy - b[1], bx: b[0], by: b[1] };
    clock += 1000; return A;
  }
  const toUV = g => g && [(g.x - A.bx) / A.ax, (g.y - A.by) / A.ay];

  // Run a timeline. L, R: t(ms) -> grip {x,y} in kit units or null. feet: t -> [yL,yR] in shoulder widths. opts: t -> {shoulderVis, noise}
  function run({ fps = 30, dur = 800, L = null, R = null, feet = null, opts = null, jitter = 0 }) {
    if (!A) probe();
    clock += 1000;
    const t0 = clock, dtf = 1000 / fps, events = [], trace = [[], []];
    for (let k = 0; ; k++) {
      let t = k * dtf; if (jitter && k) t += (rnd() - .5) * 2 * jitter;
      if (t > dur) break;
      const now = t0 + t, o = Object.assign({}, opts ? opts(t) : {});
      if (feet) o.feet = feet(t);
      bd.log.length = 0; // the app caps log at 200, so read it per frame from empty
      bd.processPose(rawPose(toUV(L && L(t)), toUV(R && R(t)), o), VW, VH, now);
      const fired = [];
      for (let i = 0; i < 2; i++) {
        const s = bd.sticks[i];
        trace[i].push({ t, tx: s.tx, ty: s.ty, vy: s.vy, vis: s.vis });
        if (s.last === now) fired.push(i ? 'R' : 'L');
      }
      const ids = bd.log.slice();
      ids.forEach((id, j) => events.push({ t: Math.round(t), id, by: fired[j] || 'foot' }));
    }
    clock = t0 + dur;
    return { events, trace };
  }

  // One stroke: grip rises to top, then a cosine down-stroke whose peak speed is at aim.y, hold, return.
  const PROFILES = {
    gentle: { down: 180, travel: .5, hold: 60, up: 220 },
    normal: { down: 140, travel: .9, hold: 60, up: 220 },
    big:    { down: 150, travel: 1.4, hold: 60, up: 260 },
    huge:   { down: 170, travel: 2.0, hold: 60, up: 300 }
  };
  const prof = p => typeof p === 'string' ? PROFILES[p] : Object.assign({}, PROFILES.normal, p);
  function strokeY(aimY, p, t) { // t relative to stroke start
    const top = aimY - p.travel / 2, c = s => (1 - Math.cos(Math.PI * s)) / 2;
    if (t < 0) return top;
    if (t < p.down) return top + p.travel * c(t / p.down);
    if (t < p.down + p.hold) return top + p.travel;
    if (t < p.down + p.hold + p.up) return top + p.travel * (1 - c((t - p.down - p.hold) / p.up));
    return top;
  }
  const strokeLen = p => p.down + p.hold + p.up;
  // Sequence of strokes for one hand: [{aim:{x,y}, at:ms, p:'normal'}]. Glides between strokes.
  function seq(list) {
    list = list.map(s => Object.assign({}, s, { p: prof(s.p || 'normal') })).sort((a, b) => a.at - b.at);
    return t => {
      let i = list.length - 1; while (i > 0 && list[i].at > t) i--;
      const s = list[i], end = s.at + strokeLen(s.p), nx = list[i + 1];
      if (t >= end && nx) { // glide at the top to the next stroke's start
        const k = Math.min(1, (t - end) / Math.max(1, nx.at - end));
        const y0 = s.aim.y - s.p.travel / 2, y1 = nx.aim.y - nx.p.travel / 2;
        return { x: s.aim.x + (nx.aim.x - s.aim.x) * k, y: y0 + (y1 - y0) * k };
      }
      return { x: s.aim.x, y: strokeY(s.aim.y, s.p, t - s.at) };
    };
  }

  // Tip position at the frame of peak downward speed for a hand in a trace
  function peakTip(trace, hand) {
    let b = null; for (const f of trace[hand === 'R' ? 1 : 0]) if (f.vis && (!b || f.vy > b.vy)) b = f;
    return b;
  }

  // Offset from grip aim to where the stick tip is at peak speed, for a hand/profile/fps. Solved by iteration.
  const offCache = {};
  function aimOffset(hand, p = 'normal', fps = 30) {
    const key = hand + JSON.stringify(prof(p)) + fps; if (offCache[key]) return offCache[key];
    const target = { x: 0, y: -.3 }, off = { x: 0, y: 0 };
    for (let it = 0; it < 8; it++) {
      const aim = { x: target.x + off.x, y: target.y + off.y };
      const r = run({ fps, dur: 700, [hand]: seq([{ aim, at: 150, p }]) });
      const pk = peakTip(r.trace, hand); off.x += target.x - pk.tx; off.y += target.y - pk.ty;
      if (Math.hypot(target.x - pk.tx, target.y - pk.ty) < .005) break;
    }
    return (offCache[key] = off);
  }
  // A stroke whose peak-speed tip lands on target (kit units)
  function strokeAt(hand, target, at = 150, p = 'normal', fps = 30) {
    const o = aimOffset(hand, p, fps);
    return { aim: { x: target.x + o.x, y: target.y + o.y }, at, p };
  }

  // Where each piece should be aimed. Sticks hit the kick in its narrow zone (centre y .95 in zone()).
  function targets() {
    const t = {}; for (const id in bd.PMAP) { const p = bd.PMAP[id]; t[id] = { x: p.x, y: id === 'kick' ? .95 : p.y }; } return t;
  }

  // Layout facts in CSS pixels for the current viewport
  function layout() {
    const bar = document.getElementById('bar').getBoundingClientRect(), hint = document.getElementById('hint').getBoundingClientRect();
    const out = { W: innerWidth, H: innerHeight, barBottom: bar.bottom, hintBottom: hint.bottom, pieces: {} };
    for (const id in bd.PMAP) {
      const p = bd.PMAP[id], ry = p.kind === 'kick' ? p.r : p.r * (p.tilt || 1);
      out.pieces[id] = { cx: bd.X(p.x), cy: bd.Y(p.y), left: bd.X(p.x - p.r), right: bd.X(p.x + p.r), top: bd.Y(p.y - ry) };
    }
    return out;
  }

  // Hit map: colour dots at the peak-speed tip position of each stroke, by what fired
  const COL = { crash: '#ffd24a', ride: '#ff9a3c', hat: '#fff27a', snare: '#ffffff', tom1: '#5fe3ff', tom2: '#3f7dff', floor: '#c77dff', kick: '#ff4d6d' };
  const MAP_ROWS = (step = .15) => { const r = []; for (let y = -2.9; y <= 1.65; y += step) r.push(+y.toFixed(3)); return r; };
  function hitMapRow(hand, y, p = 'normal', step = .15, fps = 30) {
    const pts = [];
    for (let x = -3.4; x <= 3.4; x += step) {
      const r = run({ fps, dur: 800, [hand]: seq([strokeAt(hand, { x, y }, 150, p, fps)]) });
      const pk = peakTip(r.trace, hand);
      pts.push({ x: +x.toFixed(2), y: +y.toFixed(2), px: pk.tx, py: pk.ty, ids: r.events.map(e => e.id) });
    }
    return pts;
  }
  function drawMap(pts, title) {
    if (!map) { map = document.createElement('canvas'); map.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:4'; document.body.appendChild(map); }
    const d = Math.min(devicePixelRatio || 1, 2); map.width = innerWidth * d; map.height = innerHeight * d;
    const c = map.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
    for (const q of pts) {
      const x = bd.X(q.px), y = bd.Y(q.py);
      if (!q.ids.length) { c.strokeStyle = 'rgba(160,160,160,.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 2, y - 2); c.lineTo(x + 2, y + 2); c.moveTo(x + 2, y - 2); c.lineTo(x - 2, y + 2); c.stroke(); continue; }
      c.fillStyle = COL[q.ids[0]] || '#0f0'; c.beginPath(); c.arc(x, y, 3.2, 0, 6.283); c.fill();
      if (q.ids.length > 1) { c.strokeStyle = '#ff00ff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 6, 0, 6.283); c.stroke(); }
    }
    c.font = '13px system-ui,sans-serif'; c.textBaseline = 'middle';
    let lx = 12, ly = innerHeight - 16;
    c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(0, ly - 28, innerWidth, 44);
    c.fillStyle = '#fff'; c.fillText(title + '   dot = stick tip at peak speed, colour = drum that sounded, x = nothing, pink ring = double hit', lx, ly - 16);
    for (const id in COL) { c.fillStyle = COL[id]; c.beginPath(); c.arc(lx + 5, ly + 2, 5, 0, 6.283); c.fill(); c.fillStyle = '#fff'; c.fillText(id, lx + 14, ly + 2); lx += 22 + c.measureText(id).width + 10; }
  }
  function clearMap() { if (map) { map.remove(); map = null; } }

  window.__sim = { probe, run, seq, strokeAt, aimOffset, peakTip, targets, layout, MAP_ROWS, hitMapRow, drawMap, clearMap, reseed, PROFILES, rawPose, toUV, mapping: () => A };
})();
