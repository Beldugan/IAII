/* API – Lucrarea 13. Învățarea profundă pentru inspecție: clasificarea pieselor OK/NOK și detecția defectelor.
   Simulator: setul propriu de imagini de șaibe OK/NOK (antrenare / validare / test), extractorul de trăsături înghețat
   (bancă de filtre convoluționale ca în primele straturi ale unei rețele preantrenate, ReLU, max-pooling, pooling radial),
   stratul final antrenat în browser (transfer learning în miniatură), pragul de decizie, matricea de confuzie, hărțile
   de activare și detecția pe bandă (localizare + clasificare). */
"use strict";
const M13 = MODELE["api-l13"], S = M13.S;
const sim = { n: 100, ep: 20, lr: 0.01, prag: 0.5, sel: 0, date: null, model: null, rez: null, banda: null, lucru: false };
const P = () => Cadru.P;
const RAND1 = [["p03", "0,3", 0.3], ["p05", "0,5", 0.5], ["p07", "0,7", 0.7]];
const NN = [20, 50, 100, 200];
const NUMEDEF = { zgarietura: "zgârietură", ciupitura: "ciupitură", incluziune: "incluziune", bavura: "bavură", fisura: "fisură" };
const pauza = () => new Promise(r => setTimeout(r, 0));

/* ------------------------------------------------------------------ datele și trăsăturile (calculate o singură dată) */
async function date() {
  if (sim.date && sim.date.seed === P().seed) return sim.date;
  const msg = $("#msg-inreg"), d = { seed: P().seed, tr: M13.set(P().seedDate, 200), va: M13.set(P().seedDate + 1, 50), te: M13.set(P().seedDate + 2, 100) }, toate = [...d.tr, ...d.va, ...d.te];
  for (let i = 0; i < toate.length; i++) { toate[i].f = M13.trasaturi(toate[i].img); if (i % 40 === 0) { msg.textContent = `Se extrag trăsăturile cu rețeaua înghețată… ${Math.round(100 * i / toate.length)} %`; await pauza(); } }
  msg.textContent = ""; sim.date = d; return d;
}
async function antreneaza() {
  if (sim.lucru) return; sim.lucru = true; $("#btn-train").disabled = true;
  try {
    const d = await date(), tr = [...d.tr.filter(q => !q.y).slice(0, sim.n), ...d.tr.filter(q => q.y).slice(0, sim.n)], t0 = performance.now();
    const R = M13.antreneaza(tr.map(q => q.f), tr.map(q => q.y), d.va.map(q => q.f), d.va.map(q => q.y), sim.ep, sim.lr, P().seed);
    R.ms = performance.now() - t0; R.n = sim.n; R.ep = sim.ep; R.lr = sim.lr; R.pTe = d.te.map(q => R.prob(q.f)); R.pTr = tr.map(q => R.prob(q.f));
    R.accTr = R.pTr.filter((p, i) => (p >= 0.5 ? 1 : 0) === tr[i].y).length / tr.length; R.accVa = R.ist[R.ist.length - 1].accv;
    sim.model = R; sim.banda = null; evalueaza();
  } finally { sim.lucru = false; $("#btn-train").disabled = false; }
}
function evalueaza() {
  const R = sim.model; if (!R) { deseneaza(); afisaje(); indiciu(); return; }
  const y = sim.date.te.map(q => q.y), m = M13.matrice(R.pTe, y, sim.prag);
  sim.rez = { m, k: M13.metrici(m), acc5: M13.metrici(M13.matrice(R.pTe, y, 0.5)).Acc };
  deseneaza(); afisaje(); indiciu();
}

/* ------------------------------------------------------------------ desen */
function gri(img) { return v => { const q = Math.max(0, Math.min(255, Math.round(v))); return [q, q, q]; }; }
function deseneaza() {
  const cv = $("#cv-scena"), g = cv.getContext("2d"); cv.width = 480; cv.height = 350; g.fillStyle = "#0b1118"; g.fillRect(0, 0, 480, 350);
  const d = sim.date, R = sim.model;
  if (!d) { g.fillStyle = "#9fb0c2"; g.font = "13px system-ui"; g.fillText("Apăsați „Antrenează”: se generează setul și se extrag trăsăturile.", 24, 150); return; }
  // 40 de imagini de test (20 OK, 20 NOK), cu rezultatul la pragul curent
  const t = document.createElement("canvas");
  for (let k = 0; k < 40; k++) { const i = k, q = d.te[i], x = (k % 10) * 48, yy = Math.floor(k / 10) * 48; laCanvas(t, q.img, S, S, gri()); g.drawImage(t, x, yy);
    if (R) { const p = R.pTe[i], dec = p >= sim.prag ? 1 : 0, col = q.y && dec ? "#27d07a" : q.y ? "#ff5a5a" : dec ? "#ffb02e" : "rgba(160,170,185,.5)"; g.strokeStyle = col; g.lineWidth = q.y || dec ? 2.5 : 1; g.strokeRect(x + 1.5, yy + 1.5, 45, 45);
      g.font = "600 9px system-ui"; g.fillStyle = "#fff"; g.fillText(fmt(p, 2), x + 4, yy + 44); }
    if (i === sim.sel) { g.strokeStyle = "#5ad1ff"; g.lineWidth = 1; g.setLineDash([3, 2]); g.strokeRect(x + 4.5, yy + 4.5, 39, 39); g.setLineDash([]); } }
  // hărțile de activare ale imaginii alese (canalele pozitive ale celor 10 filtre)
  const q = d.te[sim.sel], H = M13.harti(q.img), y0 = 232; g.fillStyle = "#9fb0c2"; g.font = "600 10px system-ui";
  g.fillText(`imaginea de test ${sim.sel + 1}: ${q.y ? "NOK – " + NUMEDEF[q.def] : "OK"}${R ? ` · p(NOK) = ${fmt(R.pTe[sim.sel], 3)}` : ""}`, 4, y0 - 4);
  laCanvas(t, q.img, S, S, gri()); g.imageSmoothingEnabled = false; g.drawImage(t, 0, y0, 96, 96);
  for (let c = 0; c < 10; c++) { const h = H[2 * c + (c >= 8 ? 0 : 1)], mx = Math.max(...h) || 1; laCanvas(t, h, 24, 24, v => cald(v / mx)); g.drawImage(t, 104 + (c % 5) * 75, y0 + Math.floor(c / 5) * 54, 48, 48); }
  g.fillStyle = "#9fb0c2"; g.font = "600 10px system-ui"; g.fillText("activările stratului 1 (10 filtre, ReLU + max-pool 2 × 2)", 104, y0 + 116);
  // legenda
  if (R) [["NOK detectat (TP)", "#27d07a"], ["NOK ratat (FN)", "#ff5a5a"], ["OK respins (FP)", "#ffb02e"]].forEach(([t, c], i) => { g.fillStyle = c; g.fillRect(4 + i * 130, 200, 9, 9); g.fillStyle = "#cfd8e3"; g.font = "10px system-ui"; g.fillText(t, 17 + i * 130, 209); });
  // curbele de antrenare
  const cg = $("#cv-curbe"); if (R) { const I = R.ist; deseneazaGrafic(cg, { xmin: 0, xmax: Math.max(5, R.ep), ymin: 0, ymax: Math.max(1, ...I.map(e => Math.min(2, e.L)), ...I.map(e => Math.min(2, e.Lv))), xlab: "epoca", ylab: "pierdere · acuratețe", serii: [{ tip: "linie", pts: I.map(e => [e.e, Math.min(2, e.L)]), culoare: 0, eticheta: "pierdere antrenare" }, { tip: "linie", pts: I.map(e => [e.e, Math.min(2, e.Lv)]), culoare: 0, punctat: true, eticheta: "pierdere validare" }, { tip: "linie", pts: I.map(e => [e.e, e.acc]), culoare: 2, eticheta: "acuratețe antrenare" }, { tip: "linie", pts: I.map(e => [e.e, e.accv]), culoare: 2, punctat: true, eticheta: "acuratețe validare" }] }); }
  else { cg.width = 480; cg.height = 150; }
  if (sim.banda) deseneazaBanda();
}
function afisaje() {
  const R = sim.model, r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  if (!R) { [1, 2, 3, 4].forEach(i => A(i, "—", "—", "")); return; }
  A(1, "Acuratețea", `${fmt(100 * R.accTr, 1)} / ${fmt(100 * R.accVa, 1)} %`, `antrenare / validare · ${2 * R.n} imagini, ${R.ep} epoci`);
  A(2, `Matricea la pragul ${fmt(sim.prag, 2)}`, `${r.m.TP} · ${r.m.FN} · ${r.m.FP} · ${r.m.TN}`, "TP · FN · FP · TN (test: 100 OK + 100 NOK)");
  A(3, "P · R · F1", `${fmt(r.k.P, 3)} · ${fmt(r.k.R, 3)} · ${fmt(r.k.F1, 3)}`, `Acc = ${fmt(r.k.Acc, 3)}`);
  A(4, "Antrenarea stratului final", fmt(R.ms, 0) + " ms", `${M13.FILTRE.length * 2 * 14 + 1} parametri antrenați`);
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const R = sim.model, t = !R ? "Antrenați întâi stratul final (100 imagini pe clasă, 20 de epoci)." : !NN.includes(R.n) ? "" : RAND1.every(([k]) => Cadru.D.t.t1[k].TP !== "") ? "Comparați cu un set mic (20 pe clasă) și cu detecția pe bandă." : "Puneți pragul la 0,3 / 0,5 / 0,7 și înregistrați (Tabelul 13.1).";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}

/* ------------------------------------------------------------------ detecția pe bandă: localizare (prag + componente) + clasificare */
function banda() {
  const R = sim.model; if (!R) return;
  const r = VIZ.mulb(P().seedDate + 77), BW = 480, BH = 150, img = new Float32Array(BW * BH).fill(58), adev = [], n = P().piese;
  for (let k = 0; k < n; k++) { let x, y, t = 0; do { x = 4 + Math.floor(r() * (BW - 56)); y = 4 + Math.floor(r() * (BH - 56)); t++; } while (t < 300 && adev.some(a => Math.abs(a.x - x) < 52 && Math.abs(a.y - y) < 52));
    const nok = r() < 0.4, def = nok ? M13.DEF[Math.floor(r() * 5) % 5] : null, p = M13.piesa(r, def); adev.push({ x, y, nok, def });
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) img[(y + j) * BW + x + i] = p[j * S + i]; }
  // localizarea clasică: prag 110, componente conexe, centrul fiecărei componente
  const b = new Uint8Array(BW * BH), et = new Int32Array(BW * BH), det = []; for (let i = 0; i < BW * BH; i++) b[i] = img[i] > 110;
  let ne = 0; for (let i = 0; i < BW * BH; i++) { if (!b[i] || et[i]) continue; ne++; const st = [i]; et[i] = ne; let sx = 0, sy = 0, A = 0;
    while (st.length) { const q = st.pop(), x = q % BW, y = (q / BW) | 0; sx += x; sy += y; A++; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= BW || yy >= BH) continue; const w = yy * BW + xx; if (b[w] && !et[w]) { et[w] = ne; st.push(w); } } }
    if (A < 300) continue; const cx = Math.round(sx / A), cy = Math.round(sy / A), crop = new Float32Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const xx = Math.min(BW - 1, Math.max(0, cx - 24 + i)), yy = Math.min(BH - 1, Math.max(0, cy - 24 + j)); crop[j * S + i] = img[yy * BW + xx]; }
    const p = R.prob(M13.trasaturi(crop)); det.push({ x: cx - 24, y: cy - 24, p, nok: p >= sim.prag }); }
  const potr = det.map(dd => adev.find(a => Math.abs(a.x - dd.x) < 12 && Math.abs(a.y - dd.y) < 12));
  sim.banda = { img, BW, BH, adev, det, potr, nokOk: det.filter((dd, i) => dd.nok && potr[i] && potr[i].nok).length, okRes: det.filter((dd, i) => dd.nok && potr[i] && !potr[i].nok).length };
  deseneazaBanda();
}
function deseneazaBanda() {
  const B = sim.banda, cv = $("#cv-banda"); cv.width = B.BW; cv.height = B.BH; const g = cv.getContext("2d");
  laCanvas(cv, B.img, B.BW, B.BH, gri()); g.font = "600 11px system-ui"; g.lineWidth = 2;
  B.det.forEach((d, i) => { g.strokeStyle = d.nok ? "#ff5a5a" : "#27d07a"; g.strokeRect(d.x, d.y, 48, 48); const t = `${d.nok ? "NOK" : "OK"} ${fmt(d.nok ? d.p : 1 - d.p, 2)}`; g.fillStyle = d.nok ? "#ff5a5a" : "#27d07a"; g.fillRect(d.x, d.y - 14, g.measureText(t).width + 6, 14); g.fillStyle = "#000"; g.fillText(t, d.x + 3, d.y - 3); });
  $("#msg-banda").textContent = `Piese: ${B.adev.length} reale, ${B.det.length} localizate; NOK reale ${B.adev.filter(a => a.nok).length}, semnalate ${B.det.filter(d => d.nok).length} (${B.nokOk} corect, ${B.okRes} piese bune respinse).`;
}

function sincron() { $("#in-n").value = String(sim.n); $("#in-ep").value = sim.ep; $("#o-ep").textContent = sim.ep; $("#in-lr").value = String(sim.lr); $("#in-prag").value = sim.prag; $("#o-prag").textContent = fmt(sim.prag, 2); Cadru.stare(2, `${2 * sim.n} imagini de antrenare`, ""); }
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), R = sim.model, r = sim.rez, cel = [];
  if (!$("#ck-cabluri").checked || !$("#ck-date").checked) { msg.textContent = "Bifați întâi pregătirea (NSSM și setul de date)."; return; }
  if (!R) { msg.textContent = "Antrenați întâi modelul."; return; }
  const rd = RAND1.find(q => Math.abs(q[2] - sim.prag) < 1e-6);
  cel.push(...[["tr", R.accTr], ["va", R.accVa], ["te", sim.rez.acc5]].map(([c, v]) => ({ t: "t2", r: "n" + R.n, c, v: (100 * v).toFixed(1) })));
  if (rd && R.n === 100) cel.push(...["TP", "FN", "FP", "TN"].map(c => ({ t: "t1", r: rd[0], c, v: String(r.m[c]) })));
  if (sim.banda && R.n === 100) { const B = sim.banda; cel.push({ t: "t4", r: "b", c: "nr", v: String(B.adev.length) }, { t: "t4", r: "b", c: "nd", v: String(B.det.length) }, { t: "t4", r: "b", c: "nokr", v: String(B.adev.filter(a => a.nok).length) }, { t: "t4", r: "b", c: "noks", v: String(B.det.filter(d => d.nok).length) }, { t: "t4", r: "b", c: "fp", v: String(B.okRes) }); }
  if (C.inregistreaza(ev, { log: { n: R.n, ep: R.ep, lr: R.lr, prag: sim.prag }, celule: cel })) { msg.textContent = `Înregistrat (${cel.length} valori).` + (R.n !== 100 ? " Matricea de confuzie se înregistrează doar pentru modelul cu 100 de imagini pe clasă." : !rd ? " Pentru Tabelul 13.1 puneți pragul la 0,3 / 0,5 / 0,7." : ""); indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL13(D, Pp) {
  Pp = Pp || Cadru.P; const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t3: {}, t4: {} }, rele = { t3: {} };
  const pts = [];
  RAND1.forEach(([k, , th]) => { const m = { TP: v("t1", k, "TP"), FN: v("t1", k, "FN"), FP: v("t1", k, "FP"), TN: v("t1", k, "TN") };
    if (!Object.values(m).every(Number.isFinite)) { cel.t1[k] = {}; return; } const q = M13.metrici(m); cel.t1[k] = { P: fmt(q.P, 3), R: fmt(q.R, 3), F1: fmt(q.F1, 3), Acc: fmt(q.Acc, 3) }; pts.push([th, q]); });
  [["l1", Pp.l1], ["l2", Pp.l2]].forEach(([k, L]) => { const a = v("t3", k, "np"), b = v("t3", k, "w"), rl = {}; if (Number.isFinite(a) && a !== M13.param(L)) rl.np = true; if (Number.isFinite(b) && b !== M13.wies(L)) rl.w = true; if (Object.keys(rl).length) rele.t3[k] = rl; });
  const nr = v("t4", "b", "nr"), nd = v("t4", "b", "nd"), nk = v("t4", "b", "nokr"), ns = v("t4", "b", "noks"), fp = v("t4", "b", "fp");
  cel.t4.b = { rec: Number.isFinite(nr) && Number.isFinite(nd) ? fmt(100 * Math.min(nd, nr) / nr, 0) + " %" : "" };
  const lc = NN.map(n => [n, v("t2", "n" + n, "va"), v("t2", "n" + n, "te"), v("t2", "n" + n, "tr")]).filter(q => Number.isFinite(q[1]));
  const best = pts.length ? pts.reduce((a, b) => b[1].F1 > a[1].F1 ? b : a) : null, rmax = pts.length ? pts.reduce((a, b) => b[1].R > a[1].R ? b : a) : null;
  const rez = [["Cel mai bun F1", best ? `${fmt(best[1].F1, 3)} la pragul ${fmt(best[0], 1)}` : "—"], ["Sensibilitatea maximă (defecte ratate minime)", rmax ? `R = ${fmt(rmax[1].R, 3)} la pragul ${fmt(rmax[0], 1)} (P = ${fmt(rmax[1].P, 3)})` : "—"], ["Calculul straturilor (13.1)–(13.2)", ["l1", "l2"].some(k => D.t.t3[k].np === "" || D.t.t3[k].w === "") ? "incomplet" : Object.keys(rele.t3).length ? "de corectat" : "corect"], ["Detecția pe bandă", Number.isFinite(nr) ? `${nd}/${nr} piese localizate, ${ns} semnalate NOK din ${nk} reale (${fp} bune respinse)` : "—"]];
  const verdicte = [];
  if (pts.length >= 2) { const a = pts[0], b = pts[pts.length - 1]; verdicte.push({ tip: "ok", text: `Coborând pragul de la ${fmt(b[0], 1)} la ${fmt(a[0], 1)}, sensibilitatea crește de la ${fmt(b[1].R, 3)} la ${fmt(a[1].R, 3)}, dar precizia scade de la ${fmt(b[1].P, 3)} la ${fmt(a[1].P, 3)}: mai puține defecte ratate, mai multe piese bune respinse.` }); }
  if (lc.length >= 2) { const s = lc[0], l = lc[lc.length - 1]; verdicte.push({ tip: "ok", text: `Cu ${s[0]} imagini pe clasă acuratețea de validare este ${fmt(s[1], 1)} %, cu ${l[0]} – ${fmt(l[1], 1)} %${Number.isFinite(s[3]) && s[3] - s[1] > 8 ? `; diferența mare antrenare – validare la setul mic (${fmt(s[3], 1)} % față de ${fmt(s[1], 1)} %) arată supraînvățarea` : ""}.` }); }
  if (Object.keys(rele.t3).length) verdicte.push({ tip: "atentie", text: "Verificați numărul de parametri (13.1) sau dimensiunea ieșirii (13.2) – atenție la pas și la bordare." });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Curba de învățare: acuratețea în funcție de numărul de imagini de antrenare",
    grafic: { xmin: 10, xmax: 250, xlog: true, xticks: [20, 50, 100, 200], ymin: 50, ymax: 100, xlab: "imagini pe clasă", ylab: "acuratețe [%]", serii: [{ tip: "linie", pts: lc.map(q => [q[0], q[3]]).filter(q => Number.isFinite(q[1])), culoare: 1, punctat: true }, { tip: "pct", pts: lc.map(q => [q[0], q[3]]).filter(q => Number.isFinite(q[1])), culoare: 1, eticheta: "antrenare" }, { tip: "linie", pts: lc.map(q => [q[0], q[1]]), culoare: 0 }, { tip: "pct", pts: lc.map(q => [q[0], q[1]]), culoare: 0, eticheta: "validare" }, { tip: "linie", pts: lc.map(q => [q[0], q[2]]).filter(q => Number.isFinite(q[1])), culoare: 2 }, { tip: "pct", pts: lc.map(q => [q[0], q[2]]).filter(q => Number.isFinite(q[1])), culoare: 2, eticheta: "test" }] },
    legenda: [["antrenare", "var(--serie-1)", "pct"], ["validare", "var(--serie-0)", "pct"], ["test (prag 0,5)", "var(--serie-2)", "pct"]], principal: { eticheta: "F1_05", valoare: pts.find(q => q[0] === 0.5) ? pts.find(q => q[0] === 0.5)[1].F1 : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>13.1. Scopul lucrării</h2>
<p>Cunoașterea structurii unei rețele neuronale convoluționale, antrenarea prin transfer learning a unui clasificator OK/NOK pe un set mic de imagini de piese, aplicarea unui model de detecție a obiectelor și evaluarea performanței cu matricea de confuzie, precizia și sensibilitatea. Lucrarea corespunde capitolului 14 al cursului.</p>
<h2>13.2. Noțiuni teoretice</h2>
<p>O rețea neuronală convoluțională (CNN) învață singură filtrele (nucleele de convoluție) care extrag trăsăturile utile: primele straturi detectează muchii, linii și pete (filtre asemănătoare derivatelor de gaussiană și laplacianului), straturile profunde – părți de obiecte și defecte. După fiecare convoluție urmează o funcție de activare (ReLU, max(0, x)) și reducerea rezoluției (max-pooling). Un strat convoluțional cu N<sub>f</sub> filtre de K × K pe o intrare cu C<sub>in</sub> canale are parametrii și dimensiunea ieșirii (pas S, bordare P):</p>
${EC("N<sub>param</sub> = (K · K · C<sub>in</sub> + 1) · N<sub>f</sub>", "13.1")}
${EC("W<sub>ieș</sub> = (W − K + 2·P) / S + 1", "13.2")}
<p>(la pas S &gt; 1 se ia partea întreagă). Prin transfer learning se pornește de la o rețea antrenată pe milioane de imagini, se „îngheață” straturile convoluționale și se reantrenează doar ultimele straturi pe câteva sute de imagini ale pieselor proprii. Antrenarea minimizează entropia încrucișată prin coborâre pe gradient, pe epoci; o pierdere de antrenare mult mai mică decât cea de validare arată supraînvățarea. Performanța se evaluează pe un set de test separat. Cu TP defecte detectate corect, FN defecte ratate, FP piese bune respinse și TN piese bune acceptate:</p>
${EC("P = TP / (TP + FP)", "13.3")}
${EC("R = TP / (TP + FN)", "13.4")}
${EC("F1 = 2·P·R / (P + R)", "13.5")}
${EC("Acc = (TP + TN) / (TP + TN + FP + FN)", "13.6")}
<p>În controlul calității, defectele ratate (FN) sunt de obicei mai grave decât rebuturile false (FP), de aceea pragul de decizie se alege pentru o sensibilitate R mare. Detecția de obiecte (de exemplu, modelele YOLO) dă pentru fiecare obiect clasa, o casetă de încadrare și un scor de încredere; un sistem simplu în două etape localizează piesele cu metodele clasice (prag, componente conexe – lucrările 7 și 9) și clasifică fiecare decupaj cu rețeaua.</p>
<p><b>Ce rulează în laboratorul virtual.</b> Extractorul de trăsături este înghețat: 10 filtre 5 × 5 (derivate de gaussiană pe 4 orientări, două laplaciene), ReLU pe ambele polarități, max-pooling 2 × 2 și un pooling pe inele concentrice în jurul centrului piesei (care face trăsăturile invariante la rotire – efectul pe care la o CNN îl obține augmentarea datelor). Stratul final (regresie logistică, 281 de parametri) se antrenează în browser cu SGD. Principiul este cel al transfer learning; pe standul real se folosește YOLOv8-cls cu milioane de parametri.</p>
<h2>13.3. Aparatură și echipamente</h2>
<ul><li>Set de imagini de piese OK și NOK (≈ 200 pentru antrenare, 200 pentru test), achiziționat pe standul de viziune sau set public de defecte industriale (în laboratorul virtual: 400 + 100 + 200 de imagini de șaibe generate pentru fiecare student, cu cinci tipuri de defecte și urme minore acceptabile pe piesele OK).</li>
<li>PC cu Python, PyTorch și Ultralytics (rulare pe procesor sau pe placa grafică, dacă există).</li></ul>
<h2>13.4. Modul de lucru</h2>
<ol><li>Se organizează imaginile în foldere de antrenare, validare și test, pe clase OK și NOK.</li>
<li>Se antrenează clasificatorul prin transfer learning pentru 10–20 de epoci; se notează acuratețea de validare (Tabelul 13.2, pentru 20, 50, 100 și 200 de imagini pe clasă).</li>
<li>Se evaluează modelul pe setul de test și se completează matricea de confuzie (Tabelul 13.1).</li>
<li>Se variază pragul de decizie și se observă compromisul precizie – sensibilitate.</li>
<li>Se aplică detecția pe o imagine cu mai multe obiecte și se compară cu rezultatele metodelor clasice din lucrările 7–9 (Tabelul 13.4).</li>
<li>Se calculează manual parametrii și dimensiunile a două straturi convoluționale (Tabelul 13.3).</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">from ultralytics import YOLO
m = YOLO("yolov8n-cls.pt")                       # model preantrenat de clasificare
m.train(data="piese_ok_nok", epochs=20, imgsz=224)   # foldere train/ val/ test/ cu OK/ și NOK/
import glob, numpy as np
i_nok = [k for k, v in m.names.items() if v == "NOK"][0]   # indicele clasei NOK
p, y = [], []
for cls, et in (("OK", 0), ("NOK", 1)):
    for f in glob.glob(f"piese_ok_nok/test/{cls}/*.png"):
        r = m(f, verbose=False)[0]; p.append(float(r.probs.data[i_nok])); y.append(et)
p, y = np.array(p), np.array(y)
for prag in (0.3, 0.5, 0.7):
    d = p &gt;= prag; TP = (d &amp; (y == 1)).sum(); FN = (~d &amp; (y == 1)).sum(); FP = (d &amp; (y == 0)).sum(); TN = (~d &amp; (y == 0)).sum()
    print(prag, TP, FN, FP, TN)
det = YOLO("yolov8n.pt")("banda.png")[0]; print(det.boxes.xyxy, det.boxes.cls, det.boxes.conf)</pre>
<p class="nota">Ultralytics numerotează clasele după numele folderelor, în ordine alfabetică; indicele clasei NOK se citește din <code>m.names</code>.</p>
<h2>13.7. Interpretarea rezultatelor</h2>
<ul><li>Care este acuratețea pe setul de test? Este apropiată de cea de validare?</li>
<li>Ce tip de eroare (FN sau FP) este mai grav pentru piesele studiate? Ce prag alegeți?</li>
<li>Ce avantaje și dezavantaje are învățarea profundă față de metodele clasice (prag, morfologie, analiza obiectelor)?</li></ul>
<h2>13.8. Relevanță practică</h2>
<p>Clasificarea și detecția cu rețele neuronale sunt folosite astăzi pentru defectele greu de descris prin reguli: suduri, suprafețe texturate, piese turnate, textile, alimente, citirea textului în condiții dificile. Camerele inteligente și calculatoarele industriale cu acceleratoare rulează modelele direct pe linia de producție; setul de imagini etichetate devine un activ important al fabricii.</p>`;
function htmlProbleme() {
  return `<h2>Exemple rezolvate (din îndrumar)</h2>
<p><b>Primul strat convoluțional.</b> Pentru intrarea 224 × 224 × 3, cu 64 de filtre 3 × 3, pas 1 și bordare 1:</p>
${EC("N<sub>param</sub> = (3 · 3 · 3 + 1) · 64 = 1792", "13.7")}
${EC("W<sub>ieș</sub> = (224 − 3 + 2) / 1 + 1 = 224", "13.8")}
<p><b>Evaluare.</b> Pe 200 de piese de test (100 OK, 100 NOK), TP = 92, FN = 8, FP = 6, TN = 94:</p>
${EC("P = 92 / (92 + 6) = 0,939", "13.9")}
${EC("R = 92 / (92 + 8) = 0,920", "13.10")}
${EC("F1 = 2 · 0,939 · 0,920 / (0,939 + 0,920) = 0,929", "13.11")}
${EC("Acc = (92 + 94) / 200 = 0,93", "13.12")}
<p>Modelul ratează 8 % din piesele defecte. Dacă pragul de decizie se coboară, sensibilitatea crește (mai puține defecte ratate), dar crește și numărul pieselor bune respinse. Alegerea pragului este o decizie economică și de calitate, nu doar tehnică.</p>
<div class="problema"><h3>Problema 1</h3><p>O piesă defectă ajunsă la client costă 400 lei, o piesă bună rebutată 15 lei. Pragul A dă FN = 8, FP = 6; pragul B dă FN = 2, FP = 31 (la 1000 de piese din care 100 NOK, scalat). Care este mai ieftin?</p>
<details class="sol"><summary>Rezolvare</summary><p>A: 8 · 400 + 6 · 15 = 3290 lei; B: 2 · 400 + 31 · 15 = 1265 lei. Pragul B, deși are precizia mai mică.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Al doilea strat primește 112 × 112 × 64 și are 128 de filtre 3 × 3, pas 2, bordare 1. Câți parametri are și ce dimensiune are ieșirea?</p>
<details class="sol"><summary>Rezolvare</summary><p>(3 · 3 · 64 + 1) · 128 = 73 856 parametri; W<sub>ieș</sub> = ⌊(112 − 3 + 2)/2⌋ + 1 = 56 → 56 × 56 × 128.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Acuratețea este 99 %, dar doar 1 % din piese sunt defecte. Este modelul bun?</p>
<details class="sol"><summary>Rezolvare</summary><p>Nu neapărat: un model care spune mereu „OK” are tot 99 %. La clase dezechilibrate se raportează P, R și F1 pentru clasa NOK și matricea de confuzie.</p></details></div>`;
}
const INTREBARI = [
  ["Ce este un strat convoluțional și ce învață el?", "Un set de filtre K × K aplicate prin convoluție pe toate canalele intrării, urmat de activare; ponderile filtrelor se învață din date: muchii și pete în primele straturi, părți de obiecte și defecte în cele profunde."],
  ["Ce este transfer learning și de ce este util în industrie?", "Reutilizarea unei rețele antrenate pe un set mare, cu reantrenarea doar a ultimelor straturi pe datele proprii; cere puține imagini etichetate și puțin timp de calcul."],
  ["Definiți precizia, sensibilitatea și scorul F1.", "P = TP/(TP + FP) – cât din ce am respins e chiar defect; R = TP/(TP + FN) – cât din defecte am găsit; F1 = 2PR/(P + R), media lor armonică."],
  ["De ce setul de test trebuie să fie separat de cel de antrenare?", "Modelul poate memora imaginile de antrenare (supraînvățare); doar imaginile nevăzute dau o estimare cinstită a performanței pe linia de producție."],
  ["Cum se alege pragul de decizie al unui clasificator OK/NOK?", "Din costul celor două erori: dacă un defect ratat costă mult mai mult decât o piesă bună rebutată, se coboară pragul pentru o sensibilitate mare, acceptând mai multe respingeri false."]
];
const TEST = [
  { q: "Câți parametri are un strat cu 16 filtre 5 × 5 pe o intrare cu un canal?", o: ["416", "400", "80", "432"], c: 0, e: "(25 + 1) · 16 = 416." },
  { q: "Intrare 64 × 64, filtru 3 × 3, pas 2, fără bordare. Ieșirea are:", o: ["31 × 31", "32 × 32", "62 × 62", "64 × 64"], c: 0, e: "⌊(64 − 3)/2⌋ + 1 = 31." },
  { q: "TP = 45, FN = 5, FP = 15. Sensibilitatea este:", o: ["0,90", "0,75", "0,82", "0,95"], c: 0, e: "45/50." },
  { q: "Coborârea pragului de decizie pentru NOK:", o: ["crește R și scade de obicei P", "crește P și R", "scade R", "nu schimbă nimic"], c: 0, e: "Se semnalează mai multe piese, deci se prind mai multe defecte, dar și mai multe piese bune." },
  { q: "Acuratețea de antrenare 100 %, de validare 80 % indică:", o: ["subînvățare", "supraînvățare", "un prag greșit", "date de test prea multe"], c: 1, e: "Modelul a memorat setul de antrenare." },
  { q: "În transfer learning se antrenează de obicei:", o: ["toate straturile de la zero", "doar ultimele straturi", "doar primul strat", "nimic"], c: 1, e: "Straturile convoluționale preantrenate rămân înghețate (sau se ajustează puțin)." }
];

/* ------------------------------------------------------------------ definiția lucrării */
const strat = L => `${L.W} × ${L.W} × ${L.C}, ${L.Nf} filtre ${L.K} × ${L.K}, S = ${L.S}, P = ${L.P}`;
Cadru.porneste({
  disc: "API", nr: 13, cod: "api-l13",
  titlu: "Învățarea profundă pentru inspecție: clasificarea pieselor OK/NOK și detecția defectelor",
  scurt: "Învățarea profundă pentru inspecție",
  subtitlu: "Laborator virtual – trăsături convoluționale înghețate, strat final antrenat în browser, prag de decizie, matricea de confuzie, detecția pe bandă",
  parametri: M13.parametri,
  parametriDemo() { return M13.parametri(20261001); },
  tabele: [
    { id: "t1", titlu: "Tabelul 13.1. Evaluarea clasificatorului (100 de imagini pe clasă, setul de test 100 OK + 100 NOK)", antetRand: "Prag", randuri: RAND1.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "TP", t: "TP", intrare: true }, { k: "FN", t: "FN", intrare: true }, { k: "FP", t: "FP", intrare: true }, { k: "TN", t: "TN", intrare: true }, { k: "P", t: "P", f: "(13.3)" }, { k: "R", t: "R", f: "(13.4)" }, { k: "F1", t: "F1", f: "(13.5)" }, { k: "Acc", t: "Acc", f: "(13.6)" }] },
    { id: "t2", titlu: "Tabelul 13.2. Influența numărului de imagini de antrenare", antetRand: "Imagini pe clasă", randuri: NN.map(n => ({ k: "n" + n, et: String(n) })),
      coloane: [{ k: "tr", t: "Acuratețe antrenare [%]", intrare: true }, { k: "va", t: "Acuratețe validare [%]", intrare: true }, { k: "te", t: "Acuratețe test, prag 0,5 [%]", intrare: true }] },
    { id: "t3", titlu: "Tabelul 13.3. Calculul straturilor convoluționale", antetRand: "Stratul",
      randuri: [{ k: "l1", get et() { return Cadru.P ? "1: " + strat(Cadru.P.l1) : "1"; } }, { k: "l2", get et() { return Cadru.P ? "2: " + strat(Cadru.P.l2) : "2"; } }],
      coloane: [{ k: "np", t: "N<sub>param</sub> (13.1)", intrare: true, manualEval: true }, { k: "w", t: "W<sub>ieș</sub> (13.2)", intrare: true, manualEval: true }] },
    { id: "t4", titlu: "Tabelul 13.4. Detecția pe bandă (localizare clasică + clasificare)", antetRand: "", randuri: [{ k: "b", et: "Banda" }],
      coloane: [{ k: "nr", t: "Piese reale", intrare: true }, { k: "nd", t: "Piese localizate", intrare: true }, { k: "rec", t: "Localizare", f: "localizate / reale" }, { k: "nokr", t: "NOK reale", intrare: true }, { k: "noks", t: "Semnalate NOK", intrare: true }, { k: "fp", t: "Piese bune respinse", intrare: true }] }
  ],
  calculeaza: calculeazaL13,
  inaltimeGrafic: 300,
  intrebari(D) {
    return [
      { id: "q1", u: "", text: "Numărul de parametri ai primului strat din Tabelul 13.3:", textSimplu: "Nparam strat 1" },
      { id: "q2", u: "", text: "Lățimea ieșirii celui de-al doilea strat din Tabelul 13.3:", textSimplu: "Wies strat 2" },
      { id: "q3", u: "", text: "Sensibilitatea R a modelului vostru la pragul 0,5:", textSimplu: "R la 0,5" },
      { id: "q4", u: "", text: "Scorul F1 al modelului vostru la pragul 0,3:", textSimplu: "F1 la 0,3" }
    ];
  },
  cerinte(D) {
    const l = [], a = RAND1.filter(([k]) => D.t.t1[k].TP === "").length, b = NN.filter(n => D.t.t2["n" + n].va === "").length;
    if (a) l.push(`Tabelul 13.1: ${3 - a}/3 praguri`); if (b) l.push(`Tabelul 13.2: ${4 - b}/4 seturi`); if (["l1", "l2"].some(k => D.t.t3[k].np === "" || D.t.t3[k].w === "")) l.push("Tabelul 13.3: calculul straturilor"); if (D.t.t4.b.nr === "") l.push("Tabelul 13.4: detecția pe bandă");
    return l;
  },
  exemplu(D) { Object.assign(D.t.t1.p05, { TP: "92", FN: "8", FP: "6", TN: "94" }); },
  referat: {
    scop: "Antrenarea prin transfer learning a unui clasificator OK/NOK pe un set mic de imagini de piese, evaluarea lui cu matricea de confuzie, precizia, sensibilitatea și F1 la trei praguri, studiul influenței numărului de imagini și aplicarea la detecția pieselor pe bandă.",
    relatii: "N<sub>param</sub> = (K²C<sub>in</sub> + 1)N<sub>f</sub>; &nbsp; W<sub>ieș</sub> = (W − K + 2P)/S + 1; &nbsp; P = TP/(TP + FP); &nbsp; R = TP/(TP + FN); &nbsp; F1 = 2PR/(P + R); &nbsp; Acc = (TP + TN)/N.",
    varianta: () => `Setul vostru de imagini (sămânța ${Cadru.P.seedDate}); straturile: ${strat(Cadru.P.l1)} și ${strat(Cadru.P.l2)}.`,
    indicatii: "Comentați curbele de antrenare și curba de învățare (supraînvățare la setul mic), alegeți pragul după costul erorilor, comparați cu metodele clasice (lucrările 7–9) și precizați ce defecte se confundă cel mai des și de ce…"
  },
  subsol: "Imaginile sunt sintetice (șaibe cu zgârieturi, ciupituri, incluziuni, bavuri, fisuri; piesele OK pot avea urme minore acceptabile). Extractorul de trăsături este fix; doar stratul final se antrenează în browser – principiul transfer learning, la scară mică.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="480" height="350" style="cursor:pointer;image-rendering:pixelated" aria-label="Imaginile de test cu decizia modelului și activările primului strat"></canvas>
      <canvas id="cv-curbe" class="viz-canvas" width="480" height="150" aria-label="Curbele de antrenare"></canvas>
      <canvas id="cv-banda" class="viz-canvas" width="480" height="150" aria-label="Detecția pe bandă"></canvas>
      <p class="nota" id="msg-banda"></p>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Calculatorul și standul verificate</label>
      <label class="bifa"><input type="checkbox" id="ck-date"> Setul împărțit: antrenare / validare / test separate</label>
      <h2>Antrenarea stratului final</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="camp">Imagini de antrenare pe clasă <select id="in-n">${NN.map(n => `<option>${n}</option>`).join("")}</select></label>
      <label class="camp">Epoci <span class="inline"><input type="range" id="in-ep" min="1" max="40" value="20"><output id="o-ep">20</output></span></label>
      <label class="camp" title="Pasul coborârii pe gradient.">Rata de învățare <select id="in-lr"><option>0.003</option><option selected>0.01</option><option>0.03</option><option>0.1</option></select></label>
      <button type="button" class="lat" id="btn-train">▶ Antrenează</button>
      <h2>Decizia</h2>
      <label class="camp" title="Piesa este NOK dacă p(NOK) ≥ prag.">Prag <span class="inline"><input type="range" id="in-prag" min="0.05" max="0.95" step="0.05" value="0.5"><output id="o-prag">0,5</output></span></label>
      <div class="rand-butoane"><button type="button" id="btn-banda">Detecție pe bandă</button></div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
      <p class="nota">Clic pe o imagine de test: activările ei.</p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $("#in-n").addEventListener("change", e => { sim.n = +e.target.value; sincron(); });
      $("#in-ep").addEventListener("input", e => { sim.ep = +e.target.value; $("#o-ep").textContent = e.target.value; });
      $("#in-lr").addEventListener("change", e => { sim.lr = +e.target.value; });
      $("#in-prag").addEventListener("input", e => { sim.prag = Math.round(+e.target.value * 100) / 100; $("#o-prag").textContent = fmt(sim.prag, 2); if (sim.banda) banda(); evalueaza(); });
      $("#btn-train").addEventListener("click", antreneaza);
      $("#btn-banda").addEventListener("click", () => { if (!sim.model) { $("#msg-inreg").textContent = "Antrenați întâi modelul."; return; } banda(); });
      $("#cv-scena").addEventListener("click", e => { const R0 = e.target.getBoundingClientRect(), x = (e.clientX - R0.left) * 480 / R0.width, y = (e.clientY - R0.top) * 350 / R0.height; if (y < 192) { sim.sel = Math.floor(y / 48) * 10 + Math.floor(x / 48); deseneaza(); } });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); deseneaza(); afisaje(); indiciu(); C.stare(1, "Set: 400 antrenare · 100 validare · 200 test", "inc");
    },
    aplicaEval() { sim.date = null; sim.model = null; sim.banda = null; if ($("#cv-scena")) { deseneaza(); afisaje(); indiciu(); } },
    reset() {},
    formule() { const r = sim.rez; if (!r) return []; const m = r.m, k = r.k; return [["Metricele la pragul curent (13.3)–(13.6)", `P = ${m.TP}/(${m.TP} + ${m.FP}) = ${fmt(k.P, 3)}; R = ${m.TP}/(${m.TP} + ${m.FN}) = ${fmt(k.R, 3)}; F1 = <b>${fmt(k.F1, 3)}</b>; Acc = ${fmt(k.Acc, 3)}`]]; }
  }
});
