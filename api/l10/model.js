/* API – Lucrarea 10. Calibrarea camerei și măsurarea dimensională.
   Modelul camerei (pinhole + distorsiune radială k1, k2), parametrii individuali ai camerei și obiectivelor,
   pozițiile tablei de calibrare, calibrarea Zhang (omografii + soluția închisă) rafinată Levenberg–Marquardt,
   corecția distorsiunii și măsurarea subpixel. Folosit identic în aplicație și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l10"] = (function () {
  var W = 960, H = 600, PS = 0.01172;          // imaginea simulată: senzorul 1920 × 1200 cu binning 2 × 2 → pixel 11,72 µm
  var NX = 11, NY = 8, LAT = 10;               // colțurile interioare ale tablei 12 × 9 pătrate de 10,00 mm
  var OBIECTIVE = { 8: { WD: 165, WDm: 150 }, 16: { WD: 330, WDm: 300 } };
  var PIESE = [ // piesele etalon, în planul de lucru [mm] față de axa optică
    { id: "s1", nume: "Șaibă 1", tip: "saiba", D: 20.00, d: 8.40, x: -6, y: 4 },
    { id: "s2", nume: "Șaibă 2", tip: "saiba", D: 16.00, d: 6.40, x: 68, y: 38 },
    { id: "pl", nume: "Plăcuță", tip: "placa", L: 30.00, l: 12.00, x: -60, y: -30 }
  ];
  function mulb(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  function parametri(seed) {
    var r = mulb(seed >>> 0), j = function (a) { return (r() * 2 - 1) * a; }, cam = {};
    [8, 16].forEach(function (f) {
      var fx = f / PS * (1 + j(0.012));
      cam[f] = { fx: fx, fy: fx * (1 + j(0.003)), cx: W / 2 + j(9), cy: H / 2 + j(7),
        k1: f === 8 ? -0.30 + r() * 0.10 : -0.09 + r() * 0.06, k2: f === 8 ? 0.07 + r() * 0.08 : 0.02 + r() * 0.06 };
    });
    return { seed: seed, cam: cam, sigma: 0.10 + r() * 0.12, zgomot: 1.5 + r() * 2, eroareSubler: j(0.02), seedPoz: (seed * 31 + 7) >>> 0 };
  }

  /* ------------------------------------------------------------------ algebră */
  function rodrigues(v) {
    var th = Math.hypot(v[0], v[1], v[2]); if (th < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    var k = [v[0] / th, v[1] / th, v[2] / th], c = Math.cos(th), s = Math.sin(th), C = 1 - c;
    return [c + k[0] * k[0] * C, k[0] * k[1] * C - k[2] * s, k[0] * k[2] * C + k[1] * s,
            k[1] * k[0] * C + k[2] * s, c + k[1] * k[1] * C, k[1] * k[2] * C - k[0] * s,
            k[2] * k[0] * C - k[1] * s, k[2] * k[1] * C + k[0] * s, c + k[2] * k[2] * C];
  }
  function rotVec(R) {
    var c = Math.max(-1, Math.min(1, (R[0] + R[4] + R[8] - 1) / 2)), th = Math.acos(c);
    if (th < 1e-9) return [0, 0, 0];
    var s = 2 * Math.sin(th); return [(R[7] - R[5]) / s * th, (R[2] - R[6]) / s * th, (R[3] - R[1]) / s * th];
  }
  /** valorile și vectorii proprii ai unei matrice simetrice n × n (metoda Jacobi) */
  function jacobi(A, n) {
    var a = A.slice(), V = []; for (var i = 0; i < n * n; i++) V.push(i % (n + 1) === 0 ? 1 : 0);
    for (var sw = 0; sw < 60; sw++) {
      var off = 0; for (var p = 0; p < n; p++) for (var q = p + 1; q < n; q++) off += a[p * n + q] * a[p * n + q];
      if (off < 1e-22) break;
      for (p = 0; p < n; p++) for (q = p + 1; q < n; q++) {
        var apq = a[p * n + q]; if (Math.abs(apq) < 1e-300) continue;
        var th = (a[q * n + q] - a[p * n + p]) / (2 * apq), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (var k = 0; k < n; k++) { var akp = a[k * n + p], akq = a[k * n + q]; a[k * n + p] = c * akp - s * akq; a[k * n + q] = s * akp + c * akq; }
        for (k = 0; k < n; k++) { var apk = a[p * n + k], aqk = a[q * n + k]; a[p * n + k] = c * apk - s * aqk; a[q * n + k] = s * apk + c * aqk; }
        for (k = 0; k < n; k++) { var vkp = V[k * n + p], vkq = V[k * n + q]; V[k * n + p] = c * vkp - s * vkq; V[k * n + q] = s * vkp + c * vkq; }
      }
    }
    var val = []; for (i = 0; i < n; i++) val.push(a[i * n + i]);
    return { val: val, vec: function (i) { var v = []; for (var k = 0; k < n; k++) v.push(V[k * n + i]); return v; } };
  }
  function celMaiMic(M, n) { var e = jacobi(M, n), m = 0; for (var i = 1; i < n; i++) if (e.val[i] < e.val[m]) m = i; return e.vec(m); }
  /** sistem liniar A x = b (eliminare Gauss cu pivotare) */
  function rezolva(A, b, n) {
    var M = A.slice(), x = b.slice(), i, j, k;
    for (i = 0; i < n; i++) {
      var p = i; for (j = i + 1; j < n; j++) if (Math.abs(M[j * n + i]) > Math.abs(M[p * n + i])) p = j;
      if (p !== i) { for (k = 0; k < n; k++) { var t = M[i * n + k]; M[i * n + k] = M[p * n + k]; M[p * n + k] = t; } var tb = x[i]; x[i] = x[p]; x[p] = tb; }
      var d = M[i * n + i]; if (Math.abs(d) < 1e-300) return null;
      for (j = i + 1; j < n; j++) { var f = M[j * n + i] / d; if (!f) continue; for (k = i; k < n; k++) M[j * n + k] -= f * M[i * n + k]; x[j] -= f * x[i]; }
    }
    for (i = n - 1; i >= 0; i--) { var s = x[i]; for (k = i + 1; k < n; k++) s -= M[i * n + k] * x[k]; x[i] = s / M[i * n + i]; }
    return x;
  }

  /* ------------------------------------------------------------------ camera */
  function modelTabla() { var p = []; for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) p.push([i * LAT, j * LAT]); return p; }
  function proiecteaza(K, R, t, X, Y) {
    var px = R[0] * X + R[1] * Y + t[0], py = R[3] * X + R[4] * Y + t[1], pz = R[6] * X + R[7] * Y + t[2];
    var x = px / pz, y = py / pz, r2 = x * x + y * y, d = 1 + K.k1 * r2 + K.k2 * r2 * r2;
    return [K.fx * x * d + K.cx, K.fy * y * d + K.cy];
  }
  /** coordonatele normalizate ideale ale unui pixel distorsionat (inversarea iterativă a distorsiunii) */
  function nedistorsioneaza(K, u, v) {
    var xd = (u - K.cx) / K.fx, yd = (v - K.cy) / K.fy, x = xd, y = yd;
    for (var i = 0; i < 8; i++) { var r2 = x * x + y * y, d = 1 + K.k1 * r2 + K.k2 * r2 * r2; x = xd / d; y = yd / d; }
    return [x, y];
  }
  /** o poziție nouă a tablei (aleatoare, reproductibilă); frontal = tabla perpendiculară pe axa optică */
  function pozitie(P, f, idx, frontal) {
    var r = mulb((P.seedPoz + idx * 9973 + f * 31) >>> 0), K = P.cam[f], WD = OBIECTIVE[f].WD;
    for (var inc = 0; inc < 60; inc++) {
      var ax = frontal ? 0 : (r() * 2 - 1) * 0.55, ay = frontal ? 0 : (r() * 2 - 1) * 0.55, az = frontal ? 0 : (r() * 2 - 1) * 0.35;
      var R = rodrigues([ax, ay, az]), z = frontal ? OBIECTIVE[f].WDm : WD * (0.85 + r() * 0.35);
      var cxm = (NX - 1) * LAT / 2, cym = (NY - 1) * LAT / 2;
      var ox = frontal ? 0 : (r() * 2 - 1) * z * 0.16, oy = frontal ? 0 : (r() * 2 - 1) * z * 0.1;
      var t = [ox - (R[0] * cxm + R[1] * cym), oy - (R[3] * cxm + R[4] * cym), z - (R[6] * cxm + R[7] * cym)];
      var ok = true;
      for (var j = -1; j <= NY && ok; j++) for (var i = -1; i <= NX && ok; i++) { var q = proiecteaza(K, R, t, i * LAT, j * LAT); if (!(q[0] > 6 && q[0] < W - 6 && q[1] > 6 && q[1] < H - 6)) ok = false; }
      if (ok) return { R: R, t: t, rvec: rotVec(R), idx: idx };
    }
    return null;
  }
  /** colțurile detectate (findChessboardCorners + cornerSubPix): proiecția reală + zgomotul de localizare */
  function colturi(P, f, poz) {
    var r = mulb((P.seedPoz ^ (poz.idx * 7919 + f)) >>> 0), K = P.cam[f];
    return modelTabla().map(function (m) { var q = proiecteaza(K, poz.R, poz.t, m[0], m[1]); return [q[0] + P.sigma * gauss(r), q[1] + P.sigma * gauss(r)]; });
  }

  /* ------------------------------------------------------------------ calibrarea Zhang + Levenberg–Marquardt */
  function omografie(M, I) {
    var n = M.length, mx = 0, my = 0, ix = 0, iy = 0, i;
    for (i = 0; i < n; i++) { mx += M[i][0]; my += M[i][1]; ix += I[i][0]; iy += I[i][1]; } mx /= n; my /= n; ix /= n; iy /= n;
    var sm = 0, si = 0; for (i = 0; i < n; i++) { sm += Math.hypot(M[i][0] - mx, M[i][1] - my); si += Math.hypot(I[i][0] - ix, I[i][1] - iy); }
    sm = Math.SQRT2 * n / sm; si = Math.SQRT2 * n / si;
    var A = new Array(81).fill(0);
    for (i = 0; i < n; i++) {
      var X = (M[i][0] - mx) * sm, Y = (M[i][1] - my) * sm, u = (I[i][0] - ix) * si, v = (I[i][1] - iy) * si;
      var r1 = [X, Y, 1, 0, 0, 0, -u * X, -u * Y, -u], r2 = [0, 0, 0, X, Y, 1, -v * X, -v * Y, -v];
      for (var a = 0; a < 9; a++) for (var b = 0; b < 9; b++) A[a * 9 + b] += r1[a] * r1[b] + r2[a] * r2[b];
    }
    var h = celMaiMic(A, 9);
    // denormalizare: H = Ti⁻¹ · Hn · Tm
    var Tm = [sm, 0, -sm * mx, 0, sm, -sm * my, 0, 0, 1], Ti = [1 / si, 0, ix, 0, 1 / si, iy, 0, 0, 1];
    var m3 = function (A, B) { var C = []; for (var r = 0; r < 3; r++) for (var c = 0; c < 3; c++) C.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return C; };
    var Hm = m3(Ti, m3(h, Tm)); var s = Hm[8]; return Hm.map(function (v) { return v / s; });
  }
  function calibreaza(vederi) {   // vederi: [{img: [[u,v]...]}], cel puțin 3
    var M = modelTabla(), N = vederi.length, Hs = vederi.map(function (v) { return omografie(M, v.img); });
    var vij = function (H, i, j) { var hi = [H[i], H[3 + i], H[6 + i]], hj = [H[j], H[3 + j], H[6 + j]]; return [hi[0] * hj[0], hi[0] * hj[1] + hi[1] * hj[0], hi[1] * hj[1], hi[2] * hj[0] + hi[0] * hj[2], hi[2] * hj[1] + hi[1] * hj[2], hi[2] * hj[2]]; };
    var V = new Array(36).fill(0), add = function (r, w) { for (var a = 0; a < 6; a++) for (var b = 0; b < 6; b++) V[a * 6 + b] += w * r[a] * r[b]; };
    Hs.forEach(function (H) { var a = vij(H, 0, 1), b = vij(H, 0, 0), c = vij(H, 1, 1); add(a, 1); add(b.map(function (x, k) { return x - c[k]; }), 1); });
    add([0, 1, 0, 0, 0, 0], 1e3);                                         // asimetria (skew) nulă
    var bb = celMaiMic(V, 6), B11 = bb[0], B12 = bb[1], B22 = bb[2], B13 = bb[3], B23 = bb[4], B33 = bb[5];
    var v0 = (B12 * B13 - B11 * B23) / (B11 * B22 - B12 * B12), lam = B33 - (B13 * B13 + v0 * (B12 * B13 - B11 * B23)) / B11;
    var fx = Math.sqrt(lam / B11), fy = Math.sqrt(lam * B11 / (B11 * B22 - B12 * B12)), u0 = -B13 * fx * fx / lam;
    if (!(fx > 0 && fy > 0)) return null;
    var K = { fx: fx, fy: fy, cx: u0, cy: v0, k1: 0, k2: 0 };
    var ext = Hs.map(function (H) {
      var Ki = function (h) { var y = (h[1] - K.cy) / K.fy; return [(h[0] - K.cx * h[2] - 0) / K.fx, y, h[2]].map(function (v, k) { return k === 0 ? (h[0] - K.cx * h[2]) / K.fx : k === 1 ? (h[1] - K.cy * h[2]) / K.fy : h[2]; }); };
      var h1 = Ki([H[0], H[3], H[6]]), h2 = Ki([H[1], H[4], H[7]]), h3 = Ki([H[2], H[5], H[8]]), l = 1 / Math.hypot(h1[0], h1[1], h1[2]);
      var r1 = h1.map(function (x) { return x * l; }), r2 = h2.map(function (x) { return x * l; }), t = h3.map(function (x) { return x * l; });
      if (t[2] < 0) { r1 = r1.map(function (x) { return -x; }); r2 = r2.map(function (x) { return -x; }); t = t.map(function (x) { return -x; }); }
      var r3 = [r1[1] * r2[2] - r1[2] * r2[1], r1[2] * r2[0] - r1[0] * r2[2], r1[0] * r2[1] - r1[1] * r2[0]];
      var R = [r1[0], r2[0], r3[0], r1[1], r2[1], r3[1], r1[2], r2[2], r3[2]];
      for (var it = 0; it < 20; it++) { var Ri = inv3T(R); R = R.map(function (x, k) { return (x + Ri[k]) / 2; }); }  // cea mai apropiată rotație
      return rotVec(R).concat(t);
    });
    // Levenberg–Marquardt pe toți parametrii: [fx, fy, cx, cy, k1, k2] + 6 pe vedere
    var p = [K.fx, K.fy, K.cx, K.cy, 0, 0]; ext.forEach(function (e) { p = p.concat(e); });
    var reziduuri = function (p, i) { var K2 = { fx: p[0], fy: p[1], cx: p[2], cy: p[3], k1: p[4], k2: p[5] }, o = 6 + 6 * i, R = rodrigues([p[o], p[o + 1], p[o + 2]]), t = [p[o + 3], p[o + 4], p[o + 5]], res = [];
      M.forEach(function (m, k) { var q = proiecteaza(K2, R, t, m[0], m[1]); res.push(q[0] - vederi[i].img[k][0], q[1] - vederi[i].img[k][1]); }); return res; };
    var cost = function (p) { var s = 0; for (var i = 0; i < N; i++) reziduuri(p, i).forEach(function (r) { s += r * r; }); return s; };
    var P = p.length, lam = 1e-3, c0 = cost(p);
    for (var iter = 0; iter < 60; iter++) {
      var A = new Float64Array(P * P), g = new Float64Array(P);
      for (var i = 0; i < N; i++) {
        var r0 = reziduuri(p, i), idx = [0, 1, 2, 3, 4, 5, 6 + 6 * i, 7 + 6 * i, 8 + 6 * i, 9 + 6 * i, 10 + 6 * i, 11 + 6 * i], J = [];
        idx.forEach(function (k) { var h = k < 4 ? 1e-3 : k < 6 ? 1e-6 : 1e-6 * Math.max(1, Math.abs(p[k])), q = p.slice(); q[k] += h; var r1 = reziduuri(q, i); J.push(r1.map(function (v, m) { return (v - r0[m]) / h; })); });
        for (var a = 0; a < 12; a++) { var Ja = J[a], ka = idx[a]; for (var m = 0; m < r0.length; m++) g[ka] += Ja[m] * r0[m]; for (var b = a; b < 12; b++) { var Jb = J[b], s = 0; for (m = 0; m < r0.length; m++) s += Ja[m] * Jb[m]; A[ka * P + idx[b]] += s; if (b !== a) A[idx[b] * P + ka] += s; } }
      }
      var imbun = false;
      for (var tr = 0; tr < 10; tr++) {
        var Ad = Array.from(A); for (var d = 0; d < P; d++) Ad[d * P + d] *= 1 + lam;
        var dx = rezolva(Ad, Array.from(g).map(function (v) { return -v; }), P); if (!dx) { lam *= 10; continue; }
        var pn = p.map(function (v, k) { return v + dx[k]; }), c1 = cost(pn);
        if (c1 < c0) { p = pn; lam = Math.max(1e-9, lam / 10); imbun = c0 - c1 > 1e-12 * c0; c0 = c1; break; } else lam *= 10;
      }
      if (!imbun) break;
    }
    var npct = N * M.length, rez = [];
    for (i = 0; i < N; i++) { var rr = reziduuri(p, i); for (var k = 0; k < rr.length; k += 2) rez.push([vederi[i].img[k / 2][0], vederi[i].img[k / 2][1], rr[k], rr[k + 1]]); }
    return { K: { fx: p[0], fy: p[1], cx: p[2], cy: p[3], k1: p[4], k2: p[5] }, err: Math.sqrt(c0 / npct), N: N, reziduuri: rez,
      ext: ext.map(function (e, i) { var o = 6 + 6 * i; return p.slice(o, o + 6); }) };
  }
  function inv3T(R) { // (R⁻¹)ᵀ
    var a = R, det = a[0] * (a[4] * a[8] - a[5] * a[7]) - a[1] * (a[3] * a[8] - a[5] * a[6]) + a[2] * (a[3] * a[7] - a[4] * a[6]);
    var C = [a[4] * a[8] - a[5] * a[7], -(a[3] * a[8] - a[5] * a[6]), a[3] * a[7] - a[4] * a[6], -(a[1] * a[8] - a[2] * a[7]), a[0] * a[8] - a[2] * a[6], -(a[0] * a[7] - a[1] * a[6]), a[1] * a[5] - a[2] * a[4], -(a[0] * a[5] - a[2] * a[3]), a[0] * a[4] - a[1] * a[3]];
    return C.map(function (v) { return v / det; });
  }

  /* ------------------------------------------------------------------ scara și incertitudinea */
  /** scara din tabla frontală: distanța medie dintre colțurile vecine, după corecția distorsiunii (dacă există K) */
  function scara(pts, K) {
    var q = K ? pts.map(function (p) { var n = nedistorsioneaza(K, p[0], p[1]); return [K.fx * n[0] + K.cx, K.fy * n[1] + K.cy]; }) : pts, s = 0, n = 0;
    for (var j = 0; j < NY; j++) for (var i = 0; i < NX; i++) { var a = q[j * NX + i]; if (i < NX - 1) { var b = q[j * NX + i + 1]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); n++; } if (j < NY - 1) { var c = q[(j + 1) * NX + i]; s += Math.hypot(c[0] - a[0], c[1] - a[1]); n++; } }
    return { dpx: s / n, pob: LAT / (s / n) };
  }
  function incertitudine(d, pob, um, urel) { var u1 = Math.SQRT2 * um * pob, u2 = d * urel, uc = Math.hypot(u1, u2); return { u1: u1, u2: u2, uc: uc, U: 2 * uc }; }

  return { W: W, H: H, PS: PS, NX: NX, NY: NY, LAT: LAT, OBIECTIVE: OBIECTIVE, PIESE: PIESE, mulb: mulb, gauss: gauss,
    parametri: parametri, rodrigues: rodrigues, proiecteaza: proiecteaza, nedistorsioneaza: nedistorsioneaza, pozitie: pozitie, colturi: colturi,
    modelTabla: modelTabla, calibreaza: calibreaza, scara: scara, incertitudine: incertitudine };
})();
if (typeof module !== "undefined") module.exports = MODELE["api-l10"];
