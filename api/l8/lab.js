/* API – Lucrarea 8. Morfologie matematică: eroziune, dilatare, deschidere, închidere, gradient morfologic, top-hat,
   hit-or-miss, schelet – detectarea defectelor de suprafață.
   Simulator: (A) masca binară zgomotoasă a unei segmentări; (B) suprafața unei plăcuțe cu zgârietură, pori și găuri tehnologice,
   sub iluminare neuniformă. Operatorii rulează în browser, cu elemente structurante disc, pătrat sau linie orientată. */
"use strict";
const M8 = MODELE["api-l8"];
const W = M8.W, H = M8.H;
const OPS = {
  A: [["orig", "Masca originală"], ["er", "Eroziune"], ["dil", "Dilatare"], ["de", "Deschidere"], ["in", "Închidere"], ["di", "Deschidere + închidere"], ["gr", "Gradient morfologic"]],
  B: [["orig", "Imaginea plăcuței"], ["prag", "Prag simplu (fără top-hat)"], ["gr", "Gradient morfologic"], ["th", "Top-hat alb (detalii luminoase)"], ["bh", "Black-hat (top-hat negru) + prag"], ["sk", "Defectele: schelet și capete (hit-or-miss)"]]
};
const sim = { parte: "B", op: "bh", forma: "disc", k: 11, unghi: 0, prag: 35, img: null, masca: null, adev: null, cheie: "", rez: null };
const P = () => Cadru.P;

function date() {
  const c = String(P().seed); if (sim.cheie === c) return;
  const S = M8.suprafata(P()); sim.img = S.img; sim.adev = S.adev; sim.masca = M8.masca(P()); sim.cheie = c;
}
function binar(b) { const o = new Float32Array(W * H); for (let i = 0; i < W * H; i++) o[i] = b[i] ? 1 : 0; return o; }
function componente(b) {
  const et = new Int32Array(W * H), ar = []; let n = 0;
  for (let i = 0; i < W * H; i++) { if (!b[i] || et[i]) continue; n++; const st = [i]; et[i] = n; let a = 0;
    while (st.length) { const p = st.pop(); a++; const x = p % W, y = (p / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (b[q] && !et[q]) { et[q] = n; st.push(q); } } }
    ar.push(a); }
  return { et, ar, n };
}
function ruleaza() {
  date(); const t0 = performance.now(), se = M8.element(sim.forma, sim.k, sim.unghi), r = { op: sim.op, parte: sim.parte, k: sim.k, forma: sim.forma };
  if (sim.parte === "A") {
    const m = binar(sim.masca); let o;
    switch (sim.op) { case "er": o = M8.erodare(m, se); break; case "dil": o = M8.dilatare(m, se); break; case "de": o = M8.deschidere(m, se); break; case "in": o = M8.inchidere(m, se); break; case "di": o = M8.inchidere(M8.deschidere(m, se), se); break; case "gr": { const d = M8.dilatare(m, se), e = M8.erodare(m, se); o = d.map((v, i) => v - e[i]); break; } default: o = m; }
    const b = Uint8Array.from(o, v => v > 0.5 ? 1 : 0), C = componente(b), inv = Uint8Array.from(b, v => 1 - v), G = componente(inv);
    Object.assign(r, { b, comp: C.n, arie: b.reduce((s, v) => s + v, 0), goluri: Math.max(0, G.n - 1) });
  } else {
    const I = sim.img;
    if (sim.op === "orig") r.vizual = I;
    else if (sim.op === "prag") { const b = Uint8Array.from(I, v => v < 120 ? 1 : 0); r.b = b; }
    else if (sim.op === "gr") { const d = M8.dilatare(I, se), e = M8.erodare(I, se); r.vizual = d.map((v, i) => v - e[i]); r.scala = true; }
    else if (sim.op === "th") { const o = M8.deschidere(I, se); r.vizual = I.map((v, i) => v - o[i]); r.scala = true; }
    else {
      const c = M8.inchidere(I, se), bh = c.map((v, i) => v - I[i]);
      let b = Uint8Array.from(bh, v => v > sim.prag ? 1 : 0);
      b = Uint8Array.from(M8.deschidere(binar(b), [[0, 0], [1, 0], [0, 1], [1, 1]]), v => v > 0.5 ? 1 : 0);   // curățarea pixelilor izolați
      const C = componente(b), tr = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) if (sim.adev[i]) for (let d = -2; d <= 2; d++) for (let e = -2; e <= 2; e++) { const q = i + d * W + e; if (q >= 0 && q < W * H) tr[q] = 1; }
      const bune = new Set(); for (let i = 0; i < W * H; i++) if (C.et[i] && tr[i]) bune.add(C.et[i]);
      const sk = M8.schelet(b), cap = M8.capete(sk), A = b.reduce((s, v) => s + v, 0);
      Object.assign(r, { vizual: bh, scala: true, b, et: C.et, bune, comp: C.n, fals: C.n - bune.size, A, sk, cap, Lsk: sk.reduce((s, v) => s + v, 0), Aadev: sim.adev.reduce((s, v) => s + v, 0) });
    }
  }
  r.ms = performance.now() - t0; sim.rez = r; deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 120); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return;
  let g;
  if (r.parte === "A") { g = laCanvas(cv, r.b, W, H, v => v ? [236, 240, 245] : [16, 22, 30]); text(g, `${OPS.A.find(o => o[0] === r.op)[1]} · ${sim.forma} ${sim.k} · ${r.comp} componente, ${r.goluri} goluri · ${fmt(r.ms, 0)} ms`, 8, H - 8); return; }
  if (r.op === "prag") { g = laCanvas(cv, sim.img, W, H); const d = g.getImageData(0, 0, W, H); for (let i = 0; i < W * H; i++) if (r.b[i]) { d.data[4 * i] = 255; d.data[4 * i + 1] = 60; d.data[4 * i + 2] = 60; } g.putImageData(d, 0, 0); text(g, "Prag simplu T = 120 pe imaginea originală: iluminarea neuniformă dă detecții false la margini", 8, H - 8, "#ffc4c4"); return; }
  if (r.op === "bh" && $("#in-vedere").value === "rez") { let mx = 1; r.vizual.forEach(v => { if (v > mx) mx = v; }); g = laCanvas(cv, r.vizual, W, H, v => { const q = Math.round(255 * Math.min(1, v / mx)); return [q, q, q]; }); text(g, `Black-hat: închiderea − imaginea (${sim.forma} ${sim.k}${sim.forma === "linie" ? ", " + sim.unghi + "°" : ""}); maxim ${fmt(mx, 0)} niveluri`, 8, H - 8); return; }
  if (r.vizual && r.scala && r.op !== "bh" && r.op !== "sk") { let mx = 1; r.vizual.forEach(v => { if (v > mx) mx = v; }); g = laCanvas(cv, r.vizual, W, H, v => { const q = Math.round(255 * Math.min(1, Math.max(0, v) / mx)); return [q, q, q]; }); text(g, `${OPS.B.find(o => o[0] === r.op)[1]} (${sim.forma} ${sim.k}) · ${fmt(r.ms, 0)} ms`, 8, H - 8); return; }
  g = laCanvas(cv, sim.img, W, H);
  if (r.b) {
    const d = g.getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) { if (r.sk && r.op === "sk" && r.sk[i]) { d.data[4 * i] = 255; d.data[4 * i + 1] = 214; d.data[4 * i + 2] = 10; } else if (r.b[i]) { const ok = r.bune.has(r.et[i]); d.data[4 * i] = ok ? 255 : 120; d.data[4 * i + 1] = ok ? 60 : 120; d.data[4 * i + 2] = ok ? 60 : 255; } }
    g.putImageData(d, 0, 0);
    if (r.op === "sk") r.cap.forEach(c => { g.strokeStyle = "#30d0ff"; g.lineWidth = 1.6; g.beginPath(); g.arc(c[0], c[1], 4, 0, 7); g.stroke(); });
    text(g, `${r.A} px defect (${fmt(r.A * P().pob ** 2, 2)} mm²) · ${r.comp} componente, ${r.fals} false · schelet ${r.Lsk} px, ${r.cap.length} capete · ${fmt(r.ms, 0)} ms`, 8, H - 8);
  } else text(g, "Suprafața plăcuței: zgârietură, pori, găuri tehnologice Ø14 px, iluminare neuniformă", 8, H - 8);
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  const se = `${sim.forma} ${sim.k}${sim.forma === "linie" ? " · " + sim.unghi + "°" : ""}`;
  if (r.parte === "A") { A(1, "Componente", r.comp, "8-conexitate"); A(2, "Aria albă", r.arie, "px"); A(3, "Goluri", r.goluri, "în obiecte"); A(4, "Elementul structurant", se, `${M8.element(sim.forma, sim.k, sim.unghi).length} pixeli`); return; }
  if (r.A != null) { A(1, "Aria defectelor", `${r.A}`, `px = ${fmt(r.A * P().pob ** 2, 2)} mm²`); A(2, "Componente / false", `${r.comp} / ${r.fals}`, "față de defectele reale"); A(3, "Scheletul", r.Lsk, `px · ${r.cap.length} capete`); A(4, "Decizia (limita 2 mm²)", r.A * P().pob ** 2 > 2 ? "NOK" : "OK", se); }
  else { A(1, "Operatorul", OPS.B.find(o => o[0] === r.op)[1].split(" (")[0], ""); A(2, "Elementul structurant", se, ""); A(3, "Timp", fmt(r.ms, 0), "ms"); A(4, "Scara", fmt(P().pob, 4), "mm/px"); }
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  let t;
  if (sim.parte === "A") t = "Pentru Tabelul 8.2 folosiți discul: 3 pentru eroziune/dilatare, 5 pentru deschidere/închidere.";
  else if (sim.op !== "bh" && sim.op !== "sk") t = "Comparați operatorii; pentru Tabelul 8.1 alegeți black-hat + prag.";
  else t = "Înregistrați pentru disc 5, 11, 21 și linia 15 (încercați mai multe unghiuri).";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  $("#in-op").innerHTML = OPS[sim.parte].map(([k, t]) => `<option value="${k}"${k === sim.op ? " selected" : ""}>${t}</option>`).join("");
  $("#lb-unghi").style.display = sim.forma === "linie" ? "" : "none"; $("#lb-prag").style.display = sim.parte === "B" && (sim.op === "bh" || sim.op === "sk") ? "" : "none";
  $("#lb-vedere").style.display = sim.parte === "B" && sim.op === "bh" ? "" : "none";
  Cadru.stare(2, sim.parte === "A" ? "Masca binară" : "Suprafața plăcuței", "");
}

function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, cel = [], log = { parte: r.parte, op: r.op, forma: sim.forma, k: sim.k, unghi: sim.unghi, prag: sim.prag };
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (r.parte === "A") {
    const cheie = r.op === "orig" ? "orig" : ({ er: 3, dil: 3, de: 5, in: 5, di: 5 }[r.op] === sim.k && sim.forma === "disc" ? r.op + sim.k : null);
    if (!cheie) { msg.textContent = "Tabelul 8.2: eroziune și dilatare cu discul 3, deschidere, închidere și combinația cu discul 5."; return; }
    cel.push({ t: "t2", r: cheie, c: "comp", v: String(r.comp) }, { t: "t2", r: cheie, c: "arie", v: String(r.arie) }, { t: "t2", r: cheie, c: "gol", v: String(r.goluri) });
  } else {
    if (r.A == null) { msg.textContent = "Pentru Tabelul 8.1 alegeți „Black-hat + prag” sau „Defectele: schelet și capete”."; return; }
    const cheie = sim.forma === "disc" && [5, 11, 21].includes(sim.k) ? "d" + sim.k : sim.forma === "linie" && sim.k === 15 ? "l15" : null;
    if (!cheie) { msg.textContent = "Tabelul 8.1: disc 5, 11, 21 sau linie 15."; return; }
    cel.push({ t: "t1", r: cheie, c: "A", v: String(r.A) }, { t: "t1", r: cheie, c: "comp", v: String(r.comp) }, { t: "t1", r: cheie, c: "fals", v: String(r.fals) }, { t: "t1", r: cheie, c: "L", v: String(r.Lsk) }, { t: "t1", r: cheie, c: "cap", v: String(r.cap.length) });
    if (cheie === "l15") cel.push({ t: "t1", r: cheie, c: "u", v: String(sim.unghi) });
    log.A = r.A;
  }
  if (C.inregistreaza(ev, { log, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
let _adev = { seed: null, A: 0 };
function arieAdevarata(Pp) { if (!Pp) return NaN; if (_adev.seed !== Pp.seed) { _adev = { seed: Pp.seed, A: sim.cheie === String(Pp.seed) && sim.adev ? sim.adev.reduce((s, v) => s + v, 0) : M8.suprafata(Pp).adev.reduce((s, v) => s + v, 0) }; } return _adev.A; }
function calculeazaL8(D, Pp) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), pob = num(D.date.pob), lim = num(D.date.lim), cel = { t1: {}, t2: {} }, rele = { t1: {} };
  const Ar = arieAdevarata(Pp), pts = [];
  ["d5", "d11", "d21", "l15"].forEach(k => {
    const A = v("t1", k, "A"), Amm = A * pob * pob;
    cel.t1[k] = { Amm: Number.isFinite(A) ? fmt(Amm, 2) : "", dec: Number.isFinite(A) ? (Amm > lim ? "NOK" : "OK") : "", rel: Number.isFinite(A) && Ar ? fmt(100 * (A - Ar) / Ar, 0) + " %" : "" };
    if (v("t1", k, "fals") > 0) rele.t1[k] = { fals: true };
    if (k[0] === "d" && Number.isFinite(A)) pts.push([+k.slice(1), A]);
  });
  const A0 = v("t2", "orig", "arie");
  ["orig", "er3", "dil3", "de5", "in5", "di5"].forEach(k => { const a = v("t2", k, "arie"); cel.t2[k] = { dA: Number.isFinite(a) && A0 > 0 ? fmt(100 * (a - A0) / A0, 1) : "" }; });
  const d11 = v("t1", "d11", "A"), c0 = v("t2", "orig", "comp"), cd = v("t2", "di5", "comp");
  const rez = [
    ["Aria reală a defectelor (masca de referință)", Number.isFinite(Ar) ? `${Ar} px = ${fmt(Ar * pob * pob, 2)} mm²` : "—"],
    ["Aria detectată cu discul 11", Number.isFinite(d11) ? `${d11} px = <span style="color:var(--accent)">${fmt(d11 * pob * pob, 2)} mm²</span>` : "—"],
    ["Decizia pentru piesă (limita " + fmt(lim, 1) + " mm²)", Number.isFinite(d11) ? (d11 * pob * pob > lim ? "NOK – piesa se respinge" : "OK") : "—"],
    ["Masca: componente înainte / după deschidere + închidere", Number.isFinite(c0) ? `${c0} / ${Number.isFinite(cd) ? cd : "—"}` : "—"]
  ];
  const verdicte = [], ok = ["d5", "d11", "d21"].map(k => [k, v("t1", k, "A"), v("t1", k, "fals")]).filter(x => Number.isFinite(x[1]));
  if (ok.length && Ar) { const best = ok.filter(x => x[2] === 0).sort((a, b) => Math.abs(a[1] - Ar) - Math.abs(b[1] - Ar))[0]; if (best) verdicte.push({ tip: "ok", text: `Cel mai potrivit element structurant: discul ${best[0].slice(1)} – arie ${best[1]} px față de ${Ar} px reali, fără detecții false.` }); }
  const d5 = v("t1", "d5", "A"), d21f = v("t1", "d21", "fals");
  if (Number.isFinite(d5) && Ar && d5 < 0.6 * Ar) verdicte.push({ tip: "atentie", text: "Discul 5 este prea mic: nu acoperă porii și nici lățimea completă a zgârieturii, deci black-hat îi pierde." });
  if (d21f > 0) verdicte.push({ tip: "atentie", text: `Discul 21 este mai mare decât găurile tehnologice (Ø14 px): acestea apar ca ${d21f} defecte false.` });
  if (Number.isFinite(c0) && Number.isFinite(cd)) verdicte.push({ tip: cd < c0 ? "ok" : "atentie", text: `Deschiderea urmată de închidere reduce masca de la ${c0} la ${cd} componente: elimină punctele albe izolate și umple golurile mici.` });
  return {
    celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Aria detectată în funcție de diametrul discului (black-hat)",
    grafic: { xmin: 0, xmax: 24, xticks: [0, 5, 11, 21], ymin: 0, ymax: Math.max(1500, ...pts.map(p => p[1] * 1.15)), xlab: "diametrul discului [px]", ylab: "aria detectată [px]", serii: [{ tip: "linie", pts, culoare: 0 }, { tip: "pct", pts, culoare: 0 }, ...(Ar ? [{ tip: "linie", pts: [[0, Ar], [24, Ar]], culoare: 2, punctat: true }] : [])] },
    legenda: [["black-hat + prag, disc", "var(--serie-0)", "pct"], ["aria reală a defectelor", "var(--serie-2)"]],
    principal: { eticheta: "A11", valoare: Number.isFinite(d11) ? d11 : null }
  };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; proiectoarele de lumină rasantă se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>8.1. Scopul lucrării</h2>
<p>Aplicarea operatorilor morfologici (eroziune, dilatare, deschidere, închidere, gradient morfologic) pe imagini binare și cu niveluri de gri, detectarea defectelor de suprafață cu transformatele top-hat și a formelor cu hit-or-miss și scheletizarea obiectelor. Lucrarea corespunde capitolelor 10–11 ale cursului.</p>
<h2>8.2. Noțiuni teoretice</h2>
<p>Morfologia matematică prelucrează forma obiectelor cu ajutorul unui element structurant B (disc, pătrat, linie). Pe imagini binare, eroziunea păstrează pixelii în care B încape complet în obiect, iar dilatarea adaugă pixelii în care B atinge obiectul. Compunerile lor dau deschiderea (elimină obiectele și proeminențele mai mici decât B) și închiderea (umple golurile și fisurile mai mici decât B):</p>
${EC("A ⊖ B = { z | B<sub>z</sub> ⊆ A }", "8.1")}
${EC("A ⊕ B = { z | B<sub>z</sub> ∩ A ≠ ∅ }", "8.2")}
${EC("A ∘ B = (A ⊖ B) ⊕ B", "8.3")}
${EC("A • B = (A ⊕ B) ⊖ B", "8.4")}
<p>Pe imagini cu niveluri de gri, eroziunea și dilatarea devin minimul și maximul local. Gradientul morfologic (dilatare minus eroziune) dă conturul obiectelor. Transformata top-hat albă (imaginea minus deschiderea ei) extrage detaliile luminoase mai mici decât B, iar top-hat negru (închiderea minus imaginea, „black-hat”) extrage detaliile întunecate – zgârieturi, pori, pete – indiferent de iluminarea de fond:</p>
${EC("∇f = (f ⊕ B) − (f ⊖ B)", "8.5")}
${EC("TH<sub>alb</sub> = f − (f ∘ B)", "8.6")}
${EC("TH<sub>negru</sub> = (f • B) − f", "8.7")}
<p>Elementul structurant trebuie să fie mai lat decât defectul, dar mai mic decât detaliile normale ale piesei (găuri, margini), altfel și acestea apar ca defect. Un element liniar, orientat perpendicular pe o zgârietură, o detectează selectiv. Transformata hit-or-miss caută o configurație exactă de pixeli de obiect și de fundal (de exemplu, capete de linie: un pixel cu un singur vecin), iar scheletizarea reduce obiectul la o linie mediană de un pixel, utilă la analiza fisurilor și a firelor (lungimea, ramificațiile).</p>
<h2>8.3. Aparatură și programe</h2>
<ul><li>Imagini ale plăcuțelor cu zgârieturi și pori (în laboratorul virtual: suprafața individuală, cu iluminare neuniformă și două găuri tehnologice Ø14 px), imagini binare cu zgomot (din lucrarea 7).</li>
<li>PC cu Python, OpenCV, scikit-image; scara p<sub>ob</sub> = 0,1406 mm/px.</li></ul>
<h2>8.4. Modul de lucru</h2>
<ol><li>Pe masca binară aplicați eroziunea și dilatarea (disc 3), deschiderea, închiderea și combinația lor (disc 5); înregistrați numărul de componente, aria și golurile (Tabelul 8.2).</li>
<li>Pe imaginea plăcuței comparați pragul simplu cu gradientul morfologic, top-hat alb și black-hat.</li>
<li>Aplicați black-hat cu discul de 5, 11 și 21 px și cu o linie de 15 px orientată; binarizați rezultatul (prag 35) și înregistrați aria defectelor, detecțiile false și scheletul (Tabelul 8.1).</li>
<li>Vedeți scheletul defectelor și capetele găsite cu hit-or-miss; calculați aria în mm² și decizia OK/NOK.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np
from skimage.morphology import skeletonize
b = cv2.imread("masca.png", 0); g = cv2.imread("placuta.png", 0)
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
cur = cv2.morphologyEx(cv2.morphologyEx(b, cv2.MORPH_OPEN, k), cv2.MORPH_CLOSE, k)
grad = cv2.morphologyEx(g, cv2.MORPH_GRADIENT, k)
bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (11, 11)))
_, defect = cv2.threshold(bh, 35, 255, cv2.THRESH_BINARY)
defect = cv2.morphologyEx(defect, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
sk = skeletonize(defect &gt; 0)
vec = cv2.filter2D(sk.astype(np.uint8), -1, np.ones((3, 3)))       # capete: 1 vecin (hit-or-miss)
capete = np.argwhere(sk &amp; (vec == 2))
print("aria [mm²]:", defect.astype(bool).sum() * 0.1406**2, "schelet [px]:", sk.sum(), "capete:", len(capete))</pre>
<h2>8.7. Interpretarea rezultatelor</h2>
<ul><li>Cum se alege dimensiunea elementului structurant pentru curățarea zgomotului? Dar pentru detectarea defectelor?</li>
<li>De ce top-hat este puțin sensibil la iluminarea neuniformă?</li>
<li>Ce informații suplimentare dă scheletul defectului?</li></ul>
<h2>8.8. Relevanță practică</h2>
<p>Morfologia matematică este folosită pe scară largă la inspecția suprafețelor (zgârieturi, pori, incluziuni la piese turnate, tablă, sticlă), la analiza microstructurilor metalografice, la separarea boabelor și granulelor și la curățarea imaginilor înaintea măsurării.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Pe plăcuța din îndrumar, top-hat negru cu un disc de 11 pixeli, urmat de binarizare cu pragul 35 și de o deschidere 2 × 2, găsește 307 pixeli de defect (zgârietura și porul). Cu rezoluția pe obiect p<sub>ob</sub> = 0,141 mm/px, aria defectului este:</p>
${EC("A<sub>d</sub> = 307 · 0,141² = 6,1 mm²", "8.8")}
<p>Elementul structurant trebuie să fie mai lat decât defectul (zgârietura are 2–3 pixeli), dar mai mic decât detaliile normale ale piesei; altfel, și marginile plăcuței apar ca defect. Dacă specificația piesei admite defecte sub 2 mm², piesa este respinsă (NOK).</p>
<div class="problema"><h3>Problema 1</h3><p>Masca binară 1-D este 0 0 1 1 1 0 1 0 0 1 1 1 1 0. Aplicați eroziunea și dilatarea cu B = [1 1 1] (centrat), apoi deschiderea.</p>
<details class="sol"><summary>Rezolvare</summary><p>Eroziunea: 0 0 0 1 0 0 0 0 0 0 1 1 0 0. Dilatarea: 0 1 1 1 1 1 1 1 1 1 1 1 1 1. Deschiderea (eroziune, apoi dilatare): 0 0 1 1 1 0 0 0 0 1 1 1 1 0 – pixelul izolat din poziția 7 dispare, segmentele mai lungi decât B rămân neschimbate.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>O zgârietură are 3 px lățime, porii au Ø6 px, găurile tehnologice Ø14 px. Ce diametru al discului alegeți pentru black-hat?</p>
<details class="sol"><summary>Rezolvare</summary><p>Discul trebuie să fie mai mare decât cel mai lat defect (6 px) și mai mic decât gaura (14 px): 9…11 px. Cu 5 px se pierd porii; cu 15 px și peste, găurile devin defecte false.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Scheletul unei zgârieturi are 214 px și 2 capete. Care este lungimea aproximativă a zgârieturii în mm? Ce ar indica 5 capete?</p>
<details class="sol"><summary>Rezolvare</summary><p>L ≈ 214 · 0,1406 ≈ 30 mm (scheletul aproximează linia mediană; pașii pe diagonală subestimează puțin lungimea). Cinci capete înseamnă o fisură ramificată sau ruptă în mai multe bucăți.</p></details></div>`;
}
const INTREBARI = [
  ["Definiți eroziunea și dilatarea unei imagini binare.", "Eroziunea păstrează pozițiile în care elementul structurant încape complet în obiect (8.1); dilatarea adaugă pozițiile în care el atinge obiectul (8.2)."],
  ["Ce diferență este între deschidere și închidere?", "Deschiderea (eroziune, apoi dilatare) elimină obiectele și proeminențele mai mici decât B; închiderea (dilatare, apoi eroziune) umple golurile și fisurile mai mici decât B."],
  ["Ce detectează transformata top-hat negru?", "Detaliile întunecate mai înguste decât elementul structurant (zgârieturi, pori, pete): închiderea le umple, iar diferența cu imaginea le evidențiază, independent de fondul care variază lent."],
  ["Ce este transformata hit-or-miss?", "Căutarea unei configurații exacte de pixeli de obiect și de fundal, cu două elemente structurante (unul pentru obiect, unul pentru fundal); de exemplu, capetele unei linii sau colțurile."],
  ["La ce folosește scheletul unui obiect?", "La lungimea fisurilor și a firelor, la numărul de ramificații și capete, la recunoașterea formei (caractere, contururi)."]
];
const TEST = [
  { q: "Deschiderea unei imagini binare:", o: ["umple golurile mici", "elimină obiectele mai mici decât elementul structurant", "dublează aria", "detectează muchiile"], c: 1, e: "(A ⊖ B) ⊕ B – ce nu încape în B dispare." },
  { q: "Pe o imagine în niveluri de gri, eroziunea înlocuiește pixelul cu:", o: ["media vecinilor", "mediana", "minimul local", "maximul local"], c: 2, e: "Eroziunea în niveluri de gri = filtru de minim pe elementul structurant." },
  { q: "Black-hat = (f • B) − f evidențiază:", o: ["detaliile luminoase mici", "detaliile întunecate mai înguste decât B", "fundalul", "muchiile verticale"], c: 1, e: "Închiderea umple detaliile întunecate; diferența le scoate în evidență." },
  { q: "Discul black-hat este mai mare decât găurile normale ale piesei. Rezultatul:", o: ["nu se schimbă nimic", "găurile apar ca defecte false", "defectele dispar", "zgomotul crește"], c: 1, e: "Tot ce este întunecat și mai îngust decât B este extras." },
  { q: "Un pixel al scheletului cu un singur vecin este:", o: ["un punct de ramificație", "un capăt de linie", "zgomot", "centrul obiectului"], c: 1, e: "Capetele se găsesc cu hit-or-miss." },
  { q: "Gradientul morfologic (f ⊕ B) − (f ⊖ B) dă:", o: ["conturul obiectelor", "scheletul", "aria", "histograma"], c: 0, e: "Diferența max − min este mare doar la tranziții." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 8, cod: "api-l8",
  titlu: "Morfologie matematică: eroziune, dilatare, deschidere, închidere, gradient morfologic, top-hat, hit-or-miss, schelet – detectarea defectelor de suprafață",
  scurt: "Morfologie matematică – detectarea defectelor",
  subtitlu: "Laborator virtual – masca binară a unei segmentări și suprafața unei plăcuțe cu defecte",
  parametri: M8.parametri,
  parametriDemo() { return M8.parametri(20261001); },
  date: [{ k: "pob", et: "p<sub>ob</sub> [mm/px]", v: M8.POB, fix: true }, { k: "lim", et: "Aria admisă a defectelor [mm²]", v: 2, fix: true }],
  tabele: [
    { id: "t2", titlu: "Tabelul 8.2. Operatorii de bază pe masca binară", antetRand: "Operația",
      randuri: [{ k: "orig", et: "Masca originală" }, { k: "er3", et: "Eroziune, disc 3" }, { k: "dil3", et: "Dilatare, disc 3" }, { k: "de5", et: "Deschidere, disc 5" }, { k: "in5", et: "Închidere, disc 5" }, { k: "di5", et: "Deschidere + închidere, disc 5" }],
      coloane: [{ k: "comp", t: "Componente", intrare: true }, { k: "arie", t: "Aria albă [px]", intrare: true }, { k: "gol", t: "Goluri", intrare: true }, { k: "dA", t: "ΔA față de mască [%]", f: "(A − A<sub>orig</sub>)/A<sub>orig</sub>" }] },
    { id: "t1", titlu: "Tabelul 8.1. Detectarea defectelor (black-hat + prag + deschidere 2 × 2)", antetRand: "Element structurant",
      randuri: [{ k: "d5", et: "disc 5" }, { k: "d11", et: "disc 11" }, { k: "d21", et: "disc 21" }, { k: "l15", et: "linie 15 (orientată)" }],
      coloane: [{ k: "A", t: "Aria defectului [px]", intrare: true }, { k: "Amm", t: "Aria [mm²]", f: "A·p<sub>ob</sub>²" }, { k: "comp", t: "Componente", intrare: true }, { k: "fals", t: "Detecții false", intrare: true }, { k: "L", t: "Lungimea scheletului [px]", intrare: true }, { k: "cap", t: "Capete (hit-or-miss)", intrare: true }, { k: "u", t: "Unghiul liniei [°]", intrare: true, neg: true }, { k: "rel", t: "Față de aria reală", f: "(A − A<sub>reală</sub>)/A<sub>reală</sub>" }, { k: "dec", t: "Decizia", f: "NOK dacă aria &gt; aria admisă" }] }
  ],
  calculeaza: calculeazaL8,
  inaltimeGrafic: 300,
  intrebari() {
    return [
      { id: "q1", u: "mm²", text: "Aria defectelor plăcuței voastre detectată cu black-hat și discul de 11 px:", textSimplu: "Aria defectelor (disc 11) [mm²]" },
      { id: "q2", u: "px", text: "Lungimea scheletului defectelor (disc 11):", textSimplu: "Lungimea scheletului (disc 11)" },
      { id: "q3", u: "", text: "Numărul de detecții false cu discul de 21 px:", textSimplu: "Detecții false (disc 21)" },
      { id: "q4", u: "", text: "Numărul de componente ale măștii după deschidere + închidere cu discul 5:", textSimplu: "Componente după deschidere + închidere" }
    ];
  },
  cerinte(D) {
    const l = [], t2 = ["orig", "er3", "dil3", "de5", "in5", "di5"].filter(k => D.t.t2[k].comp === ""), t1 = ["d5", "d11", "d21", "l15"].filter(k => D.t.t1[k].A === "");
    if (t2.length) l.push(`Tabelul 8.2: ${6 - t2.length}/6 operații`); if (t1.length) l.push(`Tabelul 8.1: ${4 - t1.length}/4 elemente structurante`);
    return l;
  },
  exemplu(D) {
    Object.entries({ d5: [198, 19, 0, 55, 14, ""], d11: [874, 5, 0, 300, 10, ""], d21: [1212, 7, 2, 310, 8, ""], l15: [1132, 7, 2, 280, 6, "135"] }).forEach(([k, v]) => Object.assign(D.t.t1[k], { A: String(v[0]), comp: String(v[1]), fals: String(v[2]), L: String(v[3]), cap: String(v[4]), u: v[5] }));
  },
  referat: {
    scop: "Aplicarea operatorilor morfologici pe o mască binară zgomotoasă și detectarea defectelor de suprafață ale unei plăcuțe cu transformata black-hat, cu alegerea elementului structurant, scheletizarea defectelor, găsirea capetelor (hit-or-miss) și decizia OK/NOK după aria defectelor.",
    relatii: "A ⊖ B = {z | B<sub>z</sub> ⊆ A}; &nbsp; A ⊕ B = {z | B<sub>z</sub> ∩ A ≠ ∅}; &nbsp; A ∘ B = (A ⊖ B) ⊕ B; &nbsp; A • B = (A ⊕ B) ⊖ B; &nbsp; ∇f = (f ⊕ B) − (f ⊖ B); &nbsp; TH<sub>negru</sub> = (f • B) − f; &nbsp; A<sub>mm</sub> = A·p<sub>ob</sub>².",
    varianta: () => "Plăcuța voastră: zgârietura, porii și iluminarea neuniformă proprii; găurile tehnologice Ø14 px; masca binară cu zgomot „sare și piper” de 1,5 %.",
    indicatii: "Explicați efectul fiecărui operator asupra măștii, alegerea diametrului discului (defecte pierdute, găuri detectate fals), avantajul black-hat față de pragul simplu, informația din schelet și decizia OK/NOK…"
  },
  subsol: "Imaginile sunt sintetice (textura suprafeței, iluminare neuniformă, zgârietură cu profil gaussian, pori, zgomot); operatorii (erode, dilate, morphologyEx, skeletonize Zhang–Suen, hit-or-miss) rulează în browser. Fiecare student are propria plăcuță.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="512" height="384" aria-label="Imaginea și rezultatul operatorului morfologic"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Cablurile camerei și ale iluminării verificate</label>
      <label class="bifa"><input type="checkbox" id="ck-led"> Lumina rasantă reglată fără a privi direct sursa</label>
      <h2>Imaginea și operatorul</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="parte" value="A"> A. Masca binară (operatorii de bază)</label>
      <label class="bifa"><input type="radio" name="parte" value="B" checked> B. Suprafața plăcuței (defecte)</label>
      <label class="camp">Operatorul <select id="in-op"></select></label>
      <label class="camp" id="lb-vedere">Afișarea <select id="in-vedere"><option value="det">defectele peste imagine</option><option value="rez">rezultatul black-hat</option></select></label>
      <h2>Elementul structurant</h2>
      <label class="camp">Forma <select id="in-forma"><option value="disc">disc (elipsă)</option><option value="patrat">pătrat</option><option value="linie">linie</option></select></label>
      <label class="camp" title="Diametrul / latura / lungimea elementului structurant, în pixeli.">Dimensiunea [px] <span class="inline"><input type="range" id="in-k" min="3" max="25" step="2" value="11"><output id="o-k">11</output></span></label>
      <label class="camp" id="lb-unghi" title="Orientarea liniei; perpendicular pe zgârietură o detectează selectiv.">Unghiul liniei [°] <span class="inline"><input type="range" id="in-u" min="0" max="165" step="15" value="0"><output id="o-u">0</output></span></label>
      <label class="camp" id="lb-prag" title="Pragul aplicat rezultatului black-hat.">Pragul black-hat <span class="inline"><input type="range" id="in-prag" min="10" max="80" step="1" value="35"><output id="o-prag">35</output></span></label>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $$("input[name=parte]").forEach(i => i.addEventListener("change", () => { sim.parte = i.value; sim.op = sim.parte === "A" ? "orig" : "bh"; sincron(); ruleaza(); }));
      $("#in-op").addEventListener("change", e => { sim.op = e.target.value; sincron(); ruleaza(); });
      $("#in-vedere").addEventListener("change", () => deseneaza());
      $("#in-forma").addEventListener("change", e => { sim.forma = e.target.value; if (sim.forma === "linie" && sim.k < 15) { sim.k = 15; $("#in-k").value = 15; $("#o-k").textContent = 15; } sincron(); ruleazaCurand(); });
      [["in-k", "o-k", "k"], ["in-u", "o-u", "unghi"], ["in-prag", "o-prag", "prag"]].forEach(([i, o, k]) => $("#" + i).addEventListener("input", e => { sim[k] = +e.target.value; $("#" + o).textContent = e.target.value; ruleazaCurand(); }));
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza();
      C.stare(1, "Imagine 512 × 384 px · p_ob = 0,1406 mm/px", "inc");
    },
    aplicaEval() { sim.cheie = ""; _adev = { seed: null }; if ($("#cv-scena")) ruleaza(); },
    reset() { sim.cheie = ""; },
    formule() {
      const r = sim.rez; if (!r || r.A == null) return [];
      return [["Aria defectelor (8.8)", `A<sub>d</sub> = ${r.A}·${fmt(P().pob, 4)}² = <b>${fmt(r.A * P().pob ** 2, 2)} mm²</b>`], ["Lungimea aproximativă a defectelor", `${r.Lsk} px · ${fmt(P().pob, 4)} = <b>${fmt(r.Lsk * P().pob, 1)} mm</b>`]];
    }
  }
});
