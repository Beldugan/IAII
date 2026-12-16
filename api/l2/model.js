/* API – Lucrarea 2. Spații de culoare și segmentarea după culoare: scena individuală cu capace colorate (RGB 320 × 240,
   umbrire, reflexie speculară, iluminare reglabilă), conversiile RGB → HSV (convenția OpenCV) și → Y (BT.601),
   segmentarea pe intervale și numărarea obiectelor. Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l2"] = (function () {
  var W = 320, H = 240;
  var CUL = { rosu: [[200, 35, 30], [196, 28, 52]], verde: [[40, 160, 62]], albastru: [[34, 72, 192]], galben: [[214, 190, 38]], portocaliu: [[226, 118, 30]] };
  var CLASE = ["rosu", "verde", "albastru", "galben"];
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x1f83d9ab) >>> 0), n = { rosu: 2 + Math.floor(r() * 4), verde: 2 + Math.floor(r() * 3), albastru: 2 + Math.floor(r() * 3), galben: 2 + Math.floor(r() * 3), portocaliu: 1 + Math.floor(r() * 2) }, ob = [], k;
    Object.keys(n).forEach(function (c) { for (var i = 0; i < n[c]; i++) {
      var R = 15 + r() * 6, x, y, t = 0; do { x = R + 6 + r() * (W - 2 * R - 12); y = R + 6 + r() * (H - 2 * R - 12); t++; } while (t < 400 && ob.some(function (o) { return Math.hypot(o.x - x, o.y - y) < o.R + R + 6; }));
      var b = CUL[c][i % CUL[c].length], j = 0.92 + r() * 0.16; ob.push({ c: c, x: x, y: y, R: R, rgb: b.map(function (q) { return Math.min(255, q * j); }) }); } });
    var px = { R: 120 + Math.floor(r() * 110), G: 20 + Math.floor(r() * 80), B: 15 + Math.floor(r() * 60) };
    return { seed: seed, n: n, ob: ob, px: px, gr: 0.12 + r() * 0.1, seedZgomot: (seed * 17 + 11) >>> 0 };
  }
  /** imaginea RGB (Uint8 intercalat) pentru nivelul de iluminare L (1 sau 0,5) */
  function scena(P, L) {
    var img = new Uint8ClampedArray(W * H * 3), rz = VIZ.mulb(P.seedZgomot + Math.round(L * 100)), x, y, i;
    var g = function () { var u = 1 - rz(), v = rz(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var c = [74, 76, 80], il = L * (1 + P.gr * (x - W / 2) / (W / 2)), sp = 0;
      for (var k = 0; k < P.ob.length; k++) { var o = P.ob[k], d = Math.hypot(x - o.x, y - o.y); if (d < o.R + 1) { var a = Math.max(0, Math.min(1, o.R + 0.5 - d)), sh = 0.82 + 0.18 * Math.sqrt(Math.max(0, 1 - (d / o.R) * (d / o.R)));
        var hx = x - (o.x - o.R / 3), hy = y - (o.y - o.R / 3); sp = a * 0.75 * Math.exp(-(hx * hx + hy * hy) / (2 * 2.6 * 2.6));
        c = [0, 1, 2].map(function (q) { return c[q] * (1 - a) + a * o.rgb[q] * sh; }); break; } }
      i = 3 * (y * W + x); for (var q = 0; q < 3; q++) img[i + q] = Math.round(c[q] * il + sp * 255 * L + 3 * g());
    }
    return img;
  }
  /** RGB → HSV în convenția OpenCV (H 0…179, S și V 0…255) și Y (BT.601) */
  function hsv(R, G, B) {
    var V = Math.max(R, G, B), m = Math.min(R, G, B), d = V - m, S = V ? d / V : 0, h = 0;
    if (d) { if (V === R) h = 60 * (G - B) / d; else if (V === G) h = 120 + 60 * (B - R) / d; else h = 240 + 60 * (R - G) / d; } if (h < 0) h += 360;
    return { H: Math.round(h / 2) % 180, Hg: h, S: Math.round(S * 255), Sn: S, V: V, Y: 0.299 * R + 0.587 * G + 0.114 * B };
  }
  /** masca pentru intervalele I = [[a0,b0],[a1,b1],[a2,b2]] în spațiul sp ("rgb" – R, G, B; "hsv" – H, S, V); H cu a0 > b0 = interval circular */
  function masca(img, sp, I) {
    var m = new Uint8Array(W * H), in_ = function (v, q) { return q[0] <= q[1] ? v >= q[0] && v <= q[1] : v >= q[0] || v <= q[1]; };
    for (var p = 0; p < W * H; p++) { var R = img[3 * p], G = img[3 * p + 1], B = img[3 * p + 2], a, b, c;
      if (sp === "hsv") { var h = hsv(R, G, B); a = h.H; b = h.S; c = h.V; } else { a = R; b = G; c = B; }
      m[p] = in_(a, I[0]) && in_(b, I[1]) && in_(c, I[2]) ? 1 : 0; }
    return m;
  }
  /** componente conexe (8-vecinătate) cu aria minimă amin */
  function obiecte(m, amin) {
    var et = new Int32Array(W * H), o = [], n = 0;
    for (var i = 0; i < W * H; i++) { if (!m[i] || et[i]) continue; n++; var st = [i], A = 0, sx = 0, sy = 0; et[i] = n;
      while (st.length) { var p = st.pop(), x = p % W, y = (p / W) | 0; A++; sx += x; sy += y;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; var q = yy * W + xx; if (m[q] && !et[q]) { et[q] = n; st.push(q); } } }
      if (A >= amin) o.push({ id: n, A: A, x: sx / A, y: sy / A }); }
    return { et: et, ob: o };
  }
  /** obiectele găsite care corespund (centrul în capac) clasei c, și cele greșite */
  function evalueaza(P, ob, c) { var ok = 0, gr = 0; ob.forEach(function (q) { var t = P.ob.find(function (o) { return Math.hypot(o.x - q.x, o.y - q.y) < o.R; }); if (t && t.c === c) ok++; else gr++; }); return { ok: ok, gresit: gr, real: P.n[c] }; }
  return { W: W, H: H, CLASE: CLASE, parametri: parametri, scena: scena, hsv: hsv, masca: masca, obiecte: obiecte, evalueaza: evalueaza };
})();
