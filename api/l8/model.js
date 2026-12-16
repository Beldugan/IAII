/* API – Lucrarea 8. Morfologie matematică: scena individuală (suprafața unei plăcuțe cu zgârietură, pori, găuri
   tehnologice, iluminare neuniformă) și masca binară zgomotoasă; operatorii morfologici (eroziune, dilatare, deschidere,
   închidere, gradient, top-hat, black-hat), scheletizarea Zhang–Suen și hit-or-miss. Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l8"] = (function () {
  var W = 512, H = 384, POB = 0.1406;
  function mulb(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function parametri(seed) {
    var r = mulb(seed >>> 0), j = function (a) { return (r() * 2 - 1) * a; };
    // zgârietura: curbă Bézier pătratică; porii: discuri mici; găurile tehnologice ale plăcuței: Ø14 px
    var x0 = 120 + j(40), y0 = 120 + j(30), x2 = 360 + j(40), y2 = 250 + j(30), x1 = (x0 + x2) / 2 + j(60), y1 = (y0 + y2) / 2 + j(60);
    var pori = []; for (var k = 0; k < 4; k++) pori.push({ x: 90 + r() * 330, y: 80 + r() * 220, r: 2.3 + r() * 1.0 });
    return { seed: seed, zg: { p: [[x0, y0], [x1, y1], [x2, y2]], w: 2.2 + r() * 0.8, ad: 62 + r() * 14 }, pori: pori, gauri: [[70, 192, 7], [442, 192, 7]],
      ilum: { gx: 0.06 + r() * 0.06, gy: j(0.05), q: 0.00035 + r() * 0.0002 }, sigma: 2 + r() * 2, seedZ: (seed * 13 + 5) >>> 0, pob: POB };
  }
  function distSegm(px, py, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); }
  function curba(zg) { var p = zg.p, pts = []; for (var i = 0; i <= 60; i++) { var t = i / 60, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t; pts.push([a * p[0][0] + b * p[1][0] + c * p[2][0], a * p[0][1] + b * p[1][1] + c * p[2][1]]); } return pts; }
  /** suprafața plăcuței: imaginea în niveluri de gri și masca reală a defectelor */
  function suprafata(P) {
    var img = new Float32Array(W * H), adev = new Uint8Array(W * H), cv = curba(P.zg), bx0 = Math.min.apply(null, cv.map(function (q) { return q[0]; })) - 8, bx1 = Math.max.apply(null, cv.map(function (q) { return q[0]; })) + 8, by0 = Math.min.apply(null, cv.map(function (q) { return q[1]; })) - 8, by1 = Math.max.apply(null, cv.map(function (q) { return q[1]; })) + 8, r = mulb(P.seedZ), tex = new Float32Array(W * H), i;
    for (i = 0; i < W * H; i++) tex[i] = gauss(r);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { i = y * W + x; var s = 0, n = 0; for (var d = -2; d <= 2; d++) { var xx = Math.min(W - 1, Math.max(0, x + d)); s += tex[y * W + xx]; n++; } img[i] = s / n; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x; var u = x - W / 2, v = y - H / 2, fond = 172 + P.ilum.gx * u + P.ilum.gy * v - P.ilum.q * (u * u + v * v) + 5 * img[i];
      var val = fond, ss = 0;
      // marginea plăcuței (fundal întunecat în colțurile imaginii)
      var mx = Math.min(x - 18, W - 1 - 18 - x, y - 14, H - 1 - 14 - y); if (mx < 0) val = 46 + 4 * img[i];
      P.gauri.forEach(function (g) { var d = Math.hypot(x - g[0], y - g[1]); if (d < g[2] + 0.5) val = Math.min(val, 52 + (d - g[2]) * 40 > 52 ? fond : 52); });
      // zgârietura (adâncime ad, lățime w, profil gaussian) și porii
      var dz = 1e9; if (x >= bx0 && x <= bx1 && y >= by0 && y <= by1) for (var k = 0; k < cv.length - 1; k++) { var dd = distSegm(x, y, cv[k], cv[k + 1]); if (dd < dz) dz = dd; }
      var pz = P.zg.ad * Math.exp(-Math.pow(dz / (P.zg.w / 2), 2) * 0.9); if (dz < P.zg.w / 2) adev[i] = 1;
      var pp = 0; P.pori.forEach(function (q) { var d = Math.hypot(x - q.x, y - q.y); pp = Math.max(pp, 70 * Math.max(0, Math.min(1, q.r + 0.5 - d))); if (d < q.r) adev[i] = 1; });
      if (mx >= 0) val = val - Math.max(pz, pp);
      img[i] = val;
    }
    var rz = mulb(P.seedZ + 1); for (i = 0; i < W * H; i++) img[i] = Math.max(0, Math.min(255, Math.round(img[i] + P.sigma * gauss(rz))));
    return { img: img, adev: adev };
  }
  /** masca binară zgomotoasă (rezultatul unei segmentări): piese + 1,5 % pixeli „sare și piper” + mici goluri */
  function masca(P) {
    var r = mulb(P.seedZ + 7), b = new Uint8Array(W * H), cerc = [[110, 110, 50], [300, 120, 38], [420, 270, 55], [170, 280, 44]];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { var i = y * W + x; cerc.forEach(function (c) { if (Math.hypot(x - c[0], y - c[1]) < c[2]) b[i] = 1; }); if (x > 250 && x < 340 && y > 220 && y < 340) b[i] = 1; }
    for (var k = 0; k < W * H * 0.015; k++) { var p = Math.floor(r() * W * H); b[p] = r() < 0.5 ? 1 : 0; }
    return b;
  }
  /* ------------------------------------------------------------------ operatorii morfologici */
  function element(forma, k, unghi) {
    var o = [], h = (k - 1) / 2, i, j;
    if (forma === "linie") { var a = unghi * Math.PI / 180, set = {}; for (i = -h; i <= h; i += 0.5) { var dx = Math.round(i * Math.cos(a)), dy = Math.round(i * Math.sin(a)); set[dx + "," + dy] = [dx, dy]; } for (var q in set) o.push(set[q]); return o; }
    for (j = -h; j <= h; j++) for (i = -h; i <= h; i++) if (forma === "patrat" || i * i + j * j <= h * h + 0.5) o.push([i, j]);
    return o;
  }
  function extrem(img, se, max) {
    var o = new Float32Array(W * H), offs = se;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var v = max ? -1e9 : 1e9;
      for (var k = 0; k < offs.length; k++) { var xx = x + offs[k][0], yy = y + offs[k][1]; if (xx < 0) xx = 0; else if (xx >= W) xx = W - 1; if (yy < 0) yy = 0; else if (yy >= H) yy = H - 1; var q = img[yy * W + xx]; if (max ? q > v : q < v) v = q; }
      o[y * W + x] = v;
    }
    return o;
  }
  var erodare = function (i, se) { return extrem(i, se, false); }, dilatare = function (i, se) { return extrem(i, se, true); };
  function deschidere(i, se) { return dilatare(erodare(i, se), se); }
  function inchidere(i, se) { return erodare(dilatare(i, se), se); }
  /** scheletizarea Zhang–Suen */
  function schelet(b) {
    var s = Uint8Array.from(b), sch = true, n = function (i) { return [s[i - W], s[i - W + 1], s[i + 1], s[i + W + 1], s[i + W], s[i + W - 1], s[i - 1], s[i - W - 1]]; };
    while (sch) {
      sch = false;
      for (var pas = 0; pas < 2; pas++) {
        var de = [];
        for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
          var i = y * W + x; if (!s[i]) continue; var p = n(i), B = p.reduce(function (a, c) { return a + c; }, 0); if (B < 2 || B > 6) continue;
          var A = 0; for (var k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++; if (A !== 1) continue;
          if (pas === 0 ? (p[0] * p[2] * p[4] === 0 && p[2] * p[4] * p[6] === 0) : (p[0] * p[2] * p[6] === 0 && p[0] * p[4] * p[6] === 0)) de.push(i);
        }
        de.forEach(function (i) { s[i] = 0; }); if (de.length) sch = true;
      }
    }
    return s;
  }
  /** hit-or-miss: capetele scheletului (un singur vecin) */
  function capete(s) { var c = []; for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) { var i = y * W + x; if (!s[i]) continue; var n = s[i - W] + s[i - W + 1] + s[i + 1] + s[i + W + 1] + s[i + W] + s[i + W - 1] + s[i - 1] + s[i - W - 1]; if (n === 1) c.push([x, y]); } return c; }
  function lungime(s) { var L = 0; for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) { var i = y * W + x; if (!s[i]) continue; L += (s[i + 1] + s[i + W]) * 1 + (s[i + W + 1] + s[i + W - 1]) * Math.SQRT2; } return L; }
  return { W: W, H: H, POB: POB, parametri: parametri, suprafata: suprafata, masca: masca, element: element, erodare: erodare, dilatare: dilatare, deschidere: deschidere, inchidere: inchidere, schelet: schelet, capete: capete, lungime: lungime };
})();
if (typeof module !== "undefined") module.exports = MODELE["api-l8"];
