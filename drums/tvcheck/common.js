/* Ba-Dum TV check: shared helpers for the TV page and the phone page.
   Signalling uses the free PeerJS cloud server unless ?signal=host:port is given (used by local tests). */
var BD = (function () {
  var q = new URLSearchParams(location.search);
  function peerOpts() {
    var s = q.get('signal');
    if (!s) return { debug: 1 };
    var p = s.split(':');
    return { host: p[0], port: +(p[1] || 9000), path: '/', secure: location.protocol === 'https:', debug: 1, config: { iceServers: [] } };
  }
  // Pairing code: 8 characters from a 32-letter alphabet, from the browser's secure random source (256 is a multiple of 32, so no bias)
  var ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', LEN = 8, CODE_RE = new RegExp('^[' + ALPH + ']{' + LEN + '}$');
  function newCode() {
    var b = new Uint8Array(LEN), cr = window.crypto || window.msCrypto, c = '';
    if (cr && cr.getRandomValues) cr.getRandomValues(b); else for (var i = 0; i < LEN; i++) b[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < LEN; j++) c += ALPH[b[j] & 31];
    return c;
  }
  function normCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LEN); }
  function validCode(c) { return CODE_RE.test(c); }
  function showCode(c) { return c.slice(0, 4) + ' ' + c.slice(4); }
  // Only act on messages of the expected shape
  function okMsg(m) { return !!m && typeof m === 'object' && typeof m.k === 'string' && m.k.length < 12; }
  function tvId(code) { return 'badum-tv-' + String(code).trim().toLowerCase(); }
  // Second data channel on the same connection: unordered, no resends (PeerJS's own channel still resends lost messages).
  function fastChannel(conn) {
    try { return conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 7, ordered: false, maxRetransmits: 0 }); } catch (e) { return null; }
  }
  // Which network path the link actually uses (host = straight across the home network, srflx = via router's public address, relay = via a TURN server)
  function pathInfo(pc) {
    return pc.getStats().then(function (st) {
      var pair = null, cands = {};
      st.forEach(function (r) {
        if (r.type === 'transport' && r.selectedCandidatePairId) pair = st.get(r.selectedCandidatePairId);
        if ((r.type === 'local-candidate' || r.type === 'remote-candidate')) cands[r.id] = r;
      });
      if (!pair) st.forEach(function (r) { if (r.type === 'candidate-pair' && (r.selected || r.nominated) && r.state === 'succeeded') pair = r; });
      if (!pair) return { path: 'unknown' };
      var l = cands[pair.localCandidateId] || {}, r = cands[pair.remoteCandidateId] || {};
      return { path: (l.candidateType || '?') + ' / ' + (r.candidateType || '?'), protocol: l.protocol || '', rttMs: pair.currentRoundTripTime != null ? Math.round(pair.currentRoundTripTime * 1000) : null };
    }).catch(function () { return { path: 'unknown' }; });
  }
  function stats(arr) {
    if (!arr.length) return null;
    var s = arr.slice().sort(function (a, b) { return a - b; }), pick = function (p) { return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
    var mean = arr.reduce(function (a, b) { return a + b; }, 0) / arr.length, jit = 0;
    for (var i = 1; i < arr.length; i++) jit += Math.abs(arr[i] - arr[i - 1]);
    return { n: arr.length, median: +pick(.5).toFixed(1), p95: +pick(.95).toFixed(1), max: +s[s.length - 1].toFixed(1), mean: +mean.toFixed(1), jitter: +(arr.length > 1 ? jit / (arr.length - 1) : 0).toFixed(1) };
  }
  var actx = null;
  function audio() { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; if (!actx) actx = new A(); if (actx.state !== 'running') actx.resume(); return actx; }
  function click(loud) {
    var a = audio(); if (!a) return;
    var t = a.currentTime, o = a.createOscillator(), g = a.createGain();
    o.type = 'square'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(400, t + .05);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud ? .8 : .4, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .1);
  }
  return { q: q, peerOpts: peerOpts, newCode: newCode, normCode: normCode, validCode: validCode, showCode: showCode, okMsg: okMsg, tvId: tvId, fastChannel: fastChannel, pathInfo: pathInfo, stats: stats, audio: audio, click: click };
})();
