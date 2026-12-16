/* API – Lucrarea 4. Filtrarea în domeniul spațial: imaginea individuală (piese 256 × 256), zgomot gaussian și impulsiv,
   filtrele de medie, Gauss, median, bilateral și de accentuare, măsurătorile (σ fundal, pixeli impulsivi rămași, lățimea muchiei).
   Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l4"] = (function () {
  var N = 256, ROI = [4, 100, 40, 40];
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x6a09e667) >>> 0), nivel = 40 + Math.floor(r() * 150), v = [];
    for (var i = 0; i < 9; i++) v.push(Math.max(0, Math.min(255, nivel + Math.round((r() - 0.5) * 24))));
    var k = Math.floor(r() * 9); v[k] = r() < 0.5 ? 255 : 0;
    return { seed: seed, sigma: 12 + Math.round(r() * 6), p: 2 + Math.round(r() * 2), b0: 46 + Math.round(r() * 20), vecin: v, seedZgomot: (seed * 31 + 7) >>> 0 };
  }
  function curata(P) {
    VIZ.setDMC(false);
    var full = VIZ.randeaza({ P: { b0: P.b0, gx: 0.03, gy: 0, sigma: 0, seedZgomot: 1 }, piese: [{ tip: "saiba-mare", x: 66, y: 64 }, { tip: "saiba-mica", x: 196, y: 70 }, { tip: "placa", x: 128, y: 186, theta: 0 }], sine: [] }, false);
    var o = new Float32Array(N * N); for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) o[y * N + x] = full[y * 512 + x]; return o;
  }
  /** tip: "gauss" | "impuls" | "fara" */
  function zgomot(c, P, tip) {
    var o = new Float32Array(c), rz = VIZ.mulb(P.seedZgomot + (tip === "impuls" ? 101 : 0)), i;
    if (tip === "gauss") for (i = 0; i < o.length; i++) { var u = 1 - rz(), v = rz(); o[i] = c[i] + P.sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
    else if (tip === "impuls") for (i = 0; i < o.length; i++) { var q = rz(); if (q < P.p / 100) o[i] = q < P.p / 200 ? 0 : 255; }
    return o;
  }
  var cl = function (a) { return a < 0 ? 0 : a > N - 1 ? N - 1 : a; };
  function conv(img, w, a) {
    var o = new Float32Array(N * N), n = 2 * a + 1;
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var s = 0; for (var t = -a; t <= a; t++) { var row = cl(y + t) * N; for (var q = -a; q <= a; q++) s += w[(t + a) * n + q + a] * img[row + cl(x + q)]; } o[y * N + x] = s; }
    return o;
  }
  function nucleu(tip, k, sg) {
    var a = (k - 1) / 2, w = [], s = 0, i;
    for (var t = -a; t <= a; t++) for (var q = -a; q <= a; q++) { var v = tip === "gauss" ? Math.exp(-(q * q + t * t) / (2 * sg * sg)) : 1; w.push(v); s += v; }
    for (i = 0; i < w.length; i++) w[i] /= s; return w;
  }
  function median(img, k) {
    var a = (k - 1) / 2, o = new Float32Array(N * N), b = new Float32Array(k * k);
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var m = 0; for (var t = -a; t <= a; t++) for (var q = -a; q <= a; q++) b[m++] = img[cl(y + t) * N + cl(x + q)]; b.sort(); o[y * N + x] = b[(m - 1) >> 1]; }
    return o;
  }
  function bilateral(img, d, sc, ss) {
    var a = (d - 1) / 2, o = new Float32Array(N * N), ws = [], lut = new Float32Array(256);
    for (var t = -a; t <= a; t++) for (var q = -a; q <= a; q++) ws.push(q * q + t * t <= a * a ? Math.exp(-(q * q + t * t) / (2 * ss * ss)) : 0);
    for (var i = 0; i < 256; i++) lut[i] = Math.exp(-i * i / (2 * sc * sc));
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var c = img[y * N + x], s = 0, sw = 0, m = 0;
      for (t = -a; t <= a; t++) for (q = -a; q <= a; q++, m++) { if (!ws[m]) continue; var v = img[cl(y + t) * N + cl(x + q)], w = ws[m] * lut[Math.min(255, Math.abs(v - c) | 0)]; s += w * v; sw += w; }
      o[y * N + x] = s / sw; }
    return o;
  }
  var ACC = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  /** F: { tip: "none"|"medie"|"gauss"|"median"|"bilateral"|"acc", k, sg, sc } */
  function filtreaza(img, F) {
    if (F.tip === "medie") return conv(img, nucleu("medie", F.k), (F.k - 1) / 2);
    if (F.tip === "gauss") return conv(img, nucleu("gauss", F.k, F.sg), (F.k - 1) / 2);
    if (F.tip === "median") return median(img, F.k);
    if (F.tip === "bilateral") return bilateral(img, 9, F.sc, 7);
    if (F.tip === "acc") return conv(img, ACC, 1);
    return img;
  }
  function sigmaZona(img) { var s = 0, s2 = 0, n = 0; for (var y = ROI[1]; y < ROI[1] + ROI[3]; y++) for (var x = ROI[0]; x < ROI[0] + ROI[2]; x++) { var q = img[y * N + x]; s += q; s2 += q * q; n++; } return Math.sqrt(Math.max(0, s2 / n - (s / n) * (s / n))); }
  /** pixeli impulsivi rămași: |g − f| > 60 */
  function impulsivi(img, c) { var n = 0; for (var i = 0; i < img.length; i++) if (Math.abs(img[i] - c[i]) > 60) n++; return n; }
  function latimeMuchie(img) {
    var x = 128, y0 = 140, y1 = 175, p = []; for (var y = y0; y <= y1; y++) { var s = 0; for (var d = -3; d <= 3; d++) s += img[y * N + x + d]; p.push(s / 7); }
    var lo = Math.min.apply(null, p.slice(0, 5)), hi = Math.max.apply(null, p.slice(-5)), a = lo + 0.1 * (hi - lo), b = lo + 0.9 * (hi - lo), ya = NaN, yb = NaN;
    for (var k = 0; k < p.length - 1; k++) { if (isNaN(ya) && p[k] < a && p[k + 1] >= a) ya = k + (a - p[k]) / (p[k + 1] - p[k]); if (isNaN(yb) && p[k] < b && p[k + 1] >= b) yb = k + (b - p[k]) / (p[k + 1] - p[k]); }
    return yb - ya;
  }
  /** factorul teoretic de reducere a zgomotului necorelat: σ_ieș/σ = √Σw² */
  function factor(F) { var w = F.tip === "acc" ? ACC : F.tip === "medie" || F.tip === "gauss" ? nucleu(F.tip, F.k, F.sg) : null; if (!w) return NaN; var s = 0; w.forEach(function (q) { s += q * q; }); return Math.sqrt(s); }
  function vecinatate(P) { var v = P.vecin.slice(), s = 0; v.forEach(function (q) { s += q; }); var o = v.slice().sort(function (a, b) { return a - b; }); return { v: v, medie: s / 9, mediana: o[4] }; }
  return { N: N, ROI: ROI, parametri: parametri, curata: curata, zgomot: zgomot, filtreaza: filtreaza, sigmaZona: sigmaZona, impulsivi: impulsivi, latimeMuchie: latimeMuchie, factor: factor, vecinatate: vecinatate, nucleu: nucleu };
})();
