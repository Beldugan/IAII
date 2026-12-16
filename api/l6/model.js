/* API – Lucrarea 6. Detecția muchiilor: scena individuală (piese cu zgomot al senzorului), operatorii Sobel, Prewitt,
   Laplacian, detectorul Canny, lanțurile de muchii, conturul real și aproximarea poligonală (Douglas–Peucker).
   Folosit identic în aplicație și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l6"] = (function () {
  var W = 512, H = 384;
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x6a09e667) >>> 0), tip = ["placa", "piulita", "saiba-mare", "saiba-mare", "saiba-mica"];
    for (var inc = 0; inc < 300; inc++) {
      var ob = [], ok = true;
      tip.forEach(function (t) { if (!ok) return; var R = VIZ.razaPiesa({ tip: t }) + 10, pus = false; for (var k = 0; k < 300 && !pus; k++) { var x = R + r() * (W - 2 * R), y = R + r() * (H - 2 * R); if (ob.every(function (o) { return Math.hypot(o.x - x, o.y - y) > o.R + R; })) { ob.push({ tip: t, x: x, y: y, theta: t === "placa" ? 15 + r() * 60 : r() * 60, R: R }); pus = true; } } ok = pus; });
      if (ok) break;
    }
    return { seed: seed, piese: ob, sigma: 6 + r() * 3, b0: 52 + r() * 10, gx: 0.02 + r() * 0.03, seedZgomot: (seed * 19 + 1) >>> 0 };
  }
  function scena(P, sigma) {
    VIZ.setDMC(false);
    var Pi = { b0: P.b0, gx: P.gx, gy: 0, sigma: sigma == null ? P.sigma : sigma, seedZgomot: P.seedZgomot };
    var img = VIZ.randeaza({ P: Pi, piese: P.piese, sine: [] }, Pi.sigma > 0);
    var ref = VIZ.randeaza({ P: { b0: 40, gx: 0, gy: 0, sigma: 0, seedZgomot: 1 }, piese: P.piese, sine: [] }, false), b = new Uint8Array(W * H), cont = new Uint8Array(W * H), i;
    for (i = 0; i < W * H; i++) b[i] = ref[i] > 108 ? 1 : 0;
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) { i = y * W + x; if (b[i] && (!b[i - 1] || !b[i + 1] || !b[i - W] || !b[i + W])) cont[i] = 1; }
    return { img: img, b: b, contur: cont };
  }
  /** operatorii de gradient: Sobel (ponderi 1-2-1) și Prewitt (1-1-1); Laplacianul cu masca 3 × 3 cu 8 vecini */
  function gradient(img, tip) {
    var gx = new Float32Array(W * H), gy = new Float32Array(W * H), k = tip === "prewitt" ? 1 : 2;
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
      var i = y * W + x, a = img[i - W - 1], b = img[i - W], c = img[i - W + 1], d = img[i - 1], f = img[i + 1], g = img[i + W - 1], h = img[i + W], l = img[i + W + 1];
      gx[i] = (c + k * f + l) - (a + k * d + g); gy[i] = (g + k * h + l) - (a + k * b + c);
    }
    var m = new Float32Array(W * H); for (var j = 0; j < W * H; j++) m[j] = Math.hypot(gx[j], gy[j]);
    return { gx: gx, gy: gy, m: m };
  }
  function laplacian(img) { var o = new Float32Array(W * H); for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) { var i = y * W + x; o[i] = img[i - W - 1] + img[i - W] + img[i - W + 1] + img[i - 1] + img[i + 1] + img[i + W - 1] + img[i + W] + img[i + W + 1] - 8 * img[i]; } return o; }
  /** lanțurile de muchii (componente 8-conexe ale hărții Canny), cele scurte și acoperirea conturului real (±1,5 px) */
  function lanturi(e, cont, Lmin) {
    var b = new Uint8Array(W * H), i; for (i = 0; i < W * H; i++) b[i] = e[i] ? 1 : 0;
    var C = VIZ.componente(b, 8), scurte = C.comp.filter(function (c) { return c.arie < Lmin; }).length, acop = 0, tot = 0;
    for (var y = 2; y < H - 2; y++) for (var x = 2; x < W - 2; x++) { i = y * W + x; if (!cont[i]) continue; tot++; var g = false; for (var dy = -1; dy <= 1 && !g; dy++) for (var dx = -1; dx <= 1; dx++) if (b[i + dy * W + dx]) { g = true; break; } if (g) acop++; }
    return { n: C.comp.length, scurte: scurte, acoperire: 100 * acop / tot, comp: C };
  }
  /** aproximarea poligonală Douglas–Peucker a unui contur închis (cv2.approxPolyDP) */
  function dp(pts0, eps) {
    var n = pts0.length; if (n < 3) return pts0.slice();
    var cx = 0, cy = 0; pts0.forEach(function (p) { cx += p[0]; cy += p[1]; }); cx /= n; cy /= n;
    var s0 = 0, dm = -1; pts0.forEach(function (p, i) { var d = Math.hypot(p[0] - cx, p[1] - cy); if (d > dm) { dm = d; s0 = i; } });
    var pts = pts0.slice(s0).concat(pts0.slice(0, s0)); pts.push(pts[0]);
    var b = 0, best = -1; for (var i = 0; i < n; i++) { var d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > best) { best = d; b = i; } }
    var rec = function (s, t) { var A = pts[s], B = pts[t], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, mx = -1, mi = -1; for (var k = s + 1; k < t; k++) { var d = Math.abs((pts[k][0] - A[0]) * dy - (pts[k][1] - A[1]) * dx) / L; if (d > mx) { mx = d; mi = k; } } return mx > eps ? rec(s, mi).concat(rec(mi, t).slice(1)) : [A, B]; };
    var r = rec(0, b).concat(rec(b, n).slice(1)); r.pop();
    // curățarea: se elimină pe rând vârfurile aflate la mai puțin de ε de dreapta vecinilor (punctele de împărțire de pe o latură)
    for (;;) { var mi = -1, md = 1e9; for (var j = 0; j < r.length && r.length > 3; j++) { var A = r[(j - 1 + r.length) % r.length], B = r[(j + 1) % r.length], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1, dd = Math.abs((r[j][0] - A[0]) * dy - (r[j][1] - A[1]) * dx) / L; if (dd < md) { md = dd; mi = j; } } if (mi < 0 || md >= eps) break; r.splice(mi, 1); }
    return r;
  }
  return { W: W, H: H, parametri: parametri, scena: scena, gradient: gradient, laplacian: laplacian, lanturi: lanturi, dp: dp };
})();
