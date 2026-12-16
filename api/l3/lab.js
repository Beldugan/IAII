/* API – Lucrarea 3. Histograma și operațiile punctuale: contrast, gamma, egalizare.
   Simulator: imaginea pieselor cu contrast redus și iluminare neuniformă proprie fiecărui student; întinderea contrastului,
   corecția gamma, egalizarea globală și CLAHE; histograma (originală – gri, după operație – colorată) și funcția de transfer. */
"use strict";
const M3 = MODELE["api-l3"];
const N = M3.N;
const sim = { M: { tip: "orig", rmin: 0, rmax: 255, g: 1, clip: 2 }, cache: {}, rez: null, contur: false };
const P = () => Cadru.P;
const RAND = [["orig", "Originală"], ["intind", "Întindere (r<sub>min</sub> … r<sub>max</sub>)"], ["g05", "Gamma γ = 0,5"], ["g20", "Gamma γ = 2,0"], ["eq", "Egalizare globală"], ["clahe", "CLAHE (clip 2, 8 × 8 blocuri)"]];

function scena() { const c = P().seed; if (!sim.cache[c]) { const S = M3.scena(P()); S.h = M3.histograma(S.img); S.st = M3.statistici(S.img, S.mask); sim.cache = { [c]: S }; } return sim.cache[c]; }
function randCurent() { const M = sim.M; return M.tip === "orig" ? "orig" : M.tip === "intind" ? "intind" : M.tip === "gamma" ? (Math.abs(M.g - 0.5) < 1e-3 ? "g05" : Math.abs(M.g - 2) < 1e-3 ? "g20" : null) : M.tip === "eq" ? "eq" : M.tip === "clahe" && Math.abs(M.clip - 2) < 1e-3 ? "clahe" : null; }
function ruleaza() {
  const S = scena(), t0 = performance.now(), r = M3.aplica(S.img, sim.M);
  sim.rez = { S, o: r.o, L: r.L, h: M3.histograma(r.o), st: M3.statistici(r.o, S.mask), ms: performance.now() - t0 };
  deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 60); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return;
  cv.width = 2 * N + 12; cv.height = N; const g = cv.getContext("2d"), css = getComputedStyle(document.documentElement);
  g.fillStyle = "#0b1118"; g.fillRect(0, 0, cv.width, N);
  const t = document.createElement("canvas"); laCanvas(t, r.o, N, N, (v, i) => { const q = Math.round(v); return sim.contur && r.S.mask[i] && !(r.S.mask[i - 1] && r.S.mask[i + 1] && r.S.mask[i - N] && r.S.mask[i + N]) ? [255, 210, 63] : [q, q, q]; }); g.drawImage(t, 0, 0);
  // histogramele și funcția de transfer
  const X0 = N + 12, H = N - 18, mx = Math.max(...r.S.h, ...r.h);
  g.fillStyle = "#111a24"; g.fillRect(X0, 0, N, N);
  const bare = (h, col) => { g.fillStyle = col; for (let k = 0; k < 256; k++) if (h[k]) { const y = H * Math.sqrt(h[k] / mx); g.fillRect(X0 + k, N - 4 - y, 1, y); } };
  bare(r.h, css.getPropertyValue("--serie-1").trim() || "#ff8c42");
  g.strokeStyle = "rgba(205,215,228,.9)"; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 256; k++) { const y = N - 4 - H * Math.sqrt(r.S.h[k] / mx); k ? g.lineTo(X0 + k + 0.5, y) : g.moveTo(X0 + 0.5, y); } g.stroke();
  if (r.L) { g.strokeStyle = "#5ad1ff"; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k < 256; k++) { const y = N - 4 - (N - 22) * r.L[k] / 255; k ? g.lineTo(X0 + k, y) : g.moveTo(X0 + k, y); } g.stroke(); }
  g.font = "600 11px system-ui"; g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 3;
  [["imaginea", 6], ["histograma (linia gri: originală) · s = T(r)", X0 + 6]].forEach(([s, x]) => { g.strokeText(s, x, 14); g.fillText(s, x, 14); });
  g.font = "10px system-ui"; g.fillStyle = "#9fb0c2"; g.fillText("0", X0 + 2, N - 6); g.fillText("255", X0 + N - 20, N - 6);
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "r<sub>min</sub> … r<sub>max</sub>".replace(/<[^>]+>/g, ""), `${r.st.rmin} … ${r.st.rmax}`, "nivelurile de gri extreme");
  A(2, "Media", fmt(r.st.medie, 1), "toată imaginea");
  A(3, "Contrast piesă / fundal", fmt(r.st.contrast, 2), `(${fmt(r.st.mp, 0)} − ${fmt(r.st.mf, 0)}) / ${fmt(r.st.sdf, 1)}`);
  A(4, "Calcul", fmt(r.ms, 0) + " ms", r.L ? "tabel de corespondență (LUT)" : "64 de LUT-uri interpolate");
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const rd = randCurent(), t = !rd ? "Pentru Tabelul 3.1: γ = 0,5 sau 2,0; CLAHE cu clip = 2." : rd === "intind" ? "Puneți r<sub>min</sub>, r<sub>max</sub> la extremele histogramei originale („Auto”)." : rd === "orig" ? "Citiți histograma originalei, apoi aplicați pe rând operațiile din tabel." : "Comparați histograma nouă cu cea gri și înregistrați.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = t + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  const M = sim.M, ar = (id, v) => { $(id).style.display = v ? "" : "none"; };
  ar("#ui-intind", M.tip === "intind"); ar("#lb-g", M.tip === "gamma"); ar("#lb-clip", M.tip === "clahe");
  $$("input[name=met]").forEach(i => { i.checked = i.value === M.tip; });
  ["rmin", "rmax"].forEach(k => { $("#in-" + k).value = M[k]; $("#o-" + k).textContent = M[k]; }); $("#in-g").value = M.g; $("#o-g").textContent = fmt(M.g, 2); $("#in-clip").value = M.clip; $("#o-clip").textContent = fmt(M.clip, 1);
  $("#mic").innerHTML = [0, 4, 8, 12].map(i => P().mic.slice(i, i + 4).join(" ")).join("<br>");
}
function auto() { const st = scena().st; sim.M.rmin = st.rmin; sim.M.rmax = st.rmax; }
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, rd = randCurent();
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (!rd) { msg.innerHTML = "Operația nu este una din Tabelul 3.1 (γ = 0,5 / 2,0, CLAHE clip = 2)."; return; }
  if (rd === "intind" && sim.M.rmax <= sim.M.rmin) { msg.textContent = "r_max trebuie să fie mai mare decât r_min."; return; }
  const cel = [["rmin", r.st.rmin], ["rmax", r.st.rmax], ["med", r.st.medie.toFixed(1)], ["c", r.st.contrast.toFixed(2)]].map(([c, v]) => ({ t: "t1", r: rd, c, v: String(v) }));
  if (rd === "intind") cel.push({ t: "t1", r: rd, c: "obs", v: `r = ${sim.M.rmin} … ${sim.M.rmax}` });
  if (C.inregistreaza(ev, { log: { M: Object.assign({}, sim.M) }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
let _curbe = null;
function curbe(Pp) { if (_curbe && _curbe.seed === Pp.seed) return _curbe; const S = M3.scena(Pp), h = M3.histograma(S.img), st = M3.statistici(S.img, S.mask), eq = M3.aplica(S.img, { tip: "eq" }).L; _curbe = { seed: Pp.seed, st, eq }; return _curbe; }
function calculeazaL3(D, Pp) {
  Pp = Pp || Cadru.P; const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {} }, rele = { t2: {} }, E = M3.egalizareMica(Pp);
  let c = 0;
  E.forEach((e, k) => { const h = v("t2", "k" + k, "h"); if (Number.isFinite(h)) c += h; cel.t2["k" + k] = { p: Number.isFinite(h) ? fmt(h / 16, 4) : "", cdf: Number.isFinite(h) ? fmt(c / 16, 4) : "" };
    const s = v("t2", "k" + k, "s"), rl = {}; if (Number.isFinite(h) && h !== e.h) rl.h = true; if (Number.isFinite(s) && s !== e.s) rl.s = true; if (Object.keys(rl).length) rele.t2["k" + k] = rl; });
  const c0 = v("t1", "orig", "c"), lst = RAND.map(([k, et]) => [k, et, v("t1", k, "c")]).filter(q => Number.isFinite(q[2])), best = lst.length ? lst.reduce((a, b) => b[2] > a[2] ? b : a) : null;
  RAND.forEach(([k]) => { const cc = v("t1", k, "c"); cel.t1[k] = { cr: Number.isFinite(cc) && Number.isFinite(c0) && k !== "orig" ? fmt(cc / c0, 2) + " ×" : "" }; });
  const C = curbe(Pp), ri = (D.t.t1.intind.obs || "").match(/(\d+)\D+(\d+)/), a = ri ? +ri[1] : C.st.rmin, b = ri ? +ri[2] : C.st.rmax;
  const lin = f => Array.from({ length: 52 }, (_, i) => { const r = Math.min(255, i * 5); return [r, Math.max(0, Math.min(255, f(r)))]; });
  const rez = [["Histograma originală", `${C.st.rmin} … ${C.st.rmax} (media ${fmt(C.st.medie, 1)})`], ["Cea mai bună separare piesă / fundal", best ? `${best[1]} – ${fmt(best[2], 2)}` : "—"], ["Egalizarea manuală 4 × 4", [0, 1, 2, 3, 4, 5, 6, 7].some(k => D.t.t2["k" + k].s === "") ? "incompletă" : Object.keys(rele.t2).length ? "de corectat (valorile marcate)" : "corectă"]];
  const verdicte = [], ci = v("t1", "intind", "c"), ce = v("t1", "eq", "c"), cl = v("t1", "clahe", "c");
  if (Number.isFinite(ci) && Number.isFinite(c0)) verdicte.push({ tip: "ok", text: `Întinderea liniară nu schimbă raportul piesă/fundal (${fmt(c0, 2)} → ${fmt(ci, 2)}): diferența mediilor și abaterea fundalului cresc în aceeași proporție; imaginea doar se vede mai bine.` });
  if (Number.isFinite(ce) && Number.isFinite(c0)) verdicte.push({ tip: ce < c0 ? "atentie" : "ok", text: `Egalizarea globală dă ${fmt(ce, 2)}: fundalul ocupă cei mai mulți pixeli, deci primește cele mai multe niveluri și neuniformitatea iluminării lui este amplificată.` });
  if (Number.isFinite(cl) && Number.isFinite(ce)) verdicte.push({ tip: "ok", text: `CLAHE (${fmt(cl, 2)}) compensează local iluminarea și limitează amplificarea, de aceea depășește egalizarea globală.` });
  if (Object.keys(rele.t2).length) verdicte.push({ tip: "atentie", text: "Verificați numărările h(r<sub>k</sub>) sau rotunjirea s<sub>k</sub> în Tabelul 3.2." });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Funcțiile de transfer s = T(r) pentru imaginea voastră",
    grafic: { xmin: 0, xmax: 255, xticks: [0, 64, 128, 192, 255], ymin: 0, ymax: 255, xlab: "r (intrare)", ylab: "s (ieșire)", serii: [{ tip: "linie", pts: [[0, 0], [255, 255]], culoare: 0, punctat: true, eticheta: "identitate" }, { tip: "linie", pts: lin(r => (r - a) * 255 / (b - a)), culoare: 1, eticheta: "întindere" }, { tip: "linie", pts: lin(r => 255 * Math.pow(r / 255, 0.5)), culoare: 2, eticheta: "γ = 0,5" }, { tip: "linie", pts: lin(r => 255 * Math.pow(r / 255, 2)), culoare: 3, eticheta: "γ = 2,0" }, { tip: "linie", pts: Array.from({ length: 256 }, (_, r) => [r, C.eq[r]]), culoare: 5, eticheta: "egalizare" }] },
    legenda: [["identitate", "var(--serie-0)"], ["întindere", "var(--serie-1)"], ["γ = 0,5", "var(--serie-2)"], ["γ = 2,0", "var(--serie-3)"], ["egalizare (CDF)", "var(--serie-5)"]], principal: { eticheta: "c_orig", valoare: Number.isFinite(c0) ? c0 : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>3.1. Scopul lucrării</h2>
<p>Calculul și interpretarea histogramei, îmbunătățirea imaginilor prin operații punctuale (întinderea contrastului, corecția gamma, egalizarea histogramei, egalizarea adaptivă CLAHE) și alegerea operației potrivite pentru o imagine industrială dată. Lucrarea corespunde capitolului 4 al cursului.</p>
<h2>3.2. Noțiuni teoretice</h2>
<p>Histograma h(r) arată de câte ori apare fiecare nivel de gri r; normată cu numărul total de pixeli MN, ea este o estimare a probabilității p(r). O operație punctuală s = T(r) transformă fiecare pixel independent de vecinii lui. Întinderea liniară a contrastului între nivelurile r<sub>min</sub> și r<sub>max</sub> și corecția gamma sunt:</p>
${EC("p(r<sub>k</sub>) = h(r<sub>k</sub>) / (M·N)", "3.1")}
${EC("s = (r − r<sub>min</sub>) / (r<sub>max</sub> − r<sub>min</sub>) · 255", "3.2")}
${EC("s = 255 · (r / 255)<sup>γ</sup>", "3.3")}
<p>Egalizarea histogramei folosește ca transformare funcția de repartiție cumulată, astfel încât nivelurile de ieșire să fie cât mai uniform folosite (L = 256 de niveluri):</p>
${EC("s<sub>k</sub> = (L − 1) · Σ<sub>j=0..k</sub> p(r<sub>j</sub>)", "3.4")}
<p>Egalizarea globală amplifică și neuniformitatea iluminării și zgomotul. CLAHE (Contrast Limited Adaptive Histogram Equalization) egalizează separat blocuri mici ale imaginii și limitează amplificarea contrastului (histograma fiecărui bloc este tăiată la clip × media ei, iar surplusul se redistribuie), dând rezultate mai naturale; trecerile dintre blocuri se netezesc prin interpolare biliniară.</p>
<p>În lucrare, separarea piesă / fundal se măsoară cu raportul c = (m<sub>piesă</sub> − m<sub>fundal</sub>) / σ<sub>fundal</sub>: o operație punctuală liniară îl lasă neschimbat, iar una neliniară îl poate mări sau micșora.</p>
<h2>3.3. Aparatură și echipamente</h2>
<ul><li>Imaginile salvate în lucrarea 1 și imagini industriale de test cu contrast redus și iluminare neuniformă (în laboratorul virtual: imaginea proprie fiecărui student).</li><li>PC cu Python, OpenCV, NumPy, Matplotlib.</li></ul>
<h2>3.4. Modul de lucru</h2>
<ol><li>Se afișează histograma imaginii cu contrast redus și se citesc nivelurile minim, maxim și media (Tabelul 3.1).</li>
<li>Se aplică întinderea contrastului, corecția gamma cu γ = 0,5 și 2,0, egalizarea și CLAHE; se afișează imaginile și histogramele.</li>
<li>Pentru tabloul de 4 × 4 pixeli dat se calculează manual egalizarea (L = 8) și se verifică în Python (Tabelul 3.2).</li>
<li>Se compară contrastul dintre piesă și fundal pentru fiecare metodă.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np
g = cv2.imread("piese_contrast_redus.png", 0)
h = cv2.calcHist([g], [0], None, [256], [0, 256])
s = np.clip((g.astype(float) - 60) * 255 / (180 - 60), 0, 255).astype(np.uint8)
gam = (255 * (g / 255.0) ** 0.5).astype(np.uint8)
eq = cv2.equalizeHist(g)
cl = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(g)
m = g &gt; cv2.threshold(g, 0, 255, cv2.THRESH_OTSU)[0]                     # masca pieselor (aprox.)
c = lambda x: (x[m].mean() - x[~m].mean()) / x[~m].std()                 # contrast piesă / fundal
print([round(c(x), 2) for x in (g, s, gam, eq, cl)])
# egalizarea manuală (L = 8)
a = np.array([[0, 1, 2, 4], [5, 2, 0, 2], [0, 4, 4, 0], [5, 1, 2, 4]])
p = np.bincount(a.ravel(), minlength=8) / a.size; print(np.round(7 * np.cumsum(p)))</pre>
<h2>3.7. Interpretarea rezultatelor</h2>
<ul><li>Ce operație dă cea mai bună separare între piese și fundal? Justificați cu histograma.</li>
<li>De ce egalizarea globală accentuează neuniformitatea iluminării?</li>
<li>Când este preferabilă corecția iluminării (fundalul) înaintea operațiilor punctuale?</li></ul>
<h2>3.8. Relevanță practică</h2>
<p>Operațiile punctuale se folosesc la pregătirea imaginilor pentru afișare și pentru segmentare: citirea marcajelor gravate cu contrast slab, inspecția sudurilor și a pieselor turnate, imagini radiografice și termografice. În sistemele de producție ele se înlocuiesc adesea cu o iluminare mai bună, care rezolvă problema la sursă.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Imaginea are nivelurile între r<sub>min</sub> = 60 și r<sub>max</sub> = 180. Un pixel cu r = 120 devine după întinderea contrastului:</p>
${EC("s = (120 − 60) / (180 − 60) · 255 = 127,5 ≈ 128", "3.5")}
<p>Cu corecția gamma γ = 0,5 (care luminează zonele întunecate), un pixel cu r = 64 devine:</p>
${EC("s = 255 · (64 / 255)<sup>0,5</sup> = 127,7 ≈ 128", "3.6")}
<p>Egalizare pe o imagine cu 4 niveluri (L = 4) și probabilitățile p = 0,50; 0,25; 0,15; 0,10: sumele cumulate sunt 0,50; 0,75; 0,90; 1,00, deci nivelurile de ieșire sunt 3 · 0,50 = 1,5 ≈ 2; 3 · 0,75 = 2,25 ≈ 2; 2,7 ≈ 3; 3. Primele două niveluri se contopesc: egalizarea nu adaugă informație, doar redistribuie nivelurile existente.</p>
<div class="problema"><h3>Problema 1</h3><p>Ce valoare γ aduce nivelul 32 la 128?</p>
<details class="sol"><summary>Rezolvare</summary><p>128/255 = (32/255)<sup>γ</sup> → γ = ln(0,502)/ln(0,1255) = 0,33.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Imaginea are r<sub>min</sub> = 2 (câțiva pixeli negri defecți) și cea mai mare parte între 70 și 120. De ce întinderea cu min/max nu ajută și ce se face?</p>
<details class="sol"><summary>Rezolvare</summary><p>Câțiva pixeli extremi fixează r<sub>min</sub>; transformarea rămâne aproape identitatea. Se folosesc percentile (de ex. 1 % și 99 %) în loc de minim și maxim, sau se elimină întâi pixelii defecți cu filtrul median (lucrarea 4).</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Arătați că întinderea liniară nu schimbă raportul c = (m<sub>p</sub> − m<sub>f</sub>)/σ<sub>f</sub>.</p>
<details class="sol"><summary>Rezolvare</summary><p>Cu s = a·r + b: m<sub>p</sub>′ − m<sub>f</sub>′ = a(m<sub>p</sub> − m<sub>f</sub>) și σ<sub>f</sub>′ = |a|σ<sub>f</sub>, deci c′ = c (atât timp cât nu apare saturare la 0 sau 255).</p></details></div>`;
}
const INTREBARI = [
  ["Ce informații oferă histograma unei imagini?", "Distribuția nivelurilor de gri: domeniul folosit (contrastul), luminozitatea medie, modurile (fundal, piese), saturarea; nu spune nimic despre poziția pixelilor."],
  ["Cum se alege γ pentru a lumina zonele întunecate?", "γ &lt; 1: curba s = 255(r/255)<sup>γ</sup> ridică nivelurile mici și comprimă pe cele mari."],
  ["Ce este egalizarea histogramei și care este limita ei?", "Transformarea prin funcția de repartiție cumulată (3.4), care folosește uniform nivelurile; nu adaugă informație, contopește niveluri rare și amplifică zgomotul și neuniformitatea iluminării."],
  ["Prin ce diferă CLAHE de egalizarea globală?", "Egalizează separat blocuri mici, cu limitarea amplificării (clip) și interpolare între blocuri; se adaptează la iluminarea locală."],
  ["De ce operațiile punctuale nu pot elimina zgomotul?", "Fiecare pixel se transformă independent de vecini, după aceeași funcție: zgomotul și semnalul cu același nivel nu pot fi separate fără informația vecinătății."]
];
const TEST = [
  { q: "Întinderea r = 60 … 180 → 0 … 255 transformă r = 150 în:", o: ["191", "180", "150", "212"], c: 0, e: "(150 − 60)/120 · 255 = 191,25." },
  { q: "Corecția gamma cu γ = 2:", o: ["luminează umbrele", "întunecă tonurile medii", "egalizează histograma", "nu modifică imaginea"], c: 1, e: "(r/255)² &lt; r/255 pentru 0 &lt; r &lt; 255." },
  { q: "Egalizarea folosește ca funcție de transfer:", o: ["histograma", "funcția de repartiție cumulată", "o dreaptă", "logaritmul"], c: 1, e: "Relația (3.4)." },
  { q: "CLAHE limitează:", o: ["numărul de blocuri", "amplificarea contrastului în fiecare bloc", "nivelul maxim de gri", "timpul de calcul"], c: 1, e: "Histograma blocului se taie la clip × media ei." },
  { q: "O operație punctuală liniară s = a·r + b:", o: ["elimină zgomotul", "nu schimbă raportul semnal/zgomot", "dublează rezoluția", "egalizează histograma"], c: 1, e: "Semnalul și zgomotul se scalează la fel." },
  { q: "Fundalul ocupă 80 % din imagine. După egalizarea globală, nivelurile fundalului:", o: ["se comprimă", "se răspândesc pe cea mai mare parte a domeniului", "dispar", "rămân la fel"], c: 1, e: "Panta CDF este mare acolo unde histograma este mare." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 3, cod: "api-l3",
  titlu: "Histograma și operațiile punctuale: contrast, gamma, egalizare",
  scurt: "Histograma și operațiile punctuale",
  subtitlu: "Laborator virtual – histograma, întinderea contrastului, gamma, egalizare globală, CLAHE",
  parametri: M3.parametri,
  parametriDemo() { return M3.parametri(20261001); },
  tabele: [
    { id: "t1", titlu: "Tabelul 3.1. Efectul operațiilor punctuale", antetRand: "Metoda",
      randuri: RAND.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "rmin", t: "r<sub>min</sub>", intrare: true }, { k: "rmax", t: "r<sub>max</sub>", intrare: true }, { k: "med", t: "Media", intrare: true }, { k: "c", t: "Contrast piesă / fundal", intrare: true }, { k: "cr", t: "Față de originală", f: "c / c<sub>orig</sub>" }, { k: "obs", t: "Observații", intrare: true, text: true }] },
    { id: "t2", get titlu() { return "Tabelul 3.2. Egalizarea manuală a tabloului 4 × 4 (L = 8): " + (Cadru.P && Cadru.P.mic ? [0, 4, 8, 12].map(i => Cadru.P.mic.slice(i, i + 4).join(" ")).join(" | ") : ""); }, antetRand: "r<sub>k</sub>",
      randuri: [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ k: "k" + k, et: String(k) })),
      coloane: [{ k: "h", t: "h(r<sub>k</sub>)", intrare: true, manualEval: true }, { k: "p", t: "p(r<sub>k</sub>)", f: "h/16 (3.1)" }, { k: "cdf", t: "Σp", f: "Σ<sub>j≤k</sub> p(r<sub>j</sub>)" }, { k: "s", t: "s<sub>k</sub>", intrare: true, manualEval: true }] }
  ],
  calculeaza: calculeazaL3,
  inaltimeGrafic: 320,
  intrebari(D) {
    return [
      { id: "q1", u: "", text: "Nivelul r<sub>min</sub> al imaginii originale:", textSimplu: "r_min original" },
      { id: "q2", u: "", text: "Contrastul piesă / fundal al imaginii originale:", textSimplu: "Contrast original" },
      { id: "q3", u: "", text: "Contrastul piesă / fundal după CLAHE:", textSimplu: "Contrast după CLAHE" },
      { id: "q4", u: "", text: "Nivelul de ieșire s<sub>0</sub> la egalizarea manuală (Tabelul 3.2):", textSimplu: "s0 egalizare manuală" }
    ];
  },
  cerinte(D) {
    const l = [], a = RAND.filter(([k]) => D.t.t1[k].c === "").length, b = [0, 1, 2, 3, 4, 5, 6, 7].filter(k => D.t.t2["k" + k].s === "").length;
    if (a) l.push(`Tabelul 3.1: ${6 - a}/6 metode`); if (b) l.push(`Tabelul 3.2: ${8 - b}/8 niveluri`);
    return l;
  },
  exemplu(D) {
    const e = { orig: [49, 135, 81.3, 3.29], intind: [0, 255, 95.7, 3.29], g05: [112, 186, 143.1, 2.98], g20: [9, 71, 27.2, 4.13], eq: [0, 255, 129.8, 2.17], clahe: [46, 161, 87.6, 4.01] };
    Object.entries(e).forEach(([k, v]) => Object.assign(D.t.t1[k], { rmin: String(v[0]), rmax: String(v[1]), med: String(v[2]), c: String(v[3]) }));
    D.t.t1.intind.obs = "r = 49 … 135";
    [[4, 2], [2, 3], [4, 4], [0, 4], [4, 6], [2, 7], [0, 7], [0, 7]].forEach(([h, s], k) => Object.assign(D.t.t2["k" + k], { h: String(h), s: String(s) }));
  },
  referat: {
    scop: "Citirea histogramei unei imagini industriale cu contrast redus și iluminare neuniformă, compararea întinderii contrastului, corecției gamma, egalizării globale și CLAHE după separarea piesă / fundal și calculul manual al egalizării unui tablou mic.",
    relatii: "p(r<sub>k</sub>) = h(r<sub>k</sub>)/MN; &nbsp; s = (r − r<sub>min</sub>)/(r<sub>max</sub> − r<sub>min</sub>)·255; &nbsp; s = 255(r/255)<sup>γ</sup>; &nbsp; s<sub>k</sub> = (L − 1)Σp(r<sub>j</sub>); &nbsp; c = (m<sub>p</sub> − m<sub>f</sub>)/σ<sub>f</sub>.",
    varianta: () => `Imaginea voastră: contrast redus și iluminare neuniformă proprie; tabloul 4 × 4: ${Cadru.P.mic.join(" ")}.`,
    indicatii: "Explicați cu histogramele de ce întinderea nu schimbă separarea, de ce egalizarea globală o înrăutățește și CLAHE o îmbunătățește; comentați funcțiile de transfer din grafic și contopirea nivelurilor la egalizarea manuală…"
  },
  subsol: "Imaginea este sintetică (piese pe fundal întunecat, iluminare cu gradient, zgomot mic). Contrastul piesă / fundal se calculează cu masca exactă a pieselor; în Python se poate folosi masca Otsu.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="524" height="256" style="image-rendering:pixelated" aria-label="Imaginea (stânga), histograma și funcția de transfer (dreapta)"></canvas>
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
      <label class="bifa"><input type="checkbox" id="ck-led"> Iluminarea reglată fără a privi direct sursa LED</label>
      <h2>Operația punctuală</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="met" value="orig" checked> Originală</label>
      <label class="bifa"><input type="radio" name="met" value="intind"> Întinderea contrastului</label>
      <label class="bifa"><input type="radio" name="met" value="gamma"> Corecția gamma</label>
      <label class="bifa"><input type="radio" name="met" value="eq"> Egalizarea globală</label>
      <label class="bifa"><input type="radio" name="met" value="clahe"> CLAHE</label>
      <div id="ui-intind">
        <label class="camp">r<sub>min</sub> <span class="inline"><input type="range" id="in-rmin" min="0" max="254" value="0"><output id="o-rmin">0</output></span></label>
        <label class="camp">r<sub>max</sub> <span class="inline"><input type="range" id="in-rmax" min="1" max="255" value="255"><output id="o-rmax">255</output></span></label>
        <div class="rand-butoane"><button type="button" id="btn-auto" title="Extremele histogramei originale.">Auto (min/max)</button></div>
      </div>
      <label class="camp" id="lb-g">γ <span class="inline"><input type="range" id="in-g" min="0.2" max="3" step="0.05" value="1"><output id="o-g">1</output></span></label>
      <label class="camp" id="lb-clip" title="Limita histogramei fiecărui bloc, în multipli ai mediei.">clip CLAHE <span class="inline"><input type="range" id="in-clip" min="1" max="8" step="0.5" value="2"><output id="o-clip">2</output></span></label>
      <label class="bifa"><input type="checkbox" id="ck-contur"> Arată conturul pieselor (masca)</label>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
      <h2>Tabloul 4 × 4 (Tabelul 3.2)</h2>
      <p class="nota" id="mic" style="font:600 15px/1.5 ui-monospace,monospace;letter-spacing:.35em"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $$("input[name=met]").forEach(i => i.addEventListener("change", () => { sim.M.tip = i.value; if (i.value === "intind" && sim.M.rmin === 0 && sim.M.rmax === 255) auto(); if (i.value === "gamma" && sim.M.g === 1) sim.M.g = 0.5; sincron(); ruleaza(); }));
      ["rmin", "rmax"].forEach(k => $("#in-" + k).addEventListener("input", e => { sim.M[k] = +e.target.value; $("#o-" + k).textContent = e.target.value; ruleazaCurand(); }));
      $("#in-g").addEventListener("input", e => { sim.M.g = +e.target.value; $("#o-g").textContent = fmt(sim.M.g, 2); ruleazaCurand(); });
      $("#in-clip").addEventListener("input", e => { sim.M.clip = +e.target.value; $("#o-clip").textContent = fmt(sim.M.clip, 1); ruleazaCurand(); });
      $("#btn-auto").addEventListener("click", () => { auto(); sincron(); ruleaza(); });
      $("#ck-contur").addEventListener("change", e => { sim.contur = e.target.checked; deseneaza(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza(); C.stare(1, "Imagine 256 × 256 px, 8 biți", "inc");
    },
    aplicaEval() { sim.cache = {}; _curbe = null; if ($("#cv-scena")) { if (sim.M.tip === "intind") auto(); sincron(); ruleaza(); } },
    reset() { sim.cache = {}; },
    formule() { const M = sim.M; if (M.tip === "intind") return [["Întinderea (3.2) pentru r = 100", `s = (100 − ${M.rmin}) / (${M.rmax} − ${M.rmin}) · 255 = <b>${fmt(Math.max(0, Math.min(255, (100 - M.rmin) * 255 / (M.rmax - M.rmin))), 1)}</b>`]]; if (M.tip === "gamma") return [["Gamma (3.3) pentru r = 64", `s = 255 · (64/255)<sup>${fmt(M.g, 2)}</sup> = <b>${fmt(255 * Math.pow(64 / 255, M.g), 1)}</b>`]]; return []; }
  }
});
