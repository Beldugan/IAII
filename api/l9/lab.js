/* API – Lucrarea 9. Analiza obiectelor (blob analysis): etichetarea componentelor conexe, proprietăți geometrice
   (arie, perimetru, centru de masă, orientare, circularitate); numărarea și sortarea pieselor.
   Simulator: imaginea de învățare (A) și imaginea nouă (B) cu piese, pete și o sârmă subțire; binarizare Otsu sau manuală,
   etichetare cu 4/8 vecini, filtrare după arie, proprietăți din momente și din contur, reguli de clasificare reglabile. */
"use strict";
const M9 = MODELE["api-l9"];
const W = VIZ.W, H = VIZ.H, CLASE = M9.CLASE, NUME = M9.NUME;
VIZ.setDMC(false);
const COL = { "saiba-mare": "#30b0ff", "saiba-mica": "#34c759", piulita: "#ff9500", placa: "#af52de", zgomot: "#8e8e93" };

const sim = { scena: "A", conex: 8, pragAuto: true, prag: 115, vedere: "orig", reg: { Amin: 0, Amare: 2000, Aplaca: 9000, C: 0.80 }, img: null, cheie: "", rez: null };
const P = () => Cadru.P;

function imagine() {
  const cheie = P().seed + "|" + sim.scena;
  if (cheie !== sim.cheie) { const sc = P()[sim.scena]; sim.img = VIZ.randeaza({ P: P(), piese: sc.obiecte.concat(sc.pete), sine: [], pixeli: sc.pixeli }); sim.cheie = cheie; }
  return sim.img;
}
function clasifica(o) {
  const r = sim.reg;
  if (o.A < r.Amin) return "zgomot";
  if (o.A > r.Aplaca) return "placa";
  if (o.A > r.Amare) return "saiba-mare";
  return o.C >= r.C ? "saiba-mica" : "piulita";
}
function adevar(o) { // piesa reală cea mai apropiată de centrul obiectului
  const sc = P()[sim.scena]; let best = null, d = 1e9;
  sc.obiecte.forEach(q => { const e = Math.hypot(q.x - o.cx, q.y - o.cy); if (e < d) { d = e; best = q; } });
  return best && d < 12 ? best.tip : "zgomot";
}
function analizeaza() {
  const t0 = performance.now(), img = imagine(), g = img, T = sim.pragAuto ? VIZ.otsu(g) : sim.prag, bin = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) bin[i] = g[i] > T ? 1 : 0;
  const C = VIZ.componente(bin, sim.conex);
  const ob = C.comp.map(c => { const p = c.arie >= 3 ? VIZ.proprietati(C.et, c) : { id: c.id, A: c.arie, P: c.arie * 2, Ac: 0, C: 0, cx: c.px.reduce((s, p) => s + p % W, 0) / c.arie, cy: c.px.reduce((s, p) => s + ((p / W) | 0), 0) / c.arie, theta: 0, E: 1, contur: c.px.map(p => [p % W, (p / W) | 0]), bbox: [c.x0, c.y0, c.x1, c.y1] }; p.clasa = clasifica(p); return p; });
  const valide = ob.filter(o => o.clasa !== "zgomot");
  sim.rez = { T, bin, et: C.et, ob, valide, ms: performance.now() - t0 };
  if (!sim.pragAuto) $("#val-prag").textContent = T; else { $("#in-prag").value = T; $("#val-prag").textContent = T + " (Otsu)"; }
  deseneaza(); tabelObiecte(); afisaje(); indiciu();
}
let _t = 0; const analizeazaCurand = () => { clearTimeout(_t); _t = setTimeout(analizeaza, 90); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return;
  let g;
  if (sim.vedere === "bin") g = laCanvas(cv, r.bin, W, H, v => v ? [236, 240, 245] : [16, 22, 30]);
  else if (sim.vedere === "et") { const pal = r.ob.map((o, i) => { const h = (i * 137.5) % 360, c = hsl(h); return c; }); g = laCanvas(cv, r.et, W, H, v => v ? pal[v - 1] : [16, 22, 30]); }
  else g = laCanvas(cv, sim.img, W, H);
  let n = 0;
  r.ob.forEach(o => {
    const z = o.clasa === "zgomot";
    if (!z) n++;
    if (sim.vedere !== "et") { g.strokeStyle = COL[o.clasa]; g.lineWidth = z ? 1 : 2; if (z) g.setLineDash([3, 3]); g.beginPath(); if (o.contur.length > 2) { o.contur.forEach((q, i) => i ? g.lineTo(q[0] + 0.5, q[1] + 0.5) : g.moveTo(q[0] + 0.5, q[1] + 0.5)); g.closePath(); } else g.rect(o.bbox[0] - 2, o.bbox[1] - 2, o.bbox[2] - o.bbox[0] + 4, o.bbox[3] - o.bbox[1] + 4); g.stroke(); g.setLineDash([]); }
    if (!z) { cruce(g, o.cx, o.cy, 4, "#fff"); text(g, String(n), o.cx + 6, o.cy - 6, "#fff", "rgba(10,16,24,.8)"); }
  });
  const nz = r.ob.length - r.valide.length;
  text(g, `${r.ob.length} componente (${sim.conex}-conexitate) · ${r.valide.length} piese, ${nz} respinse ca zgomot · prag T = ${r.T} · ${fmt(r.ms, 0)} ms`, 8, H - 8);
}
function hsl(h) { const s = 0.65, l = 0.55, k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); return [f(0), f(8), f(4)]; }
function tabelObiecte() {
  const r = sim.rez, pob = P().pob;
  $("#tb-obiecte").innerHTML = `<thead><tr><th>Nr.</th><th>Aria [px]</th><th>Aria [mm²]</th><th>Perimetru [px]</th><th>Circularitate C</th><th>Alungire</th><th>Centru (x; y)</th><th>θ [°]</th><th>Clasa (reguli)</th></tr></thead><tbody>${r.valide.slice(0, 20).map((o, i) => `<tr><td>${i + 1}</td><td class="calc">${o.A}</td><td class="calc">${fmt(o.A * pob * pob, 1)}</td><td class="calc">${fmt(o.P, 1)}</td><td class="calc">${fmt(o.C, 3)}</td><td class="calc">${fmt(o.E, 2)}</td><td class="calc">${fmt(o.cx, 0)}; ${fmt(o.cy, 0)}</td><td class="calc">${fmt(o.theta, 1)}</td><td><span style="color:${COL[o.clasa]};font-weight:700">●</span> ${NUME[o.clasa]}</td></tr>`).join("")}${r.valide.length > 20 ? `<tr><td colspan="9">… încă ${r.valide.length - 20} componente</td></tr>` : ""}</tbody>`;
}
function numarClase() { const c = { zgomot: 0 }; CLASE.forEach(k => c[k] = 0); sim.rez.ob.forEach(o => c[o.clasa]++); return c; }
function afisaje() {
  const r = sim.rez, c = numarClase(), A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "Componente", r.ob.length, `${sim.conex}-conexitate`); A(2, "Piese / zgomot", `${r.valide.length} / ${r.ob.length - r.valide.length}`, `filtrul A ≥ ${sim.reg.Amin} px`);
  A(3, "Mari · mici · piulițe · plăcuțe", `${c["saiba-mare"]} · ${c["saiba-mica"]} · ${c.piulita} · ${c.placa}`, "după reguli"); A(4, "Pragul de binarizare", r.T, sim.pragAuto ? "Otsu" : "manual");
}
function indiciu() {
  const el = $("#indiciu"); if (!el || !sim.rez) return;
  let t;
  if (sim.scena === "A") {
    if (!Cadru.D.t.t2.c4.n) t = "Înregistrați numărul de componente cu 4-conexitate, apoi cu 8 (fără filtru, A_min = 0).";
    else if (!Cadru.D.t.t2.c8.n) t = "Treceți la 8-conexitate și înregistrați.";
    else if (sim.reg.Amin === 0) t = "Ridicați A_min până rămân doar piesele, apoi înregistrați.";
    else t = "Reglați A_mare, A_placă și C_prag până clasele sunt corecte, apoi înregistrați proprietățile.";
  } else t = "Imaginea nouă: înregistrați numărarea, apoi numărați voi vizual (coloana „vizual”).";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}

function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, cel = [], log = { scena: sim.scena, conex: sim.conex, reg: Object.assign({}, sim.reg), T: r.T };
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (sim.scena === "A") {
    const rand = sim.reg.Amin > 0 ? (sim.conex === 8 ? "f8" : null) : "c" + sim.conex;
    if (rand) cel.push({ t: "t2", r: rand, c: "n", v: String(sim.reg.Amin > 0 ? r.valide.length : r.ob.length) });
    if (sim.conex === 8 && sim.reg.Amin > 0) {
      if (r.valide.length !== 7) { msg.textContent = `Filtrul lasă ${r.valide.length} obiecte; imaginea de învățare are 7 piese – reglați A_min.`; if (!cel.length) return; }
      else r.valide.forEach((o, i) => { const k = String(i + 1); cel.push({ t: "t1", r: k, c: "A", v: String(o.A) }, { t: "t1", r: k, c: "P", v: o.P.toFixed(1) }, { t: "t1", r: k, c: "C", v: o.C.toFixed(3) }, { t: "t1", r: k, c: "cx", v: o.cx.toFixed(0) }, { t: "t1", r: k, c: "cy", v: o.cy.toFixed(0) }, { t: "t1", r: k, c: "cls", v: NUME[o.clasa] }); });
      log.ob = r.valide.map(o => [o.A, +o.P.toFixed(1), +o.C.toFixed(3), +o.cx.toFixed(1), +o.cy.toFixed(1)]);
    }
    if (!cel.length) { msg.textContent = "Pentru Tabelul 9.2 folosiți A_min = 0 (4- și 8-conexitate) și apoi 8-conexitate cu filtru."; return; }
  } else {
    if (sim.conex !== 8 || sim.reg.Amin === 0) { msg.textContent = "Numărarea se face cu 8-conexitate și filtrul de arie activ."; return; }
    const c = numarClase(); CLASE.concat(["zgomot"]).forEach(k => cel.push({ t: "t3", r: k, c: "alg", v: String(c[k]) }));
    [["Amin", sim.reg.Amin, 0], ["Amare", sim.reg.Amare, 0], ["Aplaca", sim.reg.Aplaca, 0], ["C", sim.reg.C, 2]].forEach(([k, v, d]) => cel.push({ t: "t4", r: "reg", c: k, v: v.toFixed(d) }));
    log.numar = c;
  }
  if (C.inregistreaza(ev, { log, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; C.mesajTemporar("Valorile au fost trecute în tabelele de determinări.", ""); indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL9(D, Pp) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t3: {} }, rele = { t1: {}, t3: {} }, pob = num(D.date.pob);
  const pts = {}; CLASE.forEach(k => pts[k] = []); const inv = {}; Object.entries(NUME).forEach(([k, n]) => inv[n] = k);
  let gresite = 0, n1 = 0;
  for (let i = 1; i <= 7; i++) {
    const A = v("t1", i, "A"), Cc = v("t1", i, "C"), cx = v("t1", i, "cx"), cy = v("t1", i, "cy"), cls = inv[(D.t.t1[i] || {}).cls];
    cel.t1[i] = { Amm: Number.isFinite(A) ? fmt(A * pob * pob, 1) : "" };
    if (cls && Number.isFinite(A) && Number.isFinite(Cc)) { pts[cls] && pts[cls].push([A, Cc]); n1++; }
    if (cls && Number.isFinite(cx) && Pp && Pp.A) { let best = null, d = 1e9; Pp.A.obiecte.forEach(q => { const e = Math.hypot(q.x - cx, q.y - cy); if (e < d) { d = e; best = q; } }); if (best && d < 12 && best.tip !== cls) { rele.t1[i] = { cls: true }; gresite++; } }
  }
  const reale = Pp && Pp.A ? Pp.A.obiecte.length : 7;
  [["c4", 0], ["c8", 0], ["f8", 0]].forEach(([k]) => { cel.t2[k] = { real: String(reale) }; });
  const nB = Pp && Pp.B ? M9.numara(Pp.B) : null; let erB = 0;
  CLASE.concat(["zgomot"]).forEach(k => { const a = v("t3", k, "alg"), b = v("t3", k, "viz"); cel.t3[k] = { d: Number.isFinite(a) && Number.isFinite(b) ? String(a - b) : "" }; if (nB && Number.isFinite(a) && a !== nB[k]) { rele.t3[k] = { alg: true }; erB++; } });
  const mare = pts["saiba-mare"], Am = mare.length ? mare.reduce((s, p) => s + p[0], 0) / mare.length : NaN, Cmed = k => pts[k].length ? pts[k].reduce((s, p) => s + p[1], 0) / pts[k].length : NaN;
  const c4 = v("t2", "c4", "n"), c8 = v("t2", "c8", "n"), f8 = v("t2", "f8", "n"), Ra = v("t4", "reg", "Amare"), Rp = v("t4", "reg", "Aplaca"), Rc = v("t4", "reg", "C");
  const rez = [
    ["Componente 4-conex / 8-conex / 8-conex filtrat", [c4, c8, f8].map(x => Number.isFinite(x) ? x : "—").join(" / ")],
    ["Aria medie a șaibelor mari", Number.isFinite(Am) ? `${fmt(Am, 0)} px = ${fmt(Am * pob * pob, 1)} mm²` : "—"],
    ["Circularitatea medie: șaibe mari / mici / piulițe / plăcuțe", CLASE.map(k => Number.isFinite(Cmed(k)) ? fmt(Cmed(k), 3) : "—").join(" / ")],
    ["Regulile: A_mare / A_placă / C_prag", [Ra, Rp].map(x => Number.isFinite(x) ? fmt(x, 0) : "—").join(" / ") + " / " + (Number.isFinite(Rc) ? fmt(Rc, 2) : "—")]
  ];
  const verdicte = [];
  if (Number.isFinite(c4) && Number.isFinite(c8)) verdicte.push({ tip: c4 > c8 ? "ok" : "atentie", text: c4 > c8 ? `Cu 4-conexitate apar ${c4 - c8} componente în plus: sârma subțire (legată doar pe diagonală) se rupe în pixeli izolați.` : "Numărul de componente nu diferă între 4- și 8-conexitate: verificați înregistrările." });
  if (n1) verdicte.push(gresite ? { tip: "atentie", text: `${gresite} din ${n1} obiecte din Tabelul 9.1 au clasa greșită (marcate): reglați pragurile regulilor.` } : { tip: "ok", text: `Toate cele ${n1} obiecte din imaginea de învățare sunt clasificate corect.` });
  if (nB && CLASE.some(k => Number.isFinite(v("t3", k, "alg")))) verdicte.push(erB ? { tip: "atentie", text: `Pe imaginea nouă numărarea are ${erB} clase greșite: regulile nu se generalizează – alegeți praguri la mijlocul intervalelor dintre clase.` } : { tip: "ok", text: "Regulile clasifică și imaginea nouă corect: pragurile sunt alese cu rezervă față de variația pieselor." });
  const serii = CLASE.map((k, i) => ({ tip: "pct", pts: pts[k], culoare: i, r: 6 }));
  if (Number.isFinite(Ra)) serii.push({ tip: "linie", pts: [[Ra, 0.4], [Ra, 1]], culoare: 4, punctat: true, gros: 1 });
  if (Number.isFinite(Rp)) serii.push({ tip: "linie", pts: [[Rp, 0.4], [Rp, 1]], culoare: 4, punctat: true, gros: 1 });
  if (Number.isFinite(Rc) && Number.isFinite(Ra)) serii.push({ tip: "linie", pts: [[0, Rc], [Ra, Rc]], culoare: 5, punctat: true, gros: 1 });
  return {
    celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Spațiul trăsăturilor: circularitatea C în funcție de aria A",
    grafic: { xmin: 0, xmax: 10000, xticks: [0, 2000, 4000, 6000, 8000, 10000], ymin: 0.4, ymax: 1, yticks: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], xlab: "A [px]", ylab: "C", serii },
    legenda: [["șaibe mari", "var(--serie-0)", "pct"], ["șaibe mici", "var(--serie-1)", "pct"], ["piulițe", "var(--serie-2)", "pct"], ["plăcuțe", "var(--serie-3)", "pct"], ["pragurile de arie", "var(--serie-4)"], ["pragul de circularitate", "var(--serie-5)"]],
    principal: { eticheta: "Am", valoare: Number.isFinite(Am) ? Math.round(Am) : null }
  };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>9.1. Scopul lucrării</h2>
<p>Etichetarea componentelor conexe ale unei imagini binare, calculul proprietăților geometrice ale obiectelor (arie, perimetru, centru de masă, orientare, circularitate, dreptunghi minim) și folosirea lor pentru numărarea, clasificarea și sortarea pieselor. Lucrarea corespunde capitolelor 9 și 12 ale cursului.</p>
<h2>9.2. Noțiuni teoretice</h2>
<p>Etichetarea componentelor conexe atribuie fiecărui obiect din imaginea binară un număr distinct, folosind conectivitatea cu 4 vecini (sus, jos, stânga, dreapta) sau cu 8 vecini (și diagonalele). O linie subțire în diagonală este un singur obiect cu 8-conexitate, dar se rupe în pixeli izolați cu 4-conexitate. Proprietățile obiectelor se calculează din momentele imaginii; aria este momentul de ordin zero, iar centrul de masă se obține din momentele de ordinul unu:</p>
${EC("m<sub>pq</sub> = Σ<sub>x</sub> Σ<sub>y</sub> x<sup>p</sup> · y<sup>q</sup> · b(x, y)", "9.1")}
${EC("A = m<sub>00</sub>", "9.2")}
${EC("x̄ = m<sub>10</sub> / m<sub>00</sub>", "9.3")}
${EC("ȳ = m<sub>01</sub> / m<sub>00</sub>", "9.4")}
<p>Orientarea axei principale rezultă din momentele centrale de ordinul doi μ<sub>pq</sub>, iar circularitatea compară aria cu perimetrul (este 1 pentru cerc, 0,785 pentru pătrat și 0,907 pentru hexagon regulat):</p>
${EC(`θ = ${FR("1", "2")} · arctg ${FR("2 · μ<sub>11</sub>", "μ<sub>20</sub> − μ<sub>02</sub>")}`, "9.5")}
${EC(`C = ${FR("4 · π · A", "P²")}`, "9.6")}
<p>În circularitate se folosește aria delimitată de conturul exterior (<code>cv2.contourArea</code>), fără scăderea găurilor, și lungimea conturului (<code>cv2.arcLength</code>, pași de 1 și √2 px). Perimetrul unui contur digital (în trepte) este supraestimat, de aceea C măsurat al unui cerc este ≈ 0,90, nu 1. Raportul valorilor proprii ale momentelor de ordinul doi dă alungirea (1 pentru cerc, ≈ 2,3 pentru plăcuța de 141 × 61 px). Componentele foarte mici (praf, pete, pixeli de zgomot) se elimină cu un prag de arie.</p>
<h2>9.3. Aparatură și programe</h2>
<ul><li>Imaginile pieselor (din lucrările 7 și 8) și imagini noi cu amestec de șaibe, plăcuțe și piulițe; în laboratorul virtual: imaginea de învățare (7 piese) și o imagine nouă cu alt număr de piese, ambele cu pete și o sârmă subțire.</li>
<li>PC cu Python, OpenCV, scikit-image (regionprops), pandas pentru tabelul rezultatelor; scara p<sub>ob</sub> = 0,1406 mm/px (lucrarea 10).</li></ul>
<h2>9.4. Modul de lucru</h2>
<ol><li>Pe imaginea de învățare, fără filtrul de arie (A<sub>min</sub> = 0), etichetați cu 4- și cu 8-conexitate și înregistrați numărul de componente (Tabelul 9.2).</li>
<li>Cu 8-conexitate, ridicați A<sub>min</sub> până rămân doar piesele; înregistrați (rândul „filtrat”).</li>
<li>Examinați proprietățile obiectelor (aria, perimetrul, circularitatea, alungirea) și stabiliți regulile de clasificare: A<sub>mare</sub>, A<sub>placă</sub> și C<sub>prag</sub>; înregistrați proprietățile în Tabelul 9.1 – clasa se poate corecta manual.</li>
<li>Verificați regulile pe imaginea nouă: înregistrați numărarea algoritmului (Tabelul 9.3), apoi numărați piesele vizual.</li>
<li>Transformați ariile în mm² cu scara p<sub>ob</sub>.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np, pandas as pd
g = cv2.imread("piese.png", 0)
_, b = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
n, lab, st, cen = cv2.connectedComponentsWithStats(b, connectivity=8)
rand = []
for i in range(1, n):
    A = st[i, cv2.CC_STAT_AREA]
    if A &lt; 300: continue                                       # zgomot
    c, _ = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    Ac, P = cv2.contourArea(c[0]), cv2.arcLength(c[0], True)
    m = cv2.moments((lab == i).astype(np.uint8), True)
    th = 0.5 * np.degrees(np.arctan2(2 * m["mu11"], m["mu20"] - m["mu02"]))
    C = 4 * np.pi * Ac / P**2
    cls = "plăcuță" if A &gt; 6000 else "șaibă mare" if A &gt; 3000 else "șaibă mică" if C &gt;= 0.86 else "piuliță"
    rand.append([i, A, P, C, *cen[i], th, cls])
pd.DataFrame(rand, columns=["nr", "A", "P", "C", "x", "y", "theta", "clasa"]).to_csv("obiecte.csv", index=False)</pre>
<h2>9.7. Interpretarea rezultatelor</h2>
<ul><li>Ce diferență de număr de obiecte apare între conectivitatea 4 și 8? De ce?</li>
<li>Care proprietăți separă cel mai bine clasele de piese? De ce aria singură nu separă șaiba mică de piuliță?</li>
<li>De ce circularitatea măsurată diferă de cea teoretică și cum se poate corecta?</li></ul>
<h2>9.8. Relevanță practică</h2>
<p>Analiza obiectelor este cea mai folosită tehnică din viziunea industrială: numărarea pieselor și a comprimatelor, verificarea prezenței componentelor, sortarea după dimensiune și formă, măsurarea granulelor și a bulelor, localizarea pieselor pentru prindere de către robot (lucrarea 11).</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Șaiba mare are raza exterioară de 40 px și gaura de 16 px. Aria teoretică este:</p>
${EC("A = π · (40² − 16²) = 4222 px", "9.7")}
${EC("A<sub>mm</sub> = 4222 · 0,141² = 83,5 mm²", "9.8")}
<p>Valoarea măsurată de 4229 px diferă cu 0,2 % de cea teoretică. Circularitatea conturului exterior al unui cerc ideal este 1; valoarea măsurată de 0,91 este mai mică deoarece perimetrul unui contur digital (în trepte) este supraestimat. Plăcuța dreptunghiulară de 91 × 121 px are C = 0,78, apropiată de valoarea teoretică pentru dreptunghi, iar piulița hexagonală are C = 0,84. Regula „A &gt; 3800 px și C &gt; 0,88 ⇒ șaibă mare” clasifică corect toate cele 7 obiecte.</p>
<div class="problema"><h3>Problema 1</h3><p>Calculați circularitatea teoretică a unui dreptunghi cu laturile a și 2a și a unui pătrat. Ce valoare are pentru plăcuța de 141 × 61 px?</p>
<details class="sol"><summary>Rezolvare</summary><p>Dreptunghi a × b: C = 4π·ab/(2a + 2b)² = π·ab/(a + b)². Pătrat: π/4 = 0,785. a × 2a: 2π/9 = 0,698. 141 × 61: π·8601/202² = 0,662 (teșitura colțului și treptele conturului o micșorează puțin).</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>O piuliță hexagonală cu s = 55,4 px (cheia) are gaura de Ø26 px; o șaibă mică are Ø56/Ø22 px. Calculați ariile. Se pot separa numai după arie?</p>
<details class="sol"><summary>Rezolvare</summary><p>Hexagonul: A = (√3/2)·s² = 2658 px, minus gaura 531 px → 2127 px. Șaiba: π(28² − 11²) = 2083 px. Diferența este de 2 % – mai mică decât variația pieselor reale; trebuie folosită și circularitatea (≈ 0,90 față de ≈ 0,83).</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Pentru un obiect μ<sub>20</sub> = 1650, μ<sub>02</sub> = 410, μ<sub>11</sub> = 520 px². Care este orientarea axei principale?</p>
<details class="sol"><summary>Rezolvare</summary><p>θ = ½·arctg(2·520/(1650 − 410)) = ½·arctg(0,839) = ½·40,0° = 20,0° (în coordonatele imaginii, cu axa y în jos).</p></details></div>`;
}
const INTREBARI = [
  ["Ce este o componentă conexă? Ce rol are conectivitatea?", "O mulțime maximală de pixeli de obiect legați între ei prin vecini; cu 4-conexitate contează doar vecinii pe orizontală și verticală, cu 8-conexitate și cei pe diagonală – o linie diagonală subțire este un obiect cu 8 vecini și mulți pixeli izolați cu 4."],
  ["Cum se calculează centrul de masă din momentele imaginii?", "x̄ = m<sub>10</sub>/m<sub>00</sub>, ȳ = m<sub>01</sub>/m<sub>00</sub> (9.3), (9.4)."],
  ["Ce este circularitatea și ce valori are pentru cerc și pătrat?", "C = 4πA/P²: 1 pentru cerc, π/4 = 0,785 pentru pătrat; pe contururi digitale valorile sunt mai mici, din cauza perimetrului în trepte."],
  ["Cum se determină orientarea unui obiect?", "Din momentele centrale de ordinul doi: θ = ½·arctg(2μ<sub>11</sub>/(μ<sub>20</sub> − μ<sub>02</sub>)) (9.5), sau din dreptunghiul de arie minimă."],
  ["Ce proprietăți sunt invariante la rotație și scalare?", "Circularitatea, alungirea (raportul axelor), raportul ariei față de aria înfășurătoarei convexe (soliditatea), numărul de găuri, momentele Hu; aria și perimetrul depind de scară, centrul și orientarea de poziție."]
];
const TEST = [
  { q: "O linie diagonală de 30 de pixeli, legați numai pe diagonală, are cu 4-conexitate:", o: ["1 componentă", "2 componente", "30 de componente", "0 componente"], c: 2, e: "Fără vecinii de pe diagonală, fiecare pixel este izolat." },
  { q: "Aria unui obiect binar este momentul:", o: ["m<sub>00</sub>", "m<sub>10</sub>", "μ<sub>11</sub>", "μ<sub>20</sub>"], c: 0, e: "Suma pixelilor de obiect (9.2)." },
  { q: "Circularitatea unui pătrat ideal este:", o: ["1", "0,907", "0,785", "0,5"], c: 2, e: "4π·a²/(4a)² = π/4." },
  { q: "Șaiba mică și piulița au aproape aceeași arie. Ce trăsătură le separă cel mai bine?", o: ["aria", "centrul de masă", "circularitatea", "orientarea"], c: 2, e: "Conturul hexagonal are C ≈ 0,83, cercul ≈ 0,90." },
  { q: "Un obiect are A = 4229 px; p<sub>ob</sub> = 0,141 mm/px. Aria în mm² este:", o: ["596 mm²", "84,1 mm²", "29 990 mm²", "8,41 mm²"], c: 1, e: "A·p<sub>ob</sub>² = 4229·0,0199 = 84,1 mm²." },
  { q: "Pragul de arie al filtrului de zgomot se alege:", o: ["egal cu aria celei mai mari piese", "între aria celei mai mari pete și aria celei mai mici piese", "zero", "egal cu pragul Otsu"], c: 1, e: "Cu rezervă față de ambele clase." }
];

/* ------------------------------------------------------------------ definiția lucrării */
const RANDURI_T1 = Array.from({ length: 7 }, (_, i) => ({ k: String(i + 1), et: String(i + 1) }));
const SLIDERE = [["Amin", "A<sub>min</sub> – filtrul de zgomot [px]", 0, 1500, 10, "Componentele mai mici sunt respinse ca zgomot."], ["Amare", "A<sub>mare</sub> – peste: șaibă mare [px]", 1000, 6000, 50, "Între A_mare și A_placă: șaibă mare."], ["Aplaca", "A<sub>placă</sub> – peste: plăcuță [px]", 3000, 12000, 50, "Peste A_placă: plăcuță."], ["C", "C<sub>prag</sub> – sub A<sub>mare</sub>: șaibă mică dacă C ≥", 0.6, 1, 0.005, "Sub A_mare: C ≥ C_prag → șaibă mică, altfel piuliță."]];
Cadru.porneste({
  disc: "API", nr: 9, cod: "api-l9",
  titlu: "Analiza obiectelor (blob analysis): etichetarea componentelor conexe, proprietăți geometrice (arie, perimetru, centru de masă, orientare, circularitate); numărarea și sortarea pieselor",
  scurt: "Analiza obiectelor (blob analysis)",
  subtitlu: "Laborator virtual – imaginea de învățare și imaginea nouă, etichetare 4/8, proprietăți, reguli de clasificare",
  parametri: M9.parametri,
  parametriDemo() { return M9.parametri(20261001); },
  date: [{ k: "pob", et: "p<sub>ob</sub> [mm/px]", v: M9.POB, fix: true }],
  tabele: [
    { id: "t2", titlu: "Tabelul 9.2. Conectivitatea și filtrarea (imaginea de învățare)", antetRand: "Etichetare",
      randuri: [{ k: "c4", et: "4-conexitate, fără filtru" }, { k: "c8", et: "8-conexitate, fără filtru" }, { k: "f8", et: "8-conexitate, A ≥ A<sub>min</sub>" }],
      coloane: [{ k: "n", t: "Componente găsite", intrare: true }, { k: "real", t: "Piese reale", f: "piesele din imaginea de învățare" }] },
    { id: "t1", titlu: "Tabelul 9.1. Proprietățile obiectelor (imaginea de învățare)", antetRand: "Obiect", nota: "Clasa se preia din reguli; o puteți corecta manual. Celulele roșii au clasa greșită.",
      randuri: RANDURI_T1,
      coloane: [{ k: "A", t: "Aria [px]", intrare: true }, { k: "P", t: "Perimetru [px]", intrare: true }, { k: "C", t: "Circularitate", intrare: true }, { k: "cx", t: "x̄ [px]", intrare: true }, { k: "cy", t: "ȳ [px]", intrare: true },
        { k: "cls", t: "Clasa", intrare: true, tip: "select", optiuni: CLASE.map(k => NUME[k]), manualEval: true }, { k: "Amm", t: "Aria [mm²]", f: "A·p<sub>ob</sub>²" }] },
    { id: "t4", titlu: "Tabelul 9.4. Regulile de clasificare", antetRand: "",
      randuri: [{ k: "reg", et: "Pragurile alese" }],
      coloane: [{ k: "Amin", t: "A<sub>min</sub> [px]", intrare: true }, { k: "Amare", t: "A<sub>mare</sub> [px]", intrare: true }, { k: "Aplaca", t: "A<sub>placă</sub> [px]", intrare: true }, { k: "C", t: "C<sub>prag</sub>", intrare: true }] },
    { id: "t3", titlu: "Tabelul 9.3. Numărarea pe imaginea nouă", antetRand: "Clasa",
      randuri: CLASE.concat(["zgomot"]).map(k => ({ k, et: NUME[k] })),
      coloane: [{ k: "alg", t: "Numărate de algoritm", intrare: true }, { k: "viz", t: "Numărate vizual", intrare: true, manualEval: true }, { k: "d", t: "Diferența", f: "algoritm − vizual" }] }
  ],
  calculeaza: calculeazaL9,
  inaltimeGrafic: 320,
  intrebari() {
    return [
      { id: "q1", u: "mm²", text: "Aria medie a șaibelor mari din imaginea voastră de învățare, în mm²:", textSimplu: "Aria medie a șaibelor mari [mm²]" },
      { id: "q2", u: "", text: "Circularitatea C a piuliței din imaginea de învățare:", textSimplu: "Circularitatea piuliței" },
      { id: "q3", u: "", text: "Numărul de componente găsite cu 4-conexitate, fără filtrul de arie:", textSimplu: "Componente cu 4-conexitate" },
      { id: "q4", u: "", text: "Numărul de șaibe mari din imaginea nouă:", textSimplu: "Șaibe mari în imaginea nouă" }
    ];
  },
  cerinte(D) {
    const l = [];
    ["c4", "c8", "f8"].forEach(k => { if (D.t.t2[k].n === "") l.push(`Tabelul 9.2: rândul „${{ c4: "4-conexitate", c8: "8-conexitate", f8: "filtrat" }[k]}”`); });
    const n = RANDURI_T1.filter(r => D.t.t1[r.k].A !== "").length; if (n < 7) l.push(`Tabelul 9.1: ${n}/7 obiecte`);
    if (D.t.t4.reg.Amare === "") l.push("Tabelul 9.4: regulile (din numărarea imaginii noi)");
    if (CLASE.some(k => D.t.t3[k].alg === "")) l.push("Tabelul 9.3: numărarea algoritmului");
    if (CLASE.some(k => D.t.t3[k].viz === "")) l.push("Tabelul 9.3: numărarea vizuală");
    return l;
  },
  exemplu(D) {
    const ex = [[4229, 260.5, 0.91, 209, 79, "șaibă mare"], [4228, 260.5, 0.91, 80, 90, "șaibă mare"], [2076, 180.9, 0.91, 360, 100, "șaibă mică"], [3274, 218.2, 0.84, 330, 207, "piuliță"], [11003, 417.7, 0.78, 245, 250, "plăcuță"], [4229, 260.5, 0.91, 110, 259, "șaibă mare"], [2079, 181.7, 0.90, 389, 269, "șaibă mică"]];
    ex.forEach((e, i) => Object.assign(D.t.t1[String(i + 1)], { A: String(e[0]), P: String(e[1]), C: String(e[2]), cx: String(e[3]), cy: String(e[4]), cls: e[5] }));
    Object.assign(D.t.t2.c4, { n: "39" }); Object.assign(D.t.t2.c8, { n: "12" }); Object.assign(D.t.t2.f8, { n: "7" });
    Object.assign(D.t.t4.reg, { Amin: "300", Amare: "3800", Aplaca: "6000", C: "0.88" });
  },
  referat: {
    scop: "Etichetarea componentelor conexe cu 4- și 8-conexitate, filtrarea zgomotului după arie, calculul proprietăților geometrice ale pieselor (arie, perimetru, circularitate, centru de masă, orientare), stabilirea regulilor de clasificare și verificarea lor prin numărarea pieselor pe o imagine nouă.",
    relatii: "m<sub>pq</sub> = ΣΣ x<sup>p</sup>y<sup>q</sup>b(x, y); &nbsp; A = m<sub>00</sub>; &nbsp; x̄ = m<sub>10</sub>/m<sub>00</sub>; &nbsp; ȳ = m<sub>01</sub>/m<sub>00</sub>; &nbsp; θ = ½·arctg(2μ<sub>11</sub>/(μ<sub>20</sub> − μ<sub>02</sub>)); &nbsp; C = 4πA/P²; &nbsp; A<sub>mm</sub> = A·p<sub>ob</sub>².",
    varianta: () => "Imaginea de învățare: 7 piese (3 șaibe mari, 2 șaibe mici, o piuliță, o plăcuță), 4 pete și o sârmă subțire; imaginea nouă: număr de piese propriu fiecărui student.",
    indicatii: "Explicați diferența dintre 4- și 8-conexitate, alegerea pragului de zgomot, trăsăturile care separă clasele (de ce aria singură nu ajunge), valorile circularității față de cele teoretice și rezultatul pe imaginea nouă…"
  },
  subsol: "Imaginile sunt sintetice (randare cu supraeșantionare, iluminare neuniformă, zgomot); binarizarea, etichetarea, urmărirea conturului, momentele și circularitatea rulează în browser ca în OpenCV (connectedComponentsWithStats, findContours, contourArea, arcLength, moments). Fiecare student are propria așezare a pieselor și propria imagine nouă.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="512" height="384" aria-label="Imaginea pieselor cu obiectele etichetate și clasificate"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
      <div class="tabel-scroll"><table class="tabel" id="tb-obiecte"></table></div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Cablurile camerei și ale iluminării verificate</label>
      <label class="bifa"><input type="checkbox" id="ck-led"> Iluminarea reglată fără a privi direct sursa LED</label>
      <h2>Imaginea și etichetarea</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="scena" value="A" checked> Imaginea de învățare</label>
      <label class="bifa"><input type="radio" name="scena" value="B"> Imaginea nouă (verificarea regulilor)</label>
      <label class="camp">Vederea <select id="in-vedere"><option value="orig">imaginea cu contururile</option><option value="bin">imaginea binară</option><option value="et">etichetele (culori)</option></select></label>
      <label class="bifa"><input type="checkbox" id="ck-otsu" checked> Pragul Otsu (automat)</label>
      <label class="camp" title="Pixelii mai luminoși decât pragul sunt obiect.">Pragul manual T <span class="inline"><input type="range" id="in-prag" min="40" max="220" step="1" value="115" disabled><output id="val-prag">115</output></span></label>
      <label class="bifa"><input type="radio" name="conex" value="4"> 4-conexitate</label>
      <label class="bifa"><input type="radio" name="conex" value="8" checked> 8-conexitate</label>
      <h2>Filtrul și regulile</h2>
      <div id="slidere"></div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $("#slidere").innerHTML = SLIDERE.map(([k, et, a, b, p, tt]) => `<label class="camp" title="${esc(tt)}">${et} <span class="inline"><input type="range" data-r="${k}" min="${a}" max="${b}" step="${p}" value="${sim.reg[k]}"><output data-o="${k}">${String(sim.reg[k]).replace(".", ",")}</output></span></label>`).join("");
      $$("#slidere input").forEach(i => i.addEventListener("input", () => { sim.reg[i.dataset.r] = +i.value; $(`output[data-o="${i.dataset.r}"]`).textContent = i.value.replace(".", ","); analizeazaCurand(); }));
      $$("input[name=scena]").forEach(i => i.addEventListener("change", () => { sim.scena = i.value; analizeaza(); Cadru.stare(2, sim.scena === "A" ? "Imaginea de învățare" : "Imaginea nouă", ""); }));
      $$("input[name=conex]").forEach(i => i.addEventListener("change", () => { sim.conex = +i.value; analizeaza(); }));
      $("#in-vedere").addEventListener("change", e => { sim.vedere = e.target.value; deseneaza(); });
      $("#ck-otsu").addEventListener("change", e => { sim.pragAuto = e.target.checked; $("#in-prag").disabled = sim.pragAuto; analizeaza(); });
      $("#in-prag").addEventListener("input", e => { sim.prag = +e.target.value; analizeazaCurand(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      analizeaza();
      C.stare(1, "Imagine 512 × 384 px · p_ob = 0,1406 mm/px", "inc"); C.stare(2, "Imaginea de învățare", "");
    },
    aplicaEval() { sim.cheie = ""; if ($("#cv-scena")) analizeaza(); },
    reset() { sim.cheie = ""; },
    formule() {
      const r = sim.rez; if (!r || !r.valide.length) return [];
      const o = r.valide[0];
      return [["Obiectul 1 – aria și centrul (9.2)–(9.4)", `A = <b>${o.A}</b> px = ${fmt(o.A * P().pob ** 2, 1)} mm²; (x̄; ȳ) = (${fmt(o.cx, 1)}; ${fmt(o.cy, 1)})`],
        ["Circularitatea (9.6)", `C = 4π·${fmt(o.Ac, 0)}/${fmt(o.P, 1)}² = <b>${fmt(o.C, 3)}</b>`], ["Orientarea (9.5)", `θ = <b>${fmt(o.theta, 1)}°</b>; alungirea ${fmt(o.E, 2)}`]];
    }
  }
});
