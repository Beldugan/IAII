/* API – Lucrarea 10. Localizarea pieselor: transformata Hough (linii, cercuri), potrivirea după model (corelația normalizată)
   și după trăsături (ORB) – determinarea poziției și orientării pentru un robot.
   Simulator: standul de viziune deasupra benzii (cameră 512 × 384 px, p_ob = 0,1406 mm/px), piese de test (șaibe, piuliță,
   plăcuță cu marcaj DataMatrix), masă rotativă pentru studiul rotației și robotul SCARA de sortare (calibrare mână–ochi). */
"use strict";
const M10 = MODELE["api-l10"];
const W = VIZ.W, H = VIZ.H, ROTIRI = M10.ROTIRI;

/* ------------------------------------------------------------------ starea simulatorului */
const sim = {
  sursa: "sintetic", ext: null, tplExt: null, flux: null, viu: false, continuu: false, inversat: false, alegeSablon: false, sel: null, _tc: 0,
  mod: "lucru", alfa: 0, metoda: "orig", thetaDemo: null, S: null, img: null, cheie: "", rez: {}, muchii: false, acum: true,
  par: { dp: 1.2, minDist: 50, param1: 110, param2: 30, minR: 20, maxR: 50, lPrag: 60, lMin: 40, lGap: 6, oPrag: 20, oN: 400, oD: 64 }
};
const TPL = VIZ.sablon(6), TPLO = VIZ.sablon(24);
const P = () => Cadru.P;
const wrap180 = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return a === -180 ? 180 : a; };
const wrap90 = a => { a = ((a + 90) % 180 + 180) % 180 - 90; return a === -90 ? 90 : a; };
const deg360 = a => ((a % 360) + 360) % 360;

function parametriScena() { const p = Object.assign({}, P()); if (!MOD.eval && sim.thetaDemo != null) p.theta = sim.thetaDemo; return p; }
const extern = () => sim.sursa !== "sintetic";
const tplActiv = () => (extern() && sim.tplExt) || TPL;
const tplOActiv = () => (extern() && sim.tplExt) || TPLO;
function imagine() {
  if (extern()) { if (sim.img !== sim.ext) { sim.img = sim.ext; sim.rez = {}; sim.cheie = ""; } return sim.img; }
  const pp = parametriScena(), cheie = [pp.seed, pp.theta, sim.mod, sim.alfa].join("|");
  if (cheie !== sim.cheie) { sim.S = VIZ.scena(pp, sim.mod === "masa" ? sim.alfa : null); sim.img = VIZ.randeaza(sim.S); sim.cheie = cheie; sim.rez = {}; }
  return sim.img;
}
function saibeAdevarate() { return sim.S.piese.filter(p => p.tip.startsWith("saiba")).map(p => ({ x: p.x, y: p.y, r: p.tip === "saiba-mare" ? VIZ.SAIBA_MARE.R : VIZ.SAIBA_MICA.R })); }
function evalueazaCercuri(c) {
  const ad = saibeAdevarate(), fol = new Set(); let cor = 0;
  c.forEach(k => { const i = ad.findIndex((a, j) => !fol.has(j) && Math.hypot(a.x - k.x, a.y - k.y) <= 5 && Math.abs(a.r - k.r) <= 4); k.ok = i >= 0; if (i >= 0) { fol.add(i); cor++; } });
  return { cor, fal: c.length - cor };
}

/* ------------------------------------------------------------------ rularea algoritmilor */
function ruleaza() {
  const img = imagine(), p = sim.par;
  if (!img) { deseneaza(); return; }
  const ext = extern();
  if (ext && (sim.metoda === "sablon" || sim.metoda === "orb") && !sim.tplExt) { sim.rez[sim.metoda] = null; deseneaza(); $("#msg-inreg").textContent = "Pentru imaginile proprii alegeți întâi șablonul: „Selectează șablonul pe imagine”, apoi trageți un dreptunghi în jurul piesei."; return; }
  let r = null;
  switch (sim.metoda) {
    case "cercuri": r = VIZ.houghCercuri(img, { dp: p.dp, minDist: p.minDist, param1: p.param1, param2: p.param2, minR: p.minR, maxR: p.maxR }); if (!ext) Object.assign(r, evalueazaCercuri(r.cercuri)); break;
    case "linii": r = VIZ.houghLinii(img, { prag: p.lPrag, minLen: p.lMin, maxGap: p.lGap }); break;
    case "sablon": { const t = tplActiv(); r = VIZ.potrivireSablon(img, t); r.tw = t.w; r.th = t.h; if (!ext) r.dpoz = Math.hypot(r.cx - sim.S.placa.x, r.cy - sim.S.placa.y); break; }
    case "orb": { const t = tplOActiv(); r = VIZ.localizareORB(img, t, { prag: p.oPrag, N: p.oN, dmax: p.oD }); r.tpl = t; if (r.gasit && !ext) r.dpoz = Math.hypot(r.cx - sim.S.placa.x, r.cy - sim.S.placa.y); break; }
    case "rect": r = VIZ.localizarePlaca(img, sim.inversat); break;
    default: r = { ms: 0 };
  }
  sim.rez[sim.metoda] = r;
  deseneaza(); actualizeazaAfisaje();
}
let _tRul = 0;
function ruleazaCurand() { clearTimeout(_tRul); _tRul = setTimeout(ruleaza, 140); }

/* ------------------------------------------------------------------ desenare */
function laCanvas(cv, img, w, h, fn) {
  cv.width = w; cv.height = h; const g = cv.getContext("2d"), d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const c = fn ? fn(img[i], i) : [img[i], img[i], img[i]]; d.data[4 * i] = c[0]; d.data[4 * i + 1] = c[1]; d.data[4 * i + 2] = c[2]; d.data[4 * i + 3] = 255; }
  g.putImageData(d, 0, 0); return g;
}
/** hartă de culori „inferno” simplificată pentru acumulatoare și harta corelației */
function cald(t) { t = Math.max(0, Math.min(1, t)); const st = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]]; const x = t * (st.length - 1), i = Math.min(st.length - 2, Math.floor(x)), f = x - i; return st[i].map((v, k) => Math.round(v + (st[i + 1][k] - v) * f)); }
function imagineGri(cv) {
  const r = sim.rez[sim.metoda];
  if (sim.muchii && r && r.muchii) return laCanvas(cv, r.muchii.e, W, H, v => v ? [255, 255, 255] : [14, 18, 24]);
  return laCanvas(cv, sim.img, W, H);
}
function text(g, s, x, y, cul, fundal) {
  g.font = "600 12px system-ui, sans-serif"; const w = g.measureText(s).width;
  g.fillStyle = fundal || "rgba(10,16,24,.78)"; g.fillRect(x - 3, y - 12, w + 6, 16); g.fillStyle = cul || "#fff"; g.fillText(s, x, y);
}
function cruce(g, x, y, d, cul) { g.strokeStyle = cul; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - d, y); g.lineTo(x + d, y); g.moveTo(x, y - d); g.lineTo(x, y + d); g.stroke(); }
function sageata(g, x, y, ung, L, cul) { const c = Math.cos(ung * VIZ.RAD), s = Math.sin(ung * VIZ.RAD), x2 = x + L * c, y2 = y + L * s; g.strokeStyle = cul; g.fillStyle = cul; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 9 * c + 4.5 * s, y2 - 9 * s - 4.5 * c); g.lineTo(x2 - 9 * c - 4.5 * s, y2 - 9 * s + 4.5 * c); g.fill(); }

function deseneaza() {
  if (sim.viu && sim.flux) return;   // previzualizarea camerei se desenează în bucla simulatorului
  if (!sim.img) { const g = $("#cv-scena").getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, W, H); text(g, sim.sursa === "camera" ? "Porniți camera și apăsați „Captură”" : "Alegeți o imagine (PNG/JPG)", 14, 24, "#ffd23f"); $("#cv-aux").hidden = true; return; }
  const cv = $("#cv-scena"), g = imagineGri(cv), ax = $("#cv-aux"), r = sim.rez[sim.metoda], m = sim.metoda, CV = "#27d07a", CR = "#ff5a5a", CG = "#ffd23f";
  $("#aux-titlu").textContent = ""; ax.hidden = true;
  if (sim.sel) { g.strokeStyle = "#ffd23f"; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(sim.sel.x, sim.sel.y, sim.sel.w, sim.sel.h); g.setLineDash([]); }
  if (sim.alegeSablon) { text(g, "Trageți un dreptunghi în jurul piesei-model", 10, 20, "#ffd23f"); return; }
  if (!r) { text(g, "Apăsați „Rulează” sau modificați un parametru", 10, 20, "#ffd23f"); return; }
  const ext = extern();
  if (m === "cercuri") {
    r.cercuri.forEach((c, i) => { if (ext) c.ok = true; g.strokeStyle = c.ok ? CV : CR; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, c.r, 0, 2 * Math.PI); g.stroke(); cruce(g, c.x, c.y, 4, c.ok ? CV : CR); text(g, `${i + 1}: r = ${fmt(c.r, 1)}`, c.x - 26, c.y - c.r - 5, c.ok ? "#bff5d3" : "#ffc4c4"); });
    text(g, ext ? `HoughCircles: ${r.cercuri.length} cercuri – numărați voi detecțiile corecte și false · ${fmt(r.ms, 0)} ms` : `HoughCircles: ${r.cercuri.length} cercuri (${r.cor} corecte, ${r.fal} false) · ${fmt(r.ms, 0)} ms`, 8, H - 8, "#fff");
    if (sim.acum) { ax.hidden = false; $("#aux-titlu").textContent = "Acumulatorul centrelor (dp = " + fmt(sim.par.dp, 1) + "): fiecare punct de muchie votează de-a lungul direcției gradientului"; let mx = 1; r.acc.forEach(v => { if (v > mx) mx = v; }); const ga = laCanvas(ax, r.acc, r.aw, r.ah, v => cald(Math.sqrt(v / mx))); r.cercuri.forEach(c => { ga.strokeStyle = c.ok ? CV : CR; ga.lineWidth = 1.2; ga.strokeRect(c.x / sim.par.dp - 4, c.y / sim.par.dp - 4, 8, 8); }); }
  } else if (m === "linii") {
    r.segmente.slice(0, 16).forEach((s, i) => { g.strokeStyle = `hsl(${(i * 47) % 360} 90% 60%)`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.stroke(); });
    text(g, `HoughLinesP: ${r.segmente.length} segmente din ${r.varfuri.length} maxime (ρ, θ) · ${fmt(r.ms, 0)} ms`, 8, H - 8);
    if (sim.acum) { ax.hidden = false; $("#aux-titlu").textContent = "Spațiul parametrilor (θ = 0…179° pe orizontală, ρ pe verticală): fiecare punct de muchie devine o sinusoidă ρ = x·cos θ + y·sin θ"; let mx = 1; r.acc.forEach(v => { if (v > mx) mx = v; }); const tr = new Float32Array(r.nT * r.nR); for (let t = 0; t < r.nT; t++) for (let k = 0; k < r.nR; k++) tr[k * r.nT + t] = r.acc[t * r.nR + k]; const ga = laCanvas(ax, tr, r.nT, r.nR, v => cald(Math.pow(v / mx, 0.45))); r.varfuri.forEach(p => { ga.strokeStyle = "#27d07a"; ga.lineWidth = 1; ga.beginPath(); ga.arc(p.theta, p.rho + r.dmax, 4, 0, 2 * Math.PI); ga.stroke(); }); }
  } else if (m === "sablon") {
    const ok = ext ? r.rmax >= 0.8 : r.dpoz <= 6, TP = tplActiv(); g.strokeStyle = ok ? CV : CR; g.lineWidth = 2.4; g.strokeRect(r.x, r.y, r.tw, r.th); cruce(g, r.cx, r.cy, 6, ok ? CV : CR);
    text(g, `matchTemplate (TM_CCOEFF_NORMED): r_max = ${fmt(r.rmax, 3)} în (${fmt(r.cx, 0)}; ${fmt(r.cy, 0)}) px · ${fmt(r.ms, 0)} ms`, 8, H - 8);
    ax.hidden = false; $("#aux-titlu").textContent = (ext ? "Șablonul ales de voi (" : "Șablonul (plăcuța la 0°, ") + TP.w + " × " + TP.h + " px) și harta corelației R(x, y), calculată la jumătate de rezoluție";
    const tw = TP.w, gap = 12, Rw = r.rw, Rh = r.rh, sc = 2; ax.width = tw + gap + Rw * sc; ax.height = Math.max(TP.h, Rh * sc);
    const ga = ax.getContext("2d"); ga.fillStyle = "#0b1118"; ga.fillRect(0, 0, ax.width, ax.height);
    const ti = ga.createImageData(tw, TP.h); for (let i = 0; i < tw * TP.h; i++) { ti.data[4 * i] = ti.data[4 * i + 1] = ti.data[4 * i + 2] = TP.img[i]; ti.data[4 * i + 3] = 255; } ga.putImageData(ti, 0, 0);
    const tmp = document.createElement("canvas"); laCanvas(tmp, r.R, Rw, Rh, v => cald((v + 0.2) / 1.2)); ga.imageSmoothingEnabled = false; ga.drawImage(tmp, tw + gap, 0, Rw * sc, Rh * sc);
    ga.strokeStyle = "#27d07a"; ga.strokeRect(tw + gap + r.x - 3, r.y - 3, 6, 6);
  } else if (m === "orb") {
    r.kpB.forEach(k => { g.strokeStyle = "rgba(90,200,255,.85)"; g.lineWidth = 1; g.beginPath(); g.arc(k.x, k.y, 3.5, 0, 2 * Math.PI); g.stroke(); g.beginPath(); g.moveTo(k.x, k.y); g.lineTo(k.x + 7 * Math.cos(k.unghi * VIZ.RAD), k.y + 7 * Math.sin(k.unghi * VIZ.RAD)); g.stroke(); });
    if (r.gasit) {
      const L2 = ext ? r.tpl.w / 2 : VIZ.PLACA.L / 2, l2 = ext ? r.tpl.h / 2 : VIZ.PLACA.l / 2, col = [[-L2, -l2], [L2, -l2], [L2, l2], [-L2, l2]].map(q => VIZ.aplica(r.T, q));
      g.strokeStyle = CG; g.lineWidth = 2.4; g.beginPath(); col.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke();
      r.inliere.forEach(i => { const k = r.kpB[r.potriviri[i].b]; g.fillStyle = CV; g.beginPath(); g.arc(k.x, k.y, 3, 0, 2 * Math.PI); g.fill(); });
      sageata(g, r.cx, r.cy, r.unghi, 58, CG); cruce(g, r.cx, r.cy, 6, CG);
      text(g, `ORB: θ = ${fmt(deg360(r.unghi), 1)}° · ${r.inliere.length} inliere din ${r.potriviri.length} potriviri · ${fmt(r.ms, 0)} ms`, 8, H - 8);
    } else text(g, `ORB: ${r.potriviri.length} potriviri – transformarea nu a putut fi estimată`, 8, H - 8, "#ffc4c4");
    // potrivirile: șablonul (stânga) și scena micșorată (dreapta)
    ax.hidden = false; $("#aux-titlu").textContent = "Potrivirile descriptorilor (distanța Hamming, verificare încrucișată): verde – inliere RANSAC, roșu – potriviri respinse";
    const TO = r.tpl, sc = 0.5, ox = TO.w + 16; ax.width = ox + W * sc; ax.height = Math.max(TO.h, H * sc);
    const ga = ax.getContext("2d"); ga.fillStyle = "#0b1118"; ga.fillRect(0, 0, ax.width, ax.height);
    const tmp = document.createElement("canvas"); laCanvas(tmp, TO.img, TO.w, TO.h); ga.drawImage(tmp, 0, (ax.height - TO.h) / 2);
    const tmp2 = document.createElement("canvas"); laCanvas(tmp2, sim.img, W, H); ga.drawImage(tmp2, ox, 0, W * sc, H * sc);
    const ty = (ax.height - TO.h) / 2, inl = new Set(r.inliere || []);
    r.potriviri.forEach((q, i) => { const a = r.kpA[q.a], b = r.kpB[q.b]; ga.strokeStyle = inl.has(i) ? "rgba(39,208,122,.85)" : "rgba(255,90,90,.75)"; ga.lineWidth = 1; ga.beginPath(); ga.moveTo(a.x, a.y + ty); ga.lineTo(ox + b.x * sc, b.y * sc); ga.stroke(); });
    r.kpA.forEach(k => { ga.strokeStyle = "rgba(90,200,255,.9)"; ga.beginPath(); ga.arc(k.x, k.y + ty, 3, 0, 2 * Math.PI); ga.stroke(); });
  } else if (m === "rect") {
    if (!r) { text(g, "Nu s-a găsit niciun obiect (încercați „Piese întunecate pe fundal deschis”)", 8, H - 8, "#ffc4c4"); return; }
    const d = g.getImageData(0, 0, W, H); r.placa.px.forEach(p => { d.data[4 * p] = d.data[4 * p] * 0.55; d.data[4 * p + 1] = d.data[4 * p + 1] * 0.75 + 30; d.data[4 * p + 2] = Math.min(255, d.data[4 * p + 2] * 0.6 + 110); }); g.putImageData(d, 0, 0);
    g.strokeStyle = "#5ad1ff"; g.lineWidth = 1.4; g.beginPath(); r.hull.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke();
    g.strokeStyle = CG; g.lineWidth = 2.4; g.beginPath(); r.colturi.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke();
    const R = r.rect, thL = VIZ.unghiLaturaLunga(R.w, R.h, R.unghi); cruce(g, R.cx, R.cy, 7, CG); sageata(g, R.cx, R.cy, thL, 70, "#ff9f1c");
    g.setLineDash([5, 4]); g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1; g.beginPath(); g.moveTo(R.cx, R.cy); g.lineTo(R.cx + 80, R.cy); g.stroke(); g.setLineDash([]);
    g.strokeStyle = "#ff9f1c"; g.beginPath(); g.arc(R.cx, R.cy, 34, 0, thL * VIZ.RAD); g.stroke();
    text(g, `minAreaRect: (${fmt(R.cx, 1)}; ${fmt(R.cy, 1)}), (${fmt(R.w, 1)} × ${fmt(R.h, 1)}), ${fmt(R.unghi, 1)}° → θ_L = ${fmt(thL, 1)}°`, 8, H - 8);
    ax.hidden = false; $("#aux-titlu").textContent = `Imaginea binară (prag Otsu T = ${r.prag}); componenta cea mai mare care nu atinge marginea este plăcuța`;
    laCanvas(ax, r.bin, W, H, v => v ? [235, 240, 245] : [16, 22, 30]);
  }
  if (ext) text(g, sim.sursa === "camera" ? "Cadru capturat de la cameră" : "Imagine încărcată", W - 160, 20, "#ffd23f");
  else if (sim.mod === "masa") { text(g, `Masa rotativă: α = ${sim.alfa}°`, W - 150, 20, "#ffd23f"); }
}

function actualizeazaAfisaje() {
  indiciu();
  const r = sim.rez[sim.metoda], m = sim.metoda, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  if (!r || m === "orig") { A(1, "Imaginea", `${W} × ${H}`, "px, 8 biți"); A(2, "Scara în planul pieselor", fmt(P().pob, 4), "mm/px"); A(3, "Câmpul vizual", `${fmt(W * P().pob, 1)} × ${fmt(H * P().pob, 1)}`, "mm"); A(4, "Scena", sim.mod === "masa" ? `α = ${sim.alfa}°` : "lucru", sim.mod === "masa" ? "masa rotativă" : "piesa adusă de bandă"); return; }
  if (m === "cercuri") { A(1, "Cercuri găsite", r.cercuri.length, "HoughCircles"); if (extern()) A(2, "Raza medie", r.cercuri.length ? fmt(r.cercuri.reduce((s, c) => s + c.r, 0) / r.cercuri.length, 1) : "—", "px"); else A(2, "Corecte / false", `${r.cor} / ${r.fal}`, "față de cele 5 șaibe"); A(3, "Timp de calcul", fmt(r.ms, 0), "ms (medianBlur + Canny + vot)"); A(4, "Pixeli de muchie", r.muchii.nr, `Canny ${fmt(sim.par.param1 / 2, 0)} / ${sim.par.param1}`); }
  if (m === "linii") { const s = r.segmente[0]; A(1, "Segmente", r.segmente.length, "HoughLinesP"); A(2, "Cel mai lung", s ? fmt(s.L, 0) : "—", s ? `px, θ = ${s.theta}°` : ""); A(3, "Timp de calcul", fmt(r.ms, 0), "ms"); A(4, "Maxime (ρ, θ)", r.varfuri.length, `prag ${sim.par.lPrag} voturi`); }
  if (m === "sablon") { A(1, "r<sub>max</sub>".replace(/<[^>]+>/g, ""), fmt(r.rmax, 3), "corelația normalizată"); A(2, "Centrul găsit", `${fmt(r.cx, 0)}; ${fmt(r.cy, 0)}`, "px"); if (extern()) A(3, "Decizia", r.rmax >= 0.8 ? "găsit" : "nesigur", "pragul uzual r ≥ 0,8"); else A(3, "Abaterea față de piesă", fmt(r.dpoz, 1), r.dpoz <= 6 ? "px – localizare corectă" : "px – localizare greșită"); A(4, "Timp de calcul", fmt(r.ms, 0), "ms"); }
  if (m === "orb") { A(1, "Puncte-cheie", `${r.kpA.length} / ${r.kpB.length}`, "șablon / scenă"); A(2, "Potriviri / inliere", r.gasit ? `${r.potriviri.length} / ${r.inliere.length}` : `${r.potriviri.length} / —`, "Hamming + RANSAC"); A(3, "Orientarea θ", r.gasit ? fmt(deg360(r.unghi), 1) : "—", "° (0…360°)"); A(4, "Timp de calcul", fmt(r.ms, 0), "ms"); }
  if (m === "rect") { const R = r.rect; A(1, "Centrul", `${fmt(R.cx, 1)}; ${fmt(R.cy, 1)}`, "px"); A(2, "Laturile (w × h)", `${fmt(R.w, 1)} × ${fmt(R.h, 1)}`, "px"); A(3, "Unghiul OpenCV", fmt(R.unghi, 1), "° (convenția ≥ 4.5)"); A(4, "Timp de calcul", fmt(r.ms, 0), "ms (Otsu + etichetare)"); }
}

/* ------------------------------------------------------------------ înregistrarea în tabele */
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez[sim.metoda], cel = [], log = { metoda: sim.metoda, mod: sim.mod, alfa: sim.alfa, par: Object.assign({}, sim.par) };
  if (extern()) { msg.textContent = "Imaginile de la cameră și fotografiile servesc la exersare și la referat; tabelele se completează din scena individuală a laboratorului (în modul demonstrativ, valorile de la standul real se pot scrie și manual în tabele)."; return; }
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (!r || sim.metoda === "orig") { msg.textContent = "Alegeți o metodă și rulați algoritmul înainte de înregistrare."; return; }
  const ms = Math.max(1, Math.round(r.ms));
  if (sim.metoda === "cercuri") {
    if (sim.par.param2 !== 30 && sim.par.param2 !== 45) { msg.textContent = "Pentru Tabelul 10.1 rulați HoughCircles cu param2 = 30 și apoi cu param2 = 45."; return; }
    const rd = "h" + sim.par.param2; cel.push({ t: "t1", r: rd, c: "cor", v: String(r.cor) }, { t: "t1", r: rd, c: "fal", v: String(r.fal) }, { t: "t1", r: rd, c: "ms", v: String(ms) });
    log.cercuri = r.cercuri.map(c => [+c.x.toFixed(1), +c.y.toFixed(1), +c.r.toFixed(1)]);
  } else if (sim.metoda === "sablon") {
    if (sim.mod !== "masa") { msg.textContent = "Potrivirea după model se studiază cu plăcuța pe masa rotativă (α = 0…45°)."; return; }
    cel.push({ t: "t2", r: String(sim.alfa), c: "r", v: r.rmax.toFixed(3) }, { t: "t2", r: String(sim.alfa), c: "dp", v: r.dpoz.toFixed(1) });
    if (sim.alfa === 0 || sim.alfa === 30) { const ok = r.dpoz <= 6; cel.push({ t: "t1", r: "s" + sim.alfa, c: "cor", v: ok ? "1" : "0" }, { t: "t1", r: "s" + sim.alfa, c: "fal", v: ok ? "0" : "1" }, { t: "t1", r: "s" + sim.alfa, c: "ms", v: String(ms) }); }
    log.sablon = [+r.cx.toFixed(1), +r.cy.toFixed(1), +r.rmax.toFixed(4)];
  } else if (sim.metoda === "orb") {
    if (!r.gasit) { msg.textContent = "ORB nu a găsit plăcuța: micșorați pragul FAST sau creșteți distanța Hamming admisă."; return; }
    const u = deg360(r.unghi);
    if (sim.mod === "masa") {
      const ua = wrap180(r.unghi);
      cel.push({ t: "t2", r: String(sim.alfa), c: "ou", v: ua.toFixed(1) }, { t: "t2", r: String(sim.alfa), c: "oi", v: String(r.inliere.length) }, { t: "t2", r: String(sim.alfa), c: "om", v: String(r.potriviri.length) });
      if (sim.alfa === 30) { const ok = r.dpoz <= 6; cel.push({ t: "t1", r: "o30", c: "cor", v: ok ? "1" : "0" }, { t: "t1", r: "o30", c: "fal", v: ok ? "0" : "1" }, { t: "t1", r: "o30", c: "ung", v: ua.toFixed(1) }, { t: "t1", r: "o30", c: "ms", v: String(ms) }); }
    } else cel.push({ t: "t3", r: "poz", c: "ou", v: u.toFixed(1) });
    log.orb = [+r.cx.toFixed(1), +r.cy.toFixed(1), +u.toFixed(2), r.inliere.length, r.potriviri.length];
  } else if (sim.metoda === "rect") {
    if (sim.mod !== "lucru") { msg.textContent = "Poziția de prindere se determină pentru plăcuța adusă de bandă (scena „Poziția de lucru”)."; return; }
    const R = r.rect; cel.push({ t: "t3", r: "poz", c: "cx", v: R.cx.toFixed(1) }, { t: "t3", r: "poz", c: "cy", v: R.cy.toFixed(1) }, { t: "t3", r: "poz", c: "w", v: R.w.toFixed(1) }, { t: "t3", r: "poz", c: "h", v: R.h.toFixed(1) }, { t: "t3", r: "poz", c: "u", v: R.unghi.toFixed(1) });
    log.rect = [+R.cx.toFixed(2), +R.cy.toFixed(2), +R.w.toFixed(2), +R.h.toFixed(2), +R.unghi.toFixed(2)];
  } else { msg.textContent = "Liniile Hough nu se înregistrează: folosiți-le pentru a verifica orientarea laturilor plăcuței și a ghidajelor benzii."; return; }
  if (C.inregistreaza(ev, { log, celule: cel })) { msg.textContent = "Înregistrat în tabel (" + cel.length + " valori)."; C.mesajTemporar("Valorile au fost trecute în tabelul de determinări.", ""); indiciu(); }
}

/* ------------------------------------------------------------------ calculele din determinări */
function calculeazaL10(D) {
  const cel = { t1: {}, t2: {}, t3: {} }, rele = { t3: { poz: {} } }, v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]);
  ["h30", "h45", "s0", "s30", "o30"].forEach(k => { const a = v("t1", k, "cor"), b = v("t1", k, "fal"); cel.t1[k] = { pr: Number.isFinite(a) && Number.isFinite(b) && a + b > 0 ? fmt(a / (a + b), 2) : "" }; });
  const rs = [], qs = [], eo = [];
  ROTIRI.forEach(a => {
    const ou = v("t2", String(a), "ou"), oi = v("t2", String(a), "oi"), om = v("t2", String(a), "om"), r = v("t2", String(a), "r");
    const e = Number.isFinite(ou) ? wrap180(ou - a) : NaN, q = Number.isFinite(oi) && om > 0 ? oi / om : NaN;
    cel.t2[a] = { eo: Number.isFinite(e) ? fmt(e, 1) : "", q: Number.isFinite(q) ? fmt(q, 2) : "" };
    if (Number.isFinite(r)) rs.push([a, r]); if (Number.isFinite(q)) qs.push([a, q]); if (Number.isFinite(e)) eo.push(Math.abs(e));
  });
  const pob = num(D.date.pob), cx = v("t3", "poz", "cx"), cy = v("t3", "poz", "cy"), w = v("t3", "poz", "w"), h = v("t3", "poz", "h"), u = v("t3", "poz", "u"), ou = v("t3", "poz", "ou");
  const o = {};
  if ([cx, cy, w, h, u].every(Number.isFinite)) {
    o.thL = VIZ.unghiLaturaLunga(w, h, u); o.L = Math.max(w, h) * pob; o.l = Math.min(w, h) * pob;
    o.rob = M10.robot(cx, cy, o.thL, { X0: num(D.date.X0), Y0: num(D.date.Y0), phi: num(D.date.phi), u0: num(D.date.u0), v0: num(D.date.v0), pob });
    if (Number.isFinite(ou)) { o.dth = wrap90(ou - o.thL); o.sens = Math.abs(wrap180(ou - o.thL)) < 90 ? "același" : "opus (+180°)"; }
    cel.t3.poz = { thL: fmt(o.thL, 1), L: fmt(o.L, 2), l: fmt(o.l, 2), XR: fmt(o.rob.X, 1), YR: fmt(o.rob.Y, 1), thR: fmt(o.rob.theta, 1), dth: Number.isFinite(o.dth) ? fmt(o.dth, 1) : "" };
    if (Number.isFinite(o.dth) && Math.abs(o.dth) > 3) rele.t3.poz.dth = true;
    if (Math.abs(o.L - VIZ.PLACA.L * M10.POB) > 0.5) rele.t3.poz.L = true;
  } else cel.t3.poz = {};
  const r30 = rs.find(p => p[0] === 30), r0 = rs.find(p => p[0] === 0), lim = rs.find(p => p[1] < 0.8 && p[0] > 0);
  const h30 = [v("t1", "h30", "cor"), v("t1", "h30", "fal")], h45 = [v("t1", "h45", "cor"), v("t1", "h45", "fal")];
  const rez = [
    ["Hough, param2 = 30: corecte / false", Number.isFinite(h30[0]) ? `${h30[0]} / ${h30[1]}` : "—"],
    ["Hough, param2 = 45: corecte / false", Number.isFinite(h45[0]) ? `${h45[0]} / ${h45[1]}` : "—"],
    ["r<sub>max</sub> la 0° / la 30°", r0 || r30 ? `${r0 ? fmt(r0[1], 3) : "—"} / ${r30 ? fmt(r30[1], 3) : "—"}` : "—"],
    ["Rotirea de la care r<sub>max</sub> < 0,8", lim ? `${lim[0]}°` : "—"],
    ["Eroarea medie a unghiului ORB |θ<sub>ORB</sub> − α|", eo.length ? `${fmt(eo.reduce((s, x) => s + x, 0) / eo.length, 2)}°` : "—"],
    ["Orientarea laturii lungi θ<sub>L</sub> (10.6)", Number.isFinite(o.thL) ? `<span style="color:var(--accent)">${fmt(o.thL, 1)}°</span>` : "—"],
    ["Dimensiunile plăcuței L × l (10.7)", Number.isFinite(o.L) ? `${fmt(o.L, 2)} × ${fmt(o.l, 2)} mm` : "—"],
    ["Punctul de prindere în baza robotului (10.8)", o.rob ? `X<sub>R</sub> = ${fmt(o.rob.X, 1)} mm, Y<sub>R</sub> = ${fmt(o.rob.Y, 1)} mm, θ<sub>R</sub> = ${fmt(o.rob.theta, 1)}°` : "—"]
  ];
  const verdicte = [];
  if (Number.isFinite(h30[1]) && Number.isFinite(h45[1])) verdicte.push(h45[1] < h30[1] ? { tip: "ok", text: `Creșterea pragului acumulatorului (param2 30 → 45) a eliminat ${h30[1] - h45[1]} detecții false fără a pierde șaibe.` } : { tip: h30[1] ? "atentie" : "ok", text: h30[1] ? "Detecțiile false au rămas: restrângeți domeniul razelor sau verificați circularitatea conturului (lucrarea 8)." : "Nicio detecție falsă la param2 = 30: piulița voastră are teșitura slab conturată; comentați rolul pragului." });
  if (r0 && r30) verdicte.push({ tip: "atentie", text: `Corelația normalizată scade de la ${fmt(r0[1], 3)} (0°) la ${fmt(r30[1], 3)} (30°): potrivirea după un singur șablon nu tolerează rotația piesei.` });
  if (eo.length) { const m = eo.reduce((s, x) => s + x, 0) / eo.length; verdicte.push(m < 1.5 ? { tip: "ok", text: `ORB estimează rotația cu eroarea medie de ${fmt(m, 2)}° – metoda este invariantă la rotație.` } : { tip: "atentie", text: `Eroarea medie ORB de ${fmt(m, 2)}° este mare: puține inliere – verificați pragul FAST și distanța Hamming.` }); }
  if (Number.isFinite(o.dth)) verdicte.push(Math.abs(o.dth) <= 1.5 ? { tip: "ok", text: `Orientarea din dreptunghiul minim și cea din ORB diferă cu ${fmt(o.dth, 1)}° (sens ${o.sens}); ORB rezolvă și ambiguitatea de 180° (colțul teșit).` } : { tip: "atentie", text: `θ<sub>ORB</sub> și θ<sub>L</sub> diferă cu ${fmt(o.dth, 1)}°: verificați convenția unghiului OpenCV (10.6).` });
  if (Number.isFinite(o.L)) verdicte.push(Math.abs(o.L - 19.82) <= 0.5 ? { tip: "ok", text: `L = ${fmt(o.L, 2)} mm – în acord cu cota nominală de 19,8 mm (abaterea sub 4 px).` } : { tip: "atentie", text: `L = ${fmt(o.L, 2)} mm diferă de cota nominală de 19,8 mm: verificați scara p<sub>ob</sub> și laturile dreptunghiului.` });
  return {
    celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Influența rotirii piesei: r<sub>max</sub>(α) și fracțiunea de inliere ORB",
    grafic: { xmin: 0, xmax: 45, xticks: ROTIRI, ymin: 0, ymax: 1, yticks: [0, 0.2, 0.4, 0.6, 0.8, 1], xlab: "α [°]", ylab: "r_max  ·  inliere/potriviri", serii: [
      { tip: "linie", pts: rs, culoare: 0 }, { tip: "pct", pts: rs, culoare: 0 }, { tip: "linie", pts: qs, culoare: 1, punctat: true }, { tip: "pct", pts: qs, culoare: 1 }, { tip: "linie", pts: [[0, 0.8], [45, 0.8]], culoare: 2, punctat: true, gros: 1 }] },
    legenda: [["r<sub>max</sub> – potrivirea după model", "var(--serie-0)", "pct"], ["inliere / potriviri – ORB", "var(--serie-1)", "pct"], ["pragul uzual de acceptare 0,8", "var(--serie-2)"]],
    principal: { eticheta: "theta_L", valoare: Number.isFinite(o.thL) ? +o.thL.toFixed(1) : null }, o
  };
}

/* ------------------------------------------------------------------ conținut didactic */
const FIG_HOUGH = `<svg viewBox="0 0 640 230" role="img" aria-label="Dreapta în forma normală și sinusoidele din spațiul parametrilor" style="max-width:640px;width:100%;background:var(--suprafata);border:1px solid var(--linie-tare);border-radius:8px">
<g font-family="system-ui,sans-serif" font-size="12" fill="currentColor">
<text x="14" y="20" font-weight="700">Imaginea (x, y)</text><text x="344" y="20" font-weight="700">Spațiul parametrilor (θ, ρ)</text>
<line x1="20" y1="40" x2="290" y2="40" stroke="currentColor"/><line x1="20" y1="40" x2="20" y2="215" stroke="currentColor"/><text x="282" y="54">x</text><text x="26" y="212">y</text>
<line x1="70" y1="215" x2="270" y2="60" stroke="#e8590c" stroke-width="3"/>
<line x1="20" y1="40" x2="123.5" y2="173.5" stroke="#1d4f91" stroke-width="2" stroke-dasharray="5 4"/><path d="M114 161.6 L 125.9 152.4 L 135.3 164.3" fill="none" stroke="#1d4f91"/><text x="58" y="112" fill="#1d4f91">ρ</text>
<path d="M60 40 A 40 40 0 0 1 44.5 71.6" fill="none" stroke="#1d4f91"/><text x="60" y="66" fill="#1d4f91">θ</text>
<circle cx="135" cy="165" r="4.5" fill="#107c10"/><circle cx="200" cy="114" r="4.5" fill="#8764b8"/><circle cx="250" cy="76" r="4.5" fill="#ca5010"/>
<line x1="340" y1="125" x2="630" y2="125" stroke="currentColor"/><line x1="350" y1="30" x2="350" y2="215" stroke="currentColor"/><text x="616" y="140">θ</text><text x="356" y="40">ρ</text>
<path d="M350 70 C 420 30, 470 40, 520 100 S 600 200, 630 190" fill="none" stroke="#107c10" stroke-width="2"/>
<path d="M350 50 C 410 40, 480 60, 520 100 S 590 175, 630 200" fill="none" stroke="#8764b8" stroke-width="2"/>
<path d="M350 95 C 430 25, 470 50, 520 100 S 610 160, 630 165" fill="none" stroke="#ca5010" stroke-width="2"/>
<circle cx="520" cy="100" r="7" fill="none" stroke="#e8590c" stroke-width="2.5"/><text x="530" y="92" fill="#e8590c">maxim: (θ₀, ρ₀)</text>
</g></svg>`;
const FIG_ROBOT = `<svg viewBox="0 0 640 220" role="img" aria-label="Sistemul de coordonate al imaginii și baza robotului" style="max-width:640px;width:100%;background:var(--suprafata);border:1px solid var(--linie-tare);border-radius:8px">
<g font-family="system-ui,sans-serif" font-size="12" fill="currentColor">
<rect x="330" y="30" width="190" height="142" fill="none" stroke="currentColor" stroke-dasharray="4 3"/><text x="336" y="24">câmpul vizual al camerei (512 × 384 px)</text>
<line x1="330" y1="30" x2="380" y2="30" stroke="#e8590c" stroke-width="3"/><line x1="330" y1="30" x2="330" y2="80" stroke="#e8590c" stroke-width="3"/><text x="384" y="46" fill="#e8590c">u</text><text x="336" y="92" fill="#e8590c">v</text>
<circle cx="425" cy="101" r="4" fill="#107c10"/><text x="432" y="100" fill="#107c10">(u₀, v₀)</text>
<g transform="translate(470 120) rotate(-28)"><rect x="-38" y="-14" width="76" height="28" rx="2" fill="#9aa6b2" stroke="currentColor"/></g><text x="452" y="160">plăcuța: (u, v), θ_L</text>
<circle cx="80" cy="110" r="22" fill="none" stroke="currentColor" stroke-width="2"/><text x="56" y="150">baza robotului</text>
<line x1="80" y1="110" x2="150" y2="110" stroke="#1d4f91" stroke-width="3"/><line x1="80" y1="110" x2="80" y2="40" stroke="#1d4f91" stroke-width="3"/><text x="154" y="114" fill="#1d4f91">X_R</text><text x="86" y="44" fill="#1d4f91">Y_R</text>
<path d="M102 110 L 225 70 L 318 98" fill="none" stroke="#8764b8" stroke-width="7" stroke-linecap="round" opacity=".75"/><circle cx="225" cy="70" r="7" fill="#8764b8"/>
<text x="120" y="200">[X_R, Y_R] = [X₀, Y₀] + p_ob · R(φ) · diag(1, −1) · [u − u₀, v − v₀]</text>
</g></svg>`;

const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li>
<li>În celula robotizată nu se intră cât timp robotul este alimentat; coordonatele calculate se verifică întâi în simulare, apoi la viteză redusă (mod T1).</li></ul></div>
<h2>10.1. Scopul lucrării</h2>
<p>Detectarea liniilor și a cercurilor cu transformata Hough, localizarea pieselor prin potrivire după model (corelația normalizată) și după trăsături locale (ORB), determinarea poziției și a orientării unei piese cu dreptunghiul de arie minimă și transformarea lor în coordonatele de prindere ale unui robot. Lucrarea corespunde capitolului 12 al cursului (descriptori, transformata Hough, potrivirea după model) și folosește rezultatele lucrărilor 5 (muchii), 8 (analiza obiectelor) și 9 (scara p<sub>ob</sub>).</p>
<h2>10.2. Noțiuni teoretice</h2>
<h3>Transformata Hough pentru drepte</h3>
<p>Transformata Hough transformă fiecare punct de muchie într-o curbă în spațiul parametrilor formei căutate; parametrii formelor prezente în imagine apar ca maxime ale unui <i>acumulator</i>. Pentru o dreaptă se folosește forma normală, cu ρ distanța de la origine la dreaptă și θ unghiul normalei; fiecare punct (x, y) votează pentru toate perechile (θ, ρ) ale dreptelor care trec prin el, adică pe o sinusoidă (Fig. 10.1). Punctele coliniare dau sinusoide care se intersectează în același punct (θ<sub>0</sub>, ρ<sub>0</sub>).</p>
${EC("ρ = x · cos θ + y · sin θ", "10.1")}
<figure>${FIG_HOUGH}<figcaption>Fig. 10.1. Dreapta în forma normală (ρ, θ) și sinusoidele punctelor ei în spațiul parametrilor</figcaption></figure>
<p>Acumulatorul are N<sub>θ</sub> = 180°/Δθ coloane și N<sub>ρ</sub> = 2·√(M² + N²)/Δρ + 1 rânduri. <code>cv2.HoughLines</code> întoarce perechile (ρ, θ) cu cel puțin <i>threshold</i> voturi; varianta probabilistică <code>cv2.HoughLinesP</code> întoarce segmente, cu lungimea minimă <i>minLineLength</i> și golul maxim <i>maxLineGap</i> între punctele aceluiași segment. Direcția segmentului este θ − 90°.</p>
<h3>Transformata Hough pentru cercuri</h3>
${EC("(x − a)² + (y − b)² = r²", "10.2")}
<p>Un cerc are trei parametri (a, b, r); acumulatorul 3D ar fi foarte mare, de aceea OpenCV folosește metoda gradientului (<code>HOUGH_GRADIENT</code>): pe imaginea filtrată median se detectează muchiile Canny (pragul superior <i>param1</i>, cel inferior param1/2), iar fiecare punct de muchie votează pentru centre de-a lungul direcției gradientului, la distanțe între <i>minRadius</i> și <i>maxRadius</i>. Centrele sunt maximele acumulatorului 2D (cu rezoluția redusă de <i>dp</i> ori) care depășesc <i>param2</i> și sunt la cel puțin <i>minDist</i> unul de altul; raza se alege apoi din histograma distanțelor punctelor de muchie față de centru. Un <i>param2</i> mic dă detecții false (de exemplu pe teșitura circulară a unei piulițe hexagonale), unul mare pierde cercurile incomplete.</p>
<h3>Potrivirea după model (template matching)</h3>
<p>Șablonul T (w × h pixeli) se deplasează peste imagine și pentru fiecare poziție se calculează coeficientul de corelație normalizat, insensibil la variațiile liniare de luminozitate și contrast; valoarea maximă (apropiată de 1) indică poziția piesei:</p>
${EC(`R(x, y) = ${FR("Σ [T(x′, y′) − T̄] · [I(x + x′, y + y′) − Ī]", "√( Σ [T − T̄]² · Σ [I − Ī]² )")}`, "10.3")}
<p>Metoda nu tolerează rotații mari și modificări de scară: la rotirea piesei, pixelii șablonului nu se mai suprapun peste aceiași pixeli ai piesei și R scade rapid. Pentru piese rotite se caută cu un set de șabloane rotite (cost proporțional cu numărul unghiurilor) sau se folosesc trăsăturile locale. Calculul se accelerează cu imaginile integrale (sumele pe fereastră în timp constant) și cu piramida de imagini (căutare grosieră la rezoluție mică, rafinare la rezoluție completă).</p>
<h3>Trăsături locale: ORB</h3>
<p>ORB (Oriented FAST and Rotated BRIEF) detectează colțuri cu testul FAST (pe cercul de 16 pixeli din jurul candidatului există cel puțin 9 pixeli consecutivi mai luminoși sau mai întunecați cu un prag t), le ordonează după răspunsul Harris și le atribuie o orientare din centroidul de intensitate al vecinătății:</p>
${EC("m<sub>pq</sub> = Σ x<sup>p</sup> · y<sup>q</sup> · I(x, y); &nbsp;&nbsp; θ<sub>k</sub> = atan2(m<sub>01</sub>, m<sub>10</sub>)", "10.4")}
<p>Descriptorul BRIEF are 256 de biți, fiecare rezultat din compararea intensităților a două puncte dintr-o vecinătate 31 × 31; perechile se rotesc cu θ<sub>k</sub>, deci descriptorul este invariant la rotație. Descriptorii se compară cu distanța Hamming (numărul de biți diferiți), cu potrivirea „brute force” și verificarea încrucișată. Din perechile potrivite se estimează transformarea dintre model și imagine (rotația θ, translația, scara) cu RANSAC: se aleg aleator două perechi, se calculează transformarea, se numără perechile compatibile (inlierele) și se păstrează transformarea cu cele mai multe inliere.</p>
${EC("u′ = s · (u · cos θ − v · sin θ) + t<sub>x</sub>; &nbsp;&nbsp; v′ = s · (u · sin θ + v · cos θ) + t<sub>y</sub>", "10.5")}
<h3>Poziția și orientarea din dreptunghiul de arie minimă</h3>
<p><code>cv2.minAreaRect</code> întoarce centrul, laturile (w, h) și unghiul dreptunghiului de arie minimă care încadrează conturul piesei (calculat pe înfășurătoarea convexă, cu metoda „calipers rotitori”). În OpenCV ≥ 4.5 unghiul este în intervalul (0°, 90°] și este unghiul laturii w față de axa x; în versiunile mai vechi era în [−90°, 0°). Orientarea laturii lungi (în coordonatele imaginii, cu axa y în jos, adică unghi pozitiv în sens orar pe ecran) se obține indiferent de convenție cu:</p>
${EC("θ<sub>L</sub> = θ<sub>cv</sub> dacă w ≥ h; &nbsp; θ<sub>L</sub> = θ<sub>cv</sub> + 90° dacă w < h &nbsp; (modulo 180°)", "10.6")}
${EC("L = max(w, h) · p<sub>ob</sub>; &nbsp;&nbsp; l = min(w, h) · p<sub>ob</sub>", "10.7")}
<p>Dreptunghiul nu deosebește orientările θ și θ + 180°; pentru o piesă nesimetrică (plăcuța are un colț teșit și un marcaj DataMatrix) sensul se obține din ORB sau din poziția unui detaliu (gaura mare, colțul teșit).</p>
<h3>Transformarea în coordonatele robotului (calibrarea mână–ochi)</h3>
<p>Pentru o cameră fixă, perpendiculară pe planul de lucru, legătura dintre pixelul (u, v) și punctul (X<sub>R</sub>, Y<sub>R</sub>) din baza robotului este o transformare plană, determinată prin calibrarea mână–ochi (robotul atinge cu scula câteva repere văzute de cameră): centrul imaginii (u<sub>0</sub>, v<sub>0</sub>) corespunde punctului (X<sub>0</sub>, Y<sub>0</sub>), iar axa u a imaginii face unghiul φ cu axa X<sub>R</sub> (Fig. 10.2). Camera privește în jos (axa ei optică este opusă axei Z<sub>R</sub>), de aceea sistemul (u, v) – cu v în jos – și sistemul (X<sub>R</sub>, Y<sub>R</sub>) privit de deasupra au orientări opuse: transformarea conține, pe lângă rotație, o simetrie, iar unghiurile măsurate în imagine (pozitive în sens orar pe ecran) își schimbă semnul:</p>
${EC("X<sub>R</sub> = X<sub>0</sub> + p<sub>ob</sub> · [(u − u<sub>0</sub>) · cos φ + (v − v<sub>0</sub>) · sin φ]", "10.8")}
${EC("Y<sub>R</sub> = Y<sub>0</sub> + p<sub>ob</sub> · [(u − u<sub>0</sub>) · sin φ − (v − v<sub>0</sub>) · cos φ]; &nbsp;&nbsp; θ<sub>R</sub> = φ − θ<sub>L</sub>", "10.9")}
<figure>${FIG_ROBOT}<figcaption>Fig. 10.2. Sistemul de coordonate al imaginii și baza robotului; transformarea mână–ochi</figcaption></figure>
<p>Pentru un graifer paralel orientările θ<sub>R</sub> și θ<sub>R</sub> ± 180° sunt echivalente, de aceea unghiul sculei se aduce în intervalul (−90°, 90°], ca robotul să rotească încheietura cât mai puțin.</p>
<h2>10.3. Aparatură și programe</h2>
<ul><li>Standul de viziune: cameră industrială USB3 Vision 1920 × 1200 (în laboratorul virtual: imagine 512 × 384 px), obiectiv de 16 mm, inel LED, scara în planul pieselor p<sub>ob</sub> = 0,1406 mm/px (lucrarea 9).</li>
<li>Piese de test: 3 șaibe mari (Ø 11,2 mm), 2 șaibe mici (Ø 7,9 mm), o piuliță hexagonală M4 și plăcuța de 19,8 × 8,6 mm cu două găuri, colț teșit și marcaj DataMatrix; masă rotativă gradată pentru rotirea plăcuței.</li>
<li>PC cu Python 3, OpenCV, NumPy, Matplotlib; robotul de sortare (SCARA) cu calibrarea mână–ochi dată în „Date de lucru”.</li></ul>
<h2>10.4. Modul de lucru</h2>
<ol><li>Bifați pregătirea standului. Cu scena „Poziția de lucru”, alegeți „Hough – cercuri”; rulați cu param2 = 30 și apoi 45 (param1 = 110, minRadius = 20, maxRadius = 50, minDist = 50, dp = 1,2) și înregistrați detecțiile corecte și false (Tabelul 10.1). Variați param2 și domeniul razelor și urmăriți acumulatorul.</li>
<li>Alegeți „Hough – linii” și identificați segmentele laturilor plăcuței și ale ghidajelor benzii; comparați θ − 90° cu orientarea plăcuței.</li>
<li>Treceți la scena „Masa rotativă”. Pentru α = 0°, 5°, 10°, 20°, 30° și 45° rulați „Potrivire după model” și înregistrați r<sub>max</sub> și abaterea poziției (Tabelul 10.2).</li>
<li>Pentru aceleași rotiri rulați „Trăsături ORB” și înregistrați unghiul estimat, inlierele și potrivirile.</li>
<li>Reveniți la „Poziția de lucru”: rulați „Dreptunghi minim” și înregistrați centrul, laturile și unghiul (Tabelul 10.3); rulați ORB și înregistrați orientarea θ<sub>ORB</sub>. Calculați θ<sub>L</sub>, L, l și coordonatele de prindere pentru robot (10.6)…(10.9).</li>
<li>În tabul „Robotul” urmăriți sortarea pieselor cu lista de prindere calculată; pe standul real refaceți pașii cu programul de mai jos.</li><li>Opțional, cu imagini reale: la „Sursa imaginii” alegeți „Camera” (camera laptopului, o cameră USB sau camera de acțiune a standului în modul webcam) sau „Fotografie din fișier”. Capturați piesele, alegeți șablonul trăgând un dreptunghi pe imagine, rotiți piesa și repetați captura; comparați comportarea metodelor pe imaginea reală cu cea din scena virtuală. Detecțiile corecte și false se numără de voi; tabelele rămân cele din scena individuală.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np
g = cv2.imread("piese.png", 0)
c = cv2.HoughCircles(cv2.medianBlur(g, 5), cv2.HOUGH_GRADIENT, dp=1.2, minDist=50,
                     param1=110, param2=30, minRadius=20, maxRadius=50)
e = cv2.Canny(cv2.GaussianBlur(g, (5, 5), 0), 40, 110)
L = cv2.HoughLinesP(e, 1, np.pi / 180, threshold=60, minLineLength=40, maxLineGap=6)
R = cv2.matchTemplate(g, sablon, cv2.TM_CCOEFF_NORMED); _, rmax, _, poz = cv2.minMaxLoc(R)
orb = cv2.ORB_create(400, fastThreshold=20)
k1, d1 = orb.detectAndCompute(sablon, None); k2, d2 = orb.detectAndCompute(g, None)
m = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True).match(d1, d2)
src = np.float32([k1[x.queryIdx].pt for x in m]); dst = np.float32([k2[x.trainIdx].pt for x in m])
A, inl = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=3)
theta = np.degrees(np.arctan2(A[1, 0], A[0, 0]))          # orientarea ORB
_, b = cv2.threshold(cv2.GaussianBlur(g, (5, 5), 0), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
cnt, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
(cx, cy), (w, h), a = cv2.minAreaRect(max(cnt, key=cv2.contourArea))
thL = (a if w >= h else a + 90) % 180                       # (10.6)</pre>
<h2>10.7. Interpretarea rezultatelor</h2>
<ul><li>Cum influențează param2 numărul de detecții false? De ce piulița hexagonală poate fi detectată drept cerc?</li>
<li>De ce corelația normalizată scade la rotirea piesei? De la ce unghi localizarea devine nesigură?</li>
<li>Ce avantaje și dezavantaje are metoda cu trăsături față de potrivirea după model (robustețe, timp de calcul, piese fără textură)?</li>
<li>De ce dreptunghiul minim nu poate deosebi θ de θ + 180° și cum se rezolvă ambiguitatea?</li></ul>
<h2>10.8. Relevanță practică</h2>
<p>Localizarea pieselor este baza aplicațiilor „pick and place” și „bin picking” cu roboți, a alinierii plăcilor electronice la plasarea componentelor (marcajele fiduciale se găsesc cu Hough sau cu potrivire după model) și a verificării poziției etichetelor, capacelor și găurilor. Bibliotecile industriale (Cognex PatMax, HALCON shape-based matching) folosesc potrivirea după forma muchiilor, tolerantă la rotație, scară și acoperire parțială. Transformata Hough se folosește și la detectarea benzilor de rulare, a marcajelor rutiere și a containerelor în imaginile camerelor de la macaralele portuare.</p>`;

function htmlProbleme() {
  return `<h2>Exemplu rezolvat</h2>
<p>Pe imaginea pieselor de test, <code>HoughCircles</code> cu param2 = 30 găsește 6 cercuri: cele 5 șaibe (razele 27…39 px, față de 28 și 40 px reale) și un cerc fals pe piulița hexagonală. Detecția falsă se elimină crescând param2 la 45, restrângând domeniul razelor sau verificând circularitatea conturului (lucrarea 8: 0,84 pentru piuliță, față de 0,91 pentru șaibe).</p>
<p>Plăcuța a fost rotită cu 23°. O versiune mai veche a OpenCV (unghi în [−90°, 0°)) dă pentru dreptunghiul minim centrul (129,5; 99,5) px, laturile w = 60,9 px și h = 141,5 px și unghiul −67,3°. Cum w < h:</p>
${EC("θ<sub>L</sub> = −67,3° + 90° = 22,7°", "10.10")}
${EC("L = 141,5 · 0,1406 = 19,9 mm; &nbsp; l = 60,9 · 0,1406 = 8,56 mm", "10.11")}
<p>Eroarea unghiulară este de 0,3°. OpenCV ≥ 4.5 dă pentru același contur (141,5 × 60,9) și 22,7°, deci același θ<sub>L</sub>. Cu calibrarea mână–ochi X<sub>0</sub> = 400 mm, Y<sub>0</sub> = 0, φ = 90°, (u<sub>0</sub>, v<sub>0</sub>) = (256, 192):</p>
${EC("X<sub>R</sub> = 400 + 0,1406 · [(129,5 − 256) · 0 + (99,5 − 192) · 1] = 400 − 13,0 = 387,0 mm", "10.12")}
${EC("Y<sub>R</sub> = 0 + 0,1406 · [(129,5 − 256) · 1 − (99,5 − 192) · 0] = −17,8 mm; &nbsp; θ<sub>R</sub> = 90° − 22,7° = 67,3°", "10.13")}
<p><button type="button" data-scenariu="exemplu">Reproduce exemplul în simulator (plăcuța rotită cu 23°, dreptunghiul minim)</button></p>
<div class="problema"><h3>Problema 1</h3><p>Punctele de muchie (100; 0), (100; 50) și (100; 200) aparțin unei drepte verticale. Ce valori (θ, ρ) are maximul acumulatorului? Ce valoare de ρ dă punctul (100; 50) pentru θ = 45°?</p>
<details class="sol"><summary>Rezolvare</summary><p>Normala dreptei x = 100 este orizontală: θ = 0°, ρ = 100 px; toate cele trei sinusoide trec prin (0°, 100). Pentru θ = 45°: ρ = 100·0,707 + 50·0,707 = 106,1 px.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Imaginea are 512 × 384 px. Câte celule are acumulatorul Hough pentru drepte cu Δθ = 1° și Δρ = 1 px? Dar acumulatorul centrelor de cercuri cu dp = 1,2?</p>
<details class="sol"><summary>Rezolvare</summary><p>ρ<sub>max</sub> = √(512² + 384²) = 640 px; N<sub>ρ</sub> = 2·640 + 1 = 1281, N<sub>θ</sub> = 180 → 230 580 de celule. Centrele: ⌈512/1,2⌉ · ⌈384/1,2⌉ = 427 · 320 = 136 640 de celule; un acumulator 3D cu 31 de raze ar avea de 31 de ori mai multe.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Șablonul are 76 × 37 px (la jumătate de rezoluție), imaginea 256 × 192 px. Câte înmulțiri cere corelația directă? De câte ori scade efortul la rezoluție completă dacă se caută doar ±3 px în jurul maximului găsit?</p>
<details class="sol"><summary>Rezolvare</summary><p>Poziții: (256 − 76 + 1)·(192 − 37 + 1) = 181·156 = 28 236; înmulțiri: 28 236 · 2812 ≈ 7,9·10⁷. La rezoluție completă căutarea exhaustivă ar avea (512 − 153 + 1)·(384 − 73 + 1) = 112 320 poziții × 11 169 ≈ 1,25·10⁹ înmulțiri (de 16 ori mai mult); rafinarea pe 7 × 7 poziții adaugă doar 49 · 11 169 ≈ 5,5·10⁵.</p></details></div>
<div class="problema"><h3>Problema 4</h3><p>Graiferul robotului poate roti încheietura între −90° și +90°. Orientarea calculată cu (10.9) este θ<sub>R</sub> = 127°. Ce unghi se trimite robotului pentru o plăcuță simetrică? Dar dacă plăcuța trebuie așezată cu colțul teșit într-o poziție dată?</p>
<details class="sol"><summary>Rezolvare</summary><p>Pentru o piesă simetrică θ și θ − 180° sunt echivalente: se trimite 127° − 180° = −53°. Dacă sensul contează (colțul teșit), robotul prinde la −53°, dar la depunere rotește piesa cu 180° în plus (sau se alege prinderea și depunerea din orientarea completă dată de ORB, 0…360°).</p></details></div>`;
}
const INTREBARI = [
  ["Care este principiul transformatei Hough?", "Fiecare punct de muchie votează, într-un acumulator, pentru toți parametrii formelor care trec prin el; formele prezente în imagine apar ca maxime ale acumulatorului (pentru drepte – intersecția sinusoidelor ρ = x·cos θ + y·sin θ)."],
  ["Ce parametri are transformata Hough pentru cerc și cum reduce OpenCV dimensiunea acumulatorului?", "Centrul (a, b) și raza r. Metoda HOUGH_GRADIENT votează numai centrele, de-a lungul direcției gradientului, într-un acumulator 2D; raza se alege ulterior din histograma distanțelor."],
  ["Ce este corelația normalizată și de ce este insensibilă la luminozitate?", "Coeficientul de corelație dintre șablon și fereastra din imagine, cu mediile scăzute și împărțit la abaterile standard: o variație liniară a intensității (I → a·I + b) nu schimbă valoarea lui R."],
  ["Ce sunt trăsăturile ORB?", "Colțuri FAST ordonate după răspunsul Harris, cu orientarea dată de centroidul de intensitate și descriptor binar BRIEF de 256 biți rotit cu această orientare; se compară cu distanța Hamming."],
  ["Cum se determină orientarea unei piese din imagine?", "Din dreptunghiul de arie minimă (modulo 180°), din momentele de ordinul doi (lucrarea 8), din liniile Hough ale laturilor sau din transformarea estimată cu trăsături (ORB + RANSAC), care dă orientarea completă 0…360°."],
  ["De ce este necesar RANSAC după potrivirea descriptorilor?", "O parte din potriviri sunt greșite (detalii asemănătoare pe alte piese, colțuri repetitive); RANSAC estimează transformarea numai din perechile compatibile între ele și elimină potrivirile aberante."]
];
const TEST = [
  { q: "În forma normală a dreptei ρ = x·cos θ + y·sin θ, un punct al imaginii devine în spațiul (θ, ρ):", o: ["un punct", "o dreaptă", "o sinusoidă", "un cerc"], c: 2, e: "Pentru (x, y) fixat, ρ(θ) = x·cos θ + y·sin θ este o sinusoidă." },
  { q: "Crescând param2 în HoughCircles:", o: ["apar mai multe cercuri false", "scad detecțiile false, dar se pot pierde cercurile incomplete", "se schimbă raza cercurilor", "crește rezoluția acumulatorului"], c: 1, e: "param2 este pragul de voturi pentru centre." },
  { q: "Corelația normalizată R pentru o potrivire perfectă (I = a·T + b, a > 0) este:", o: ["0", "a", "1", "255"], c: 2, e: "R este invariant la transformări liniare ale intensității și atinge valoarea maximă 1." },
  { q: "Descriptorii ORB se compară cu:", o: ["distanța euclidiană", "distanța Hamming", "corelația normalizată", "distanța Mahalanobis"], c: 1, e: "Descriptorii sunt binari (256 biți): se numără biții diferiți (XOR + popcount)." },
  { q: "cv2.minAreaRect (OpenCV ≥ 4.5) întoarce (141,5 × 60,9) și 22,7°. Orientarea laturii lungi este:", o: ["22,7°", "−67,3°", "112,7°", "67,3°"], c: 0, e: "w ≥ h, deci θ_L = θ_cv = 22,7° (10.6)." },
  { q: "Pentru o cameră fixă deasupra mesei, legătura dintre pixeli și coordonatele robotului se stabilește prin:", o: ["calibrarea intrinsecă a camerei", "calibrarea mână–ochi", "egalizarea histogramei", "transformata Fourier"], c: 1, e: "Calibrarea mână–ochi (hand–eye) dă transformarea dintre sistemul camerei și baza robotului." }
];

/* ------------------------------------------------------------------ aplicația: robotul SCARA de sortare */
const ROB = { l1: 275, l2: 225, q: [0.4, 1.2], tinta: null, faza: 0, t: 0, lista: [], idx: 0, luate: new Set(), tine: null, viteza: 1, ruleaza: false, ciclu: 0, cosuri: { placa: [215, 150], mare: [215, -150], mica: [330, -150] } };
function ik(X, Y) { const d2 = X * X + Y * Y, c2 = (d2 - ROB.l1 ** 2 - ROB.l2 ** 2) / (2 * ROB.l1 * ROB.l2); if (Math.abs(c2) > 1) return null; const q2 = Math.acos(c2), q1 = Math.atan2(Y, X) - Math.atan2(ROB.l2 * Math.sin(q2), ROB.l1 + ROB.l2 * Math.cos(q2)); return [q1, q2]; }
function listaPrindere(C) {
  const pp = Object.assign({}, C.P), S = VIZ.scena(pp, null), img = VIZ.randeaza(S), Rp = VIZ.localizarePlaca(img), Hc = VIZ.houghCercuri(img, { dp: 1.2, minDist: 50, param1: 110, param2: 45, minR: 20, maxR: 50 }), L = [];
  if (Rp) { const R = Rp.rect, th = VIZ.unghiLaturaLunga(R.w, R.h, R.unghi), r = M10.robot(R.cx, R.cy, th, C.P); L.push({ tip: "placa", nume: "plăcuță", u: R.cx, v: R.cy, th, X: r.X, Y: r.Y, thR: r.theta, w: R.w, h: R.h }); }
  Hc.cercuri.forEach(c => { const r = M10.robot(c.x, c.y, 0, C.P); L.push({ tip: c.r > 34 ? "mare" : "mica", nume: c.r > 34 ? "șaibă mare" : "șaibă mică", u: c.x, v: c.y, r: c.r, X: r.X, Y: r.Y, thR: 0 }); });
  return { lista: L, img, S };
}
const APLICATII = {
  titluTab: "Robotul (pick and place)",
  html: `<div class="card"><h2>Sortarea pieselor cu robotul SCARA</h2>
  <p>Lista de prindere se calculează din imaginea poziției de lucru: plăcuța cu dreptunghiul minim (10.6)…(10.9), șaibele cu HoughCircles (param2 = 45). Robotul SCARA (brațe de 275 și 225 mm) primește coordonatele (X<sub>R</sub>, Y<sub>R</sub>) și unghiul sculei θ<sub>R</sub>, prinde piesele și le depune în containerele pe tipuri. Piulița nu este în listă: nu este cerc și nici nu se potrivește cu modelul plăcuței – ar avea nevoie de propriul model.</p>
  <div class="rand-butoane"><button type="button" class="primar" id="rob-start">▶ Pornește ciclul</button><button type="button" id="rob-stop">⏸ Oprește</button><button type="button" id="rob-reset">↺ Piesele din nou pe bandă</button>
  <label class="camp" style="max-width:220px">Viteza <select id="rob-viteza"><option value="0.5">50 % (T1)</option><option value="1" selected>100 %</option><option value="2">200 %</option></select></label></div>
  <canvas id="cv-robot" class="viz-canvas" width="1000" height="460" aria-label="Celula robotizată: banda cu piesele, câmpul vizual al camerei, robotul SCARA și containerele"></canvas>
  <div class="tabel-scroll"><table class="tabel" id="tb-prindere"></table></div>
  <p class="nota" id="rob-stare"></p></div>`,
  init(C) {
    const pl = () => { const r = listaPrindere(C); ROB.lista = r.lista; ROB.img = r.img; ROB.luate = new Set(); ROB.depuse = []; ROB.idx = 0; ROB.faza = 0; ROB.tine = null; ROB.ciclu = 0; ROB.tinta = null; tabelPrindere(C); };
    pl(); ROB.reinit = pl;
    $("#rob-start").addEventListener("click", () => { if (ROB.idx >= ROB.lista.length) pl(); ROB.ruleaza = true; });
    $("#rob-stop").addEventListener("click", () => { ROB.ruleaza = false; });
    $("#rob-reset").addEventListener("click", () => { ROB.ruleaza = false; pl(); APLICATII.redeseneaza(C); });
    $("#rob-viteza").addEventListener("change", e => { ROB.viteza = +e.target.value; });
  },
  cadru(dt, C) {
    if (!ROB.img) return;
    if (ROB.ruleaza && ROB.idx < ROB.lista.length) {
      const p = ROB.lista[ROB.idx], cos = ROB.cosuri[p.tip], dur = [1.1, 0.35, 1.1, 0.3][ROB.faza] / ROB.viteza;
      if (!ROB.tinta) { const T = ROB.faza === 0 ? [p.X, p.Y] : ROB.faza === 2 ? cos : null; ROB.start = ROB.q.slice(); ROB.tinta = T ? ik(T[0], T[1]) : ROB.q.slice(); ROB.t = 0; }
      ROB.t += dt; ROB.ciclu += dt; const f = Math.min(1, ROB.t / dur), s = f * f * (3 - 2 * f);
      if (ROB.tinta) ROB.q = [0, 1].map(k => ROB.start[k] + (ROB.tinta[k] - ROB.start[k]) * s);
      if (f >= 1) {
        if (ROB.faza === 1) { ROB.tine = p; ROB.luate.add(ROB.idx); }
        if (ROB.faza === 3) { ROB.tine = null; (ROB.depuse = ROB.depuse || []).push(p); ROB.idx++; }
        ROB.faza = (ROB.faza + 1) % 4; ROB.tinta = null;
        if (ROB.idx >= ROB.lista.length) { ROB.ruleaza = false; $("#rob-stare").textContent = `Ciclu terminat: ${ROB.lista.length} piese sortate în ${fmt(ROB.ciclu, 1)} s (la viteza aleasă).`; }
      }
      if (ROB.ruleaza) $("#rob-stare").textContent = `Piesa ${ROB.idx + 1}/${ROB.lista.length} (${p.nume}): ${["deplasare la (X_R; Y_R)", "coborâre și prindere, θ_R = " + fmt(p.thR, 1) + "°", "deplasare la container", "depunere"][ROB.faza]} · q₁ = ${fmt(ROB.q[0] / VIZ.RAD, 1)}°, q₂ = ${fmt(ROB.q[1] / VIZ.RAD, 1)}°`;
    }
    APLICATII.redeseneaza(C);
  },
  redeseneaza(C) {
    const cv = $("#cv-robot"); if (!cv || !ROB.img || !cv.getClientRects().length) return;
    const g = cv.getContext("2d"), Wc = cv.width, Hc = cv.height, s = 1.25, ox = 50, oy = Hc / 2, X = x => ox + s * x, Y = y => oy - s * y, Pp = C.P, f = Pp.phi * VIZ.RAD;
    const intunecat = document.documentElement.getAttribute("data-theme") === "dark" || (!document.documentElement.getAttribute("data-theme") && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = intunecat ? "#141b24" : "#eef2f6"; g.fillRect(0, 0, Wc, Hc);
    // raza de acțiune
    g.strokeStyle = intunecat ? "#33404f" : "#c8d1db"; g.setLineDash([6, 5]); g.beginPath(); g.arc(X(0), Y(0), s * (ROB.l1 + ROB.l2), -1.35, 1.35); g.stroke(); g.setLineDash([]);
    // banda și imaginea camerei, așezate cu transformarea mână–ochi (10.8)
    const a = s * Pp.pob * Math.cos(f), b = -s * Pp.pob * Math.sin(f), c = s * Pp.pob * Math.sin(f), d = s * Pp.pob * Math.cos(f);
    const e = X(Pp.X0) - a * Pp.u0 - c * Pp.v0, ff = Y(Pp.Y0) - b * Pp.u0 - d * Pp.v0;
    if (!ROB.tmp) ROB.tmp = document.createElement("canvas");
    const t = ROB.tmp, cheieT = ROB.luate.size + "|" + ROB.lista.length + "|" + C.P.seed;
    if (ROB.tmpCheie !== cheieT || ROB.tmpImg !== ROB.img) { ROB.tmpCheie = cheieT; ROB.tmpImg = ROB.img; laCanvas(t, ROB.img, W, H); const gt = t.getContext("2d");
    ROB.luate.forEach(i => { const p = ROB.lista[i]; gt.fillStyle = "rgb(55,55,55)"; gt.beginPath(); if (p.tip === "placa") { gt.save(); gt.translate(p.u, p.v); gt.rotate(p.th * VIZ.RAD); gt.fillRect(-74, -34, 148, 68); gt.restore(); } else { gt.arc(p.u, p.v, p.r + 3, 0, 2 * Math.PI); gt.fill(); } }); }
    g.setTransform(a, b, c, d, e, ff); g.drawImage(t, 0, 0); g.strokeStyle = "#ffd23f"; g.lineWidth = 3 / (s * Pp.pob); g.strokeRect(0, 0, W, H); g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = intunecat ? "#cbd5e1" : "#334155"; g.font = "12px system-ui, sans-serif"; g.fillText("câmpul vizual", X(Pp.X0) - 36, Y(Pp.Y0) - s * 42);
    // containerele
    Object.entries(ROB.cosuri).forEach(([k, q]) => { g.strokeStyle = intunecat ? "#7fa8e0" : "#1d4f91"; g.lineWidth = 2; g.strokeRect(X(q[0]) - 34, Y(q[1]) - 26, 68, 52); g.fillStyle = g.strokeStyle; g.fillText({ placa: "plăcuțe", mare: "șaibe mari", mica: "șaibe mici" }[k], X(q[0]) - 30, Y(q[1]) + 42); });
    (ROB.depuse || []).forEach((p, i) => { const q = ROB.cosuri[p.tip]; g.fillStyle = "#9aa6b2"; g.beginPath(); if (p.tip === "placa") g.fillRect(X(q[0]) - 12 + (i % 3) * 3, Y(q[1]) - 5 + (i % 2) * 3, 24, 10); else { g.arc(X(q[0]) - 18 + (i * 9) % 36, Y(q[1]) - 8 + (i * 5) % 16, p.tip === "mare" ? 6 : 4.5, 0, 2 * Math.PI); g.fill(); } });
    // ținta curentă
    if (ROB.idx < ROB.lista.length) { const p = ROB.lista[ROB.idx]; g.strokeStyle = "#e8590c"; g.lineWidth = 2; g.beginPath(); g.arc(X(p.X), Y(p.Y), 9, 0, 2 * Math.PI); g.stroke(); }
    // robotul
    const q1 = ROB.q[0], q2 = ROB.q[1], x1 = ROB.l1 * Math.cos(q1), y1 = ROB.l1 * Math.sin(q1), x2 = x1 + ROB.l2 * Math.cos(q1 + q2), y2 = y1 + ROB.l2 * Math.sin(q1 + q2);
    g.lineCap = "round"; g.strokeStyle = intunecat ? "#d7dee8" : "#3b4656"; g.lineWidth = 26; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(x1), Y(y1)); g.stroke();
    g.strokeStyle = "#e8590c"; g.lineWidth = 18; g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke();
    [[0, 0, 22], [x1, y1, 14], [x2, y2, 9]].forEach(([x, y, r]) => { g.fillStyle = intunecat ? "#0b1118" : "#fff"; g.beginPath(); g.arc(X(x), Y(y), r * 0.6, 0, 2 * Math.PI); g.fill(); });
    // graiferul, orientat cu θ_R
    const p = ROB.lista[Math.min(ROB.idx, ROB.lista.length - 1)], thR = p && ROB.faza > 0 && ROB.faza < 4 ? p.thR : 0, ug = thR * VIZ.RAD;
    g.save(); g.translate(X(x2), Y(y2)); g.rotate(-ug); g.strokeStyle = "#ffd23f"; g.lineWidth = 3; g.beginPath(); g.moveTo(-14, -8); g.lineTo(14, -8); g.moveTo(-14, 8); g.lineTo(14, 8); g.stroke();
    if (ROB.tine) { g.fillStyle = "#c3ccd6"; if (ROB.tine.tip === "placa") { g.rotate(0); g.fillRect(-s * 10, -s * 4.3, s * 19.8, s * 8.6); } else { g.beginPath(); g.arc(0, 0, s * (ROB.tine.tip === "mare" ? 5.6 : 3.9), 0, 2 * Math.PI); g.fill(); } }
    g.restore(); g.lineCap = "butt";
    // fereastra camerei (mărită) cu lista de prindere
    const iw = 288, ih = 216, ix = Wc - iw - 14, iy = 14;
    g.drawImage(t, ix, iy, iw, ih); g.strokeStyle = "#ffd23f"; g.lineWidth = 2; g.strokeRect(ix, iy, iw, ih);
    ROB.lista.forEach((q, i) => { if (ROB.luate.has(i)) return; const zx = ix + q.u * iw / W, zy = iy + q.v * ih / H; g.fillStyle = i === ROB.idx ? "#e8590c" : "rgba(10,16,24,.8)"; g.beginPath(); g.arc(zx, zy, 9, 0, 2 * Math.PI); g.fill(); g.fillStyle = "#fff"; g.font = "700 11px system-ui, sans-serif"; g.textAlign = "center"; g.fillText(String(i + 1), zx, zy + 4); g.textAlign = "left"; });
    g.font = "12px system-ui, sans-serif"; g.fillStyle = intunecat ? "#cbd5e1" : "#334155"; g.fillText("Imaginea camerei – ordinea de prindere", ix, iy + ih + 16);
    g.fillText("X_R", X(120) + 4, Y(0) + 14); g.fillText("Y_R", X(0) + 6, Y(120));
    g.strokeStyle = g.fillStyle; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(120), Y(0)); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(120)); g.stroke();
  }
};
function tabelPrindere(C) {
  $("#tb-prindere").innerHTML = `<thead><tr><th>Nr.</th><th>Piesa</th><th>u [px]</th><th>v [px]</th><th>θ<sub>L</sub> [°]</th><th>X<sub>R</sub> [mm]</th><th>Y<sub>R</sub> [mm]</th><th>θ<sub>R</sub> [°]</th></tr></thead><tbody>${ROB.lista.map((p, i) => `<tr><td>${i + 1}</td><td>${p.nume}</td><td class="calc">${fmt(p.u, 1)}</td><td class="calc">${fmt(p.v, 1)}</td><td class="calc">${p.tip === "placa" ? fmt(p.th, 1) : "—"}</td><td class="calc">${fmt(p.X, 1)}</td><td class="calc">${fmt(p.Y, 1)}</td><td class="calc">${p.tip === "placa" ? fmt(p.thR, 1) : "—"}</td></tr>`).join("")}</tbody>`;
}

/* ------------------------------------------------------------------ definiția lucrării */
const TT = {
  dp: "Raportul dintre rezoluția imaginii și cea a acumulatorului: mai mare = vot mai tolerant, centre mai imprecise.",
  minDist: "Distanța minimă dintre centrele a două cercuri detectate.",
  param1: "Pragul superior Canny (cel inferior = param1/2).",
  param2: "Pragul de voturi pentru un centru: mic → detecții false, mare → cercuri pierdute.",
  minR: "Raza minimă căutată.", maxR: "Raza maximă căutată.",
  lPrag: "Voturile minime ale unei drepte în acumulatorul (ρ, θ).", lMin: "Lungimea minimă a unui segment.", lGap: "Golul maxim dintre punctele aceluiași segment.",
  oPrag: "Pragul testului FAST: mic → mai multe colțuri, inclusiv din zgomot.", oN: "Numărul maxim de puncte-cheie din scenă.", oD: "Distanța Hamming maximă acceptată (din 256 de biți)."
};
const PARAM_UI = [
  ["cercuri", "dp", "dp (rezoluția acumulatorului)", 1, 2, 0.1], ["cercuri", "minDist", "minDist [px]", 10, 120, 1], ["cercuri", "param1", "param1 (pragul Canny superior)", 40, 250, 5], ["cercuri", "param2", "param2 (pragul acumulatorului)", 10, 90, 1], ["cercuri", "minR", "minRadius [px]", 5, 150, 1], ["cercuri", "maxR", "maxRadius [px]", 10, 190, 1],
  ["linii", "lPrag", "threshold (voturi)", 20, 200, 5], ["linii", "lMin", "minLineLength [px]", 10, 200, 5], ["linii", "lGap", "maxLineGap [px]", 0, 30, 1],
  ["orb", "oPrag", "fastThreshold", 5, 60, 1], ["orb", "oN", "nfeatures (scena)", 50, 800, 10], ["orb", "oD", "distanța Hamming maximă", 20, 120, 2]
];
Cadru.porneste({
  disc: "API", nr: 10, cod: "api-l10",
  titlu: "Localizarea pieselor: transformata Hough (linii, cercuri), potrivirea după model și după trăsături (ORB) – poziția și orientarea pentru un robot",
  scurt: "Localizarea pieselor (Hough, șablon, ORB)",
  subtitlu: "Laborator virtual – standul de viziune deasupra benzii, masa rotativă și robotul de sortare",
  parametri: M10.parametri,
  parametriDemo() { return M10.parametri(20261001); },
  date: [
    { k: "pob", et: "p<sub>ob</sub> [mm/px]", v: M10.POB, fix: true },
    { k: "u0", et: "u<sub>0</sub> [px]", v: 256, fix: true }, { k: "v0", et: "v<sub>0</sub> [px]", v: 192, fix: true },
    { k: "X0", et: "X<sub>0</sub> robot [mm]", v: 0, fix: true }, { k: "Y0", et: "Y<sub>0</sub> robot [mm]", v: 0, fix: true }, { k: "phi", et: "φ (axa u față de X<sub>R</sub>) [°]", v: 90, fix: true }
  ],
  tabele: [
    { id: "t1", titlu: "Tabelul 10.1. Localizarea pieselor", antetRand: "Metoda / parametri",
      randuri: [{ k: "h30", et: "Hough, param2 = 30" }, { k: "h45", et: "Hough, param2 = 45" }, { k: "s0", et: "Șablon, rotație 0°" }, { k: "s30", et: "Șablon, rotație 30°" }, { k: "o30", et: "ORB, rotație 30°" }],
      coloane: [{ k: "cor", t: "Detecții corecte", intrare: true }, { k: "fal", t: "Detecții false", intrare: true }, { k: "ung", t: "Unghi estimat [°]", intrare: true, neg: true }, { k: "ms", t: "Timp [ms]", intrare: true }, { k: "pr", t: "Precizia P = corecte/(corecte + false)", f: "P = TP / (TP + FP)" }] },
    { id: "t2", titlu: "Tabelul 10.2. Influența rotirii piesei (masa rotativă)", antetRand: "α [°]", nota: "r<sub>max</sub> și abaterea poziției se înregistrează din „Potrivire după model”; unghiul, inlierele și potrivirile din „Trăsături ORB”.",
      randuri: ROTIRI.map(a => ({ k: String(a), et: String(a) })),
      coloane: [{ k: "r", t: "r<sub>max</sub>", intrare: true }, { k: "dp", t: "Abaterea poziției [px]", intrare: true }, { k: "ou", t: "θ<sub>ORB</sub> [°]", intrare: true, neg: true }, { k: "oi", t: "Inliere ORB", intrare: true }, { k: "om", t: "Potriviri ORB", intrare: true }, { k: "eo", t: "θ<sub>ORB</sub> − α [°]", f: "e = θ<sub>ORB</sub> − α" }, { k: "q", t: "Inliere / potriviri", f: "q = N<sub>inliere</sub> / N<sub>potriviri</sub>" }] },
    { id: "t3", titlu: "Tabelul 10.3. Poziția și orientarea plăcuței; coordonatele de prindere", antetRand: "",
      randuri: [{ k: "poz", et: "Poziția de lucru" }],
      coloane: [{ k: "cx", t: "c<sub>x</sub> [px]", intrare: true }, { k: "cy", t: "c<sub>y</sub> [px]", intrare: true }, { k: "w", t: "w [px]", intrare: true }, { k: "h", t: "h [px]", intrare: true }, { k: "u", t: "θ<sub>cv</sub> [°]", intrare: true, neg: true }, { k: "ou", t: "θ<sub>ORB</sub> [°]", intrare: true, neg: true },
        { k: "thL", t: "θ<sub>L</sub> [°]", f: "θ<sub>L</sub> = θ<sub>cv</sub> (w ≥ h) sau θ<sub>cv</sub> + 90° (w < h), modulo 180° (10.6)" }, { k: "L", t: "L [mm]", f: "L = max(w, h)·p<sub>ob</sub> (10.7)" }, { k: "l", t: "l [mm]", f: "l = min(w, h)·p<sub>ob</sub> (10.7)" },
        { k: "XR", t: "X<sub>R</sub> [mm]", f: "X<sub>R</sub> = X<sub>0</sub> + p<sub>ob</sub>·[(u − u<sub>0</sub>)·cos φ + (v − v<sub>0</sub>)·sin φ] (10.8)" }, { k: "YR", t: "Y<sub>R</sub> [mm]", f: "Y<sub>R</sub> = Y<sub>0</sub> + p<sub>ob</sub>·[(u − u<sub>0</sub>)·sin φ − (v − v<sub>0</sub>)·cos φ] (10.9)" },
        { k: "thR", t: "θ<sub>R</sub> [°]", f: "θ<sub>R</sub> = φ − θ<sub>L</sub>, adus în (−90°, 90°] (10.9)" }, { k: "dth", t: "θ<sub>ORB</sub> − θ<sub>L</sub> [°]", f: "diferența modulo 180°" }] }
  ],
  calculeaza: calculeazaL10,
  inaltimeGrafic: 320,
  intrebari(D) {
    return [
      { id: "q1", u: "°", text: "Orientarea laturii lungi θ<sub>L</sub> a plăcuței voastre (poziția de lucru), calculată cu (10.6):", textSimplu: "Orientarea laturii lungi θ_L a plăcuței (poziția de lucru)" },
      { id: "q2", u: "mm", text: "Lungimea plăcuței L măsurată din dreptunghiul minim (10.7):", textSimplu: "Lungimea plăcuței L din dreptunghiul minim" },
      { id: "q3", u: "mm", text: `Coordonata X<sub>R</sub> a punctului de prindere în baza robotului (X<sub>0</sub> = ${fmt(num(D.date.X0), 1)} mm, φ = ${fmt(num(D.date.phi), 0)}°):`, textSimplu: `Coordonata X_R a punctului de prindere (X0 = ${num(D.date.X0)} mm, phi = ${num(D.date.phi)}°)` },
      { id: "q4", u: "", text: "Valoarea maximă a corelației normalizate r<sub>max</sub> la rotirea plăcuței cu 30°:", textSimplu: "r_max la rotirea plăcuței cu 30°" }
    ];
  },
  cerinte(D) {
    const l = [], t1 = ["h30", "h45", "s0", "s30", "o30"].filter(k => D.t.t1[k].cor === ""), t2r = ROTIRI.filter(a => D.t.t2[a].r === "").length, t2o = ROTIRI.filter(a => D.t.t2[a].ou === "").length;
    if (t1.length) l.push(`Tabelul 10.1: ${5 - t1.length}/5 rânduri`);
    if (t2r > 2) l.push(`Tabelul 10.2: r_max pentru cel puțin 4 rotiri (${6 - t2r} completate)`);
    if (t2o > 2) l.push(`Tabelul 10.2: ORB pentru cel puțin 4 rotiri (${6 - t2o} completate)`);
    if (D.t.t3.poz.cx === "") l.push("Tabelul 10.3: dreptunghiul minim al plăcuței");
    if (D.t.t3.poz.ou === "") l.push("Tabelul 10.3: orientarea ORB în poziția de lucru");
    return l;
  },
  exemplu(D) {
    const t1 = { h30: [5, 1, "", 9], h45: [5, 0, "", 9], s0: [1, 0, "", 112], s30: [0, 1, "", 110], o30: [1, 0, 29.5, 11] };
    Object.entries(t1).forEach(([k, v]) => { ["cor", "fal", "ung", "ms"].forEach((c, i) => D.t.t1[k][c] = String(v[i])); });
    const t2 = { 0: [0.980, 0.8, -0.1, 27, 27], 5: [0.746, 0.8, 5.1, 26, 27], 10: [0.538, 3.0, 10.1, 25, 28], 20: [0.359, 14.2, 19.7, 29, 30], 30: [0.315, 179.6, 29.5, 22, 25], 45: [0.316, 179.6, 45.6, 18, 21] };
    Object.entries(t2).forEach(([a, v]) => { ["r", "dp", "ou", "oi", "om"].forEach((c, i) => D.t.t2[a][c] = String(v[i])); });
    Object.assign(D.t.t3.poz, { cx: "129.5", cy: "99.5", w: "60.9", h: "141.5", u: "-67.3", ou: "22.9" });
  },
  scenariu(id, C) {
    sim.thetaDemo = 23; sim.mod = "lucru"; sim.metoda = "rect"; sincronizeazaUI(); ruleaza();
    C.mesajTemporar("Exemplul: plăcuța rotită cu 23°. Comparați θ_L din dreptunghiul minim cu 22,7° și L cu 19,9 mm; apoi rulați ORB pentru sensul plăcuței.", "");
  },
  referat: {
    scop: "Detectarea cercurilor și a liniilor cu transformata Hough, localizarea plăcuței prin potrivire după model (corelația normalizată) și după trăsături ORB, studiul influenței rotirii piesei și determinarea poziției și a orientării plăcuței, transformate în coordonatele de prindere ale robotului.",
    relatii: "ρ = x·cos θ + y·sin θ; &nbsp; (x − a)² + (y − b)² = r²; &nbsp; R = Σ(T − T̄)(I − Ī)/√(Σ(T − T̄)²·Σ(I − Ī)²); &nbsp; θ<sub>L</sub> = θ<sub>cv</sub> (+90° dacă w < h); &nbsp; L = max(w, h)·p<sub>ob</sub>; &nbsp; X<sub>R</sub> = X<sub>0</sub> + p<sub>ob</sub>[(u − u<sub>0</sub>)cos φ + (v − v<sub>0</sub>)sin φ]; &nbsp; Y<sub>R</sub> = Y<sub>0</sub> + p<sub>ob</sub>[(u − u<sub>0</sub>)sin φ − (v − v<sub>0</sub>)cos φ]; &nbsp; θ<sub>R</sub> = φ − θ<sub>L</sub>.",
    varianta: D => `Calibrarea mână–ochi a robotului vostru: X<sub>0</sub> = ${fmt(num(D.date.X0), 1)} mm, Y<sub>0</sub> = ${fmt(num(D.date.Y0), 1)} mm, φ = ${fmt(num(D.date.phi), 0)}°, (u<sub>0</sub>, v<sub>0</sub>) = (256, 192) px; scara p<sub>ob</sub> = 0,1406 mm/px.`,
    indicatii: "Comentați efectul lui param2 asupra detecțiilor false, scăderea corelației la rotirea piesei, robustețea ORB, convenția unghiului minAreaRect, ambiguitatea de 180° și verificarea coordonatelor de prindere…"
  },
  subsol: "Imaginile sunt sintetice (randate cu supraeșantionare, iluminare neuniformă și zgomot gaussian al senzorului); algoritmii (Canny, HoughCircles, HoughLinesP, matchTemplate, ORB, RANSAC, Otsu, minAreaRect) rulează în browser, cu aceiași parametri ca funcțiile OpenCV. Fiecare student are propria așezare a pieselor, propria orientare a plăcuței și propria calibrare mână–ochi.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST, aplicatii: APLICATII },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="512" height="384" aria-label="Imaginea camerei: banda cu piesele de test și rezultatul algoritmului ales"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
      <p class="nota" id="aux-titlu"></p>
      <canvas id="cv-aux" class="viz-canvas aux" width="512" height="200" hidden aria-label="Vederea auxiliară: acumulatorul Hough, harta corelației, potrivirile ORB sau imaginea binară"></canvas>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Cablurile camerei și ale iluminării verificate, standul pornit</label>
      <label class="bifa"><input type="checkbox" id="ck-led"> Inelul LED reglat fără a privi direct sursa</label>
      <h2>Sursa imaginii</h2>
      <label class="bifa"><input type="radio" name="sursa" value="sintetic" checked> Scena laboratorului virtual (individuală)</label>
      <label class="bifa"><input type="radio" name="sursa" value="camera"> Camera (webcam, camera standului)</label>
      <label class="bifa"><input type="radio" name="sursa" value="fisier"> Fotografie din fișier (PNG, JPG)</label>
      <div id="ui-camera" style="display:none">
        <label class="camp">Camera <select id="in-cam"><option value="">camera implicită</option></select></label>
        <div class="rand-butoane"><button type="button" id="btn-cam">● Pornește camera</button><button type="button" id="btn-captura" disabled>📷 Captură</button></div>
        <label class="bifa"><input type="checkbox" id="ck-continuu"> Procesare continuă (≈ 2 cadre/s)</label>
        <p class="nota">Imaginea rămâne în browser: nu se trimite și nu se salvează nicăieri. Nu filmați persoane sau numere de înmatriculare (GDPR).</p>
      </div>
      <div id="ui-fisier" style="display:none"><label class="camp">Imaginea <input type="file" id="in-fisier" accept="image/*"></label></div>
      <div id="ui-ext" style="display:none">
        <button type="button" class="lat" id="btn-sablon">⬚ Selectează șablonul pe imagine</button>
        <label class="bifa"><input type="checkbox" id="ck-invers"> Piese întunecate pe fundal deschis (pentru dreptunghiul minim)</label>
      </div>
      <div id="ui-scena">
      <h2>Scena</h2>
      <label class="bifa"><input type="radio" name="mod" value="lucru" checked> Poziția de lucru – plăcuța adusă de bandă</label>
      <label class="bifa"><input type="radio" name="mod" value="masa"> Masa rotativă – plăcuța rotită cu α</label>
      <label class="camp">Rotirea mesei α [°] <select id="in-alfa">${ROTIRI.map(a => `<option>${a}</option>`).join("")}</select></label>
      <label class="camp" data-doar-demo>Orientarea plăcuței pe bandă (demonstrativ) [°] <input type="range" id="in-theta" min="0" max="179" step="1"><small id="val-theta"></small></label>
      </div>
      <h2>Metoda</h2>
      <label class="camp">Algoritmul <select id="in-metoda">
        <option value="orig">Imaginea originală</option><option value="cercuri">Hough – cercuri (HoughCircles)</option><option value="linii">Hough – linii (HoughLinesP)</option>
        <option value="sablon">Potrivire după model (matchTemplate)</option><option value="orb">Trăsături ORB + RANSAC</option><option value="rect">Dreptunghi minim și coordonatele robotului</option></select></label>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <div id="param-ui"></div>
      <label class="bifa" id="lb-muchii"><input type="checkbox" id="ck-muchii"> Arată muchiile Canny în locul imaginii</label>
      <label class="bifa" id="lb-acum"><input type="checkbox" id="ck-acum" checked> Arată acumulatorul</label>
      <div class="rand-butoane"><button type="button" id="btn-ruleaza">▶ Rulează</button></div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează rezultatul în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      setDate(C);
      $("#param-ui").innerHTML = PARAM_UI.map(([m, k, et, a, b, pas]) => `<label class="camp" data-pm="${m}" title="${esc(TT[k] || "")}">${et} <span class="inline"><input type="range" data-p="${k}" min="${a}" max="${b}" step="${pas}" value="${sim.par[k]}"><output data-o="${k}">${String(sim.par[k]).replace(".", ",")}</output></span></label>`).join("");
      $$("#param-ui input[data-p]").forEach(i => i.addEventListener("input", () => { sim.par[i.dataset.p] = +i.value; $(`output[data-o="${i.dataset.p}"]`).textContent = i.value.replace(".", ","); indiciu(); ruleazaCurand(); }));
      $$("input[name=mod]").forEach(i => i.addEventListener("change", () => { sim.mod = i.value; imagine(); ruleazaCurand(); sincronizeazaUI(); }));
      $("#in-alfa").addEventListener("change", e => { sim.alfa = +e.target.value; if (sim.mod !== "masa") { sim.mod = "masa"; sincronizeazaUI(); } ruleazaCurand(); });
      $("#in-theta").addEventListener("input", e => { sim.thetaDemo = +e.target.value; $("#val-theta").textContent = e.target.value + "°"; ruleazaCurand(); });
      $("#in-metoda").addEventListener("change", e => { sim.metoda = e.target.value; sincronizeazaUI(); ruleaza(); });
      $("#ck-muchii").addEventListener("change", e => { sim.muchii = e.target.checked; deseneaza(); });
      $("#ck-acum").addEventListener("change", e => { sim.acum = e.target.checked; deseneaza(); });
      $("#btn-ruleaza").addEventListener("click", ruleaza);
      leagaSurse(C);
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      $("#in-theta").value = Math.round(C.P.theta); $("#val-theta").textContent = Math.round(C.P.theta) + "°";
      sincronizeazaUI(); imagine(); ruleaza();
      C.stare(1, "Camera: 512 × 384 px · p_ob = 0,1406 mm/px", "inc");
    },
    aplicaEval(Pn, C) { setDate(C); sim.thetaDemo = null; sim.cheie = ""; if ($("#cv-scena")) { imagine(); ruleaza(); } if (ROB.reinit) ROB.reinit(); },
    reset(C) { sim.cheie = ""; },
    cadru(dt, C, activ) {
      if (!sim.flux || !activ) return;
      const v = $("#video-cam"); if (!v || v.readyState < 2) return;
      if (sim.viu) { deseneazaVideo(v, $("#cv-scena")); text($("#cv-scena").getContext("2d"), "Previzualizare – apăsați „Captură”", 10, 20, "#ffd23f"); }
      if (sim.continuu) { sim._tc += dt; if (sim._tc > 0.5) { sim._tc = 0; capteaza(); } }
    },
    redeseneaza() { /* canvas la rezoluția imaginii; CSS face scalarea */ },
    formule(C) {
      const r = sim.rez[sim.metoda]; if (!r) return [];
      if (sim.metoda === "rect") { const R = r.rect, th = VIZ.unghiLaturaLunga(R.w, R.h, R.unghi), o = M10.robot(R.cx, R.cy, th, C.P); return [
        ["Orientarea laturii lungi (10.6)", `θ<sub>L</sub> = ${fmt(R.unghi, 1)}°${R.w < R.h ? " + 90°" : ""} = <b>${fmt(th, 1)}°</b>`],
        ["Dimensiunile (10.7)", `L = ${fmt(Math.max(R.w, R.h), 1)}·${fmt(C.P.pob, 4)} = <b>${fmt(Math.max(R.w, R.h) * C.P.pob, 2)} mm</b>; l = <b>${fmt(Math.min(R.w, R.h) * C.P.pob, 2)} mm</b>`],
        ...(extern() ? [] : [["Prinderea (10.8)–(10.9)", `X<sub>R</sub> = <b>${fmt(o.X, 1)}</b> mm, Y<sub>R</sub> = <b>${fmt(o.Y, 1)}</b> mm, θ<sub>R</sub> = <b>${fmt(o.theta, 1)}°</b>`]])]; }
      if (sim.metoda === "sablon") return [["Corelația normalizată (10.3)", `r<sub>max</sub> = <b>${fmt(r.rmax, 3)}</b> în (${fmt(r.x, 0)}; ${fmt(r.y, 0)}) – colțul stânga-sus al șablonului`], ["Centrul piesei", `(${fmt(r.cx, 1)}; ${fmt(r.cy, 1)}) px = colț + (${r.tw}/2; ${r.th}/2)`]];
      if (sim.metoda === "orb" && r.gasit) return [["Transformarea RANSAC (10.5)", `a = s·cos θ = ${fmt(r.T.a, 4)}, b = s·sin θ = ${fmt(r.T.b, 4)}`], ["Orientarea", `θ = atan2(b, a) = <b>${fmt(deg360(r.unghi), 1)}°</b>, s = ${fmt(r.scara, 3)}`]];
      if (sim.metoda === "cercuri") return [["Acumulatorul centrelor", `${r.aw} × ${r.ah} celule (dp = ${fmt(sim.par.dp, 1)}); vot maxim ${Math.max(...r.cercuri.map(c => c.voturi), 0)}`]];
      if (sim.metoda === "linii" && r.segmente[0]) { const s = r.segmente[0]; return [["Cel mai lung segment (10.1)", `θ = ${s.theta}°, ρ = ${s.rho} px → direcția segmentului ${s.theta - 90}°`]]; }
      return [];
    }
  }
});

function setDate(C) { const p = C.P; Object.assign(C.D.date, { pob: p.pob, u0: p.u0, v0: p.v0, X0: p.X0, Y0: p.Y0, phi: p.phi }); }
function sincronizeazaUI() {
  const ar = (el, v) => { el.style.display = v ? "" : "none"; };
  $$("#param-ui [data-pm]").forEach(el => ar(el, el.dataset.pm === sim.metoda));
  ar($("#lb-muchii"), sim.metoda === "cercuri" || sim.metoda === "linii"); ar($("#lb-acum"), sim.metoda === "cercuri" || sim.metoda === "linii");
  $$("input[name=mod]").forEach(i => { i.checked = i.value === sim.mod; });
  $("#in-metoda").value = sim.metoda; $("#in-alfa").value = String(sim.alfa);
  if (sim.thetaDemo != null) { $("#in-theta").value = sim.thetaDemo; $("#val-theta").textContent = sim.thetaDemo + "°"; }
  Cadru.stare(2, sim.mod === "masa" ? `Masa rotativă: α = ${sim.alfa}°` : "Poziția de lucru", "");
  indiciu();
}

/* ------------------------------------------------------------------ surse externe: camera (getUserMedia) și fotografii */
function deseneazaVideo(src, cv) {
  const sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height;
  cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true });
  const k = Math.max(W / sw, H / sh), w = W / k, h = H / k;          // decupare centrată la 4:3
  g.drawImage(src, (sw - w) / 2, (sh - h) / 2, w, h, 0, 0, W, H); return g;
}
function incarcaCadru(src) {
  const tmp = document.createElement("canvas"); sim.ext = VIZ.dinSursa(deseneazaVideo(src, tmp)); sim.img = null; imagine(); ruleaza();
}
function capteaza() { const v = $("#video-cam"); if (!v || v.readyState < 2) return; sim.viu = false; incarcaCadru(v); }
async function pornesteCamera() {
  const msg = $("#msg-inreg");
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = "Browserul nu permite accesul la cameră (este nevoie de HTTPS și de un browser actual)."; return; }
  oprescCamera();
  try {
    const id = $("#in-cam").value;
    sim.flux = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 960 } } : { width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
    let v = $("#video-cam"); if (!v) { v = document.createElement("video"); v.id = "video-cam"; v.muted = true; v.playsInline = true; v.style.display = "none"; document.body.appendChild(v); }
    v.srcObject = sim.flux; await v.play(); sim.viu = true; indiciu();
    const tr = sim.flux.getVideoTracks()[0], st = tr.getSettings ? tr.getSettings() : {};
    msg.textContent = `Camera pornită: ${tr.label || "cameră"} (${st.width || "?"} × ${st.height || "?"}). Încadrați piesele și apăsați „Captură”.`;
    $("#btn-cam").textContent = "■ Oprește camera"; $("#btn-captura").disabled = false;
    const dev = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput"), sel = $("#in-cam"), cur = st.deviceId || id;
    sel.innerHTML = dev.map((d, i) => `<option value="${esc(d.deviceId)}"${d.deviceId === cur ? " selected" : ""}>${esc(d.label || "Camera " + (i + 1))}</option>`).join("");
  } catch (e) {
    msg.textContent = e.name === "NotAllowedError" ? "Accesul la cameră a fost refuzat: permiteți camera din bara de adrese a browserului (pictograma cu camera) și încercați din nou." : e.name === "NotFoundError" ? "Nu s-a găsit nicio cameră. Verificați cablul; camera de acțiune trebuie pusă în modul „PC Camera / Webcam”." : e.name === "NotReadableError" ? "Camera este folosită de alt program (Zoom, Teams, aplicația camerei). Închideți-l și încercați din nou." : "Camera nu a putut fi pornită: " + e.message;
  }
}
function oprescCamera() {
  if (sim.flux) sim.flux.getTracks().forEach(t => t.stop());
  sim.flux = null; sim.viu = false; const b = $("#btn-cam"); if (b) { b.textContent = "● Pornește camera"; $("#btn-captura").disabled = true; }
}
function schimbaSursa(s) {
  sim.sursa = s; if (s !== "camera") oprescCamera();
  const ar = (id, v) => { $(id).style.display = v ? "" : "none"; };
  ar("#ui-camera", s === "camera"); ar("#ui-fisier", s === "fisier"); ar("#ui-ext", s !== "sintetic"); ar("#ui-scena", s === "sintetic");
  sim.sel = null; sim.alegeSablon = false; sim.rez = {}; sim.cheie = ""; sim.img = null;
  if (s === "sintetic") { imagine(); ruleaza(); } else if (sim.ext) { imagine(); ruleaza(); } else deseneaza();
  indiciu();
  Cadru.stare(2, s === "sintetic" ? (sim.mod === "masa" ? `Masa rotativă: α = ${sim.alfa}°` : "Poziția de lucru") : s === "camera" ? "Camera" : "Fotografie", "");
}
function leagaSurse(C) {
  $$("input[name=sursa]").forEach(i => i.addEventListener("change", () => schimbaSursa(i.value)));
  $("#btn-cam").addEventListener("click", () => { if (sim.flux) oprescCamera(); else pornesteCamera(); });
  $("#in-cam").addEventListener("change", () => { if (sim.flux) pornesteCamera(); });
  $("#btn-captura").addEventListener("click", capteaza);
  $("#ck-continuu").addEventListener("change", e => { sim.continuu = e.target.checked; if (sim.continuu) sim.viu = false; });
  $("#ck-invers").addEventListener("change", e => { sim.inversat = e.target.checked; if (sim.img) ruleaza(); });
  $("#in-fisier").addEventListener("change", e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const im = new Image(); im.onload = () => { incarcaCadru(im); URL.revokeObjectURL(im.src); $("#msg-inreg").textContent = `Imaginea „${f.name}” (${im.naturalWidth} × ${im.naturalHeight}) a fost adusă la 512 × 384 px, niveluri de gri.`; }; im.src = URL.createObjectURL(f);
  });
  $("#btn-sablon").addEventListener("click", () => { if (!sim.img) { $("#msg-inreg").textContent = "Capturați sau încărcați întâi o imagine."; return; } sim.viu = false; sim.continuu = false; $("#ck-continuu").checked = false; sim.alegeSablon = true; sim.sel = null; $("#cv-scena").style.cursor = "crosshair"; deseneaza(); indiciu(); });
  const cv = $("#cv-scena"), pct = e => { const R = cv.getBoundingClientRect(); return [Math.max(0, Math.min(W - 1, (e.clientX - R.left) * W / R.width)), Math.max(0, Math.min(H - 1, (e.clientY - R.top) * H / R.height))]; };
  let p0 = null;
  cv.addEventListener("pointerdown", e => { if (!sim.alegeSablon) return; p0 = pct(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener("pointermove", e => { if (!p0) return; const p = pct(e); sim.sel = { x: Math.round(Math.min(p0[0], p[0])), y: Math.round(Math.min(p0[1], p[1])), w: Math.round(Math.abs(p[0] - p0[0])), h: Math.round(Math.abs(p[1] - p0[1])) }; deseneaza(); });
  cv.addEventListener("pointerup", () => {
    if (!p0) return; p0 = null; const s = sim.sel;
    if (!s || s.w < 48 || s.h < 48) { $("#msg-inreg").textContent = "Șablonul trebuie să aibă cel puțin 48 × 48 px (trăsăturile ORB au nevoie de margine)."; sim.sel = null; deseneaza(); return; }
    sim.tplExt = VIZ.decupeaza(sim.img, s.x, s.y, s.w, s.h); sim.alegeSablon = false; sim.sel = null; cv.style.cursor = "";
    $("#msg-inreg").textContent = `Șablon ales: ${s.w} × ${s.h} px. Rotiți piesa, capturați din nou și rulați „Potrivire după model” sau „Trăsături ORB”.`;
    if (sim.metoda !== "sablon" && sim.metoda !== "orb") { sim.metoda = "sablon"; sincronizeazaUI(); } ruleaza();
  });
}

/* ------------------------------------------------------------------ indicația contextuală (un singur rând) */
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const m = sim.metoda, masa = sim.mod === "masa", A = ROTIRI.join(", ");
  let t;
  if (sim.sursa === "camera" && !sim.img) t = sim.flux ? "Încadrați piesele și apăsați „Captură”." : "Porniți camera și permiteți accesul din browser.";
  else if (sim.sursa === "fisier" && !sim.img) t = "Alegeți o fotografie a pieselor (PNG fără pierderi, de preferat).";
  else if (sim.alegeSablon) t = "Trageți un dreptunghi (min. 48 × 48 px) în jurul piesei-model.";
  else if (extern() && (m === "sablon" || m === "orb") && !sim.tplExt) t = "Alegeți întâi șablonul pe imagine.";
  else if (extern()) t = "Imagine proprie: comparați metodele; detecțiile corecte/false le numărați voi.";
  else if (m === "orig") t = "Alegeți o metodă; ordinea recomandată: cercuri → linii → șablon → ORB → dreptunghi minim.";
  else if (m === "cercuri") t = sim.par.param2 === 30 || sim.par.param2 === 45 ? `param2 = ${sim.par.param2} → înregistrați. Roșu = detecție falsă.` : "Pentru Tabelul 10.1 setați param2 = 30, apoi 45.";
  else if (m === "linii") t = "Doar observație: direcția segmentului = θ − 90°; comparați cu orientarea plăcuței.";
  else if (m === "sablon") t = masa ? `Înregistrați la fiecare α (${A}°).` : "Treceți pe „Masa rotativă” pentru Tabelul 10.2.";
  else if (m === "orb") t = masa ? `Înregistrați la fiecare α (${A}°); apoi o dată în poziția de lucru.` : "În poziția de lucru → θ_ORB pentru Tabelul 10.3.";
  else if (m === "rect") t = masa ? "Dreptunghiul minim se înregistrează în „Poziția de lucru”." : "Înregistrați; θ_L și coordonatele robotului se calculează în Determinări.";
  const lipsa = !extern() && LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (extern() ? "" : lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
