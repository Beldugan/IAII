/* API – Lucrarea 10. Calibrarea camerei (tabla de șah), corecția distorsiunii și măsurarea dimensională din imagini;
   estimarea incertitudinii de măsurare.
   Simulator: camera standului (1920 × 1200, binning 2 × 2 → 960 × 600 px) cu obiectivele de 8 și 16 mm, tabla 12 × 9 pătrate
   de 10,00 mm, piese etalon pe fundal luminos (backlight), șubler digital. Calibrarea (omografii, soluția Zhang,
   Levenberg–Marquardt) și măsurarea subpixel rulează în browser. */
"use strict";
const M = MODELE["api-l10"];
const W = M.W, H = M.H;

/* ------------------------------------------------------------------ starea simulatorului */
const sim = { f: 16, vederi: { 8: [], 16: [] }, calib: { 8: null, 16: null }, idx: { 8: 0, 16: 0 }, vedere: "img", img: null, ultim: null, scara: null, masura: null, necor: false, harta: {} };
const P = () => Cadru.P;

/* ------------------------------------------------------------------ randarea imaginilor */
/** razele camerei: pentru fiecare pixel, coordonatele normalizate ideale (inversarea distorsiunii reale a obiectivului) */
function raze(f) {
  const cheie = P().seed + "|" + f; if (sim.harta.cheie === cheie) return sim.harta;
  const K = P().cam[f], X = new Float32Array(W * H), Y = new Float32Array(W * H);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const n = M.nedistorsioneaza(K, u + 0.5, v + 0.5); X[v * W + u] = n[0]; Y[v * W + u] = n[1]; }
  sim.harta = { cheie, X, Y }; return sim.harta;
}
const sat = x => x < -1 ? -1 : x > 1 ? 1 : x;
function zgomot(img, seed) { const r = M.mulb(seed >>> 0), s = P().zgomot; for (let i = 0; i < img.length; i++) img[i] = Math.max(0, Math.min(255, Math.round(img[i] + s * M.gauss(r)))); return img; }
/** imaginea tablei de șah în poziția dată (antialiasing analitic din amprenta pixelului pe tablă) */
function imagineTabla(f, poz) {
  const { X, Y } = raze(f), K = P().cam[f], R = poz.R, t = poz.t, img = new Float32Array(W * H), L = M.LAT;
  const n = [R[2], R[5], R[8]], nt = n[0] * t[0] + n[1] * t[1] + n[2] * t[2];
  for (let i = 0; i < W * H; i++) {
    const dx = X[i], dy = Y[i], s = nt / (n[0] * dx + n[1] * dy + n[2]);
    const px = s * dx - t[0], py = s * dy - t[1], pz = s - t[2];
    const bx = R[0] * px + R[3] * py + R[6] * pz, by = R[1] * px + R[4] * py + R[7] * pz, w = s / K.fx * 1.15;
    const u = i % W, v = (i / W) | 0, fund = 92 + 0.05 * (u - W / 2) - 0.03 * (v - H / 2);
    if (bx < -20 || bx > 120 || by < -20 || by > 90) { img[i] = fund; continue; }
    if (bx < -L || bx > 11 * L || by < -L || by > 8 * L) { img[i] = 214; continue; }
    const tx = sat(Math.sin(Math.PI * bx / L) / (Math.PI * w / L)), ty = sat(Math.sin(Math.PI * by / L) / (Math.PI * w / L));
    img[i] = 125 - 90 * tx * ty;
  }
  return zgomot(img, P().seed * 13 + poz.idx * 101 + f);
}
/** piesele etalon pe fundalul luminos, în planul de lucru (tabla frontală la aceeași distanță dă scara) */
function imaginePiese(f) {
  const { X, Y } = raze(f), K = P().cam[f], z = M.OBIECTIVE[f].WDm, img = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const x = X[i] * z, y = Y[i] * z, w = z / K.fx; let c = 0;
    M.PIESE.forEach(p => {
      const a = x - p.x, b = y - p.y; let d;
      if (p.tip === "saiba") { const r = Math.hypot(a, b); d = Math.min(p.D / 2 - r, r - p.d / 2); } else d = Math.min(p.L / 2 - Math.abs(a), p.l / 2 - Math.abs(b));
      c = Math.max(c, Math.max(0, Math.min(1, 0.5 + d / w)));
    });
    img[i] = 222 - 190 * c;
  }
  return zgomot(img, P().seed * 17 + f);
}
/** corecția distorsiunii (cv2.undistort): pentru fiecare pixel ideal se caută pixelul distorsionat (interpolare biliniară) */
function corecteaza(img, K) {
  const o = new Float32Array(W * H);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const x = (u + 0.5 - K.cx) / K.fx, y = (v + 0.5 - K.cy) / K.fy, r2 = x * x + y * y, d = 1 + K.k1 * r2 + K.k2 * r2 * r2;
    const us = K.fx * x * d + K.cx - 0.5, vs = K.fy * y * d + K.cy - 0.5, u0 = Math.floor(us), v0 = Math.floor(vs), a = us - u0, b = vs - v0;
    if (u0 < 0 || v0 < 0 || u0 >= W - 1 || v0 >= H - 1) { o[v * W + u] = 0; continue; }
    const i = v0 * W + u0; o[v * W + u] = (1 - a) * (1 - b) * img[i] + a * (1 - b) * img[i + 1] + (1 - a) * b * img[i + W] + a * b * img[i + W + 1];
  }
  return o;
}

/* ------------------------------------------------------------------ măsurarea subpixel (muchiile la 50 % din salt) */
function treceri(img, fix, start, stop, oriz) {
  const val = k => oriz ? img[fix * W + k] : img[k * W + fix], prag = 127, t = [];
  for (let k = Math.max(1, Math.floor(start)); k < Math.min(oriz ? W - 2 : H - 2, Math.ceil(stop)); k++) { const a = val(k), b = val(k + 1); if ((a - prag) * (b - prag) < 0) t.push(k + 0.5 + (prag - a) / (b - a)); }
  return t;
}
function masoara(img, f, K) {
  const z = M.OBIECTIVE[f].WDm, Kr = P().cam[f];
  return M.PIESE.map(p => {
    // poziția aproximativă a piesei în imagine (centrul nominal); muchiile se caută în jurul ei
    const xn = p.x / z, yn = p.y / z, r2 = xn * xn + yn * yn, d = K ? 1 : 1 + Kr.k1 * r2 + Kr.k2 * r2 * r2, Kp = K || Kr;
    let cu = Kp.fx * xn * d + Kp.cx, cv = Kp.fy * yn * d + Kp.cy;
    const ext = (p.tip === "saiba" ? p.D : p.L) / z * Kp.fx * 0.75 + 12;
    if (p.tip === "saiba") {
      for (let it = 0; it < 2; it++) { const h = treceri(img, Math.round(cv), cu - ext, cu + ext, true); if (h.length >= 2) cu = (h[0] + h[h.length - 1]) / 2; const v = treceri(img, Math.round(cu), cv - ext, cv + ext, false); if (v.length >= 2) cv = (v[0] + v[v.length - 1]) / 2; }
      const h = treceri(img, Math.round(cv), cu - ext, cu + ext, true), v = treceri(img, Math.round(cu), cv - ext, cv + ext, false);
      const dh = h.length >= 2 ? h[h.length - 1] - h[0] : NaN, dv = v.length >= 2 ? v[v.length - 1] - v[0] : NaN;
      return { id: p.id, nume: p.nume, npx: (dh + dv) / 2, cu, cv, h, v, linii: [[h[0], cv, h[h.length - 1], cv], [cu, v[0], cu, v[v.length - 1]]] };
    }
    const h = treceri(img, Math.round(cv), cu - ext, cu + ext, true), v = treceri(img, Math.round(cu), cv - ext * 0.5, cv + ext * 0.5, false);
    return { id: p.id, nume: p.nume, nL: h[h.length - 1] - h[0], nl: v[v.length - 1] - v[0], cu, cv, linii: [[h[0], cv, h[h.length - 1], cv], [cu, v[0], cu, v[v.length - 1]]] };
  });
}

/* ------------------------------------------------------------------ acțiunile simulatorului */
function achizitioneaza() {
  const f = sim.f, L = sim.vederi[f];
  if (L.length >= 25) return mesaj("Ajung 15–20 de imagini; ștergeți una ca să adăugați alta.");
  let poz = null; while (!poz && sim.idx[f] < 400) poz = M.pozitie(P(), f, sim.idx[f]++, false);
  if (!poz) return mesaj("Nu s-a putut așeza tabla în câmpul vizual.");
  const pts = M.colturi(P(), f, poz); L.push({ poz, img: pts });
  sim.img = imagineTabla(f, poz); sim.curent = { tip: "tabla", pts }; sim.calib[f] = null; sim.vedere = "img"; sim.ultim = null;
  mesaj(`Imaginea ${L.length}: tabla găsită – ${M.NX} × ${M.NY} = ${M.NX * M.NY} colțuri localizate subpixel.${L.length < 3 ? " Calibrarea cere cel puțin 3 imagini (recomandat 15–20)." : ""}`);
  sincron(); deseneaza();
}
function calibreaza() {
  const f = sim.f, L = sim.vederi[f];
  if (L.length < 3) return mesaj("Achiziționați cel puțin 3 imagini ale tablei în poziții diferite (recomandat 15–20).");
  const t0 = performance.now(), c = M.calibreaza(L.map(v => ({ img: v.img })));
  if (!c) return mesaj("Calibrarea nu a convers: adăugați imagini cu tabla înclinată diferit.");
  c.ms = performance.now() - t0; sim.calib[f] = c; sim.ultim = "calib";
  mesaj(`Calibrare (${L.length} imagini): eroarea de reproiecție ${fmt(c.err, 3)} px · ${fmt(c.ms, 0)} ms. Înregistrați rezultatul în Tabelul 10.1.`);
  sincron(); deseneaza();
}
function determinaScara() {
  const f = sim.f, c = sim.calib[f], poz = M.pozitie(P(), f, 9999, true), pts = M.colturi(P(), f, poz);
  sim.img = imagineTabla(f, poz); sim.curent = { tip: "tabla", pts, frontal: true };
  const s = M.scara(pts, c ? c.K : null); sim.scara = Object.assign({ f, corectat: !!c }, s); sim.ultim = "scara"; sim.vedere = c ? "cor" : "img";
  mesaj(c ? `Scara în planul pieselor: distanța medie dintre colțuri ${fmt(s.dpx, 3)} px → p_ob = ${fmt(s.pob, 5)} mm/px (după corecția distorsiunii).` : `Fără calibrare: distanța medie ${fmt(s.dpx, 3)} px → p_ob = ${fmt(s.pob, 5)} mm/px, afectată de distorsiune. Calibrați întâi obiectivul.`);
  sincron(); deseneaza();
}
function masoaraPiese() {
  const f = sim.f, c = sim.calib[f];
  if (!c && !sim.necor) return mesaj("Calibrați întâi obiectivul sau bifați „fără corecția distorsiunii”.");
  const raw = imaginePiese(f), img = sim.necor ? raw : corecteaza(raw, c.K);
  sim.img = img; sim.curent = { tip: "piese" }; sim.vedere = "img";
  sim.masura = { f, necor: sim.necor, rez: masoara(img, f, sim.necor ? null : c.K) }; sim.ultim = "masura";
  mesaj(`Piesele etalon (${f} mm, ${sim.necor ? "imagine necorectată" : "imagine corectată"}): ${sim.masura.rez.map(r => r.npx ? `${r.nume} ${fmt(r.npx, 2)} px` : `${r.nume} ${fmt(r.nL, 2)} × ${fmt(r.nl, 2)} px`).join(" · ")}.`);
  sincron(); deseneaza();
}
function citesteSubler() { sim.ultim = "subler"; mesaj("Șublerul digital (rezoluție 0,01 mm): valorile se trec în coloana „d șubler” la înregistrare."); sincron(); }
function mesaj(t) { const m = $("#msg-inreg"); if (m) m.textContent = t; }

/* ------------------------------------------------------------------ înregistrarea în tabele */
function subler(D) { return (D + P().eroareSubler).toFixed(2); }
function inregistreaza(ev, C) {
  if (!$("#ck-tabla").checked || !$("#ck-ob").checked) return mesaj("Bifați întâi pregătirea standului (NSSM).");
  const cel = [], f = sim.f, log = { act: sim.ultim, f };
  if (sim.ultim === "calib") {
    const c = sim.calib[f], K = c.K; [["fx", K.fx, 1], ["fy", K.fy, 1], ["cx", K.cx, 1], ["cy", K.cy, 1], ["k1", K.k1, 4], ["k2", K.k2, 4], ["err", c.err, 3], ["N", c.N, 0]].forEach(([k, v, d]) => cel.push({ t: "t1", r: String(f), c: k, v: v.toFixed(d) }));
    log.K = [K.fx, K.fy, K.cx, K.cy, K.k1, K.k2].map(v => +v.toFixed(5)); log.err = +c.err.toFixed(4);
  } else if (sim.ultim === "scara") {
    if (!sim.scara.corectat) return mesaj("Scara se înregistrează după calibrarea obiectivului (colțuri corectate).");
    cel.push({ t: "t3", r: String(f), c: "dpx", v: sim.scara.dpx.toFixed(3) }); log.dpx = +sim.scara.dpx.toFixed(4);
  } else if (sim.ultim === "masura") {
    const m = sim.masura, g = id => m.rez.find(r => r.id === id);
    if (f === 16 && !m.necor) { cel.push({ t: "t2", r: "s1", c: "npx", v: g("s1").npx.toFixed(2) }, { t: "t2", r: "s2", c: "npx", v: g("s2").npx.toFixed(2) }, { t: "t2", r: "pL", c: "npx", v: g("pl").nL.toFixed(2) }, { t: "t2", r: "pw", c: "npx", v: g("pl").nl.toFixed(2) }); }
    else if (f === 8) cel.push({ t: "t2", r: m.necor ? "n8" : "c8", c: "npx", v: g("s2").npx.toFixed(2) });
    else return mesaj("Cu obiectivul de 16 mm se înregistrează măsurarea pe imaginea corectată; imaginea necorectată se compară la obiectivul de 8 mm.");
    log.rez = m.rez.map(r => [r.id, +(r.npx || r.nL).toFixed(3)]);
  } else if (sim.ultim === "subler") {
    const D = id => M.PIESE.find(p => p.id === id);
    [["s1", D("s1").D], ["s2", D("s2").D], ["pL", D("pl").L], ["pw", D("pl").l], ["c8", D("s2").D], ["n8", D("s2").D]].forEach(([r, v]) => cel.push({ t: "t2", r, c: "ds", v: subler(v) }));
  } else return mesaj("Nu există un rezultat nou de înregistrat: calibrați, determinați scara, măsurați piesele sau citiți șublerul.");
  if (C.inregistreaza(ev, { log, celule: cel })) { mesaj(`Înregistrat în tabel (${cel.length} valori).`); sim.ultim = null; indiciu(); }
}

/* ------------------------------------------------------------------ desenare */
const CUL = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#30b0ff", "#5856d6", "#af52de"];
function deseneaza() {
  const cv = $("#cv-scena"), f = sim.f, c = sim.calib[f];
  if (!sim.img) { cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, W, H); text(g, "Achiziționați o imagine a tablei de calibrare", 16, 28, "#ffd23f"); return; }
  if (sim.vedere === "acoperire") {
    const g = laCanvas(cv, new Float32Array(W * H).fill(24), W, H);
    sim.vederi[f].forEach((v, i) => { g.fillStyle = CUL[i % CUL.length]; v.img.forEach(p => { g.beginPath(); g.arc(p[0], p[1], 2.4, 0, 7); g.fill(); }); });
    text(g, `Acoperirea câmpului vizual: ${sim.vederi[f].length} imagini, ${sim.vederi[f].length * M.NX * M.NY} colțuri`, 10, H - 10); return;
  }
  if (sim.vedere === "rez") {
    const g = laCanvas(cv, new Float32Array(W * H).fill(24), W, H);
    if (!c) { text(g, "Calibrați întâi obiectivul", 10, 24, "#ffd23f"); return; }
    const k = 60; g.lineWidth = 1.2; c.reziduuri.forEach(r => { const e = Math.hypot(r[2], r[3]); g.strokeStyle = e > 3 * c.err ? "#ff5a5a" : "#5ad1ff"; g.beginPath(); g.moveTo(r[0], r[1]); g.lineTo(r[0] + k * r[2], r[1] + k * r[3]); g.stroke(); });
    text(g, `Reziduurile reproiecției, mărite de ${k} ori · RMS = ${fmt(c.err, 3)} px`, 10, H - 10); return;
  }
  const img = sim.vedere === "cor" && c ? corecteaza(sim.img, c.K) : sim.img, g = laCanvas(cv, img, W, H);
  if (sim.curent && sim.curent.tip === "tabla") {
    const pts = sim.vedere === "cor" && c ? sim.curent.pts.map(p => { const n = M.nedistorsioneaza(c.K, p[0], p[1]); return [c.K.fx * n[0] + c.K.cx, c.K.fy * n[1] + c.K.cy]; }) : sim.curent.pts;
    for (let j = 0; j < M.NY; j++) { g.strokeStyle = CUL[j % CUL.length]; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < M.NX; i++) { const p = pts[j * M.NX + i]; i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.stroke(); for (let i = 0; i < M.NX; i++) { const p = pts[j * M.NX + i]; g.beginPath(); g.arc(p[0], p[1], 3.2, 0, 7); g.stroke(); } }
    if (sim.vedere === "cor" || sim.curent.frontal) { g.setLineDash([6, 5]); g.strokeStyle = "#fff"; g.lineWidth = 1; [[0, M.NX - 1], [(M.NY - 1) * M.NX, M.NY * M.NX - 1], [0, (M.NY - 1) * M.NX], [M.NX - 1, M.NY * M.NX - 1]].forEach(([a, b]) => { g.beginPath(); g.moveTo(pts[a][0], pts[a][1]); g.lineTo(pts[b][0], pts[b][1]); g.stroke(); }); g.setLineDash([]); }
    text(g, sim.vedere === "cor" ? "Imaginea corectată (cv2.undistort): marginile tablei devin drepte – comparați cu liniile punctate" : `findChessboardCorners + cornerSubPix · obiectivul de ${f} mm`, 10, H - 10);
  }
  if (sim.curent && sim.curent.tip === "piese" && sim.masura) {
    sim.masura.rez.forEach(r => { g.strokeStyle = "#e8590c"; g.lineWidth = 2; r.linii.forEach(l => { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }); text(g, r.npx ? `${r.nume}: ${fmt(r.npx, 2)} px` : `${r.nume}: ${fmt(r.nL, 2)} × ${fmt(r.nl, 2)} px`, r.cu - 50, r.cv - (r.npx || r.nl) / 2 - 12, "#ffd23f"); });
    text(g, `Muchiile subpixel la 50 % din saltul de nivel · ${sim.masura.necor ? "imagine NECORECTATĂ" : "imagine corectată"}`, 10, H - 10);
  }
}
function actualizeazaAfisaje() {
  const f = sim.f, c = sim.calib[f], A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "Imagini ale tablei", sim.vederi[f].length, `obiectivul de ${f} mm`);
  A(2, "Eroarea de reproiecție", c ? fmt(c.err, 3) : "—", "px (RMS)");
  A(3, "f<sub>x</sub> / f [mm]".replace(/<[^>]+>/g, ""), c ? `${fmt(c.K.fx, 0)} / ${fmt(c.K.fx * M.PS, 2)}` : "—", "px / mm");
  A(4, "k₁, k₂", c ? `${fmt(c.K.k1, 3)}; ${fmt(c.K.k2, 3)}` : "—", "distorsiunea radială");
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const f = sim.f, n = sim.vederi[f].length, c = sim.calib[f];
  let t;
  if (sim.ultim) t = "Înregistrați rezultatul în tabel.";
  else if (n < 15 && !c) t = `Achiziționați imagini ale tablei în poziții variate (${n}/15…20), apoi calibrați.`;
  else if (!c) t = "Calibrați obiectivul.";
  else if (sim.vedere === "img" && sim.curent && sim.curent.tip === "tabla" && !sim.curent.frontal) t = "Comparați imaginea corectată (vederea „corectată”) și reziduurile; apoi determinați scara.";
  else t = f === 16 ? "Scara → măsurarea pieselor → șublerul; apoi refaceți calibrarea cu obiectivul de 8 mm." : "La 8 mm măsurați șaiba 2 cu și fără corecția distorsiunii.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  $("#in-ob").value = String(sim.f); $$("input[name=vedere]").forEach(i => { i.checked = i.value === sim.vedere; i.disabled = (i.value === "cor" || i.value === "rez") && !sim.calib[sim.f]; });
  $("#btn-calib").disabled = sim.vederi[sim.f].length < 3; actualizeazaAfisaje(); indiciu();
  Cadru.stare(2, `Obiectivul de ${sim.f} mm · ${sim.vederi[sim.f].length} imagini${sim.calib[sim.f] ? " · calibrat" : ""}`, "");
}

/* ------------------------------------------------------------------ calculele din determinări */
function calculeazaL10(D) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t3: {} }, rele = { t2: {} };
  const um = num(D.date.um), urel = num(D.date.urel) / 100, PS = num(D.date.ps) / 1000;
  ["8", "16"].forEach(f => { const fx = v("t1", f, "fx"); cel.t1[f] = { fmm: Number.isFinite(fx) ? fmt(fx * PS, 2) : "" }; });
  const pob = {}; ["8", "16"].forEach(f => { const d = v("t3", f, "dpx"); pob[f] = d > 0 ? M.LAT / d : NaN; cel.t3[f] = { pob: Number.isFinite(pob[f]) ? fmt(pob[f], 5) : "", fov: Number.isFinite(pob[f]) ? `${fmt(W * pob[f], 0)} × ${fmt(H * pob[f], 0)}` : "" }; });
  const randuri = [["s1", "16"], ["s2", "16"], ["pL", "16"], ["pw", "16"], ["c8", "8"], ["n8", "8"]], dev = [];
  randuri.forEach(([r, f]) => {
    const n = v("t2", r, "npx"), ds = v("t2", r, "ds"), p = pob[f], d = n * p, I = Number.isFinite(d) ? M.incertitudine(d, p, um, urel) : null, ab = d - ds;
    cel.t2[r] = { d: Number.isFinite(d) ? fmt(d, 3) : "", ab: Number.isFinite(ab) ? fmt(ab, 3) : "", U: I ? fmt(I.U, 3) : "" };
    if (I && Number.isFinite(ab) && Math.abs(ab) > I.U) rele.t2[r] = { ab: true };
    if (I && Number.isFinite(ab)) dev.push([r, ab, I.U]);
  });
  const k = f => ({ fx: v("t1", f, "fx"), k1: v("t1", f, "k1"), k2: v("t1", f, "k2"), err: v("t1", f, "err") });
  const k8 = k("8"), k16 = k("16"), curba = K => { if (![K.fx, K.k1, K.k2].every(Number.isFinite)) return []; const pts = []; for (let r = 0; r <= 560; r += 20) { const rn = r / K.fx; pts.push([r, K.fx * rn * (K.k1 * rn * rn + K.k2 * rn ** 4)]); } return pts; };
  const cMin = Math.min(-10, ...curba(k8).map(p => p[1]), ...curba(k16).map(p => p[1])), pasY = cMin < -50 ? 20 : 10, yMin = Math.floor(cMin / pasY) * pasY;
  const s1 = dev.find(x => x[0] === "s1"), c8 = dev.find(x => x[0] === "c8"), n8 = dev.find(x => x[0] === "n8");
  const rez = [
    ["Eroarea de reproiecție 8 mm / 16 mm", `${Number.isFinite(k8.err) ? fmt(k8.err, 3) : "—"} / ${Number.isFinite(k16.err) ? fmt(k16.err, 3) : "—"} px`],
    ["Distorsiunea la marginea imaginii (r = 560 px), 8 mm / 16 mm", [k8, k16].map(K => { const c = curba(K); return c.length ? fmt(c[c.length - 1][1], 1) : "—"; }).join(" / ") + " px"],
    ["Scara p<sub>ob</sub> (16 mm)", Number.isFinite(pob["16"]) ? `${fmt(pob["16"], 5)} mm/px` : "—"],
    ["Șaiba 1: d ± U (k = 2)", s1 ? `<span style="color:var(--accent)">${cel.t2.s1.d} ± ${cel.t2.s1.U} mm</span>` : "—"],
    ["Șaiba 2 la 8 mm: abaterea corectată / necorectată", c8 || n8 ? `${c8 ? fmt(c8[1], 3) : "—"} / ${n8 ? fmt(n8[1], 3) : "—"} mm` : "—"]
  ];
  const verdicte = [];
  [["8", k8], ["16", k16]].forEach(([f, K]) => { if (Number.isFinite(K.err)) verdicte.push(K.err < 0.5 ? { tip: "ok", text: `Obiectivul de ${f} mm: eroarea de reproiecție ${fmt(K.err, 3)} px &lt; 0,5 px – calibrare acceptabilă.` } : { tip: "atentie", text: `Obiectivul de ${f} mm: eroarea de reproiecție ${fmt(K.err, 3)} px depășește 0,5 px.` }); });
  const in16 = dev.filter(x => ["s1", "s2", "pL", "pw"].includes(x[0]));
  if (in16.length) { const af = in16.filter(x => Math.abs(x[1]) > x[2]); verdicte.push(af.length ? { tip: "atentie", text: `${af.length} din ${in16.length} măsurători au abaterea față de șubler mai mare decât U: verificați scara și muchiile.` } : { tip: "ok", text: `Toate cele ${in16.length} măsurători (16 mm) sunt în acord cu șublerul în limita incertitudinii extinse U.` }); }
  if (c8 && n8) verdicte.push({ tip: "atentie", text: `La obiectivul de 8 mm, fără corecția distorsiunii, șaiba 2 (spre colțul imaginii) este măsurată cu ${fmt(n8[1], 3)} mm abatere, față de ${fmt(c8[1], 3)} mm după corecție.` });
  return {
    celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Distorsiunea radială Δr(r) = r·(k<sub>1</sub>r<sub>n</sub>² + k<sub>2</sub>r<sub>n</sub>⁴)",
    grafic: { xmin: 0, xmax: 560, xticks: [0, 100, 200, 300, 400, 500], ymin: yMin, ymax: 5, yticks: Array.from({ length: Math.round(-yMin / pasY) + 1 }, (_, i) => yMin + i * pasY), xlab: "r [px] (distanța față de centrul optic)", ylab: "Δr [px]", serii: [{ tip: "linie", pts: curba(k8), culoare: 1 }, { tip: "linie", pts: curba(k16), culoare: 0 }, { tip: "linie", pts: [[0, 0], [560, 0]], culoare: 2, punctat: true, gros: 1 }] },
    legenda: [["obiectivul de 8 mm", "var(--serie-1)"], ["obiectivul de 16 mm", "var(--serie-0)"]],
    principal: { eticheta: "err16", valoare: Number.isFinite(k16.err) ? +k16.err.toFixed(3) : null }
  };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; obiectivele se schimbă cu capacul montat pe cameră, iar capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li>
<li>Tabla de calibrare se manipulează de margini, fără a o îndoi sau zgâria.</li></ul></div>
<h2>10.1. Scopul lucrării</h2>
<p>Calibrarea camerei cu o tablă de șah (parametrii intrinseci și coeficienții de distorsiune), corecția distorsiunii, determinarea scării pixel–milimetru și măsurarea dimensiunilor pieselor din imagini, cu estimarea incertitudinii de măsurare. Lucrarea corespunde capitolului 7 al cursului (modelul camerei, distorsiunea obiectivului, calibrarea).</p>
<h2>10.2. Noțiuni teoretice</h2>
<p>Modelul camerei cu orificiu (pinhole) proiectează un punct al scenei (X, Y, Z) în pixelul (u, v) prin matricea parametrilor intrinseci K (distanța focală în pixeli f<sub>x</sub>, f<sub>y</sub> și centrul optic c<sub>x</sub>, c<sub>y</sub>) și poziția camerei [R | t]. Obiectivele reale adaugă distorsiunea radială („butoi” pentru k<sub>1</sub> &lt; 0, „pernă” pentru k<sub>1</sub> &gt; 0), descrisă de coeficienții k<sub>1</sub>, k<sub>2</sub>, aplicați coordonatelor normalizate x = X<sub>c</sub>/Z<sub>c</sub>, y = Y<sub>c</sub>/Z<sub>c</sub>, cu r² = x² + y²:</p>
${EC("s · [u, v, 1]<sup>T</sup> = K · [R | t] · [X, Y, Z, 1]<sup>T</sup>; &nbsp;&nbsp; K = [f<sub>x</sub> 0 c<sub>x</sub>; 0 f<sub>y</sub> c<sub>y</sub>; 0 0 1]", "10.1")}
${EC("x<sub>d</sub> = x · (1 + k<sub>1</sub> · r² + k<sub>2</sub> · r⁴)", "10.2")}
<p>Calibrarea folosește mai multe imagini ale unei table de șah cu pătrate de latură cunoscută, în poziții și înclinări diferite. Pentru fiecare imagine se detectează colțurile interioare cu precizie subpixel; tabla fiind plană (Z = 0), legătura dintre colțurile tablei și imaginile lor este o omografie H = λ·K·[r<sub>1</sub> r<sub>2</sub> t]. Din condițiile de ortonormalitate ale lui r<sub>1</sub> și r<sub>2</sub>, fiecare omografie dă două ecuații pentru parametrii intrinseci (metoda Zhang); soluția închisă se rafinează apoi, împreună cu distorsiunea și pozițiile tablei, prin minimizarea erorii de reproiecție (Levenberg–Marquardt). Funcția <code>cv2.calibrateCamera</code> face toate aceste etape și întoarce eroarea medie pătratică de reproiecție (distanța dintre colțurile detectate și cele recalculate cu modelul), care trebuie să fie sub 0,5 px.</p>
<p>Imaginile trebuie să acopere tot câmpul vizual (distorsiunea este mare la margini) și să aibă înclinări diferite (fără înclinare, f<sub>x</sub>, f<sub>y</sub> și distanța tablei nu se pot separa). Pentru o piesă plană, perpendiculară pe axa optică, după corecția distorsiunii, scara este constantă: dimensiunea în milimetri este distanța în pixeli înmulțită cu p<sub>ob</sub>. Incertitudinea combină incertitudinea poziției celor două muchii (u<sub>m</sub> ≈ 0,2…0,5 px fiecare) și incertitudinea relativă a scării u<sub>rel,p</sub>:</p>
${EC("d = n<sub>px</sub> · p<sub>ob</sub>", "10.3")}
${EC("u<sub>c</sub>(d) = √[ (√2 · u<sub>m</sub> · p<sub>ob</sub>)² + (d · u<sub>rel,p</sub>)² ]; &nbsp;&nbsp; U = 2 · u<sub>c</sub> (k = 2)", "10.4")}
<p>Poziția subpixel a unei muchii se obține prin interpolare liniară între pixelii dintre care trece nivelul de 50 % al saltului de intensitate (sau din maximul gradientului, aproximat cu o parabolă). Iluminarea cu fundal luminos (backlight) dă siluete cu contrast maxim și muchii fără reflexii – este iluminarea standard pentru măsurare.</p>
<h2>10.3. Aparatură și programe</h2>
<ul><li>Tablă de calibrare tip șah 12 × 9 pătrate de 10,00 mm (11 × 8 colțuri interioare), pe suport rigid.</li>
<li>Standul de viziune cu camera 1920 × 1200 (pixel 5,86 µm; în laboratorul virtual imaginea are 960 × 600 px, binning 2 × 2, pixel 11,72 µm), obiectivele de 16 mm și de 8 mm (cu distorsiune mai mare), fundal luminos.</li>
<li>Piese etalon: șaibe Ø20,00 și Ø16,00 mm, plăcuță 30,00 × 12,00 mm; șubler digital cu rezoluția 0,01 mm.</li>
<li>PC cu Python și OpenCV.</li></ul>
<h2>10.4. Modul de lucru</h2>
<ol><li>Cu obiectivul de 16 mm achiziționați 15–20 de imagini ale tablei în poziții și înclinări diferite, care să acopere tot câmpul vizual (vederea „acoperirea câmpului”).</li>
<li>Calibrați camera și înregistrați K, coeficienții de distorsiune și eroarea de reproiecție (Tabelul 10.1). Examinați reziduurile: trebuie să fie aleatoare, fără o structură radială.</li>
<li>Comparați imaginea originală cu cea corectată și verificați rectilinitatea marginilor tablei.</li>
<li>Determinați scara p<sub>ob</sub> din tabla așezată în planul pieselor (Tabelul 10.2).</li>
<li>Măsurați din imagine diametrele șaibelor și laturile plăcuței (muchii cu precizie subpixel) și comparați cu șublerul (Tabelul 10.3).</li>
<li>Repetați calibrarea și scara cu obiectivul de 8 mm; măsurați șaiba 2 (aflată spre colțul imaginii) pe imaginea corectată și pe cea necorectată.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np, glob
obj = np.zeros((88, 3), np.float32); obj[:, :2] = np.mgrid[0:11, 0:8].T.reshape(-1, 2) * 10.0   # mm
O, I = [], []
for fis in glob.glob("tabla_*.png"):
    g = cv2.imread(fis, 0)
    ok, cor = cv2.findChessboardCorners(g, (11, 8))
    if ok:
        cor = cv2.cornerSubPix(g, cor, (5, 5), (-1, -1), (3, 30, 0.001)); O.append(obj); I.append(cor)
err, K, dist, rv, tv = cv2.calibrateCamera(O, I, g.shape[::-1], None, None,
                                           flags=cv2.CALIB_ZERO_TANGENT_DIST | cv2.CALIB_FIX_K3)
print("eroare de reproiecție [px]:", err, "\\nK =", K, "\\nk1, k2 =", dist.ravel()[:2])
und = cv2.undistort(cv2.imread("piese.png", 0), K, dist)
c = cv2.undistortPoints(I_frontal, K, dist, P=K).reshape(8, 11, 2)                 # tabla în planul pieselor
pob = 10.0 / np.mean(np.r_[np.linalg.norm(np.diff(c, axis=1), axis=2).ravel(), np.linalg.norm(np.diff(c, axis=0), axis=2).ravel()])</pre>
<h2>10.7. Interpretarea rezultatelor</h2>
<ul><li>Este eroarea de reproiecție acceptabilă? Ce o influențează (precizia colțurilor, planeitatea tablei, numărul și varietatea imaginilor)?</li>
<li>Comparați măsurătorile din imagine cu cele ale șublerului; sunt abaterile în incertitudinea calculată?</li>
<li>Ce erori apar dacă piesa nu este în planul în care s-a determinat scara? Dar dacă nu se corectează distorsiunea?</li></ul>
<h2>10.8. Relevanță practică</h2>
<p>Măsurarea din imagini înlocuiește calibrele și măsurarea manuală în controlul 100 % al pieselor mici (șuruburi, garnituri, piese strunjite, conectoare), în verificarea poziției componentelor și în ghidarea roboților. Obiectivele telecentrice elimină eroarea de perspectivă (scara nu depinde de distanța piesei) și sunt standard pentru măsurarea de precizie.</p>`;

function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>După calibrare, scara în planul pieselor este p<sub>ob</sub> = 0,1406 mm/px, cu incertitudinea relativă de 0,1 % (dată de tabla de calibrare). Diametrul exterior al unei șaibe măsurat cu precizie subpixel este de 142,3 px:</p>
${EC("d = 142,3 · 0,1406 = 20,01 mm", "10.5")}
<p>Cu incertitudinea poziției fiecărei muchii u<sub>m</sub> = 0,3 px:</p>
${EC("u<sub>1</sub> = √2 · 0,3 · 0,1406 = 0,060 mm", "10.6")}
${EC("u<sub>2</sub> = 20,01 · 0,001 = 0,020 mm", "10.7")}
${EC("u<sub>c</sub> = √(0,060² + 0,020²) = 0,063 mm", "10.8")}
${EC("U = 2 · 0,063 = 0,13 mm", "10.9")}
<p>Rezultatul este d = (20,01 ± 0,13) mm, k = 2. Pentru a măsura cu incertitudine de 0,01 mm ar fi necesar un câmp vizual de aproximativ 10 ori mai mic sau o cameră cu rezoluție mai mare și un obiectiv telecentric. În laboratorul virtual, cu imaginea de 960 × 600 px (p<sub>ob</sub> ≈ 0,22 mm/px), incertitudinea este proporțional mai mare.</p>
<div class="problema"><h3>Problema 1</h3><p>Camera are pixelul de 5,86 µm, iar calibrarea dă f<sub>x</sub> = 2745 px. Care este distanța focală a obiectivului? La ce distanță de lucru se obține p<sub>ob</sub> = 0,1406 mm/px?</p>
<details class="sol"><summary>Rezolvare</summary><p>f = 2745 · 0,00586 = 16,09 mm (obiectivul de 16 mm). p<sub>ob</sub> = Z/f<sub>x</sub> → Z = 0,1406 · 2745 = 386 mm (față de centrul optic al obiectivului).</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Pentru k<sub>1</sub> = −0,25 și k<sub>2</sub> = 0, cu f<sub>x</sub> = 680 px, cu câți pixeli este deplasat spre centru un punct aflat la 400 px de centrul optic (în imaginea ideală)?</p>
<details class="sol"><summary>Rezolvare</summary><p>r<sub>n</sub> = 400/680 = 0,588; Δr = f<sub>x</sub>·r<sub>n</sub>·k<sub>1</sub>·r<sub>n</sub>² = 680·0,588·(−0,25)·0,346 = −34,6 px. O piesă măsurată în acea zonă fără corecție apare cu câteva procente mai mică.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Scara a fost determinată în planul pieselor (Z = 386 mm), dar o piesă are grosimea de 12 mm și se măsoară fața ei superioară. Ce eroare relativă apare? Cum se elimină?</p>
<details class="sol"><summary>Rezolvare</summary><p>Fața superioară este la Z = 374 mm; scara reală este cu 12/386 = 3,1 % mai mică, deci dimensiunea măsurată cu p<sub>ob</sub> din planul mesei este cu 3,1 % prea mare (≈ 0,6 mm la 20 mm). Se determină scara în planul feței măsurate sau se folosește un obiectiv telecentric.</p></details></div>`;
}
const INTREBARI = [
  ["Ce parametri se determină prin calibrarea camerei?", "Parametrii intrinseci (f<sub>x</sub>, f<sub>y</sub>, c<sub>x</sub>, c<sub>y</sub>), coeficienții de distorsiune (k<sub>1</sub>, k<sub>2</sub>, eventual k<sub>3</sub>, p<sub>1</sub>, p<sub>2</sub>) și, pentru fiecare imagine, poziția tablei (R, t) – parametrii extrinseci."],
  ["Ce este distorsiunea radială și cum se corectează?", "Deplasarea punctelor imaginii spre centru (butoi) sau spre exterior (pernă), proporțională cu r³, r⁵…; se corectează cu modelul (10.2): pentru fiecare pixel ideal se calculează pixelul distorsionat și se interpolează (cv2.undistort / remap)."],
  ["Ce este eroarea de reproiecție?", "Media pătratică a distanțelor dintre colțurile detectate și proiecțiile colțurilor tablei calculate cu modelul calibrat; arată cât de bine descrie modelul imaginile."],
  ["Cum se calculează incertitudinea unei dimensiuni măsurate din imagine?", "Din incertitudinea poziției celor două muchii (√2·u<sub>m</sub>·p<sub>ob</sub>) și incertitudinea scării (d·u<sub>rel</sub>), combinate pătratic; U = 2u<sub>c</sub> pentru k = 2 (10.4)."],
  ["Ce avantaje are un obiectiv telecentric?", "Mărirea nu depinde de distanța obiectului (razele principale sunt paralele cu axa optică): fără eroare de perspectivă, scară constantă la variația înălțimii piesei și distorsiune foarte mică."]
];
const TEST = [
  { q: "Pentru un obiectiv cu distorsiune „butoi”, coeficientul k<sub>1</sub> este:", o: ["pozitiv", "negativ", "zero", "egal cu f<sub>x</sub>"], c: 1, e: "Punctele sunt trase spre centru: factorul 1 + k<sub>1</sub>r² &lt; 1." },
  { q: "O tablă de șah plană văzută într-o imagine este legată de imagine printr-o:", o: ["translație", "rotație", "omografie", "transformare afină oarecare"], c: 2, e: "Proiecția unui plan este o omografie 3 × 3 (H = λK[r<sub>1</sub> r<sub>2</sub> t])." },
  { q: "Eroarea de reproiecție acceptabilă pentru o calibrare bună este de ordinul:", o: ["10 px", "2 px", "sub 0,5 px", "exact 0"], c: 2, e: "Colțurile se localizează subpixel; o eroare sub 0,5 px arată un model potrivit." },
  { q: "De ce imaginile de calibrare trebuie să aibă înclinări diferite?", o: ["pentru iluminare", "fără înclinare distanța focală și distanța tablei nu se pot separa", "pentru viteza calculului", "nu este necesar"], c: 1, e: "Omografiile fronto-paralele nu dau ecuații independente pentru f<sub>x</sub>, f<sub>y</sub>." },
  { q: "d = 142,3 px, p<sub>ob</sub> = 0,1406 mm/px. Dimensiunea este:", o: ["20,01 mm", "14,06 mm", "1012 mm", "0,99 mm"], c: 0, e: "d = n<sub>px</sub>·p<sub>ob</sub> (10.3)." },
  { q: "Iluminarea recomandată pentru măsurarea conturului pieselor este:", o: ["lumina rasantă", "fundalul luminos (backlight)", "lumina difuză de sus", "lumina naturală"], c: 1, e: "Siluetele au contrast maxim, fără reflexii pe suprafața piesei." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 10, cod: "api-l10",
  titlu: "Calibrarea camerei (tabla de șah), corecția distorsiunii și măsurarea dimensională din imagini; estimarea incertitudinii de măsurare",
  scurt: "Calibrarea camerei și măsurarea dimensională",
  subtitlu: "Laborator virtual – camera standului cu obiectivele de 8 și 16 mm, tabla de calibrare și piesele etalon",
  parametri: M.parametri,
  parametriDemo() { return M.parametri(20261001); },
  date: [
    { k: "ps", et: "Pixelul imaginii [µm]", v: 11.72, fix: true }, { k: "lat", et: "Latura pătratului [mm]", v: 10, fix: true },
    { k: "um", et: "u<sub>m</sub> – poziția unei muchii [px]", v: 0.3 }, { k: "urel", et: "u<sub>rel,p</sub> – scara [%]", v: 0.1 }
  ],
  tabele: [
    { id: "t1", titlu: "Tabelul 10.1. Rezultatele calibrării", antetRand: "Obiectiv",
      randuri: [{ k: "8", et: "8 mm" }, { k: "16", et: "16 mm" }],
      coloane: [{ k: "fx", t: "f<sub>x</sub> [px]", intrare: true }, { k: "fy", t: "f<sub>y</sub> [px]", intrare: true }, { k: "cx", t: "c<sub>x</sub> [px]", intrare: true }, { k: "cy", t: "c<sub>y</sub> [px]", intrare: true },
        { k: "k1", t: "k<sub>1</sub>", intrare: true, neg: true }, { k: "k2", t: "k<sub>2</sub>", intrare: true, neg: true }, { k: "err", t: "Eroare reproiecție [px]", intrare: true }, { k: "N", t: "Imagini", intrare: true },
        { k: "fmm", t: "f = f<sub>x</sub>·pixel [mm]", f: "f = f<sub>x</sub> · 11,72 µm" }] },
    { id: "t3", titlu: "Tabelul 10.2. Scara în planul pieselor (tabla frontală, după corecția distorsiunii)", antetRand: "Obiectiv",
      randuri: [{ k: "8", et: "8 mm" }, { k: "16", et: "16 mm" }],
      coloane: [{ k: "dpx", t: "Distanța medie între colțuri [px]", intrare: true }, { k: "pob", t: "p<sub>ob</sub> [mm/px]", f: "p<sub>ob</sub> = 10,00 mm / distanța medie" }, { k: "fov", t: "Câmpul vizual [mm]", f: "960·p<sub>ob</sub> × 600·p<sub>ob</sub>" }] },
    { id: "t2", titlu: "Tabelul 10.3. Măsurarea dimensională", antetRand: "Piesa",
      randuri: [{ k: "s1", et: "Șaibă 1 (16 mm)" }, { k: "s2", et: "Șaibă 2 (16 mm)" }, { k: "pL", et: "Plăcuță – lungime (16 mm)" }, { k: "pw", et: "Plăcuță – lățime (16 mm)" }, { k: "c8", et: "Șaibă 2 – 8 mm, corectată" }, { k: "n8", et: "Șaibă 2 – 8 mm, necorectată" }],
      coloane: [{ k: "npx", t: "n<sub>px</sub>", intrare: true }, { k: "d", t: "d imagine [mm]", f: "d = n<sub>px</sub> · p<sub>ob</sub> (10.3)" }, { k: "ds", t: "d șubler [mm]", intrare: true }, { k: "ab", t: "Abatere [mm]", f: "d imagine − d șubler" }, { k: "U", t: "U (k = 2) [mm]", f: "U = 2·√[(√2·u<sub>m</sub>·p<sub>ob</sub>)² + (d·u<sub>rel</sub>)²] (10.4)" }] }
  ],
  calculeaza: calculeazaL10,
  inaltimeGrafic: 320,
  intrebari(D) {
    return [
      { id: "q1", u: "px", text: "Eroarea de reproiecție a calibrării voastre cu obiectivul de 16 mm:", textSimplu: "Eroarea de reproiecție (16 mm)" },
      { id: "q2", u: "", text: "Coeficientul de distorsiune k<sub>1</sub> al obiectivului vostru de 8 mm:", textSimplu: "Coeficientul k1 (8 mm)" },
      { id: "q3", u: "mm/px", text: "Scara p<sub>ob</sub> în planul pieselor, obiectivul de 16 mm:", textSimplu: "Scara p_ob (16 mm)" },
      { id: "q4", u: "mm", text: `Diametrul șaibei 1 măsurat din imagine (u<sub>m</sub> = ${fmt(num(D.date.um), 2)} px) și incertitudinea extinsă – scrieți diametrul:`, textSimplu: "Diametrul șaibei 1 din imagine" }
    ];
  },
  cerinte(D) {
    const l = [], e = (t, r, c) => ((D.t[t] || {})[r] || {})[c] === "";
    ["16", "8"].forEach(f => { if (e("t1", f, "fx")) l.push(`Tabelul 10.1: calibrarea cu obiectivul de ${f} mm`); });
    ["16", "8"].forEach(f => { if (e("t3", f, "dpx")) l.push(`Tabelul 10.2: scara cu obiectivul de ${f} mm`); });
    const m = ["s1", "s2", "pL", "pw", "c8", "n8"].filter(r => e("t2", r, "npx")); if (m.length) l.push(`Tabelul 10.3: ${6 - m.length}/6 măsurători din imagine`);
    if (["s1", "s2", "pL", "pw", "c8", "n8"].some(r => e("t2", r, "ds"))) l.push("Tabelul 10.3: valorile șublerului");
    return l;
  },
  exemplu(D) {
    Object.assign(D.t.t1["16"], { fx: "1380.6", fy: "1378.6", cx: "486.2", cy: "299.6", k1: "-0.0846", k2: "0.0690", err: "0.139", N: "15" });
    Object.assign(D.t.t1["8"], { fx: "679.9", fy: "678.5", cx: "471.8", cy: "307.0", k1: "-0.2598", k2: "0.0750", err: "0.141", N: "15" });
    Object.assign(D.t.t3["16"], { dpx: "46.007" }); Object.assign(D.t.t3["8"], { dpx: "45.258" });
    const r = { s1: ["92.05", "20.01"], s2: ["73.62", "16.00"], pL: ["138.10", "30.01"], pw: ["55.20", "12.00"], c8: ["72.32", "16.00"], n8: ["67.95", "16.00"] };
    Object.entries(r).forEach(([k, v]) => Object.assign(D.t.t2[k], { npx: v[0], ds: v[1] }));
  },
  referat: {
    scop: "Calibrarea camerei cu tabla de șah (parametrii intrinseci și distorsiunea) pentru obiectivele de 8 și 16 mm, corecția distorsiunii, determinarea scării în planul pieselor și măsurarea pieselor etalon din imagini, cu estimarea incertitudinii și comparația cu șublerul.",
    relatii: "s[u, v, 1]<sup>T</sup> = K[R|t][X, Y, Z, 1]<sup>T</sup>; &nbsp; x<sub>d</sub> = x(1 + k<sub>1</sub>r² + k<sub>2</sub>r⁴); &nbsp; d = n<sub>px</sub>·p<sub>ob</sub>; &nbsp; u<sub>c</sub> = √[(√2u<sub>m</sub>p<sub>ob</sub>)² + (d·u<sub>rel</sub>)²]; &nbsp; U = 2u<sub>c</sub>.",
    varianta: D => `Camera voastră: imagine 960 × 600 px, pixel ${fmt(num(D.date.ps), 2)} µm; obiectivele de 8 și 16 mm cu distorsiunea proprie; u<sub>m</sub> = ${fmt(num(D.date.um), 2)} px, u<sub>rel,p</sub> = ${fmt(num(D.date.urel), 2)} %.`,
    indicatii: "Comentați eroarea de reproiecție și reziduurile, diferența de distorsiune dintre obiective, efectul corecției asupra măsurării, acordul cu șublerul în limita lui U și ce ar trebui schimbat pentru o incertitudine de 0,01 mm…"
  },
  subsol: "Imaginile sunt sintetice: proiecția exactă prin modelul pinhole cu distorsiunea radială proprie fiecărui obiectiv, zgomot al senzorului și erori de localizare a colțurilor (cornerSubPix); calibrarea (omografii, soluția Zhang, Levenberg–Marquardt cu k₁, k₂) și măsurarea subpixel rulează în browser. Fiecare student are propria cameră (f<sub>x</sub>, f<sub>y</sub>, c<sub>x</sub>, c<sub>y</sub>, k<sub>1</sub>, k<sub>2</sub>) și propriile poziții ale tablei.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="960" height="600" aria-label="Imaginea camerei: tabla de calibrare sau piesele etalon"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-ob"> Obiectivul montat fără a atinge lentila</label>
      <label class="bifa"><input type="checkbox" id="ck-tabla"> Tabla de calibrare ținută de margini, pe suport rigid</label>
      <h2>Calibrarea</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="camp">Obiectivul <select id="in-ob"><option value="16">16 mm</option><option value="8">8 mm (distorsiune mare)</option></select></label>
      <div class="rand-butoane"><button type="button" id="btn-ach">📷 Imagine nouă a tablei</button><button type="button" id="btn-ach5" title="Cinci poziții noi ale tablei">+5</button></div>
      <div class="rand-butoane"><button type="button" id="btn-sterge">Șterge ultima</button><button type="button" id="btn-calib" class="primar">▶ Calibrează</button></div>
      <label class="bifa"><input type="radio" name="vedere" value="img" checked> Imaginea camerei</label>
      <label class="bifa"><input type="radio" name="vedere" value="cor"> Imaginea corectată</label>
      <label class="bifa"><input type="radio" name="vedere" value="acoperire"> Acoperirea câmpului vizual</label>
      <label class="bifa"><input type="radio" name="vedere" value="rez"> Reziduurile reproiecției</label>
      <h2>Măsurarea</h2>
      <button type="button" class="lat" id="btn-scara">Tabla în planul pieselor → scara p<sub>ob</sub></button>
      <button type="button" class="lat" id="btn-masura">Piesele etalon → măsurarea subpixel</button>
      <label class="bifa"><input type="checkbox" id="ck-necor"> fără corecția distorsiunii</label>
      <button type="button" class="lat" id="btn-subler">Măsoară piesele cu șublerul</button>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează rezultatul în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $("#in-ob").addEventListener("change", e => { sim.f = +e.target.value; sim.img = null; sim.curent = null; sim.ultim = null; const L = sim.vederi[sim.f]; if (L.length) { const v = L[L.length - 1]; sim.img = imagineTabla(sim.f, v.poz); sim.curent = { tip: "tabla", pts: v.img }; } sim.vedere = "img"; sincron(); deseneaza(); });
      $("#btn-ach").addEventListener("click", achizitioneaza);
      $("#btn-ach5").addEventListener("click", () => { for (let i = 0; i < 5; i++) achizitioneaza(); });
      $("#btn-sterge").addEventListener("click", () => { const L = sim.vederi[sim.f]; L.pop(); sim.calib[sim.f] = null; if (L.length) { const v = L[L.length - 1]; sim.img = imagineTabla(sim.f, v.poz); sim.curent = { tip: "tabla", pts: v.img }; } else { sim.img = null; sim.curent = null; } sincron(); deseneaza(); });
      $("#btn-calib").addEventListener("click", calibreaza);
      $$("input[name=vedere]").forEach(i => i.addEventListener("change", () => { sim.vedere = i.value; deseneaza(); }));
      $("#btn-scara").addEventListener("click", determinaScara);
      $("#btn-masura").addEventListener("click", masoaraPiese);
      $("#ck-necor").addEventListener("change", e => { sim.necor = e.target.checked; });
      $("#btn-subler").addEventListener("click", citesteSubler);
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); deseneaza();
      C.stare(1, "Camera: 960 × 600 px (binning 2 × 2) · tabla 12 × 9 × 10 mm", "inc");
    },
    aplicaEval(Pn, C) { sim.vederi = { 8: [], 16: [] }; sim.calib = { 8: null, 16: null }; sim.idx = { 8: 0, 16: 0 }; sim.img = null; sim.curent = null; sim.harta = {}; if ($("#cv-scena")) { sincron(); deseneaza(); } },
    reset() { },
    formule(C) {
      const c = sim.calib[sim.f]; if (!c) return [];
      const K = c.K, rn = 400 / K.fx, dr = K.fx * rn * (K.k1 * rn * rn + K.k2 * rn ** 4), f = [
        ["Distanța focală (10.1)", `f = f<sub>x</sub>·pixel = ${fmt(K.fx, 1)}·0,01172 = <b>${fmt(K.fx * M.PS, 2)} mm</b>`],
        ["Distorsiunea la r = 400 px (10.2)", `Δr = f<sub>x</sub>r<sub>n</sub>(k<sub>1</sub>r<sub>n</sub>² + k<sub>2</sub>r<sub>n</sub>⁴) = <b>${fmt(dr, 2)} px</b>`]];
      if (sim.scara && sim.scara.f === sim.f) f.push(["Scara", `p<sub>ob</sub> = 10/${fmt(sim.scara.dpx, 3)} = <b>${fmt(sim.scara.pob, 5)} mm/px</b>`]);
      return f;
    }
  }
});
