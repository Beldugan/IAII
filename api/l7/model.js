/* API – Lucrarea 7. Segmentarea imaginilor: scenele individuale (iluminare uniformă, iluminare neuniformă, piese în contact)
   și algoritmii: prag global, Otsu, prag adaptiv (media locală), corecția fundalului (deschidere morfologică),
   transformata distanță și watershed cu markeri. Folosit identic în aplicație și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l7"] = (function () {
  var W = 512, H = 384;
  function aseaza(r, tipuri, zona) {
    for (var inc = 0; inc < 300; inc++) {
      var ob = [], ok = true;
      for (var i = 0; i < tipuri.length && ok; i++) { var t = tipuri[i], R = VIZ.razaPiesa({ tip: t }) + 8, pus = false;
        for (var k = 0; k < 300 && !pus; k++) { var x = zona[0] + R + r() * (zona[2] - zona[0] - 2 * R), y = zona[1] + R + r() * (zona[3] - zona[1] - 2 * R); if (ob.every(function (o) { return Math.hypot(o.x - x, o.y - y) > o.R + R; })) { ob.push({ tip: t, x: x, y: y, theta: r() * 180, R: R }); pus = true; } }
        ok = pus; }
      if (ok) return ob;
    }
    return [];
  }
  /** grămada de șaibe în contact: fiecare șaibă nouă atinge una deja așezată (suprapunere 8…14 %) */
  function gramada(r) {
    var tip = ["saiba-mare", "saiba-mica", "saiba-mare", "saiba-mica", "saiba-mare", "saiba-mica"], ob = [];
    var rz = function (t) { return t === "saiba-mare" ? 40 : 28; };
    ob.push({ tip: tip[0], x: 256, y: 192, theta: 0 });
    for (var i = 1; i < tip.length; i++) {
      for (var k = 0; k < 500; k++) {
        var b = ob[Math.floor(r() * ob.length)], a = r() * 2 * Math.PI, d = (rz(b.tip) + rz(tip[i])) * (0.86 + r() * 0.06), x = b.x + d * Math.cos(a), y = b.y + d * Math.sin(a);
        if (x < 50 || x > W - 50 || y < 50 || y > H - 50) continue;
        if (ob.every(function (o) { return Math.hypot(o.x - x, o.y - y) > (rz(o.tip) + rz(tip[i])) * 0.84; })) { ob.push({ tip: tip[i], x: x, y: y, theta: 0 }); break; }
      }
    }
    return ob;
  }
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x27d4eb2d) >>> 0);
    var piese = aseaza(r, ["placa", "saiba-mare", "saiba-mare", "saiba-mica", "saiba-mica", "piulita"], [6, 6, W - 6, H - 6]);
    return { seed: seed, piese: piese, gramada: gramada(r), grad: 0.20 + r() * 0.05, b0: 98 + r() * 10, gy: (r() * 2 - 1) * 0.03, sigma: 2.5 + r() * 2.5, seedZgomot: (seed * 17 + 9) >>> 0 };
  }
  function scena(P, tip) {
    var piese = tip === "contact" ? P.gramada : P.piese, uniform = tip !== "neuniform";
    var Pi = { b0: uniform ? 62 : P.b0, gx: uniform ? 0.02 : P.grad, gy: uniform ? 0 : P.gy, sigma: P.sigma, seedZgomot: P.seedZgomot + (tip === "contact" ? 7 : uniform ? 3 : 0) };
    var img = VIZ.randeaza({ P: Pi, piese: piese, sine: [] });
    var ref = VIZ.randeaza({ P: { b0: 40, gx: 0, gy: 0, sigma: 0, seedZgomot: 1 }, piese: piese, sine: [] }, false), adev = new Uint8Array(W * H);
    for (var i = 0; i < W * H; i++) adev[i] = ref[i] > 108 ? 1 : 0;
    return { img: img, adev: adev, piese: piese };
  }
  /* ------------------------------------------------------------------ algoritmii */
  function integrala(img) { var S = new Float64Array((W + 1) * (H + 1)); for (var y = 0; y < H; y++) { var rs = 0; for (var x = 0; x < W; x++) { rs += img[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + rs; } } return S; }
  /** prag adaptiv: T(x, y) = media pe B × B − C (ADAPTIVE_THRESH_MEAN_C) */
  function adaptiv(img, B, C) {
    var S = integrala(img), h = (B - 1) / 2, b = new Uint8Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var x0 = Math.max(0, x - h), x1 = Math.min(W - 1, x + h), y0 = Math.max(0, y - h), y1 = Math.min(H - 1, y + h), n = (x1 - x0 + 1) * (y1 - y0 + 1);
      var s = S[(y1 + 1) * (W + 1) + x1 + 1] - S[y0 * (W + 1) + x1 + 1] - S[(y1 + 1) * (W + 1) + x0] + S[y0 * (W + 1) + x0];
      b[y * W + x] = img[y * W + x] > s / n - C ? 1 : 0;
    }
    return b;
  }
  function minmax1D(img, k, max, oriz) {
    var o = new Float32Array(W * H), h = (k - 1) / 2, N = oriz ? W : H, M = oriz ? H : W;
    for (var j = 0; j < M; j++) for (var i = 0; i < N; i++) {
      var v = max ? -1e9 : 1e9; for (var d = Math.max(0, i - h); d <= Math.min(N - 1, i + h); d++) { var q = oriz ? img[j * W + d] : img[d * W + j]; if (max ? q > v : q < v) v = q; }
      o[oriz ? j * W + i : i * W + j] = v;
    }
    return o;
  }
  /** fundalul estimat prin deschidere morfologică cu un pătrat k × k (minim, apoi maxim, separabil) */
  function fundal(img, k) { return minmax1D(minmax1D(minmax1D(minmax1D(img, k, false, true), k, false, false), k, true, true), k, true, false); }
  /** umplerea golurilor: fundalul care nu atinge marginea imaginii devine obiect (găurile șaibelor) */
  function umple(b) { var inv = new Uint8Array(W * H), i; for (i = 0; i < W * H; i++) inv[i] = 1 - b[i]; var C = VIZ.componente(inv, 4), mg = {}, o = Uint8Array.from(b);
    C.comp.forEach(function (c) { if (c.x0 === 0 || c.y0 === 0 || c.x1 === W - 1 || c.y1 === H - 1) mg[c.id] = 1; });
    for (i = 0; i < W * H; i++) if (!b[i] && !mg[C.et[i]]) o[i] = 1; return o; }
  /** transformata distanță (chamfer 3-4, ≈ euclidiană) */
  function distanta(b) {
    var d = new Float32Array(W * H), INF = 1e9, x, y, i;
    for (i = 0; i < W * H; i++) d[i] = b[i] ? INF : 0;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { i = y * W + x; if (!d[i]) continue; var v = d[i]; if (x > 0) v = Math.min(v, d[i - 1] + 3); if (y > 0) { v = Math.min(v, d[i - W] + 3); if (x > 0) v = Math.min(v, d[i - W - 1] + 4); if (x < W - 1) v = Math.min(v, d[i - W + 1] + 4); } d[i] = v; }
    for (y = H - 1; y >= 0; y--) for (x = W - 1; x >= 0; x--) { i = y * W + x; if (!d[i]) continue; var u = d[i]; if (x < W - 1) u = Math.min(u, d[i + 1] + 3); if (y < H - 1) { u = Math.min(u, d[i + W] + 3); if (x < W - 1) u = Math.min(u, d[i + W + 1] + 4); if (x > 0) u = Math.min(u, d[i + W - 1] + 4); } d[i] = u; }
    for (i = 0; i < W * H; i++) d[i] /= 3; return d;
  }
  /** watershed cu markeri pe −distanță: inundare de la markeri, în ordinea descrescătoare a distanței */
  function watershed(b, d, frac) {
    var mx = 0, i; for (i = 0; i < W * H; i++) if (d[i] > mx) mx = d[i];
    var sigur = new Uint8Array(W * H); for (i = 0; i < W * H; i++) sigur[i] = d[i] > frac * mx ? 1 : 0;
    var C = VIZ.componente(sigur, 8), et = Int32Array.from(C.et), cozi = [], niv = function (v) { return Math.max(0, Math.min(255, Math.floor(v * 2))); };
    for (i = 0; i < 256; i++) cozi.push([]);
    for (i = 0; i < W * H; i++) if (et[i]) cozi[niv(d[i])].push(i);
    var granita = new Uint8Array(W * H), vec = [-1, 1, -W, W];
    for (var l = 255; l >= 0; l--) {
      var q = cozi[l];
      while (q.length) { var p = q.pop(), x = p % W;
        for (var k = 0; k < 4; k++) { var n = p + vec[k]; if (n < 0 || n >= W * H || (k < 2 && Math.abs((n % W) - x) !== 1)) continue; if (!b[n] || granita[n]) continue;
          if (!et[n]) { et[n] = et[p]; cozi[Math.min(l, niv(d[n]))].push(n); } else if (et[n] !== et[p]) granita[n] = 1; } }
    }
    return { et: et, n: C.comp.length, markeri: sigur, granita: granita, mx: mx };
  }
  /** evaluarea unei măști față de piesele reale: obiecte găsite/corecte, % fundal ca obiect, % goluri în piese */
  function evalueaza(b, adev, piese, et) {
    var lab = et || VIZ.componente(b, 8).et, arii = {}, inter = {}, i, nA = 0, nF = 0, fp = 0, fn = 0;
    for (i = 0; i < W * H; i++) { if (adev[i]) { nA++; if (!b[i]) fn++; } else { nF++; if (b[i]) fp++; } var l = lab[i]; if (l) arii[l] = (arii[l] || 0) + 1; }
    var gasite = Object.keys(arii).filter(function (l) { return arii[l] >= 200; }), corecte = 0;
    piese.forEach(function (p) {
      var R = VIZ.razaPiesa(p), cnt = {}, tot = 0;
      for (var y = Math.max(0, Math.floor(p.y - R)); y <= Math.min(H - 1, p.y + R); y++) for (var x = Math.max(0, Math.floor(p.x - R)); x <= Math.min(W - 1, p.x + R); x++) { var j = y * W + x; if (!adev[j] || Math.hypot(x - p.x, y - p.y) > R) continue; tot++; if (lab[j]) cnt[lab[j]] = (cnt[lab[j]] || 0) + 1; }
      var best = 0, bl = 0; for (var l in cnt) if (cnt[l] > best) { best = cnt[l]; bl = l; }
      if (bl && best > 0.7 * tot && arii[bl] < 1.6 * tot) corecte++;
    });
    return { gasite: gasite.length, corecte: corecte, fp: 100 * fp / nF, fn: 100 * fn / nA };
  }
  function histograma(img) { var h = new Array(256).fill(0); for (var i = 0; i < img.length; i++) h[Math.max(0, Math.min(255, Math.round(img[i])))]++; return h; }
  return { W: W, H: H, parametri: parametri, scena: scena, adaptiv: adaptiv, fundal: fundal, distanta: distanta, watershed: watershed, umple: umple, evalueaza: evalueaza, histograma: histograma };
})();
