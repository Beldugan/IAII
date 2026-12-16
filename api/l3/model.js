/* API – Lucrarea 3. Histograma și operațiile punctuale: imaginea individuală cu contrast redus și iluminare neuniformă,
   întinderea contrastului, corecția gamma, egalizarea globală, CLAHE; tabloul 4 × 4 pentru egalizarea manuală.
   Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l3"] = (function () {
  var N = 256;
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x510e527f) >>> 0), lo = 60 + Math.floor(r() * 30), span = 40 + Math.floor(r() * 20), g = [];
    var pr = [0.28, 0.2, 0.15, 0.12, 0.1, 0.07, 0.05, 0.03].map(function (q) { return q * (0.6 + 0.8 * r()); }), s = 0; pr.forEach(function (q) { s += q; });
    for (var i = 0; i < 16; i++) { var u = r() * s, k = 0; while (k < 7 && u > pr[k]) { u -= pr[k]; k++; } g.push(k); }
    return { seed: seed, lo: lo, hi: lo + span, grad: 0.22 + r() * 0.08, unghi: r() * 6.28, mic: g, seedZgomot: (seed * 13 + 3) >>> 0 };
  }
  /** imaginea și masca pieselor (1 = piesă) */
  function scena(P) {
    VIZ.setDMC(false);
    var full = VIZ.randeaza({ P: { b0: 40, gx: 0, gy: 0, sigma: 0, seedZgomot: 1 }, piese: [{ tip: "saiba-mare", x: 70, y: 70 }, { tip: "saiba-mica", x: 190, y: 64 }, { tip: "placa", x: 126, y: 180, theta: 8 }], sine: [] }, false);
    var img = new Float32Array(N * N), mask = new Uint8Array(N * N), rz = VIZ.mulb(P.seedZgomot), x, y, mn = 1e9, mx = -1e9, i;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var v = full[y * 512 + x]; mask[y * N + x] = v > 120 ? 1 : 0; img[y * N + x] = v; if (v < mn) mn = v; if (v > mx) mx = v; }
    var c = Math.cos(P.unghi), s = Math.sin(P.unghi);
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) { i = y * N + x; var t = (img[i] - mn) / (mx - mn), il = 1 + P.grad * (((x - 128) * c + (y - 128) * s) / 128), u = 1 - rz(), w = rz();
      img[i] = Math.max(0, Math.min(255, Math.round((P.lo + t * (P.hi - P.lo)) * il + 1.6 * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * w)))); }
    return { img: img, mask: mask };
  }
  function histograma(img) { var h = new Float64Array(256); for (var i = 0; i < img.length; i++) h[Math.max(0, Math.min(255, Math.round(img[i])))]++; return h; }
  function lut(img, f) { var L = new Float32Array(256), o = new Float32Array(img.length), i; for (i = 0; i < 256; i++) L[i] = Math.max(0, Math.min(255, Math.round(f(i)))); for (i = 0; i < img.length; i++) o[i] = L[Math.round(img[i])]; return { o: o, L: L }; }
  function cdfLut(h, n) { var L = new Float32Array(256), c = 0; for (var k = 0; k < 256; k++) { c += h[k]; L[k] = Math.round(255 * c / n); } return L; }
  function clahe(img, clip, tiles) {
    var T = N / tiles, maps = [], tx, ty, x, y, k;
    for (ty = 0; ty < tiles; ty++) for (tx = 0; tx < tiles; tx++) {
      var h = new Float64Array(256); for (y = ty * T; y < (ty + 1) * T; y++) for (x = tx * T; x < (tx + 1) * T; x++) h[Math.round(img[y * N + x])]++;
      var lim = Math.max(1, clip * T * T / 256), ex = 0; for (k = 0; k < 256; k++) if (h[k] > lim) { ex += h[k] - lim; h[k] = lim; }
      for (k = 0; k < 256; k++) h[k] += ex / 256; maps.push(cdfLut(h, T * T));
    }
    var o = new Float32Array(N * N);
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var fx = (x + 0.5) / T - 0.5, fy = (y + 0.5) / T - 0.5, x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0;
      var X0 = Math.max(0, x0), X1 = Math.min(tiles - 1, x0 + 1), Y0 = Math.max(0, y0), Y1 = Math.min(tiles - 1, y0 + 1), v = Math.round(img[y * N + x]);
      o[y * N + x] = Math.round((1 - ay) * ((1 - ax) * maps[Y0 * tiles + X0][v] + ax * maps[Y0 * tiles + X1][v]) + ay * ((1 - ax) * maps[Y1 * tiles + X0][v] + ax * maps[Y1 * tiles + X1][v]));
    }
    return o;
  }
  /** M: { tip: "orig"|"intind"|"gamma"|"eq"|"clahe", rmin, rmax, g, clip } → { o, L (null la CLAHE) } */
  function aplica(img, M) {
    if (M.tip === "intind") return lut(img, function (r) { return (r - M.rmin) * 255 / (M.rmax - M.rmin); });
    if (M.tip === "gamma") return lut(img, function (r) { return 255 * Math.pow(r / 255, M.g); });
    if (M.tip === "eq") { var L = cdfLut(histograma(img), img.length); return lut(img, function (r) { return L[r]; }); }
    if (M.tip === "clahe") return { o: clahe(img, M.clip, 8), L: null };
    return lut(img, function (r) { return r; });
  }
  function statistici(img, mask) {
    var mn = 255, mx = 0, s = 0, sp = 0, np = 0, sf = 0, sf2 = 0, nf = 0;
    for (var i = 0; i < img.length; i++) { var v = img[i]; if (v < mn) mn = v; if (v > mx) mx = v; s += v; if (mask[i]) { sp += v; np++; } else { sf += v; sf2 += v * v; nf++; } }
    var mf = sf / nf, sdf = Math.sqrt(Math.max(1e-9, sf2 / nf - mf * mf));
    return { rmin: mn, rmax: mx, medie: s / img.length, contrast: (sp / np - mf) / sdf, mp: sp / np, mf: mf, sdf: sdf };
  }
  /** egalizarea manuală a tabloului 4 × 4 cu L = 8 niveluri */
  function egalizareMica(P) { var h = [0, 0, 0, 0, 0, 0, 0, 0], c = 0; P.mic.forEach(function (k) { h[k]++; }); return h.map(function (q, k) { c += q; return { h: q, p: q / 16, cdf: c / 16, s: Math.round(7 * c / 16) }; }); }
  return { N: N, parametri: parametri, scena: scena, histograma: histograma, aplica: aplica, statistici: statistici, egalizareMica: egalizareMica };
})();
