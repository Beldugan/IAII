/* API – Lucrarea 5. Transformata Fourier 2D: scenele individuale (piese, piese cu zgomot periodic, textură cu defect),
   FFT 2D radix-2 (256 × 256), filtrele gaussiene trece-jos și trece-sus și filtrul notch. Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l5"] = (function () {
  var N = 256;
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x3c6ef372) >>> 0), T = [6, 8, 10, 12, 16][Math.floor(r() * 5) % 5];
    return { seed: seed, T: T, A: 22 + r() * 10, faza: r() * 6.28, Tx: [7, 9, 11][Math.floor(r() * 3) % 3], Ty: [6, 8, 10][Math.floor(r() * 3) % 3], def: { x: 60 + r() * 130, y: 60 + r() * 130 }, sigma: 2 + r() * 2, seedZgomot: (seed * 23 + 5) >>> 0 };
  }
  function scena(P, tip) {
    VIZ.setDMC(false);
    var img = new Float32Array(N * N), x, y, rz = VIZ.mulb(P.seedZgomot + (tip === "textura" ? 9 : 0));
    var g = function () { var u = 1 - rz(), v = rz(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    if (tip === "textura") {
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var t = 128 + 34 * Math.sin(2 * Math.PI * x / P.Tx) * Math.sin(2 * Math.PI * y / P.Ty), d = Math.hypot(x - P.def.x, y - P.def.y); if (d < 9) t = 128 + 34 * Math.sin(2 * Math.PI * x / P.Tx + 2.2) * Math.sin(2 * Math.PI * y / P.Ty) - 14 * (1 - d / 9); img[y * N + x] = t + P.sigma * g(); }
      return { img: img, def: { x: P.def.x, y: P.def.y, r: 9 } };
    }
    var full = VIZ.randeaza({ P: { b0: 52, gx: 0.03, gy: 0, sigma: 0, seedZgomot: 1 }, piese: [{ tip: "saiba-mare", x: 66, y: 64 }, { tip: "saiba-mica", x: 196, y: 70 }, { tip: "placa", x: 128, y: 186, theta: 0 }], sine: [] }, false);
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) { var v = full[y * 512 + x]; if (tip === "dungi") v += P.A * Math.sin(2 * Math.PI * x / P.T + P.faza); img[y * N + x] = v + P.sigma * g(); }
    return { img: img };
  }
  /* ------------------------------------------------------------------ FFT */
  function fft1(re, im, inv) {
    var n = re.length, j = 0, i, k;
    for (i = 1; i < n; i++) { var b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var len = 2; len <= n; len <<= 1) { var a = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (i = 0; i < n; i += len) { var cr = 1, ci = 0; for (k = 0; k < len / 2; k++) { var ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr; re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
    if (inv) for (i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }
  function fft2(re, im, inv) {
    var r = new Float64Array(N), c = new Float64Array(N), x, y;
    for (y = 0; y < N; y++) { for (x = 0; x < N; x++) { r[x] = re[y * N + x]; c[x] = im[y * N + x]; } fft1(r, c, inv); for (x = 0; x < N; x++) { re[y * N + x] = r[x]; im[y * N + x] = c[x]; } }
    for (x = 0; x < N; x++) { for (y = 0; y < N; y++) { r[y] = re[y * N + x]; c[y] = im[y * N + x]; } fft1(r, c, inv); for (y = 0; y < N; y++) { re[y * N + x] = r[y]; im[y * N + x] = c[y]; } }
  }
  /** spectrul centrat (fftshift): F[v][u] cu (u, v) = (0, 0) în (N/2, N/2) */
  function spectru(img) { var re = new Float64Array(N * N), im = new Float64Array(N * N), i, x, y; for (y = 0; y < N; y++) for (x = 0; x < N; x++) re[y * N + x] = img[y * N + x] * ((x + y) % 2 ? -1 : 1); fft2(re, im, false); return { re: re, im: im }; }
  function invers(F, H) { var re = new Float64Array(N * N), im = new Float64Array(N * N), i, x, y; for (i = 0; i < N * N; i++) { re[i] = F.re[i] * H[i]; im[i] = F.im[i] * H[i]; } fft2(re, im, true); var o = new Float32Array(N * N); for (y = 0; y < N; y++) for (x = 0; x < N; x++) o[y * N + x] = re[y * N + x] * ((x + y) % 2 ? -1 : 1); return o; }
  function filtru(tip, D0, notch) {
    var H = new Float64Array(N * N);
    for (var v = 0; v < N; v++) for (var u = 0; u < N; u++) { var D = Math.hypot(u - N / 2, v - N / 2), g = Math.exp(-D * D / (2 * D0 * D0)), h = tip === "tj" ? g : tip === "ts" ? 1 - g : 1;
      if (notch) notch.forEach(function (q) { if (Math.hypot(u - q[0], v - q[1]) < q[2]) h = 0; }); H[v * N + u] = h; }
    return H;
  }
  /** vârfurile cele mai puternice ale spectrului în afara zonei centrale (perechi simetrice) */
  function varfuri(F, rmin, n) {
    var m = [], u, v; for (v = 0; v < N; v++) for (u = 0; u < N; u++) { var d = Math.hypot(u - N / 2, v - N / 2); if (d < rmin) continue; m.push([Math.hypot(F.re[v * N + u], F.im[v * N + u]), u, v]); }
    m.sort(function (a, b) { return b[0] - a[0]; }); var o = [];
    m.forEach(function (q) { if (o.length >= n) return; if (o.every(function (p) { return Math.hypot(p[1] - q[1], p[2] - q[2]) > 4; })) o.push(q); });
    return o;
  }
  function sigmaZona(img, x0, y0, w, h) { var s = 0, s2 = 0, n = 0; for (var y = y0; y < y0 + h; y++) for (var x = x0; x < x0 + w; x++) { var q = img[y * N + x]; s += q; s2 += q * q; n++; } return Math.sqrt(Math.max(0, s2 / n - (s / n) * (s / n))); }
  /** lățimea muchiei 10–90 % pe coloana x, între y0 și y1 (marginea de sus a plăcuței) */
  function latimeMuchie(img, x, y0, y1) {
    var p = []; for (var y = y0; y <= y1; y++) { var s = 0; for (var d = -3; d <= 3; d++) s += img[y * N + x + d]; p.push(s / 7); }
    var lo = Math.min.apply(null, p.slice(0, 5)), hi = Math.max.apply(null, p.slice(-5)), a = lo + 0.1 * (hi - lo), b = lo + 0.9 * (hi - lo), ya = NaN, yb = NaN;
    for (var k = 0; k < p.length - 1; k++) { if (isNaN(ya) && p[k] < a && p[k + 1] >= a) ya = k + (a - p[k]) / (p[k + 1] - p[k]); if (isNaN(yb) && p[k] < b && p[k + 1] >= b) yb = k + (b - p[k]) / (p[k + 1] - p[k]); }
    return yb - ya;
  }
  return { N: N, parametri: parametri, scena: scena, spectru: spectru, invers: invers, filtru: filtru, varfuri: varfuri, sigmaZona: sigmaZona, latimeMuchie: latimeMuchie };
})();
