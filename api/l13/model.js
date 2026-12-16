/* API – Lucrarea 13. Setul individual de imagini de piese OK/NOK (48 × 48), „rețeaua preantrenată” înghețată
   (bancă de filtre de convoluție + ReLU + max-pooling + pooling pe grilă), stratul final antrenabil (regresie logistică),
   metricele (13.3)–(13.6) și calculul straturilor convoluționale (13.1)–(13.2). Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l13"] = (function () {
  var S = 48, DEF = ["zgarietura", "ciupitura", "incluziune", "bavura", "fisura"];
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x9e3779b9) >>> 0), alege = function (a) { return a[Math.floor(r() * a.length) % a.length]; };
    var l1 = { W: alege([224, 256, 320]), C: 3, K: alege([3, 5, 7]), Nf: alege([32, 48, 64]), S: alege([1, 2]), P: 0 }; l1.P = (l1.K - 1) / 2;
    var w1 = Math.floor((l1.W - l1.K + 2 * l1.P) / l1.S) + 1, l2 = { W: w1 / 2, C: l1.Nf, K: 3, Nf: 2 * l1.Nf, S: alege([1, 2]), P: alege([0, 1]) };
    return { seed: seed, l1: l1, l2: l2, seedDate: (seed * 41 + 13) >>> 0, piese: 6 + Math.floor(r() * 3) };
  }
  function param(L) { return (L.K * L.K * L.C + 1) * L.Nf; }
  function wies(L) { return Math.floor((L.W - L.K + 2 * L.P) / L.S) + 1; }
  /** o imagine de piesă (șaibă văzută de sus); def = null pentru OK */
  function piesa(r, def) {
    var img = new Float32Array(S * S), cx = 24 + (r() - 0.5) * 4, cy = 24 + (r() - 0.5) * 4, R = 17.5 + (r() - 0.5), ri = 6.5 + (r() - 0.5) * 0.6, lum = 0.88 + r() * 0.24, ex = 0, ey = 0;
    var ang = r() * 6.28, L = 7 + r() * 8, dl = 0, bx = 0, by = 0, br = 0, k, x, y;
    if (def === "ciupitura") { br = 2.2 + r() * 2; bx = cx + (R + 0.5) * Math.cos(ang); by = cy + (R + 0.5) * Math.sin(ang); }
    var benign = !def && r() < 0.5, bxp = cx + (ri + 3 + r() * 6) * Math.cos(ang + 2), byp = cy + (ri + 3 + r() * 6) * Math.sin(ang + 2);
    var px = cx + (ri + 2 + r() * (R - ri - 6)) * Math.cos(ang + 1), py = cy + (ri + 2 + r() * (R - ri - 6)) * Math.sin(ang + 1);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var d = Math.hypot(x - cx, y - cy), di = Math.hypot(x - cx - ex, y - cy - ey), v = 58;
      var inel = Math.max(0, Math.min(1, R - d + 0.5)) * Math.max(0, Math.min(1, di - ri + 0.5));
      if (br && Math.hypot(x - bx, y - by) < br) inel = 0;
      if (def === "bavura") { var qb = Math.hypot(x - cx - (R + 1) * Math.cos(ang), y - cy - (R + 1) * Math.sin(ang)); if (qb < 2) inel = Math.max(inel, Math.min(1, 2 - qb)); }
      var m = (170 + 18 * Math.cos((Math.atan2(y - cy, x - cx)) * 2 + 0.7)) * lum;
      if (def === "zgarietura") { var ux = Math.cos(ang), uy = Math.sin(ang), t = (x - px) * ux + (y - py) * uy, n = Math.abs(-(x - px) * uy + (y - py) * ux); if (Math.abs(t) < L / 2 && n < 0.8) m -= 30 * (1 - n / 0.8); }
      if (def === "incluziune") { var q = Math.hypot(x - px, y - py); if (q < 2.3) m -= 38 * (1 - q / 2.3); }
      if (def === "fisura") { var rr = (x - cx) * Math.cos(ang) + (y - cy) * Math.sin(ang), nn = Math.abs(-(x - cx) * Math.sin(ang) + (y - cy) * Math.cos(ang)); if (rr > R - 7 && nn < 0.7) m -= 40 * (1 - nn / 0.7); }
      if (benign) { var qq = Math.hypot(x - bxp, y - byp); if (qq < 1.8) m -= 16 * (1 - qq / 1.8); }
      v = v * (1 - inel) + m * inel; img[y * S + x] = v;
    }
    for (k = 0; k < S * S; k++) { var u = 1 - r(), w = r(); img[k] += 7 * Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * w); }
    return img;
  }
  /** setul: n imagini OK și n NOK, cu sămânța dată */
  function set(seed, n) { var r = VIZ.mulb(seed), o = []; for (var i = 0; i < 2 * n; i++) { var nok = i % 2 === 1, def = nok ? DEF[Math.floor(r() * DEF.length) % DEF.length] : null; o.push({ img: piesa(r, def), y: nok ? 1 : 0, def: def }); } return o; }
  /* „rețeaua preantrenată”: 10 filtre 5 × 5 (derivate gaussiene orientate și laplaciene de gaussiană), ReLU, max-pooling 2 × 2, pooling medie pe grila 6 × 6 */
  var FILTRE = (function () {
    var f = [], s, t;
    for (var o = 0; o < 4; o++) { var a = o * Math.PI / 4, c = Math.cos(a), sn = Math.sin(a), w1 = [], w2 = [];
      for (t = -2; t <= 2; t++) for (s = -2; s <= 2; s++) { var u = s * c + t * sn, g = Math.exp(-(s * s + t * t) / 2.4); w1.push(-u * g); w2.push((1 - u * u / 1.2) * g); }
      f.push(w1, w2); }
    [0.8, 1.3].forEach(function (sg) { var w = []; for (t = -2; t <= 2; t++) for (s = -2; s <= 2; s++) { var q = (s * s + t * t) / (2 * sg * sg); w.push((q - 1) * Math.exp(-q)); } f.push(w); });
    return f.map(function (w) { var m = 0, q = 0; w.forEach(function (v) { m += v; }); m /= 25; w = w.map(function (v) { return v - m; }); w.forEach(function (v) { q += v * v; }); q = Math.sqrt(q); return w.map(function (v) { return v / q; }); });
  })();
  function harti(img) {
    var o = [], x, y, s, t;
    FILTRE.forEach(function (w) { var a = new Float32Array(S * S), b = new Float32Array(S * S);
      for (y = 2; y < S - 2; y++) for (x = 2; x < S - 2; x++) { var q = 0; for (t = -2; t <= 2; t++) for (s = -2; s <= 2; s++) q += w[(t + 2) * 5 + s + 2] * img[(y + t) * S + x + s]; a[y * S + x] = q > 0 ? q : 0; b[y * S + x] = q < 0 ? -q : 0; }
      [a, b].forEach(function (c) { var p = new Float32Array(24 * 24); for (y = 0; y < 24; y++) for (x = 0; x < 24; x++) p[y * 24 + x] = Math.max(c[2 * y * S + 2 * x], c[2 * y * S + 2 * x + 1], c[(2 * y + 1) * S + 2 * x], c[(2 * y + 1) * S + 2 * x + 1]); o.push(p); }); });
    return o;
  }
  /** trăsăturile: hărțile de activare se adună pe inele concentrice în jurul centrului piesei (pooling radial, invariant la rotire):
      pentru fiecare canal și inel – maximul și media */
  function trasaturi(img) {
    var h = harti(img), f = [], sx = 0, sy = 0, sw = 0, x, y;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) { var w = Math.max(0, img[y * S + x] - 100); sx += w * x; sy += w * y; sw += w; }
    var cx = (sx / sw) / 2 - 0.5, cy = (sy / sw) / 2 - 0.5, NB = 7, bin = new Int8Array(24 * 24);
    for (y = 0; y < 24; y++) for (x = 0; x < 24; x++) { var d = Math.hypot(x - cx, y - cy); bin[y * 24 + x] = Math.min(NB - 1, Math.floor(d / 1.6)); }
    h.forEach(function (p) { var mx = new Float64Array(NB), sm = new Float64Array(NB), n = new Float64Array(NB);
      for (var k = 0; k < 576; k++) { var b = bin[k]; if (p[k] > mx[b]) mx[b] = p[k]; sm[b] += p[k]; n[b]++; }
      for (var b2 = 0; b2 < NB; b2++) f.push(mx[b2], n[b2] ? sm[b2] / n[b2] : 0); });
    return f;
  }
  /** stratul final: regresie logistică cu SGD; întoarce istoricul pierderii și al acurateței */
  function antreneaza(X0, Y, Xv0, Yv, ep, lr, seed) {
    var n = X0[0].length, mu = new Float64Array(n), sd = new Float64Array(n);
    X0.forEach(function (x) { for (var j = 0; j < n; j++) { mu[j] += x[j] / X0.length; } }); X0.forEach(function (x) { for (var j = 0; j < n; j++) sd[j] += (x[j] - mu[j]) * (x[j] - mu[j]) / X0.length; }); for (var j0 = 0; j0 < n; j0++) sd[j0] = Math.sqrt(sd[j0]) || 1;
    var z = function (x) { var o = new Float64Array(n); for (var j = 0; j < n; j++) o[j] = (x[j] - mu[j]) / sd[j]; return o; }, X = X0.map(z), Xv = Xv0.map(z), w = new Float64Array(n), b = 0, r = VIZ.mulb(seed || 1), ist = [], idx = X.map(function (_, i) { return i; });
    var sig = function (z) { return 1 / (1 + Math.exp(-z)); }, pr = function (x) { var z = b; for (var j = 0; j < n; j++) z += w[j] * x[j]; return sig(z); };
    var ev = function (A, B) { var L = 0, c = 0; A.forEach(function (x, i) { var p = Math.min(1 - 1e-7, Math.max(1e-7, pr(x))); L -= B[i] ? Math.log(p) : Math.log(1 - p); if ((p >= 0.5 ? 1 : 0) === B[i]) c++; }); return [L / A.length, c / A.length]; };
    for (var e = 1; e <= ep; e++) {
      for (var i = idx.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), q = idx[i]; idx[i] = idx[j]; idx[j] = q; }
      idx.forEach(function (k) { var g = pr(X[k]) - Y[k]; for (var j = 0; j < n; j++) w[j] -= lr * (g * X[k][j] + 1e-4 * w[j]); b -= lr * g; });
      var a = ev(X, Y), v = ev(Xv, Yv); ist.push({ e: e, L: a[0], acc: a[1], Lv: v[0], accv: v[1] });
    }
    return { w: w, b: b, ist: ist, prob: function (x) { return pr(z(x)); } };
  }
  function matrice(p, y, prag) { var m = { TP: 0, FN: 0, FP: 0, TN: 0 }; p.forEach(function (q, i) { var d = q >= prag ? 1 : 0; if (y[i] && d) m.TP++; else if (y[i]) m.FN++; else if (d) m.FP++; else m.TN++; }); return m; }
  function metrici(m) { var P = m.TP + m.FP ? m.TP / (m.TP + m.FP) : NaN, R = m.TP + m.FN ? m.TP / (m.TP + m.FN) : NaN; return { P: P, R: R, F1: 2 * P * R / (P + R), Acc: (m.TP + m.TN) / (m.TP + m.TN + m.FP + m.FN) }; }
  return { S: S, DEF: DEF, FILTRE: FILTRE, parametri: parametri, param: param, wies: wies, piesa: piesa, set: set, harti: harti, trasaturi: trasaturi, antreneaza: antreneaza, matrice: matrice, metrici: metrici };
})();
