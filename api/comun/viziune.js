/* API – nucleul comun de viziune al laboratoarelor virtuale: scena sintetică (bandă cu piese) și algoritmii
   OpenCV refăcuți în JavaScript – filtrul median, Canny, HoughCircles (HOUGH_GRADIENT), HoughLines/HoughLinesP,
   matchTemplate (TM_CCOEFF_NORMED), ORB (FAST + Harris + orientare + rBRIEF), potrivirea Hamming cu verificare încrucișată,
   RANSAC pentru transformarea de similaritate, pragul Otsu, etichetarea componentelor conexe, înfășurătoarea convexă
   și dreptunghiul de arie minimă (minAreaRect). Imaginile sunt Float32Array W×H, niveluri 0…255. */
"use strict";
var VIZ = (function () {
  var W = 512, H = 384;

  function mulb(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  var RAD = Math.PI / 180;

  /* ------------------------------------------------------------------ piesele (geometria reală, în pixeli) */
  var SAIBA_MARE = { R: 40, r: 16 }, SAIBA_MICA = { R: 28, r: 11 };
  var PIULITA = { a: 27.7, rg: 13 };                 // a = raza cercului înscris (s/2), rg = gaura filetată
  var PLACA = { L: 141, l: 61, gauri: [[-46, 0, 7], [44, 13, 5.5]], tesitura: 14 };
  /** marcajul DataMatrix (10 × 10 module) gravat pe plăcuță – dă trăsăturile ORB și face orientarea unică */
  var DMC = (function () { var r = mulb(6346), m = []; for (var i = 0; i < 10; i++) { m.push([]); for (var j = 0; j < 10; j++) m[i].push(j === 0 || i === 9 ? 1 : (i === 0 ? (j % 2 === 0 ? 1 : 0) : (j === 9 ? (i % 2 === 1 ? 1 : 0) : (r() < 0.5 ? 1 : 0)))); } return m; })();
  var DMC_X0 = -6, DMC_Y0 = -16, DMC_M = 3.2, CU_DMC = true;

  /** valoarea (nivelul de gri) a plăcuței în punctul local (u, v), sau −1 în afara ei */
  function placaLocal(u, v) {
    var L2 = PLACA.L / 2, l2 = PLACA.l / 2;
    if (Math.abs(u) > L2 || Math.abs(v) > l2) return -1;
    if (u - (-v) > L2 + l2 - PLACA.tesitura) return -1;            // colțul teșit (dreapta-sus): orientarea plăcuței pe 360°
    for (var k = 0; k < PLACA.gauri.length; k++) { var g = PLACA.gauri[k]; if ((u - g[0]) * (u - g[0]) + (v - g[1]) * (v - g[1]) < g[2] * g[2]) return -1; }
    var mi = Math.floor((v - DMC_Y0) / DMC_M), mj = Math.floor((u - DMC_X0) / DMC_M);
    if (CU_DMC && mi >= 0 && mi < 10 && mj >= 0 && mj < 10 && DMC[mi][mj]) return 104;
    return 188 + 10 * (u / L2);
  }
  function saibaLocal(u, v, p) { var d = Math.sqrt(u * u + v * v); if (d > p.R || d < p.r) return -1; return 176 + 22 * (1 - (d - p.r) / (p.R - p.r)); }
  function piulitaLocal(u, v) {
    var a = PIULITA.a;
    for (var k = 0; k < 3; k++) { var c = Math.cos(k * 60 * RAD), s = Math.sin(k * 60 * RAD); if (Math.abs(u * c + v * s) > a) return -1; }
    var d = Math.sqrt(u * u + v * v);
    if (d < PIULITA.rg) return -1;
    if (d < PIULITA.rg + 2.2) return 140;                          // teșitura găurii filetate
    return d > 0.94 * a ? 166 : 190;                               // fața de așezare (cerc) și teșitura colțurilor
  }

  /* ------------------------------------------------------------------ scena */
  /** construiește descrierea scenei din parametrii studentului; alfa ≠ null: plăcuța pe masa rotativă, rotită cu alfa [°] */
  function scena(P, alfa) {
    var placa = { x: P.px, y: P.py, theta: alfa == null ? P.theta : alfa };
    return { P: P, placa: placa, piese: P.piese, sine: P.sine };
  }
  function fundal(S, x, y) {
    var P = S.P, b = P.b0 + P.gx * (x - W / 2) + P.gy * (y - H / 2);
    for (var k = 0; k < S.sine.length; k++) { var s = S.sine[k], yc = s.y + Math.tan(s.deg * RAD) * (x - W / 2); if (Math.abs(y - yc) < 4.2) return 150 + 8 * Math.cos((y - yc) * 0.4); }
    return b;
  }
  function valoarePiesa(o, x, y) {
    var u = x - o.x, v = y - o.y;
    if (o.tip === "placa") { var c = Math.cos(-o.theta * RAD), s = Math.sin(-o.theta * RAD); return placaLocal(u * c - v * s, u * s + v * c); }
    if (o.tip === "piulita") { var c2 = Math.cos(-o.theta * RAD), s2 = Math.sin(-o.theta * RAD); return piulitaLocal(u * c2 - v * s2, u * s2 + v * c2); }
    if (o.tip === "pata") { var dp = Math.sqrt(u * u + v * v); return dp <= o.r ? 176 : -1; }
    return saibaLocal(u, v, o.tip === "saiba-mare" ? SAIBA_MARE : SAIBA_MICA);
  }
  function razaPiesa(o) { return o.tip === "placa" ? 78 : o.tip === "piulita" ? 33 : o.tip === "pata" ? o.r + 1 : (o.tip === "saiba-mare" ? 41 : 29); }
  /** randarea scenei: supraeșantionare 3 × 3 pe contururi, iluminare neuniformă, zgomot gaussian al senzorului */
  function randeaza(S, cuZgomot) {
    var img = new Float32Array(W * H), x, y, i;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) img[y * W + x] = fundal(S, x + 0.5, y + 0.5);
    var obiecte = S.placa ? S.piese.concat([{ tip: "placa", x: S.placa.x, y: S.placa.y, theta: S.placa.theta }]) : S.piese;
    obiecte.forEach(function (o) {
      var R = razaPiesa(o) + 2, x0 = Math.max(0, Math.floor(o.x - R)), x1 = Math.min(W - 1, Math.ceil(o.x + R)), y0 = Math.max(0, Math.floor(o.y - R)), y1 = Math.min(H - 1, Math.ceil(o.y + R));
      for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
        var s = 0, n = 0, atins = false;
        for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) {
          var xs = x + (a + 0.5) / 3, ys = y + (b + 0.5) / 3, v = valoarePiesa(o, xs, ys);
          if (v >= 0) { atins = true; s += v + 0.5 * (S.P.gx * (xs - W / 2) + S.P.gy * (ys - H / 2)); } else s += fundal(S, xs, ys);
          n++;
        }
        if (atins) img[y * W + x] = s / n;
      }
    });
    (S.pixeli || []).forEach(function (q) { img[q[1] * W + q[0]] = q[2]; });
    if (cuZgomot !== false) { var r = mulb(S.P.seedZgomot + (S.placa ? S.placa.theta * 1000 | 0 : 0)); for (i = 0; i < W * H; i++) img[i] = Math.max(0, Math.min(255, Math.round(img[i] + S.P.sigma * gauss(r)))); }
    return img;
  }
  /** șablonul de referință: plăcuța la 0°, fără zgomot, pe fundal uniform (imaginea „de aur” salvată la învățare) */
  function sablon(margine, nivelFundal) {
    var m = margine || 6, w = PLACA.L + 2 * m, h = PLACA.l + 2 * m, t = new Float32Array(w * h), f = nivelFundal == null ? 52 : nivelFundal;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var s = 0;
      for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) { var v = placaLocal(x + (a + 0.5) / 3 - w / 2, y + (b + 0.5) / 3 - h / 2); s += v >= 0 ? v : f; }
      t[y * w + x] = Math.round(s / 9);
    }
    return { img: t, w: w, h: h };
  }

  /* ------------------------------------------------------------------ filtre */
  function median5(img, w, h) {
    w = w || W; h = h || H;
    var o = new Float32Array(w * h), buf = new Float32Array(25);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var n = 0;
      for (var dy = -2; dy <= 2; dy++) { var yy = Math.min(h - 1, Math.max(0, y + dy)); for (var dx = -2; dx <= 2; dx++) { var xx = Math.min(w - 1, Math.max(0, x + dx)); buf[n++] = img[yy * w + xx]; } }
      // sortare prin inserție (25 de valori)
      for (var i = 1; i < 25; i++) { var v = buf[i], j = i - 1; while (j >= 0 && buf[j] > v) { buf[j + 1] = buf[j]; j--; } buf[j + 1] = v; }
      o[y * w + x] = buf[12];
    }
    return o;
  }
  function gauss5(img, w, h) {
    w = w || W; h = h || H;
    var k = [1, 4, 6, 4, 1], t = new Float32Array(w * h), o = new Float32Array(w * h), x, y, i, s;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (i = -2; i <= 2; i++) s += k[i + 2] * img[y * w + Math.min(w - 1, Math.max(0, x + i))]; t[y * w + x] = s / 16; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { s = 0; for (i = -2; i <= 2; i++) s += k[i + 2] * t[Math.min(h - 1, Math.max(0, y + i)) * w + x]; o[y * w + x] = s / 16; }
    return o;
  }
  function sobel(img, w, h) {
    w = w || W; h = h || H;
    var gx = new Float32Array(w * h), gy = new Float32Array(w * h);
    for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) {
      var i = y * w + x, a = img[i - w - 1], b = img[i - w], c = img[i - w + 1], d = img[i - 1], f = img[i + 1], g = img[i + w - 1], hh = img[i + w], k = img[i + w + 1];
      gx[i] = (c + 2 * f + k) - (a + 2 * d + g); gy[i] = (g + 2 * hh + k) - (a + 2 * b + c);
    }
    return { gx: gx, gy: gy };
  }
  /** detectorul Canny (ca în OpenCV: Sobel 3 × 3, norma L1, suprimarea non-maximelor, prag dublu cu histerezis) */
  function canny(img, lo, hi, w, h) {
    w = w || W; h = h || H;
    var S = sobel(img, w, h), gx = S.gx, gy = S.gy, mag = new Float32Array(w * h), i, x, y;
    for (i = 0; i < w * h; i++) mag[i] = Math.abs(gx[i]) + Math.abs(gy[i]);
    var st = new Uint8Array(w * h), stiva = [], TG = Math.tan(22.5 * RAD);
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
      i = y * w + x; var m = mag[i]; if (m <= lo) continue;
      var ax = Math.abs(gx[i]), ay = Math.abs(gy[i]), n1, n2;
      if (ay <= ax * TG) { n1 = mag[i - 1]; n2 = mag[i + 1]; }
      else if (ay > ax / TG) { n1 = mag[i - w]; n2 = mag[i + w]; }
      else if ((gx[i] > 0) === (gy[i] > 0)) { n1 = mag[i - w - 1]; n2 = mag[i + w + 1]; }
      else { n1 = mag[i - w + 1]; n2 = mag[i + w - 1]; }
      if (m > n1 && m >= n2) { if (m > hi) { st[i] = 2; stiva.push(i); } else st[i] = 1; }
    }
    while (stiva.length) { var p = stiva.pop(); for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var q = p + dy * w + dx; if (st[q] === 1) { st[q] = 2; stiva.push(q); } } }
    var e = new Uint8Array(w * h), nr = 0; for (i = 0; i < w * h; i++) if (st[i] === 2) { e[i] = 255; nr++; }
    return { e: e, gx: gx, gy: gy, nr: nr };
  }

  /* ------------------------------------------------------------------ transformata Hough – cercuri (HOUGH_GRADIENT) */
  function houghCercuri(img, o) {
    var t0 = now(), dp = o.dp || 1.2, m = median5(img), C = canny(m, o.param1 / 2, o.param1), aw = Math.ceil(W / dp), ah = Math.ceil(H / dp), acc = new Float32Array(aw * ah), pts = [];
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) {
      var i = y * W + x; if (!C.e[i]) continue;
      var gx = C.gx[i], gy = C.gy[i], g = Math.hypot(gx, gy); if (g < 1e-6) continue;
      var ux = gx / g, uy = gy / g; pts.push([x, y]);
      for (var sg = -1; sg <= 1; sg += 2) { var ult = -1; for (var r = o.minR; r <= o.maxR; r++) { var cx = Math.floor((x + sg * r * ux) / dp), cy = Math.floor((y + sg * r * uy) / dp); if (cx < 0 || cy < 0 || cx >= aw || cy >= ah) break; var k = cy * aw + cx; if (k !== ult) { acc[k]++; ult = k; } } }
    }
    var cand = [];
    for (var b = 1; b < ah - 1; b++) for (var a = 1; a < aw - 1; a++) {
      var k2 = b * aw + a, v = acc[k2];
      if (v > o.param2 && v > acc[k2 - 1] && v >= acc[k2 + 1] && v > acc[k2 - aw] && v >= acc[k2 + aw]) cand.push({ x: (a + 0.5) * dp, y: (b + 0.5) * dp, voturi: v });
    }
    cand.sort(function (p, q) { return q.voturi - p.voturi; });
    var rez = [], nb = o.maxR - o.minR + 1;
    cand.forEach(function (c) {
      if (rez.some(function (q) { return Math.hypot(q.x - c.x, q.y - c.y) < o.minDist; })) return;
      var hist = new Float32Array(nb + 2);
      pts.forEach(function (p) { var d = Math.hypot(p[0] - c.x, p[1] - c.y); if (d >= o.minR - 0.5 && d < o.maxR + 0.5) hist[Math.round(d) - o.minR + 1]++; });
      var best = -1, bi = -1; for (var j = 1; j <= nb; j++) { var s = hist[j - 1] * 0.5 + hist[j] + hist[j + 1] * 0.5; if (s >= best) { best = s; bi = j; } }
      // raza: media ponderată în jurul vârfului histogramei distanțelor
      var sw = hist[bi - 1] + hist[bi] + hist[bi + 1], rr = sw ? ((bi - 2) * hist[bi - 1] + (bi - 1) * hist[bi] + bi * hist[bi + 1]) / sw + o.minR : bi - 1 + o.minR;
      if (best >= Math.max(8, 0.35 * c.voturi)) rez.push({ x: c.x, y: c.y, r: rr, voturi: c.voturi, suport: best });
    });
    return { cercuri: rez, acc: acc, aw: aw, ah: ah, muchii: C, ms: now() - t0 };
  }

  /* ------------------------------------------------------------------ transformata Hough – linii (ρ, θ) și segmente */
  function houghLinii(img, o) {
    var t0 = now(), g = gauss5(img), C = canny(g, o.lo || 40, o.hi || 110), nT = 180, dmax = Math.ceil(Math.hypot(W, H)), nR = 2 * dmax + 1, acc = new Float32Array(nT * nR), cs = [], sn = [], pts = [];
    for (var t = 0; t < nT; t++) { cs.push(Math.cos(t * RAD)); sn.push(Math.sin(t * RAD)); }
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (C.e[y * W + x]) { pts.push([x, y]); for (t = 0; t < nT; t++) acc[Math.round(x * cs[t] + y * sn[t]) + dmax + t * nR]++; }
    var varfuri = [];
    for (t = 0; t < nT; t++) for (var r = 2; r < nR - 2; r++) {
      var v = acc[t * nR + r]; if (v < o.prag) continue;
      var max = true;
      for (var dt = -3; dt <= 3 && max; dt++) for (var dr = -4; dr <= 4; dr++) { if (!dt && !dr) continue; var tt = t + dt, rr = r + dr; if (tt < 0) { tt += nT; rr = nR - 1 - rr; } if (tt >= nT) { tt -= nT; rr = nR - 1 - rr; } if (rr < 0 || rr >= nR) continue; var w2 = acc[tt * nR + rr]; if (w2 > v || (w2 === v && (dt < 0 || (dt === 0 && dr < 0)))) { max = false; break; } }
      if (max) varfuri.push({ theta: t, rho: r - dmax, voturi: v });
    }
    varfuri.sort(function (a, b) { return b.voturi - a.voturi; }); varfuri = varfuri.slice(0, 24);
    var segm = [];
    varfuri.forEach(function (p) {
      var c = cs[p.theta], s = sn[p.theta], pr = [];
      pts.forEach(function (q) { if (Math.abs(q[0] * c + q[1] * s - p.rho) <= 1.2) pr.push(-q[0] * s + q[1] * c); });
      pr.sort(function (a, b) { return a - b; });
      var st = 0;
      for (var i = 1; i <= pr.length; i++) if (i === pr.length || pr[i] - pr[i - 1] > o.maxGap) {
        var a0 = pr[st], a1 = pr[i - 1];
        if (a1 - a0 >= o.minLen) segm.push({ x1: p.rho * c - a0 * s, y1: p.rho * s + a0 * c, x2: p.rho * c - a1 * s, y2: p.rho * s + a1 * c, L: a1 - a0, theta: p.theta, rho: p.rho, voturi: p.voturi });
        st = i;
      }
    });
    segm.sort(function (a, b) { return b.L - a.L; });
    return { varfuri: varfuri, segmente: segm, acc: acc, nT: nT, nR: nR, dmax: dmax, muchii: C, ms: now() - t0 };
  }

  /* ------------------------------------------------------------------ potrivirea după model: corelația normalizată (TM_CCOEFF_NORMED) */
  function injumatateste(img, w, h) { var w2 = w >> 1, h2 = h >> 1, o = new Float32Array(w2 * h2); for (var y = 0; y < h2; y++) for (var x = 0; x < w2; x++) { var i = 2 * y * w + 2 * x; o[y * w2 + x] = (img[i] + img[i + 1] + img[i + w] + img[i + w + 1]) / 4; } return { img: o, w: w2, h: h2 }; }
  function integrale(img, w, h) {
    var S = new Float64Array((w + 1) * (h + 1)), Q = new Float64Array((w + 1) * (h + 1));
    for (var y = 0; y < h; y++) { var rs = 0, rq = 0; for (var x = 0; x < w; x++) { var v = img[y * w + x]; rs += v; rq += v * v; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + rs; Q[(y + 1) * (w + 1) + x + 1] = Q[y * (w + 1) + x + 1] + rq; } }
    return { S: S, Q: Q, w: w };
  }
  function sumaFer(I, A, x, y, tw, th) { var w1 = I.w + 1; return A[(y + th) * w1 + x + tw] - A[y * w1 + x + tw] - A[(y + th) * w1 + x] + A[y * w1 + x]; }
  function ncc(img, w, h, T, tw, th, I, x, y) {
    var n = tw * th, s = 0;
    for (var j = 0; j < th; j++) { var ri = (y + j) * w + x, rt = j * tw; for (var i = 0; i < tw; i++) s += T[rt + i] * img[ri + i]; }
    var sI = sumaFer(I, I.S, x, y, tw, th), qI = sumaFer(I, I.Q, x, y, tw, th), vI = qI - sI * sI / n;
    return vI > 1e-6 ? s / Math.sqrt(T.q * vI) : 0;
  }
  function centreaza(t, n) { var m = 0, i; for (i = 0; i < n; i++) m += t[i]; m /= n; var o = new Float32Array(n), q = 0; for (i = 0; i < n; i++) { o[i] = t[i] - m; q += o[i] * o[i]; } o.q = q; return o; }
  function potrivireSablon(img, tpl) {
    var t0 = now(), J = injumatateste(img, W, H), Tj = injumatateste(tpl.img, tpl.w, tpl.h), Tc = centreaza(Tj.img, Tj.w * Tj.h), I = integrale(J.img, J.w, J.h);
    var rw = J.w - Tj.w + 1, rh = J.h - Tj.h + 1, R = new Float32Array(rw * rh), best = -2, bx = 0, by = 0;
    for (var y = 0; y < rh; y++) for (var x = 0; x < rw; x++) { var v = ncc(J.img, J.w, J.h, Tc, Tj.w, Tj.h, I, x, y); R[y * rw + x] = v; if (v > best) { best = v; bx = x; by = y; } }
    // rafinarea la rezoluția completă, în jurul maximului
    var Tf = centreaza(tpl.img, tpl.w * tpl.h), If = integrale(img, W, H), fb = -2, fx = 0, fy = 0;
    for (var yy = Math.max(0, 2 * by - 3); yy <= Math.min(H - tpl.h, 2 * by + 3); yy++) for (var xx = Math.max(0, 2 * bx - 3); xx <= Math.min(W - tpl.w, 2 * bx + 3); xx++) { var f = ncc(img, W, H, Tf, tpl.w, tpl.h, If, xx, yy); if (f > fb) { fb = f; fx = xx; fy = yy; } }
    return { R: R, rw: rw, rh: rh, rmax: fb, x: fx, y: fy, cx: fx + tpl.w / 2, cy: fy + tpl.h / 2, ms: now() - t0 };
  }

  /* ------------------------------------------------------------------ ORB: FAST-9 + Harris + orientare (centroid de intensitate) + rBRIEF 256 biți */
  var CERC = [[0, -3], [1, -3], [2, -2], [3, -1], [3, 0], [3, 1], [2, 2], [1, 3], [0, 3], [-1, 3], [-2, 2], [-3, 1], [-3, 0], [-3, -1], [-2, -2], [-1, -3]];
  var MODEL_BRIEF = (function () { var r = mulb(31337), p = [], cl = function (v) { return Math.max(-13, Math.min(13, Math.round(v))); }; while (p.length < 256) { var a = cl(gauss(r) * 31 / 5), b = cl(gauss(r) * 31 / 5), c = cl(gauss(r) * 31 / 5), d = cl(gauss(r) * 31 / 5); if (a !== c || b !== d) p.push([a, b, c, d]); } return p; })();
  function orb(img, w, h, o) {
    o = o || {}; var prag = o.prag || 20, N = o.N || 300, B = 18, sm = gauss5(img, w, h), i, x, y;
    var off = CERC.map(function (c) { return c[1] * w + c[0]; }), kps = [], scor = new Float32Array(w * h);
    for (y = B; y < h - B; y++) for (x = B; x < w - B; x++) {
      i = y * w + x; var p = img[i], hi = p + prag, lo = p - prag;
      var a0 = img[i + off[0]], a8 = img[i + off[8]], a4 = img[i + off[4]], a12 = img[i + off[12]];
      if (!((a0 > hi || a0 < lo) || (a8 > hi || a8 < lo))) continue;
      var nb = (a0 > hi) + (a4 > hi) + (a8 > hi) + (a12 > hi), nd = (a0 < lo) + (a4 < lo) + (a8 < lo) + (a12 < lo);
      if (nb < 2 && nd < 2) continue;
      var ok = false;
      for (var sens = 0; sens < 2 && !ok; sens++) { var run = 0; for (var k = 0; k < 25; k++) { var v = img[i + off[k % 16]]; if (sens ? v < lo : v > hi) { if (++run >= 9) { ok = true; break; } } else run = 0; } }
      if (!ok) continue;
      // răspunsul Harris pe o fereastră 7 × 7
      var sxx = 0, syy = 0, sxy = 0;
      for (var dy = -3; dy <= 3; dy++) for (var dx = -3; dx <= 3; dx++) { var j = i + dy * w + dx, gx = (sm[j + 1] - sm[j - 1]) / 2, gy = (sm[j + w] - sm[j - w]) / 2; sxx += gx * gx; syy += gy * gy; sxy += gx * gy; }
      scor[i] = sxx * syy - sxy * sxy - 0.04 * (sxx + syy) * (sxx + syy);
      if (scor[i] > 0) kps.push(i);
    }
    kps = kps.filter(function (i) { for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) { if (!dx && !dy) continue; var s = scor[i + dy * w + dx]; if (s > scor[i] || (s === scor[i] && dy * w + dx < 0)) return false; } return true; });
    kps.sort(function (a, b) { return scor[b] - scor[a]; }); kps = kps.slice(0, N);
    return kps.map(function (i) {
      var x0 = i % w, y0 = (i / w) | 0, m01 = 0, m10 = 0;
      for (var dy = -15; dy <= 15; dy++) for (var dx = -15; dx <= 15; dx++) if (dx * dx + dy * dy <= 225) { var v = sm[(y0 + dy) * w + x0 + dx]; m10 += dx * v; m01 += dy * v; }
      var ang = Math.atan2(m01, m10), c = Math.cos(ang), s = Math.sin(ang), d = new Uint32Array(8);
      for (var k = 0; k < 256; k++) {
        var q = MODEL_BRIEF[k], ax = Math.round(q[0] * c - q[1] * s), ay = Math.round(q[0] * s + q[1] * c), bx = Math.round(q[2] * c - q[3] * s), by = Math.round(q[2] * s + q[3] * c);
        if (sm[(y0 + ay) * w + x0 + ax] < sm[(y0 + by) * w + x0 + bx]) d[k >> 5] |= (1 << (k & 31));
      }
      return { x: x0, y: y0, unghi: ang / RAD, scor: scor[i], d: d };
    });
  }
  function popcnt(v) { v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; }
  function hamming(a, b) { var s = 0; for (var k = 0; k < 8; k++) s += popcnt(a[k] ^ b[k]); return s; }
  /** BFMatcher(NORM_HAMMING, crossCheck = true) */
  function potrivesteDescriptori(A, B, dmax) {
    var bestAB = A.map(function (a) { var bi = -1, bd = 999; B.forEach(function (b, j) { var d = hamming(a.d, b.d); if (d < bd) { bd = d; bi = j; } }); return [bi, bd]; });
    var bestBA = B.map(function (b) { var ai = -1, ad = 999; A.forEach(function (a, j) { var d = hamming(a.d, b.d); if (d < ad) { ad = d; ai = j; } }); return ai; });
    var m = []; bestAB.forEach(function (p, i) { if (p[0] >= 0 && bestBA[p[0]] === i && p[1] <= (dmax || 64)) m.push({ a: i, b: p[0], d: p[1] }); });
    return m.sort(function (p, q) { return p.d - q.d; });
  }
  /** transformarea de similaritate (rotație, scară, translație) estimată prin RANSAC + celor mai mici pătrate */
  function similaritate(P, Q) {
    var n = P.length, mx = 0, my = 0, nx = 0, ny = 0, i; for (i = 0; i < n; i++) { mx += P[i][0]; my += P[i][1]; nx += Q[i][0]; ny += Q[i][1]; } mx /= n; my /= n; nx /= n; ny /= n;
    var a = 0, b = 0, s2 = 0; for (i = 0; i < n; i++) { var px = P[i][0] - mx, py = P[i][1] - my, qx = Q[i][0] - nx, qy = Q[i][1] - ny; a += px * qx + py * qy; b += px * qy - py * qx; s2 += px * px + py * py; }
    if (s2 < 1e-9) return null; var A = a / s2, B = b / s2; return { a: A, b: B, tx: nx - (A * mx - B * my), ty: ny - (B * mx + A * my) };
  }
  function aplica(T, p) { return [T.a * p[0] - T.b * p[1] + T.tx, T.b * p[0] + T.a * p[1] + T.ty]; }
  function ransac(P, Q, tol, it) {
    var r = mulb(2718), best = null, bestIn = [];
    if (P.length < 2) return null;
    for (var k = 0; k < (it || 400); k++) {
      var i = Math.floor(r() * P.length), j = Math.floor(r() * P.length); if (i === j) continue;
      var T = similaritate([P[i], P[j]], [Q[i], Q[j]]); if (!T) continue; var sc = Math.hypot(T.a, T.b); if (sc < 0.8 || sc > 1.25) continue;
      var inl = []; for (var m = 0; m < P.length; m++) { var z = aplica(T, P[m]); if (Math.hypot(z[0] - Q[m][0], z[1] - Q[m][1]) <= tol) inl.push(m); }
      if (inl.length > bestIn.length) { bestIn = inl; best = T; }
    }
    if (!best || bestIn.length < 3) return null;
    var T2 = similaritate(bestIn.map(function (m) { return P[m]; }), bestIn.map(function (m) { return Q[m]; })) || best;
    return { T: T2, inliere: bestIn };
  }
  function localizareORB(img, tplO, o) {
    var t0 = now(), A = orb(tplO.img, tplO.w, tplO.h, { prag: o.prag, N: 200 }), B = orb(img, W, H, { prag: o.prag, N: o.N || 400 });
    var m = potrivesteDescriptori(A, B, o.dmax || 64), P = m.map(function (q) { return [A[q.a].x - tplO.w / 2, A[q.a].y - tplO.h / 2]; }), Q = m.map(function (q) { return [B[q.b].x, B[q.b].y]; });
    var R = ransac(P, Q, 3, 500), rez = { kpA: A, kpB: B, potriviri: m, ms: 0, gasit: false };
    if (R) { var T = R.T, c = aplica(T, [0, 0]); rez.gasit = true; rez.T = T; rez.inliere = R.inliere; rez.cx = c[0]; rez.cy = c[1]; rez.unghi = Math.atan2(T.b, T.a) / RAD; rez.scara = Math.hypot(T.a, T.b); }
    rez.ms = now() - t0; return rez;
  }

  /* ------------------------------------------------------------------ segmentarea (Otsu), componente conexe, minAreaRect */
  function otsu(img) {
    var h = new Float64Array(256), n = img.length, i; for (i = 0; i < n; i++) h[Math.max(0, Math.min(255, Math.round(img[i])))]++;
    var sum = 0; for (i = 0; i < 256; i++) sum += i * h[i];
    var sB = 0, wB = 0, best = 0, T = 0; for (i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; var wF = n - wB; if (!wF) break; sB += i * h[i]; var mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best) { best = v; T = i; } }
    return T;
  }
  function componente(bin, conex) {
    var c4 = conex === 4;
    var et = new Int32Array(W * H), comp = [], n = 0;
    for (var i = 0; i < W * H; i++) {
      if (!bin[i] || et[i]) continue; n++; var st = [i], px = []; et[i] = n; var x0 = W, x1 = 0, y0 = H, y1 = 0;
      while (st.length) { var p = st.pop(), x = p % W, y = (p / W) | 0; px.push(p); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { if (c4 && dx && dy) continue; var xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; var q = yy * W + xx; if (bin[q] && !et[q]) { et[q] = n; st.push(q); } } }
      comp.push({ id: n, px: px, arie: px.length, x0: x0, x1: x1, y0: y0, y1: y1 });
    }
    return { et: et, comp: comp };
  }
  function infasuratoare(pts) {
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cr = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  /** dreptunghiul de arie minimă (metoda calipers rotitori); unghiul în convenția OpenCV ≥ 4.5: (0°, 90°] */
  function dreptunghiMinim(hull) {
    var best = null;
    for (var i = 0; i < hull.length; i++) {
      var p = hull[i], q = hull[(i + 1) % hull.length], ex = q[0] - p[0], ey = q[1] - p[1], L = Math.hypot(ex, ey); if (L < 1e-9) continue; ex /= L; ey /= L;
      var a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      hull.forEach(function (z) { var a = z[0] * ex + z[1] * ey, b = -z[0] * ey + z[1] * ex; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; });
      var A = (a1 - a0) * (b1 - b0);
      if (!best || A < best.A) { var am = (a0 + a1) / 2, bm = (b0 + b1) / 2; best = { A: A, w: a1 - a0, h: b1 - b0, cx: am * ex - bm * ey, cy: am * ey + bm * ex, unghi: Math.atan2(ey, ex) / RAD }; }
    }
    var u = best.unghi, w = best.w, h = best.h, t;
    while (u <= 0) { u += 90; t = w; w = h; h = t; }
    while (u > 90) { u -= 90; t = w; w = h; h = t; }
    return { cx: best.cx, cy: best.cy, w: w, h: h, unghi: u };
  }
  function colturiDreptunghi(r) {
    var c = Math.cos(r.unghi * RAD), s = Math.sin(r.unghi * RAD), w2 = r.w / 2, h2 = r.h / 2;
    return [[-w2, -h2], [w2, -h2], [w2, h2], [-w2, h2]].map(function (p) { return [r.cx + p[0] * c - p[1] * s, r.cy + p[0] * s + p[1] * c]; });
  }
  function localizarePlaca(img, inversat) {
    var t0 = now(), g = gauss5(img), T = otsu(g), bin = new Uint8Array(W * H), i; for (i = 0; i < W * H; i++) bin[i] = (inversat ? g[i] < T : g[i] > T) ? 1 : 0;
    var C = componente(bin), cand = C.comp.filter(function (c) { return c.x0 > 0 && c.x1 < W - 1 && c.y0 > 0 && c.y1 < H - 1 && c.arie > 300; });
    cand.sort(function (a, b) { return b.arie - a.arie; });
    if (!cand.length) return null;
    var P = cand[0], set = new Uint8Array(W * H); P.px.forEach(function (p) { set[p] = 1; });
    var contur = P.px.filter(function (p) { var x = p % W, y = (p / W) | 0; return !set[p - 1] || !set[p + 1] || !set[p - W] || !set[p + W] || x === 0 || y === 0; }).map(function (p) { return [p % W, (p / W) | 0]; });
    var hull = infasuratoare(contur), r = dreptunghiMinim(hull);
    return { prag: T, bin: bin, comp: C.comp, placa: P, hull: hull, rect: r, colturi: colturiDreptunghi(r), ms: now() - t0, nrObiecte: cand.length };
  }
  /** conturul exterior (urmărire Moore, 8-conex) al unei componente – ca findContours(RETR_EXTERNAL, CHAIN_APPROX_NONE) */
  function contur(et, id, start) {
    var dx = [1, 1, 0, -1, -1, -1, 0, 1], dy = [0, 1, 1, 1, 0, -1, -1, -1], in_ = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H && et[y * W + x] === id; };
    var x0 = start % W, y0 = (start / W) | 0, pts = [[x0, y0]], x = x0, y = y0, d = 7, pas = 0;
    do {
      var gasit = false;
      for (var k = 0; k < 8; k++) { var dd = (d + 6 + k) % 8, nx = x + dx[dd], ny = y + dy[dd]; if (in_(nx, ny)) { x = nx; y = ny; d = dd; gasit = true; break; } }
      if (!gasit) break; if (x === x0 && y === y0) break; pts.push([x, y]);
    } while (++pas < 20000);
    return pts;
  }
  /** proprietățile unei componente: aria (pixeli), perimetrul și aria conturului, circularitatea, centrul, orientarea, alungirea */
  function proprietati(et, c) {
    var m00 = c.arie, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    c.px.forEach(function (p) { var x = p % W, y = (p / W) | 0; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; });
    var cx = sx / m00, cy = sy / m00, mu20 = sxx / m00 - cx * cx, mu02 = syy / m00 - cy * cy, mu11 = sxy / m00 - cx * cy;
    var start = c.px.reduce(function (a, b) { return b < a ? b : a; }), pts = contur(et, c.id, start), P = 0, Ac = 0;
    for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; P += Math.hypot(b[0] - a[0], b[1] - a[1]); Ac += a[0] * b[1] - b[0] * a[1]; }
    Ac = Math.abs(Ac) / 2; var dl = Math.sqrt(Math.pow(mu20 - mu02, 2) + 4 * mu11 * mu11), l1 = (mu20 + mu02 + dl) / 2, l2 = (mu20 + mu02 - dl) / 2;
    var hull = infasuratoare(pts);
    return { id: c.id, A: m00, P: P, Ac: Ac, C: P > 0 ? 4 * Math.PI * Ac / (P * P) : 0, cx: cx, cy: cy, theta: 0.5 * Math.atan2(2 * mu11, mu20 - mu02) / RAD, E: l2 > 1e-9 ? Math.sqrt(l1 / l2) : 99, contur: pts, rect: pts.length > 2 ? dreptunghiMinim(hull) : null, bbox: [c.x0, c.y0, c.x1, c.y1] };
  }
  /** unghiul laturii lungi [0°, 180°) din rezultatul minAreaRect (oricare convenție OpenCV) */
  function unghiLaturaLunga(w, h, u) { var t = w >= h ? u : u + 90; t = ((t % 180) + 180) % 180; return t; }

  /** decupează o regiune dreptunghiulară (șablonul ales de utilizator) */
  function decupeaza(img, x, y, w, h) { var t = new Float32Array(w * h); for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) t[j * w + i] = img[(y + j) * W + x + i]; return { img: t, w: w, h: h }; }
  /** cadrul unei camere / al unei fotografii → niveluri de gri 512 × 384 (decupare centrată la raportul 4:3) */
  function dinSursa(ctx) { var d = ctx.getImageData(0, 0, W, H).data, o = new Float32Array(W * H); for (var i = 0; i < W * H; i++) o[i] = Math.round(0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]); return o; }
  function now() { return (typeof performance !== "undefined" ? performance.now() : Date.now()); }

  return {
    W: W, H: H, RAD: RAD, mulb: mulb, PLACA: PLACA, SAIBA_MARE: SAIBA_MARE, SAIBA_MICA: SAIBA_MICA, PIULITA: PIULITA,
    scena: scena, randeaza: randeaza, sablon: sablon, median5: median5, gauss5: gauss5, canny: canny,
    houghCercuri: houghCercuri, houghLinii: houghLinii, potrivireSablon: potrivireSablon, orb: orb, localizareORB: localizareORB,
    otsu: otsu, localizarePlaca: localizarePlaca, unghiLaturaLunga: unghiLaturaLunga, decupeaza: decupeaza, componente: componente, contur: contur, proprietati: proprietati, razaPiesa: razaPiesa, setDMC: function (v) { CU_DMC = !!v; }, dinSursa: dinSursa, colturiDreptunghi: colturiDreptunghi, aplica: aplica
  };
})();
if (typeof module !== "undefined") module.exports = VIZ;
