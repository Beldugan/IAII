/* API – Lucrarea 1. Sistemul de viziune: cameră, senzor, obiectiv, iluminare. Achiziția și reprezentarea imaginii digitale.
   Simulator: standul cu camera 1920 × 1200 (pixel 5,86 µm), obiective de 8, 16 și 25 mm, distanța de lucru reglabilă,
   rigla gradată în scenă (lupa 1:1 pe marginile imaginii), timpul de expunere cu histograma, trei tipuri de iluminare
   și banda în mișcare. Previzualizarea este redusă de 4 ori; lupa arată pixelii senzorului. */
"use strict";
const M1 = MODELE["api-l1"], CAM = M1.CAM;
const PW = 480, PH = 300, LW = 180, BIN = 4;
const sim = { f: 16, WD: 400, il: "inel", te: 3, banda: false, v: 0.5, fc: 50, lupa: "st", rand2: "cor", rez: null };
const P = () => Cadru.P;
const IL = { inel: 1, fundal: 3.2, rasanta: 1.6 };
const NUME_IL = { inel: "Inel LED", fundal: "Fundal luminos (backlight)", rasanta: "Lumină rasantă" };

/* ------------------------------------------------------------------ scena (mm, originea în centrul câmpului) */
function deseneazaScena(g, mod, masca) {
  const p = P(), Yr = -28, gri = q => `rgb(${q},${q},${q})`, c = masca ? { bg: "#000", rig: "#ff0", rigT: "#ff0", pi: "#f00", pl: "#00f", zg: "#0f0", gaura: "#000" } :
    mod === "inel" ? { bg: gri(78), rig: gri(224), rigT: gri(14), pi: gri(184), pl: gri(172), zg: gri(150), gaura: gri(78) } :
    mod === "fundal" ? { bg: gri(250), rig: gri(8), rigT: gri(8), pi: gri(6), pl: gri(6), zg: gri(6), gaura: gri(250) } :
    { bg: gri(24), rig: gri(70), rigT: gri(14), pi: gri(52), pl: gri(46), zg: gri(225), gaura: gri(24) };
  g.fillStyle = c.bg; g.fillRect(-2000, -2000, 4000, 4000);
  // rigla de 1 m: diviziunea de citire = X + R0
  g.fillStyle = c.rig; g.fillRect(-p.R0, Yr - 6, 1000, 12);
  if (!masca && mod !== "fundal") { g.fillStyle = c.rigT; g.strokeStyle = c.rigT; g.lineWidth = 0.16;
    for (let k = 0; k <= 1000; k++) { const x = k - p.R0, L = k % 10 === 0 ? 5.2 : k % 5 === 0 ? 3.4 : 2; g.beginPath(); g.moveTo(x, Yr + 6); g.lineTo(x, Yr + 6 - L); g.stroke(); }
    g.font = "3.4px system-ui"; g.textAlign = "center"; for (let k = 0; k <= 100; k++) g.fillText(String(k), k * 10 - p.R0, Yr - 1.6);
    g.font = "2.4px system-ui"; g.textAlign = "left"; g.fillText("cm", 1000 - p.R0 - 9, Yr - 1.6); }
  // piesele
  const saiba = (x, y, D, d) => { g.fillStyle = c.pi; g.beginPath(); g.arc(x, y, D / 2, 0, 7); g.fill(); g.fillStyle = c.gaura; g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.fill();
    if (!masca && mod === "rasanta") { g.strokeStyle = gri(215); g.lineWidth = 0.7; g.beginPath(); g.arc(x, y, D / 2 - 0.35, 2.3, 4.0); g.stroke(); g.beginPath(); g.arc(x, y, d / 2 + 0.35, -0.85, 0.85); g.stroke(); }
    if (!masca && mod === "inel") { const gr = g.createRadialGradient(x, y, d / 2, x, y, D / 2); gr.addColorStop(0, gri(200)); gr.addColorStop(1, gri(165)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, D / 2, 0, 7); g.arc(x, y, d / 2, 0, 7, true); g.fill(); } };
  saiba(-40, 6, 30, 12); saiba(28, 4, 20, 9);
  g.save(); g.translate(-4, 26); g.fillStyle = c.pl; g.fillRect(-22, -9, 44, 18);
  if (!masca && mod === "rasanta") { g.fillStyle = gri(210); g.fillRect(-22, -9, 0.7, 18); }
  g.fillStyle = c.gaura; [[-16, 0], [16, 0]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); });
  g.rotate(p.unghi * Math.PI / 180); g.strokeStyle = c.zg; g.lineWidth = masca ? Math.max(0.6, 2.2 / Math.hypot(g.getTransform().a, g.getTransform().b)) : 0.45; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); g.restore();
}
/** desenează (cu neclaritatea de mișcare) reflectanța la scara sc [px/mm], cu punctul (X0, Y0) al obiectului în (cx, cy) */
function randeaza(cv, w, h, sc, X0, Y0, cx, cy, masca) {
  cv.width = w; cv.height = h; const g = cv.getContext("2d"), d = sim.banda && !masca ? sim.v * sim.te : 0, n = d > 0.02 ? 9 : 1;
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < n; k++) { g.globalAlpha = n > 1 ? 1 / (k + 1) : 1; g.setTransform(sc, 0, 0, sc, cx - sc * (X0 + (n > 1 ? d * (k / (n - 1) - 0.5) : 0)), cy - sc * Y0); deseneazaScena(g, sim.il, masca); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; return g;
}
/** expunerea: DN = reflectanța · iluminare · t_e · K, zgomot de citire și de fotoni, saturare la 255 */
function expune(g, w, h, rz) {
  const id = g.getImageData(0, 0, w, h), D = id.data, k = IL[sim.il] * sim.te * P().K / 255 / 3, val = new Uint8ClampedArray(w * h);
  const gs = () => { const u = 1 - rz(), v = rz(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
  for (let i = 0; i < w * h; i++) { const s = D[4 * i] * k, q = Math.round(s + gs() * Math.sqrt(1.5 * 1.5 + 0.35 * s)); val[i] = q; D[4 * i] = D[4 * i + 1] = D[4 * i + 2] = val[i]; }
  g.putImageData(id, 0, 0); return val;
}
function ruleaza() {
  const p = P(), mR = M1.mReal(p, sim.f, sim.WD), sc1 = mR / CAM.ps, rz = VIZ.mulb(p.seedZgomot + Math.round(sim.te * 100));
  const cv = document.createElement("canvas"), g = randeaza(cv, PW, PH, sc1 / BIN, 0, 0, PW / 2, PH / 2), val = expune(g, PW, PH, rz);
  const mk = document.createElement("canvas"), gm = randeaza(mk, PW, PH, sc1 / BIN, 0, 0, PW / 2, PH / 2, true), md = gm.getImageData(0, 0, PW, PH).data;
  // lupa 1:1 pe senzor, la înălțimea riglei
  const Yr = -28, u0 = sim.lupa === "st" ? 0 : sim.lupa === "dr" ? CAM.M - LW : CAM.M / 2 - LW / 2, lc = document.createElement("canvas");
  const gl = randeaza(lc, LW, PH, sc1, (u0 - CAM.M / 2) / sc1, Yr, 0, PH / 2); expune(gl, LW, PH, rz);
  // statistici
  let s = 0, sat = 0, dk = 0; const h = new Float64Array(256); const A = { pi: [0, 0], bg: [0, 0], zg: [0, 0], pl: [0, 0] };
  for (let i = 0; i < PW * PH; i++) { const q = val[i]; s += q; h[q]++; if (q >= 255) sat++; if (q < 10) dk++;
    const R = md[4 * i], G = md[4 * i + 1], B = md[4 * i + 2], cls = R === 255 && G === 0 && B === 0 ? "pi" : R === 0 && G === 0 && B === 255 ? "pl" : R === 0 && G === 0 && B === 0 ? "bg" : R === 0 && G === 255 && B === 0 ? "zg" : null;
    if (cls) { A[cls][0] += q; A[cls][1]++; } }
  const mu = k => A[k][1] ? A[k][0] / A[k][1] : NaN, mp = (A.pi[0] + A.pl[0]) / Math.max(1, A.pi[1] + A.pl[1]);
  sim.rez = { cv, lc, h, mR, med: s / (PW * PH), sat: 100 * sat / (PW * PH), dk: 100 * dk / (PW * PH), cm: Math.abs(mp - mu("bg")) / 255, cz: A.zg[1] ? Math.abs(mu("zg") - mu("pl")) / 255 : NaN, blur: sim.banda ? sim.v * sim.te / (CAM.ps / mR) : 0 };
  deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 60); };

function deseneaza() {
  const r = sim.rez, cv = $("#cv-scena"); if (!r) return;
  cv.width = PW + 10 + LW; cv.height = PH; const g = cv.getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, cv.width, PH);
  g.drawImage(r.cv, 0, 0); g.drawImage(r.lc, PW + 10, 0);
  const lx = sim.lupa === "st" ? 0 : sim.lupa === "dr" ? PW - LW / BIN : PW / 2 - LW / BIN / 2, ly = PH / 2 + (-28) * r.mR / CAM.ps / BIN - PH / BIN / 2;
  g.strokeStyle = "#ffd23f"; g.lineWidth = 1; g.strokeRect(lx + 0.5, ly, LW / BIN - 1, PH / BIN);
  g.font = "600 11px system-ui"; g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 3;
  [[`previzualizare 480 × 300 (1:${BIN})`, 6, 14], [`lupa 1:1 – ${{ st: "marginea stângă", dr: "marginea dreaptă", ce: "centrul" }[sim.lupa]}`, PW + 14, 14]].forEach(([s, x, y]) => { g.strokeText(s, x, y); g.fillText(s, x, y); });
  if (sim.lupa !== "ce") { g.strokeStyle = "#ff5a5a"; g.lineWidth = 1; const x = sim.lupa === "st" ? PW + 10.5 : PW + 10 + LW - 0.5; g.beginPath(); g.moveTo(x, 20); g.lineTo(x, PH); g.stroke(); }
  // histograma
  const hc = $("#cv-hist"), gh = hc.getContext("2d"), mx = Math.max(...r.h.slice(1, 255), 1); hc.width = 512; hc.height = 70; gh.fillStyle = "#111a24"; gh.fillRect(0, 0, 512, 70);
  gh.fillStyle = "#5ad1ff"; for (let k = 0; k < 256; k++) { const y = Math.min(62, 62 * Math.sqrt(r.h[k] / mx)); gh.fillRect(2 * k, 66 - y, 2, y); }
  gh.fillStyle = "#ff5a5a"; if (r.sat > 0.05) gh.fillRect(508, 2, 4, 64); if (r.dk > 0.5) gh.fillRect(0, 2, 4, 64);
  gh.font = "10px system-ui"; gh.fillStyle = "#9fb0c2"; gh.fillText("0", 6, 12); gh.fillText("histograma", 220, 12); gh.fillText("255", 488, 12);
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; }, F = M1.fov(sim.f, sim.WD);
  A(1, "Calculat (nominal)", `m = ${fmt(M1.m(sim.f, sim.WD), 4)}`, `FOV ${fmt(F[0], 0)} × ${fmt(F[1], 0)} mm · p_ob ${fmt(M1.pob(sim.f, sim.WD), 3)} mm/px`);
  A(2, "Media nivelurilor", fmt(r.med, 1), `saturați ${fmt(r.sat, 2)} % · sub 10: ${fmt(r.dk, 2)} %`);
  A(3, "Contrastul conturului", fmt(r.cm, 3), Number.isFinite(r.cz) ? `zgârietură ${fmt(r.cz, 3)}` : "zgârietura nu se vede");
  A(4, sim.banda ? "Neclaritatea de mișcare" : "Debit la " + sim.fc + " cadre/s", sim.banda ? fmt(r.blur, 2) + " px" : fmt(M1.debit(sim.fc), 0) + " Mbit/s", sim.banda ? `v = ${fmt(sim.v, 1)} m/s, t_e = ${fmt(sim.te, 2)} ms` : "1920 × 1200 × 8 biți");
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const wd = P().WD[sim.f], t = sim.WD !== wd ? `Fixați WD = ${wd} mm pentru obiectivul de ${sim.f} mm (Tabelul 1.1).` : sim.lupa !== "dr" && sim.lupa !== "st" ? "Citiți rigla la marginile imaginii cu lupa stânga / dreapta." : sim.il !== "inel" ? "Tabelul 1.3: ajustați t_e fără saturare, apoi înregistrați." : sim.banda ? "Tabelul 1.4: înregistrați cu banda pornită." : "Tabelul 1.2: trei expuneri – sub, corectă, supra.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
const teDin = x => Math.round(Math.pow(10, -1 + 2.5 * x / 100) * 100) / 100, laTe = te => Math.round(100 * (Math.log10(te) + 1) / 2.5);
function sincron() {
  $("#in-f").value = String(sim.f); $("#in-WD").value = sim.WD; $("#o-WD").textContent = sim.WD; $("#in-WD").max = sim.f === 8 ? 550 : 600;
  $("#in-te").value = laTe(sim.te); $("#o-te").textContent = fmt(sim.te, sim.te < 1 ? 2 : 1);
  $$("input[name=il]").forEach(i => { i.checked = i.value === sim.il; }); $("#ui-banda").style.display = sim.banda ? "" : "none";
  Cadru.stare(2, `f = ${sim.f} mm · WD = ${sim.WD} mm · ${NUME_IL[sim.il]}`, "");
}
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, cel = [];
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked || !$("#ck-instr").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (sim.banda) cel.push({ t: "t4", r: "b", c: "fc", v: String(sim.fc) }, { t: "t4", r: "b", c: "v", v: String(sim.v) }, { t: "t4", r: "b", c: "te", v: String(sim.te) });
  else if (sim.il !== "inel") { if (r.sat > 1) { msg.textContent = "Reduceți expunerea: peste 1 % din pixeli sunt saturați."; return; } cel.push({ t: "t3", r: sim.il, c: "te", v: String(sim.te) }, { t: "t3", r: sim.il, c: "cm", v: r.cm.toFixed(3) }, { t: "t3", r: sim.il, c: "cz", v: Number.isFinite(r.cz) ? r.cz.toFixed(3) : "0" }); }
  else {
    cel.push({ t: "t1", r: "f" + sim.f, c: "WD", v: String(sim.WD) });
    const rd = $("#in-r2").value; cel.push(...[["te", sim.te], ["med", r.med.toFixed(1)], ["sat", r.sat.toFixed(2)], ["dk", r.dk.toFixed(2)]].map(([c, v]) => ({ t: "t2", r: rd, c, v: String(v) })));
    if (rd === "cor") cel.push({ t: "t3", r: "inel", c: "te", v: String(sim.te) }, { t: "t3", r: "inel", c: "cm", v: r.cm.toFixed(3) }, { t: "t3", r: "inel", c: "cz", v: Number.isFinite(r.cz) ? r.cz.toFixed(3) : "0" });
  }
  if (C.inregistreaza(ev, { log: { f: sim.f, WD: sim.WD, il: sim.il, te: sim.te, banda: sim.banda, v: sim.v, fc: sim.fc }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori). FOV măsurat se scrie de mână, din citirile riglei.`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
const OB = [8, 16, 25];
function calculeazaL1(D, Pp) {
  Pp = Pp || Cadru.P; const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t4: {} }, rele = { t1: {} };
  OB.forEach(f => { const WD = v("t1", "f" + f, "WD"), Fm = v("t1", "f" + f, "fm");
    if (!Number.isFinite(WD)) { cel.t1["f" + f] = {}; return; }
    const F = M1.fov(f, WD), pb = M1.pob(f, WD), Fr = M1.fovReal(Pp, f, WD)[0];
    cel.t1["f" + f] = { m: fmt(M1.m(f, WD), 4), fc: `${fmt(F[0], 0)} × ${fmt(F[1], 0)}`, pob: fmt(pb, 3), dmin: fmt(3 * pb, 2), er: Number.isFinite(Fm) ? fmt(100 * (Fm - F[0]) / F[0], 1) + " %" : "" };
    if (Number.isFinite(Fm) && Math.abs(Fm - Fr) > Math.max(3, 0.015 * Fr)) rele.t1["f" + f] = { fm: true }; });
  ["sub", "cor", "supra"].forEach(k => { cel.t2[k] = {}; });
  const WD16 = v("t1", "f16", "WD"), pb16 = M1.pob(16, Number.isFinite(WD16) ? WD16 : Pp.WD[16]), fc = v("t4", "b", "fc"), vv = v("t4", "b", "v"), te = v("t4", "b", "te");
  const Db = Number.isFinite(fc) ? M1.debit(fc) : NaN;
  cel.t4.b = { D: Number.isFinite(Db) ? fmt(Db, 1) : "", int: Number.isFinite(Db) ? (Db < 1000 * 0.95 ? "GigE Vision" : Db < 3200 ? "USB3 Vision" : "CoaXPress / 10GigE") : "", bl: Number.isFinite(vv) && Number.isFinite(te) ? fmt(vv * te / pb16, 2) : "", tmax: Number.isFinite(vv) ? fmt(pb16 / vv, 3) : "" };
  const ers = OB.map(f => [f, v("t1", "f" + f, "fm"), v("t1", "f" + f, "WD")]).filter(q => Number.isFinite(q[1]) && Number.isFinite(q[2]));
  const s2 = v("t2", "supra", "sat"), s0 = v("t2", "sub", "dk"), mi = v("t3", "inel", "cm"), mf = v("t3", "fundal", "cm"), zr = v("t3", "rasanta", "cz"), zi = v("t3", "inel", "cz");
  const rez = [["Obiectivul de 16 mm: p<sub>ob</sub> și cel mai mic detaliu sigur (3 px)", Number.isFinite(WD16) ? `${fmt(pb16, 3)} mm/px → ${fmt(3 * pb16, 2)} mm` : "—"], ["Abaterea FOV măsurat – calculat", ers.length ? ers.map(q => `${q[0]} mm: ${fmt(100 * (q[1] - M1.fov(q[0], q[2])[0]) / M1.fov(q[0], q[2])[0], 1)} %`).join("; ") : "—"], ["Debitul și interfața", cel.t4.b.D ? `${cel.t4.b.D} Mbit/s – ${cel.t4.b.int}` : "—"], ["Neclaritatea de mișcare", cel.t4.b.bl ? `${cel.t4.b.bl} px (t<sub>e,max</sub> = ${cel.t4.b.tmax} ms pentru 1 px)` : "—"]];
  const verdicte = [];
  if (ers.length) { const mean = ers.reduce((a, q) => a + (q[1] - M1.fov(q[0], q[2])[0]) / M1.fov(q[0], q[2])[0], 0) / ers.length; verdicte.push({ tip: Object.keys(rele.t1).length ? "atentie" : "ok", text: Object.keys(rele.t1).length ? "Unele câmpuri vizuale măsurate nu corespund citirilor riglei: recitiți marginile cu lupa." : `Câmpul vizual măsurat este sistematic ${mean > 0 ? "mai mare" : "mai mic"} (în medie ${fmt(100 * mean, 1)} %): WD se măsoară până la carcasă, nu până la planul principal al obiectivului, iar focala reală diferă puțin de cea nominală.` }); }
  if (Number.isFinite(s2) && Number.isFinite(s0)) verdicte.push({ tip: "ok", text: `Supraexpunerea saturează ${fmt(s2, 1)} % din pixeli (informație pierdută definitiv), subexpunerea lasă ${fmt(s0, 1)} % sub nivelul 10, în zgomot.` });
  if (Number.isFinite(mi) && Number.isFinite(mf)) verdicte.push({ tip: mf > mi ? "ok" : "atentie", text: `Conturul: ${fmt(mf, 2)} cu fundal luminos față de ${fmt(mi, 2)} cu inelul – silueta este cea mai bună pentru măsurare.` });
  if (Number.isFinite(zr) && Number.isFinite(zi)) verdicte.push({ tip: zr > zi ? "ok" : "atentie", text: `Zgârietura: ${fmt(zr, 2)} cu lumină rasantă față de ${fmt(zi, 2)} cu inelul – lumina rasantă evidențiază defectele de suprafață.` });
  if (cel.t4.b.bl && num(cel.t4.b.bl.replace(",", ".")) > 1) verdicte.push({ tip: "atentie", text: `Neclaritatea depășește un pixel: reduceți t<sub>e</sub> sub ${cel.t4.b.tmax} ms (iluminare mai puternică sau stroboscopică).` });
  const linie = f => Array.from({ length: 41 }, (_, i) => { const WD = 200 + i * 10; return [WD, M1.fov(f, WD)[0]]; });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Lățimea câmpului vizual în funcție de distanța de lucru",
    grafic: { xmin: 200, xmax: 600, ymin: 0, ymax: 900, xlab: "WD [mm]", ylab: "FOV orizontal [mm]", serii: [...OB.map((f, i) => ({ tip: "linie", pts: linie(f), culoare: i, eticheta: `f = ${f} mm (calculat)` })), ...ers.map(q => ({ tip: "pct", pts: [[q[2], q[1]]], culoare: OB.indexOf(q[0]), r: 5, eticheta: `f = ${q[0]} mm (măsurat)` }))] },
    legenda: [...OB.map((f, i) => [`f = ${f} mm`, `var(--serie-${i})`]), ["măsurat", "var(--text)", "pct"]], principal: { eticheta: "pob16", valoare: Number.isFinite(WD16) ? pb16 : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li>
<li>Se parcurg normele generale de securitate ale laboratorului și se semnează fișa de instructaj.</li></ul></div>
<h2>1.1. Scopul lucrării</h2>
<p>Cunoașterea structurii unui sistem de viziune artificială industrială (cameră cu senzor CMOS, obiectiv, iluminare, calculator), alegerea obiectivului pentru un câmp vizual dat, achiziția imaginilor în Python cu OpenCV și studiul efectului expunerii asupra imaginii și a histogramei. Lucrarea corespunde capitolelor 1–2 ale cursului.</p>
<h2>1.2. Noțiuni teoretice</h2>
<p>Un sistem de viziune artificială industrială are patru componente: iluminarea, care pune în evidență caracteristica urmărită (muchie, defect, cod); obiectivul, care formează imaginea; camera, al cărei senzor CMOS transformă lumina în semnal electric și apoi în numere; unitatea de prelucrare, care extrage informația și transmite rezultatul (OK/NOK, poziție, dimensiune) către PLC sau robot.</p>
<p>Imaginea digitală este o matrice de M × N pixeli; la o imagine în niveluri de gri pe 8 biți fiecare pixel are o valoare între 0 (negru) și 255 (alb). Imaginea color are trei canale (în OpenCV în ordinea B, G, R). Pentru un obiectiv cu distanța focală f, la distanța de lucru WD, mărirea m, câmpul vizual FOV și dimensiunea pixelului proiectat pe obiect p<sub>ob</sub> sunt (cu p<sub>s</sub> mărimea pixelului senzorului și L latura senzorului):</p>
${EC("m = f / (WD − f)", "1.1")}
${EC("FOV = L / m", "1.2")}
${EC("p<sub>ob</sub> = p<sub>s</sub> / m", "1.3")}
<p>Pentru o detectare sigură, cel mai mic detaliu urmărit trebuie să acopere cel puțin 3 pixeli. Debitul de date al camerei cu rezoluția M × N, adâncimea de b biți și f<sub>c</sub> cadre pe secundă decide interfața necesară (GigE Vision ≈ 1 Gbit/s, USB3 Vision ≈ 3…4 Gbit/s utili):</p>
${EC("D = M · N · b · f<sub>c</sub>", "1.4")}
<p>Timpul de expunere trebuie ales astfel încât zonele importante să nu fie nici saturate (255), nici în zgomotul de fond; histograma este instrumentul de verificare. La obiectele în mișcare, expunerea limitează neclaritatea: pe o bandă cu viteza v, deplasarea în timpul expunerii t<sub>e</sub> trebuie să rămână sub un pixel pe obiect (t<sub>e</sub> &lt; p<sub>ob</sub>/v).</p>
<p>Iluminarea se alege după caracteristica urmărită: inelul LED (lumină aproape coaxială) dă o imagine generală; fundalul luminos (backlight) dă silueta, cu contrastul maxim al conturului, ideală pentru măsurare; lumina rasantă (sub unghi mic) face ca zgârieturile și denivelările să împrăștie lumina spre cameră, pe un fond întunecat.</p>
<h2>1.3. Aparatură și echipamente</h2>
<ul><li>Standul de viziune: cameră industrială USB3 Vision (senzor CMOS 1920 × 1200, pixel 5,86 µm) și cameră web, obiective de 8, 16 și 25 mm, stativ cu reglaj pe înălțime.</li>
<li>Iluminare: inel LED, fundal luminos (backlight), două proiectoare pentru lumină rasantă.</li>
<li>Set de piese de test (șaibe, plăcuțe, piulițe), riglă gradată, șubler.</li>
<li>PC cu Python 3, OpenCV, NumPy, Matplotlib, Jupyter.</li></ul>
<h2>1.4. Modul de lucru</h2>
<ol><li>Se identifică elementele standului și se notează datele camerei (rezoluție, mărimea pixelului) și ale obiectivelor.</li>
<li>Pentru fiecare obiectiv se fixează distanța de lucru din varianta voastră și se măsoară câmpul vizual cu rigla așezată în scenă (citirea la marginea dreaptă minus citirea la marginea stângă); se compară cu valoarea calculată (Tabelul 1.1).</li>
<li>Se achiziționează imaginea pieselor de test cu trei timpi de expunere; se afișează histogramele și se notează procentul de pixeli saturați (Tabelul 1.2).</li>
<li>Se schimbă iluminarea (inel, fundal luminos, lumină rasantă) și se compară contrastul muchiilor și al defectelor (Tabelul 1.3).</li>
<li>Se pornește banda și se calculează debitul de date și neclaritatea de mișcare (Tabelul 1.4).</li>
<li>Se salvează imaginile în format PNG pentru lucrările următoare.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2
cap = cv2.VideoCapture(0)                  # camera USB / web
cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1920); cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 1080)
cap.set(cv2.CAP_PROP_EXPOSURE, -6)         # expunerea (unitățile depind de driver)
ok, img = cap.read()                       # img: matrice NumPy H x W x 3 (BGR)
print(img.shape, img.dtype, img[100, 200]) # dimensiuni, tip, pixelul (y=100, x=200)
g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
print("saturați %:", 100 * (g == 255).mean(), " sub 10 %:", 100 * (g &lt; 10).mean())
cv2.imwrite("scena.png", g)                # PNG: fără pierderi (nu JPEG!)
cap.release()</pre>
<h2>1.7. Interpretarea rezultatelor</h2>
<ul><li>Comparați câmpul vizual măsurat cu cel calculat; ce explică diferențele?</li>
<li>Ce expunere dă cea mai bună separare între piese și fundal? Justificați cu histograma.</li>
<li>Ce tip de iluminare evidențiază cel mai bine conturul? Dar zgârieturile de suprafață?</li></ul>
<h2>1.8. Relevanță practică</h2>
<p>Alegerea camerei, a obiectivului și a iluminării este prima etapă a oricărui proiect de viziune industrială și decide în mare măsură reușita lui: niciun algoritm nu recuperează un detaliu care nu a fost fotografiat corect. Aceleași calcule se fac la proiectarea posturilor de inspecție din fabrici și a camerelor de citire a codurilor de container de la porțile terminalelor portuare.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Camera are 1920 × 1200 pixeli de 5,86 µm (senzor 11,25 × 7,03 mm), obiectivul f = 16 mm, distanța de lucru WD = 400 mm:</p>
${EC("m = 16 / (400 − 16) = 0,0417", "1.5")}
${EC("FOV = 11,25 / 0,0417 = 270 mm × 169 mm", "1.6")}
${EC("p<sub>ob</sub> = 0,00586 / 0,0417 = 0,141 mm/px", "1.7")}
<p>Cel mai mic defect detectabil sigur (3 pixeli) are deci ≈ 0,42 mm. La 50 de cadre pe secundă, cu 8 biți:</p>
${EC("D = 1920 · 1200 · 8 · 50 = 921,6 Mbit/s", "1.8")}
<p>Debitul este la limita unei interfețe GigE Vision (1 Gbit/s), dar confortabil pentru USB3 Vision. Pentru o bandă cu v = 0,5 m/s, neclaritatea rămâne sub un pixel (0,141 mm) dacă t<sub>e</sub> &lt; 0,141/500 = 0,28 ms, ceea ce cere iluminare puternică sau stroboscopică.</p>
<div class="problema"><h3>Problema 1</h3><p>Trebuie inspectată o piesă de 120 × 80 mm cu defecte de 0,3 mm. Ce obiectiv și ce distanță de lucru alegeți cu aceeași cameră?</p>
<details class="sol"><summary>Rezolvare</summary><p>Detaliul de 0,3 mm pe 3 px cere p<sub>ob</sub> ≤ 0,1 mm/px → FOV ≤ 192 × 120 mm, care cuprinde piesa. m = 0,00586/0,1 = 0,0586; cu f = 16 mm: WD = f(1 + 1/m) = 16 · 18,1 = 289 mm; cu f = 25 mm: WD = 452 mm (mai mult spațiu pentru iluminare și robot).</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Ce debit are camera la 100 cadre/s pe 12 biți? Ce interfață trebuie?</p>
<details class="sol"><summary>Rezolvare</summary><p>D = 1920 · 1200 · 12 · 100 = 2,76 Gbit/s: peste GigE, la limita USB3 Vision; se recomandă CoaXPress sau 10GigE, ori o zonă de interes (ROI) mai mică.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Rigla citită la marginile imaginii dă 127,5 mm și 398,0 mm, iar calculul nominal dă 270,0 mm. De unde vine diferența?</p>
<details class="sol"><summary>Rezolvare</summary><p>FOV măsurat = 270,5 mm (+0,2 %). Relația (1.1) este cea a lentilei subțiri, cu WD măsurat față de planul principal; în practică WD se măsoară până la carcasă sau la flanșă, iar focala reală diferă cu câteva procente de cea nominală. Câmpul se calibrează, nu se calculează (lucrarea 10).</p></details></div>`;
}
const INTREBARI = [
  ["Care sunt componentele unui sistem de viziune industrială?", "Iluminarea, obiectivul, camera (senzorul) și unitatea de prelucrare, care transmite rezultatul către PLC sau robot."],
  ["Cum se calculează câmpul vizual pentru un obiectiv și o distanță de lucru date?", "m = f/(WD − f), FOV = L/m pe fiecare latură a senzorului (relațiile 1.1–1.2)."],
  ["De ce imaginile pentru măsurare se salvează în PNG și nu în JPEG?", "PNG este fără pierderi; JPEG introduce artefacte de compresie (blocuri, „inele” lângă muchii) care deplasează muchiile și modifică nivelurile."],
  ["Cum influențează timpul de expunere imaginea unui obiect în mișcare?", "Obiectul se deplasează cu v·t<sub>e</sub> în timpul expunerii; peste un pixel pe obiect apare neclaritatea, deci t<sub>e</sub> &lt; p<sub>ob</sub>/v."],
  ["Ce avantaje are iluminarea cu fundal luminos pentru măsurarea conturului?", "Dă silueta, cu contrast maxim și independent de culoarea, textura sau luciul piesei; muchia este netă și ușor de localizat subpixel."]
];
const TEST = [
  { q: "f = 25 mm, WD = 525 mm. Mărirea este:", o: ["0,05", "0,0476", "21", "0,025"], c: 0, e: "25/500 = 0,05." },
  { q: "Cu m = 0,05 și pixelul de 5,86 µm, p<sub>ob</sub> este:", o: ["0,117 mm", "0,293 mm", "0,0293 mm", "1,17 mm"], c: 0, e: "0,00586/0,05 = 0,117 mm/px." },
  { q: "Debitul 1920 × 1200 × 8 biți × 30 cadre/s este:", o: ["553 Mbit/s", "55 Mbit/s", "5,5 Gbit/s", "69 Mbit/s"], c: 0, e: "552,96 Mbit/s." },
  { q: "Pentru zgârieturi pe o suprafață plană se folosește:", o: ["fundalul luminos", "lumina rasantă", "lumina roșie difuză", "nicio iluminare"], c: 1, e: "Denivelările împrăștie lumina spre cameră." },
  { q: "Histograma unei imagini supraexpuse are:", o: ["un vârf la 0", "un vârf la 255", "valori uniforme", "un vârf la 128"], c: 1, e: "Pixelii saturați se adună la 255." },
  { q: "Distanța de lucru crește de la 400 la 800 mm (f = 16 mm). Câmpul vizual:", o: ["se dublează aproximativ", "se înjumătățește", "rămâne același", "crește de 4 ori"], c: 0, e: "FOV ∝ (WD − f)/f: de la 270 la 551 mm." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 1, cod: "api-l1",
  titlu: "Sistemul de viziune: cameră, senzor, obiectiv, iluminare. Achiziția și reprezentarea imaginii digitale",
  scurt: "Sistemul de viziune",
  subtitlu: "Laborator virtual – cameră 1920 × 1200, obiective 8 / 16 / 25 mm, câmpul vizual cu rigla, expunerea, iluminarea, banda",
  parametri: M1.parametri,
  parametriDemo() { return M1.parametri(20261001); },
  tabele: [
    { id: "t1", get titlu() { const w = Cadru.P && Cadru.P.WD; return "Tabelul 1.1. Câmpul vizual și rezoluția pe obiect" + (w ? ` (WD din varianta voastră: ${w[8]} / ${w[16]} / ${w[25]} mm)` : ""); }, antetRand: "f [mm]",
      randuri: OB.map(f => ({ k: "f" + f, et: String(f) })),
      coloane: [{ k: "WD", t: "WD [mm]", intrare: true }, { k: "m", t: "m calculat", f: "f/(WD − f) (1.1)" }, { k: "fc", t: "FOV calculat [mm]", f: "L/m (1.2)" }, { k: "fm", t: "FOV măsurat [mm] (orizontal)", intrare: true, manualEval: true }, { k: "er", t: "Abaterea", f: "(măsurat − calculat)/calculat" }, { k: "pob", t: "p<sub>ob</sub> [mm/px]", f: "p<sub>s</sub>/m (1.3)" }, { k: "dmin", t: "Detaliul minim [mm]", f: "3·p<sub>ob</sub>" }] },
    { id: "t2", titlu: "Tabelul 1.2. Influența expunerii (inel LED)", antetRand: "Expunerea",
      randuri: [{ k: "sub", et: "Subexpusă" }, { k: "cor", et: "Corectă" }, { k: "supra", et: "Supraexpusă" }],
      coloane: [{ k: "te", t: "t<sub>e</sub> [ms]", intrare: true }, { k: "med", t: "Media nivelurilor", intrare: true }, { k: "sat", t: "Pixeli saturați [%]", intrare: true }, { k: "dk", t: "Pixeli &lt; 10 [%]", intrare: true }, { k: "obs", t: "Observații", intrare: true, text: true }] },
    { id: "t3", titlu: "Tabelul 1.3. Influența iluminării (fără saturare)", antetRand: "Iluminarea",
      randuri: [{ k: "inel", et: "Inel LED" }, { k: "fundal", et: "Fundal luminos" }, { k: "rasanta", et: "Lumină rasantă" }],
      coloane: [{ k: "te", t: "t<sub>e</sub> [ms]", intrare: true }, { k: "cm", t: "Contrastul conturului", intrare: true }, { k: "cz", t: "Contrastul zgârieturii", intrare: true }] },
    { id: "t4", titlu: "Tabelul 1.4. Debitul de date și neclaritatea de mișcare (obiectivul de 16 mm)", antetRand: "",
      randuri: [{ k: "b", et: "Banda" }],
      coloane: [{ k: "fc", t: "f<sub>c</sub> [cadre/s]", intrare: true }, { k: "D", t: "D [Mbit/s]", f: "M·N·b·f<sub>c</sub> (1.4)" }, { k: "int", t: "Interfața", f: "GigE ≈ 1 Gbit/s, USB3 ≈ 3,2 Gbit/s" }, { k: "v", t: "v [m/s]", intrare: true }, { k: "te", t: "t<sub>e</sub> [ms]", intrare: true }, { k: "bl", t: "Neclaritatea [px]", f: "v·t<sub>e</sub>/p<sub>ob</sub>" }, { k: "tmax", t: "t<sub>e,max</sub> [ms]", f: "p<sub>ob</sub>/v" }] }
  ],
  calculeaza: calculeazaL1,
  inaltimeGrafic: 300,
  intrebari(D) {
    return [
      { id: "q1", u: "mm", text: "Câmpul vizual orizontal calculat pentru obiectivul de 16 mm la WD din varianta voastră:", textSimplu: "FOV calculat 16 mm" },
      { id: "q2", u: "mm/px", text: "Dimensiunea pixelului pe obiect p<sub>ob</sub> pentru obiectivul de 16 mm:", textSimplu: "p_ob 16 mm" },
      { id: "q3", u: "Mbit/s", text: "Debitul de date al camerei la f<sub>c</sub> din Tabelul 1.4 (8 biți):", textSimplu: "Debitul D" },
      { id: "q4", u: "ms", text: "Timpul de expunere maxim pentru o neclaritate sub 1 px la viteza din Tabelul 1.4:", textSimplu: "t_e maxim" }
    ];
  },
  cerinte(D) {
    const l = [], a = OB.filter(f => D.t.t1["f" + f].WD === "").length, b = OB.filter(f => D.t.t1["f" + f].fm === "").length, c = ["sub", "cor", "supra"].filter(k => D.t.t2[k].te === "").length, d = ["inel", "fundal", "rasanta"].filter(k => D.t.t3[k].cm === "").length;
    if (a) l.push(`Tabelul 1.1: ${3 - a}/3 obiective înregistrate`); if (b) l.push(`Tabelul 1.1: FOV măsurat ${3 - b}/3`); if (c) l.push(`Tabelul 1.2: ${3 - c}/3 expuneri`); if (d) l.push(`Tabelul 1.3: ${3 - d}/3 iluminări`); if (D.t.t4.b.fc === "") l.push("Tabelul 1.4: banda");
    return l;
  },
  exemplu(D) {
    Object.assign(D.t.t1.f16, { WD: "400", fm: "270.5" }); Object.assign(D.t.t4.b, { fc: "50", v: "0.5", te: "0.25" });
  },
  referat: {
    scop: "Alegerea obiectivului pentru un câmp vizual dat, măsurarea câmpului vizual cu rigla pentru trei obiective, studiul expunerii cu histograma, compararea tipurilor de iluminare și calculul debitului de date și al neclarității de mișcare.",
    relatii: "m = f/(WD − f); &nbsp; FOV = L/m; &nbsp; p<sub>ob</sub> = p<sub>s</sub>/m; &nbsp; detaliul minim = 3p<sub>ob</sub>; &nbsp; D = M·N·b·f<sub>c</sub>; &nbsp; t<sub>e</sub> &lt; p<sub>ob</sub>/v.",
    varianta: () => `Distanțele de lucru: ${Cadru.P.WD[8]} mm (8 mm), ${Cadru.P.WD[16]} mm (16 mm), ${Cadru.P.WD[25]} mm (25 mm); banda: ${Cadru.P.v} m/s la ${Cadru.P.fc} cadre/s.`,
    indicatii: "Explicați diferența FOV măsurat – calculat, alegeți expunerea corectă cu histograma, comparați iluminările pentru contur și pentru zgârietură, alegeți interfața camerei și timpul de expunere pentru bandă…"
  },
  subsol: "Scena este sintetică; mărirea reală ține seama de poziția planului principal al obiectivului și de toleranța focalei, de aceea câmpul măsurat diferă puțin de cel calculat. Previzualizarea este redusă de 4 ori; lupa arată pixelii senzorului 1:1.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="670" height="300" aria-label="Imaginea camerei (stânga) și lupa 1:1 (dreapta)"></canvas>
      <canvas id="cv-hist" class="viz-canvas" width="512" height="70" aria-label="Histograma"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-instr"> Fișa de instructaj semnată</label>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Cablurile camerei și ale iluminării verificate</label>
      <label class="bifa"><input type="checkbox" id="ck-led"> Iluminarea reglată fără a privi direct sursa LED</label>
      <h2>Camera, obiectivul, iluminarea</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="camp">Obiectivul <select id="in-f"><option value="8">f = 8 mm</option><option value="16">f = 16 mm</option><option value="25">f = 25 mm</option></select></label>
      <label class="camp" title="Distanța obiect – obiectiv, reglată pe stativ.">WD [mm] <span class="inline"><input type="range" id="in-WD" min="200" max="600" step="10" value="400"><output id="o-WD">400</output></span></label>
      <label class="camp">Lupa 1:1 <select id="in-lupa"><option value="st">marginea stângă</option><option value="dr">marginea dreaptă</option><option value="ce">centrul</option></select></label>
      <label class="camp" title="Scară logaritmică, 0,1 … 31,6 ms.">t<sub>e</sub> [ms] <span class="inline"><input type="range" id="in-te" min="0" max="100" value="60"><output id="o-te">3</output></span></label>
      <label class="bifa"><input type="radio" name="il" value="inel" checked> Inel LED</label>
      <label class="bifa"><input type="radio" name="il" value="fundal"> Fundal luminos</label>
      <label class="bifa"><input type="radio" name="il" value="rasanta"> Lumină rasantă</label>
      <label class="camp">Rândul din Tabelul 1.2 <select id="in-r2"><option value="sub">subexpusă</option><option value="cor" selected>corectă</option><option value="supra">supraexpusă</option></select></label>
      <label class="bifa"><input type="checkbox" id="ck-banda"> Banda în mișcare</label>
      <div id="ui-banda">
        <label class="camp">v [m/s] <select id="in-v"><option>0.2</option><option>0.3</option><option selected>0.5</option><option>0.8</option></select></label>
        <label class="camp">f<sub>c</sub> [cadre/s] <select id="in-fc"><option>30</option><option selected>50</option><option>60</option><option>100</option></select></label>
      </div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      sim.WD = P().WD[16]; sim.v = P().v; sim.fc = P().fc; $("#in-v").value = String(sim.v); $("#in-fc").value = String(sim.fc);
      $("#in-f").addEventListener("change", e => { sim.f = +e.target.value; if (sim.f === 8 && sim.WD > 550) sim.WD = 550; sincron(); ruleaza(); });
      $("#in-WD").addEventListener("input", e => { sim.WD = +e.target.value; $("#o-WD").textContent = sim.WD; ruleazaCurand(); });
      $("#in-te").addEventListener("input", e => { sim.te = teDin(+e.target.value); $("#o-te").textContent = fmt(sim.te, sim.te < 1 ? 2 : 1); ruleazaCurand(); });
      $("#in-lupa").addEventListener("change", e => { sim.lupa = e.target.value; ruleaza(); });
      $$("input[name=il]").forEach(i => i.addEventListener("change", () => { sim.il = i.value; sincron(); ruleaza(); }));
      $("#ck-banda").addEventListener("change", e => { sim.banda = e.target.checked; sincron(); ruleaza(); });
      $("#in-v").addEventListener("change", e => { sim.v = +e.target.value; ruleaza(); }); $("#in-fc").addEventListener("change", e => { sim.fc = +e.target.value; ruleaza(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sim.te = teDin(60); sincron(); ruleaza(); C.stare(1, "Cameră 1920 × 1200, pixel 5,86 µm", "inc");
    },
    aplicaEval() { if ($("#cv-scena")) { sim.WD = P().WD[sim.f]; sim.v = P().v; sim.fc = P().fc; $("#in-v").value = String(sim.v); $("#in-fc").value = String(sim.fc); sincron(); ruleaza(); } },
    reset() {},
    formule() { const m = M1.m(sim.f, sim.WD), F = M1.fov(sim.f, sim.WD); return [["Mărirea și câmpul vizual (1.1)–(1.3)", `m = ${sim.f}/(${sim.WD} − ${sim.f}) = ${fmt(m, 4)}; FOV = 11,25/${fmt(m, 4)} = <b>${fmt(F[0], 1)} mm</b> × ${fmt(F[1], 1)} mm; p<sub>ob</sub> = 0,00586/${fmt(m, 4)} = ${fmt(CAM.ps / m, 3)} mm/px`]]; }
  }
});
