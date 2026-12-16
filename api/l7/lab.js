/* API – Lucrarea 7. Segmentarea imaginilor: prag global, metoda Otsu, prag adaptiv; segmentarea pe regiuni și
   transformata watershed pentru obiecte în contact.
   Simulator: aceleași piese sub iluminare uniformă și neuniformă (fundalul crește de la stânga la dreapta) și o grămadă de
   șaibe în contact; histograma cu pragurile, evaluarea față de piesele reale, transformata distanță și watershed. */
"use strict";
const M7 = MODELE["api-l7"];
const W = M7.W, H = M7.H;
const METODE = [["man", "Prag manual"], ["otsu", "Metoda Otsu"], ["adapt", "Prag adaptiv (media locală)"], ["cor", "Corecția fundalului + Otsu"], ["ws", "Watershed (piese în contact)"]];
const sim = { scena: "neuniform", metoda: "otsu", T: 120, B: 151, C: -12, k: 61, frac: 0.6, vedere: "supr", cache: {}, rez: null };
const P = () => Cadru.P;

function scena(tip) { const c = P().seed + "|" + tip; if (!sim.cache[c]) sim.cache[c] = M7.scena(P(), tip); return sim.cache[c]; }
function ruleaza() {
  const S = scena(sim.scena), t0 = performance.now(), I = S.img, r = { scena: sim.scena, metoda: sim.metoda, S };
  let b;
  if (sim.metoda === "man") { r.T = sim.T; b = Uint8Array.from(I, v => v > sim.T ? 1 : 0); }
  else if (sim.metoda === "otsu") { r.T = VIZ.otsu(I); b = Uint8Array.from(I, v => v > r.T ? 1 : 0); }
  else if (sim.metoda === "adapt") { b = M7.adaptiv(I, sim.B, sim.C); }
  else if (sim.metoda === "cor") { const bg = M7.fundal(I, sim.k), c = I.map((v, i) => Math.max(0, v - bg[i])); r.T = VIZ.otsu(c); b = Uint8Array.from(c, v => v > r.T ? 1 : 0); r.fundal = bg; r.corectat = c; }
  else { r.T = VIZ.otsu(I); const b0 = Uint8Array.from(I, v => v > r.T ? 1 : 0); b = M7.umple(b0); const d = M7.distanta(b); r.ws = M7.watershed(b, d, sim.frac); r.d = d; r.b0 = b0; }
  r.b = b; r.ev = M7.evalueaza(r.b0 || b, S.adev, S.piese, r.ws ? r.ws.et : null); r.ms = performance.now() - t0;
  sim.rez = r; deseneaza(); histo(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 110); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return; let g;
  if (sim.vedere === "bin") g = laCanvas(cv, r.b, W, H, v => v ? [236, 240, 245] : [16, 22, 30]);
  else if (sim.vedere === "aux" && r.d) { let mx = 1; r.d.forEach(v => { if (v > mx) mx = v; }); g = laCanvas(cv, r.d, W, H, (v, i) => r.ws.markeri[i] ? [255, 80, 80] : cald(v / mx)); }
  else if (sim.vedere === "aux" && r.fundal) g = laCanvas(cv, r.fundal, W, H);
  else if (sim.vedere === "aux") g = laCanvas(cv, r.S.img, W, H);
  else {
    g = laCanvas(cv, r.S.img, W, H); const d = g.getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) {
      if (r.ws) { const l = r.ws.et[i]; if (r.ws.granita[i]) { d.data[4 * i] = 255; d.data[4 * i + 1] = 230; d.data[4 * i + 2] = 0; } else if (l) { const h = (l * 67) % 360, c = [Math.round(127 + 120 * Math.cos(h * 0.01745)), Math.round(127 + 120 * Math.cos((h - 120) * 0.01745)), Math.round(127 + 120 * Math.cos((h + 120) * 0.01745))]; for (let k = 0; k < 3; k++) d.data[4 * i + k] = (d.data[4 * i + k] + c[k]) / 2; } continue; }
      const o = r.b[i], a = r.S.adev[i];
      if (o && !a) { d.data[4 * i] = 255; d.data[4 * i + 1] = 70; d.data[4 * i + 2] = 70; }            // fundal clasificat obiect
      else if (!o && a) { d.data[4 * i] = 60; d.data[4 * i + 1] = 140; d.data[4 * i + 2] = 255; }      // gol în piesă
      else if (o) { d.data[4 * i + 1] = Math.min(255, d.data[4 * i + 1] + 50); }
    }
    g.putImageData(d, 0, 0);
  }
  const p = sim.metoda === "adapt" ? `B = ${sim.B}, C = ${sim.C}` : sim.metoda === "ws" ? `T = ${r.T}, markeri > ${fmt(sim.frac, 2)}·d_max` : sim.metoda === "cor" ? `fundal: deschidere ${sim.k} × ${sim.k}, T = ${r.T}` : `T = ${r.T}`;
  text(g, `${METODE.find(m => m[0] === sim.metoda)[1]} (${p}) · ${r.ev.gasite} obiecte, ${r.ev.corecte} corecte · ${fmt(r.ms, 0)} ms`, 8, H - 8);
  if (sim.vedere === "supr" && !r.ws) text(g, "roșu: fundal ca obiect · albastru: goluri în piese", 8, 18, "#fff");
}
function histo() {
  const cv = $("#cv-hist"), r = sim.rez, h = M7.histograma(r.metoda === "cor" ? r.corectat : r.S.img), mx = Math.max(...h.slice(2, 254)) || 1, Wc = 512, Hc = 140;
  cv.width = Wc; cv.height = Hc; const g = cv.getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, Wc, Hc);
  g.fillStyle = "#5ad1ff"; for (let i = 0; i < 256; i++) { const v = Math.min(1, h[i] / mx); g.fillRect(i * 2, Hc - 16 - v * (Hc - 24), 2, v * (Hc - 24)); }
  if (r.T != null) { g.strokeStyle = "#ffd23f"; g.lineWidth = 2; g.beginPath(); g.moveTo(r.T * 2 + 1, 4); g.lineTo(r.T * 2 + 1, Hc - 16); g.stroke(); text(g, `T = ${r.T}`, r.T * 2 + 6, 18, "#ffd23f"); }
  g.fillStyle = "#9aa6b2"; g.font = "11px system-ui"; [0, 64, 128, 192, 255].forEach(v => g.fillText(String(v), v * 2 - (v > 200 ? 18 : 0), Hc - 3));
  $("#hist-titlu").textContent = r.metoda === "cor" ? "Histograma imaginii corectate (imaginea − fundalul estimat)" : "Histograma imaginii";
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "Obiecte găsite / corecte", `${r.ev.gasite} / ${r.ev.corecte}`, `din ${r.S.piese.length} piese`); A(2, "Fundal ca obiect", fmt(r.ev.fp, 2), "% din fundal"); A(3, "Goluri în piese", fmt(r.ev.fn, 2), "% din piese");
  A(4, r.T != null ? "Pragul" : "Pragul local", r.T != null ? r.T : `media ${sim.B}×${sim.B} − (${sim.C})`, r.ws ? `${r.ws.n} markeri` : (sim.metoda === "otsu" || sim.metoda === "cor" ? "calculat (Otsu)" : ""));
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const t = { man: "Alegeți T din valea histogramei; observați partea dreaptă a fundalului.", otsu: sim.scena === "uniform" ? "Referința: Otsu pe iluminare uniformă – înregistrați." : "Otsu pe iluminare neuniformă – înregistrați și explicați cu histograma.", adapt: "Înregistrați pentru B = 31 și B = 151 (C = −12); comparați golurile.", cor: "Fundalul estimat prin deschidere; vederea auxiliară îl arată.", ws: "Separați piesele în contact; încercați mai multe praguri ale markerilor." }[sim.metoda];
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  const ar = (id, v) => { $(id).style.display = v ? "" : "none"; };
  ar("#lb-T", sim.metoda === "man"); ar("#lb-B", sim.metoda === "adapt"); ar("#lb-C", sim.metoda === "adapt"); ar("#lb-k", sim.metoda === "cor"); ar("#lb-frac", sim.metoda === "ws");
  $("#in-metoda").value = sim.metoda; $$("input[name=scena]").forEach(i => { i.checked = i.value === sim.scena; });
  $("#opt-aux").textContent = sim.metoda === "ws" ? "transformata distanță și markerii" : sim.metoda === "cor" ? "fundalul estimat" : "imaginea originală";
  Cadru.stare(2, { uniform: "Iluminare uniformă", neuniform: "Iluminare neuniformă", contact: "Piese în contact" }[sim.scena], "");
}

function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez;
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  let rand = null, par = "";
  if (r.metoda === "ws") { if (r.scena !== "contact") { msg.textContent = "Watershed se aplică pe scena „Piese în contact”."; return; } rand = "ws"; par = `markeri > ${sim.frac}·dmax`; }
  else if (r.scena === "contact") { msg.textContent = "Pe scena „Piese în contact” folosiți watershed."; return; }
  else if (r.metoda === "otsu") { rand = r.scena === "uniform" ? "otsuU" : "otsu"; par = `T = ${r.T}`; }
  else if (r.scena !== "neuniform") { msg.textContent = "Comparația metodelor se face pe scena cu iluminare neuniformă."; return; }
  else if (r.metoda === "man") { rand = "man"; par = `T = ${r.T}`; }
  else if (r.metoda === "adapt") { if (sim.B !== 31 && sim.B !== 151) { msg.textContent = "Tabelul 7.1: prag adaptiv cu B = 31 și B = 151."; return; } rand = "a" + sim.B; par = `B = ${sim.B}, C = ${sim.C}`; }
  else if (r.metoda === "cor") { rand = "cor"; par = `k = ${sim.k}, T = ${r.T}`; }
  const cel = [{ t: "t1", r: rand, c: "par", v: par }, { t: "t1", r: rand, c: "gas", v: String(r.ev.gasite) }, { t: "t1", r: rand, c: "cor", v: String(r.ev.corecte) }, { t: "t1", r: rand, c: "fp", v: r.ev.fp.toFixed(2) }, { t: "t1", r: rand, c: "fn", v: r.ev.fn.toFixed(2) }];
  if (r.T != null) cel.push({ t: "t1", r: rand, c: "T", v: String(r.T) });
  if (C.inregistreaza(ev, { log: { scena: r.scena, metoda: r.metoda, par, ev: r.ev }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
let _h = { seed: null };
function histNeuniform(Pp) { if (!Pp) return null; if (_h.seed !== Pp.seed) { const c = sim.cache[Pp.seed + "|neuniform"] || M7.scena(Pp, "neuniform"); _h = { seed: Pp.seed, h: M7.histograma(c.img), n: c.piese.length }; } return _h; }
const RANDURI = [["otsuU", "Otsu – iluminare uniformă"], ["man", "Prag manual"], ["otsu", "Otsu"], ["a31", "Adaptiv B = 31"], ["a151", "Adaptiv B = 151"], ["cor", "Corecția fundalului + Otsu"], ["ws", "Watershed (piese în contact)"]];
function calculeazaL7(D, Pp) {
  const v = (r, c) => num(((D.t.t1 || {})[r] || {})[c]), cel = { t1: {} }, rele = { t1: {} }, H0 = histNeuniform(Pp), n = Pp ? (Pp.piese || []).length : 6, nG = Pp ? (Pp.gramada || []).length : 6;
  RANDURI.forEach(([k]) => { const c = v(k, "cor"), tot = k === "ws" ? nG : n; cel.t1[k] = { pc: Number.isFinite(c) ? fmt(100 * c / tot, 0) : "" }; if (Number.isFinite(c) && c < tot) rele.t1[k] = { pc: true }; });
  const To = v("otsu", "T"), Tm = v("man", "T"), fo = v("otsu", "fp"), a31 = v("a31", "fn"), a151 = v("a151", "fn"), ws = v("ws", "cor");
  const rez = [
    ["Pragul Otsu: iluminare uniformă / neuniformă", `${Number.isFinite(v("otsuU", "T")) ? v("otsuU", "T") : "—"} / ${Number.isFinite(To) ? To : "—"}`],
    ["Fundal clasificat obiect cu Otsu (neuniform)", Number.isFinite(fo) ? `${fmt(fo, 1)} %` : "—"],
    ["Goluri în piese: adaptiv B = 31 / B = 151", `${Number.isFinite(a31) ? fmt(a31, 1) : "—"} / ${Number.isFinite(a151) ? fmt(a151, 1) : "—"} %`],
    ["Piese în contact separate cu watershed", Number.isFinite(ws) ? `${ws} din ${nG}` : "—"]
  ];
  const verdicte = [];
  if (Number.isFinite(fo)) verdicte.push(fo > 5 ? { tip: "atentie", text: `Otsu pe iluminarea neuniformă clasifică ${fmt(fo, 1)} % din fundal ca obiect: partea dreaptă a fundalului depășește pragul T = ${To}.` } : { tip: "ok", text: "Otsu a separat corect fundalul – iluminarea voastră este puțin neuniformă." });
  if (Number.isFinite(a31) && Number.isFinite(a151)) verdicte.push({ tip: a31 > a151 ? "ok" : "atentie", text: `Vecinătatea mică (B = 31 &lt; diametrul pieselor) golește interiorul pieselor (${fmt(a31, 1)} % goluri); B = 151 &gt; d<sub>max</sub> le păstrează întregi (${fmt(a151, 1)} %).` });
  if (Number.isFinite(v("cor", "cor"))) verdicte.push({ tip: v("cor", "cor") === n ? "ok" : "atentie", text: `Corecția fundalului urmată de Otsu: ${v("cor", "cor")} din ${n} piese corecte – rezolvă problema la sursa ei (fondul neuniform).` });
  if (Number.isFinite(ws)) verdicte.push({ tip: ws === nG ? "ok" : "atentie", text: ws === nG ? "Watershed a separat toate piesele în contact." : `Watershed a separat ${ws} din ${nG} piese: modificați pragul markerilor (prea mic – markerii se unesc; prea mare – piesele mici nu au marker).` });
  const serii = H0 ? [{ tip: "linie", pts: H0.h.map((y, x) => [x, y]), culoare: 0, gros: 1.5 }] : [];
  const ymax = H0 ? Math.max(...H0.h.slice(5, 250)) * 1.1 : 1;
  if (Number.isFinite(To)) serii.push({ tip: "linie", pts: [[To, 0], [To, ymax]], culoare: 1, punctat: true });
  if (Number.isFinite(Tm)) serii.push({ tip: "linie", pts: [[Tm, 0], [Tm, ymax]], culoare: 2, punctat: true });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Histograma imaginii cu iluminare neuniformă și pragurile",
    grafic: { xmin: 0, xmax: 255, xticks: [0, 50, 100, 150, 200, 255], ymin: 0, ymax, xlab: "nivelul de gri", ylab: "număr de pixeli", serii },
    legenda: [["histograma", "var(--serie-0)"], ["pragul Otsu", "var(--serie-1)"], ["pragul manual", "var(--serie-2)"]], principal: { eticheta: "T_otsu", valoare: Number.isFinite(To) ? To : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>7.1. Scopul lucrării</h2>
<p>Segmentarea imaginilor prin prag global, prin metoda Otsu și prin prag adaptiv, studiul influenței iluminării neuniforme și separarea obiectelor în contact cu transformata watershed. Lucrarea corespunde capitolelor 8–9 ale cursului.</p>
<h2>7.2. Noțiuni teoretice</h2>
<p>Binarizarea atribuie fiecărui pixel valoarea 1 (obiect) dacă nivelul lui depășește pragul T și 0 (fundal) în caz contrar. Metoda Otsu alege automat pragul care maximizează varianța dintre cele două clase, calculată din histogramă; ω<sub>0</sub>, ω<sub>1</sub> sunt ponderile claselor, iar μ<sub>0</sub>, μ<sub>1</sub> mediile lor:</p>
${EC("g(x, y) = 1 dacă f(x, y) &gt; T", "7.1")}
${EC("σ<sub>B</sub>²(T) = ω<sub>0</sub> · ω<sub>1</sub> · (μ<sub>1</sub> − μ<sub>0</sub>)²", "7.2")}
${EC("T<sub>opt</sub> = argmax σ<sub>B</sub>²(T)", "7.3")}
<p>Pragul global eșuează dacă iluminarea nu este uniformă: pe partea luminoasă fundalul depășește pragul. Pragul adaptiv calculează un prag local pentru fiecare pixel, din media (eventual ponderată gaussian) a unei vecinătăți de B × B pixeli, minus o constantă C:</p>
${EC("T(x, y) = media<sub>B×B</sub>(x, y) − C", "7.4")}
<p>Vecinătatea trebuie să fie mai mare decât obiectele, altfel acestea apar goale pe interior. O alternativă este corecția iluminării: fundalul se estimează printr-o deschidere morfologică cu un element mai mare decât piesele (sau un filtru de medie foarte mare) și se scade din imagine; pe imaginea corectată pragul global funcționează din nou. Pentru obiecte care se ating, segmentarea pe regiuni cu transformata watershed separă obiectele pornind de la maximele transformatei distanță (distanța fiecărui pixel de obiect până la fundal): markerii sunt zonele cu distanța peste o fracțiune din maxim, iar regiunile cresc din markeri până se întâlnesc pe liniile de separare.</p>
<h2>7.3. Aparatură și programe</h2>
<ul><li>Imagini ale pieselor cu iluminare uniformă și neuniformă, imagine cu piese în contact (granule, șaibe grămadă); în laboratorul virtual: aceleași șase piese sub ambele iluminări și o grămadă de șase șaibe.</li>
<li>PC cu Python, OpenCV, scikit-image.</li></ul>
<h2>7.4. Modul de lucru</h2>
<ol><li>Pe iluminarea uniformă aplicați Otsu (referința). Pe iluminarea neuniformă afișați histograma și alegeți manual un prag; binarizați.</li>
<li>Aplicați metoda Otsu și notați pragul calculat; comparați cu pragul manual (Tabelul 7.1).</li>
<li>Aplicați pragul adaptiv cu B = 31 și 151 pixeli (C = −12) și observați efectul asupra obiectelor mari.</li>
<li>Corectați iluminarea prin scăderea fundalului estimat (deschidere morfologică) și repetați Otsu.</li>
<li>Separați piesele în contact cu watershed și numărați-le.</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np
g = cv2.imread("piese_neuniform.png", 0); b = cv2.GaussianBlur(g, (5, 5), 0)
T, bo = cv2.threshold(b, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
ba = cv2.adaptiveThreshold(b, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 151, -12)
fond = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((61, 61), np.uint8))       # corecția fundalului
_, bc = cv2.threshold(cv2.subtract(b, fond), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
# watershed pentru piese în contact
g2 = cv2.imread("gramada.png"); _, m = cv2.threshold(cv2.cvtColor(g2, cv2.COLOR_BGR2GRAY), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
f = m.copy(); h, w = m.shape; cv2.floodFill(f, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 255); m = m | cv2.bitwise_not(f)   # umple găurile
d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
_, sigur = cv2.threshold(d, 0.6 * d.max(), 255, 0)
n, mark = cv2.connectedComponents(sigur.astype(np.uint8))
mark = mark + 1; mark[(m &gt; 0) &amp; (sigur == 0)] = 0
mark = cv2.watershed(g2, mark); print("piese:", len(np.unique(mark)) - 2)</pre>
<h2>7.7. Interpretarea rezultatelor</h2>
<ul><li>De ce pragul Otsu eșuează la iluminarea neuniformă? Explicați cu histograma.</li>
<li>Cum influențează dimensiunea vecinătății rezultatul pragului adaptiv?</li>
<li>Ce soluție ați alege în producție: prag adaptiv sau iluminare uniformă? De ce?</li></ul>
<h2>7.8. Relevanță practică</h2>
<p>Binarizarea este etapa centrală a inspecției și a numărării: prezența componentelor pe plăci electronice, verificarea nivelului de umplere, numărarea pieselor, citirea caracterelor. Pragul adaptiv este standard la citirea documentelor și a etichetelor în condiții variabile de iluminare; watershed separă boabele, granulele și piesele vrac.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Pentru imaginea din îndrumar, histograma are un mod larg al fundalului (niveluri 45…160, din cauza iluminării care crește de la stânga la dreapta) și un mod al pieselor (≈ 185…200). Metoda Otsu calculează T = 119. Rezultatul: jumătatea dreaptă a fundalului, mai luminoasă de 119, este clasificată greșit ca obiect.</p>
<p>Pragul adaptiv cu B = 151 și C = −12 compară fiecare pixel cu media locală plus 12 niveluri și separă corect toate piesele. Condiția de dimensionare este ca B să depășească diametrul celei mai mari piese (≈ 80 px pentru șaibe și 120 px pentru plăcuță).</p>
${EC("B &gt; d<sub>max</sub> = 120 px", "7.5")}
${EC("B = 151 px", "7.6")}
<div class="problema"><h3>Problema 1</h3><p>O histogramă are două clase: fundalul cu ω<sub>0</sub> = 0,8, μ<sub>0</sub> = 60 și piesele cu ω<sub>1</sub> = 0,2, μ<sub>1</sub> = 190. Calculați varianța între clase. Ce se întâmplă cu σ<sub>B</sub>² dacă piesele ocupă doar 2 % din imagine?</p>
<details class="sol"><summary>Rezolvare</summary><p>σ<sub>B</sub>² = 0,8·0,2·130² = 2704. Cu ω<sub>1</sub> = 0,02: 0,98·0,02·130² = 331 – maximul devine slab, iar pragul Otsu alunecă spre clasa majoritară (fundalul); Otsu funcționează bine când clasele au ponderi comparabile.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Un pixel de fundal are nivelul 150, iar media pe vecinătatea 151 × 151 este 140. Este obiect cu C = −12? Dar un pixel de piesă cu 185 lângă care media este 160?</p>
<details class="sol"><summary>Rezolvare</summary><p>T = 140 + 12 = 152 &gt; 150 → fundal (corect). T = 160 + 12 = 172 &lt; 185 → obiect (corect).</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Două șaibe de rază 40 px se suprapun cu 10 % din suma razelor. Care este distanța maximă (transformata distanță) pe linia de contact? Ce prag al markerilor le separă?</p>
<details class="sol"><summary>Rezolvare</summary><p>Centrele sunt la 72 px; pe linia centrelor, la mijloc, distanța până la fundal este ≈ √(40² − 36²) = 17,4 px (gâtul), față de 40 px în centre. Orice prag între 17,4/40 = 0,44 și ≈ 0,9 dă doi markeri distincți; 0,6 lasă o rezervă și pentru șaibele mai mici.</p></details></div>`;
}
const INTREBARI = [
  ["Cum funcționează metoda Otsu?", "Încearcă toate pragurile și îl alege pe cel care maximizează varianța dintre cele două clase (7.2), calculată direct din histogramă."],
  ["Când eșuează pragul global?", "Când histograma nu are două moduri bine separate: iluminare neuniformă, reflexii, piese cu luminozitate apropiată de fundal sau ponderi foarte diferite ale claselor."],
  ["Ce parametri are pragul adaptiv și cum se aleg?", "Dimensiunea vecinătății B (mai mare decât obiectele, ca ele să nu apară goale) și constanta C (diferența minimă față de media locală, peste nivelul zgomotului)."],
  ["Ce este transformata distanță?", "Imaginea în care fiecare pixel de obiect are distanța până la cel mai apropiat pixel de fundal; maximele ei sunt centrele obiectelor (axa mediană)."],
  ["Când este necesară segmentarea watershed?", "Când obiectele se ating sau se suprapun și binarizarea le unește într-o singură componentă: watershed le separă pe liniile de „gât”."]
];
const TEST = [
  { q: "Metoda Otsu maximizează:", o: ["varianța în interiorul claselor", "varianța dintre clase", "entropia imaginii", "contrastul local"], c: 1, e: "Echivalent: minimizează varianța în interiorul claselor (7.2), (7.3)." },
  { q: "La iluminarea care crește de la stânga la dreapta, pragul Otsu:", o: ["separă perfect piesele", "clasifică fundalul din dreapta ca obiect", "nu găsește nicio piesă", "dă prag 0"], c: 1, e: "Fundalul luminos din dreapta depășește pragul global." },
  { q: "Pragul adaptiv cu B mai mic decât piesele produce:", o: ["piese goale pe interior", "fundal alb", "piese unite", "nicio diferență"], c: 0, e: "În interiorul unei piese mari media locală este chiar nivelul piesei, deci pixelii nu depășesc pragul." },
  { q: "Fundalul neuniform se poate estima prin:", o: ["egalizarea histogramei", "deschidere morfologică cu un element mai mare decât piesele", "detecția muchiilor", "transformata Fourier inversă"], c: 1, e: "Deschiderea elimină piesele luminoase și lasă fondul care variază lent." },
  { q: "Markerii pentru watershed se obțin din:", o: ["muchiile Canny", "maximele transformatei distanță", "histograma", "pragul adaptiv"], c: 1, e: "Zonele cu distanța mare până la fundal sunt centrele pieselor." },
  { q: "C = −12 la pragul adaptiv înseamnă că un pixel este obiect dacă:", o: ["este cu 12 niveluri sub media locală", "depășește media locală cu peste 12 niveluri", "este egal cu media", "este sub 12"], c: 1, e: "T = media − C = media + 12." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 7, cod: "api-l7",
  titlu: "Segmentarea imaginilor: prag global, metoda Otsu, prag adaptiv; segmentarea pe regiuni și transformata watershed pentru obiecte în contact",
  scurt: "Segmentarea imaginilor",
  subtitlu: "Laborator virtual – iluminare uniformă și neuniformă, piese în contact",
  parametri: M7.parametri,
  parametriDemo() { return M7.parametri(20261001); },
  date: [],
  tabele: [
    { id: "t1", titlu: "Tabelul 7.1. Metode de binarizare", antetRand: "Metoda",
      randuri: RANDURI.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "par", t: "Parametri", intrare: true, text: true }, { k: "T", t: "Pragul T", intrare: true }, { k: "gas", t: "Obiecte găsite", intrare: true }, { k: "cor", t: "Obiecte corecte", intrare: true }, { k: "fp", t: "Fundal ca obiect [%]", intrare: true }, { k: "fn", t: "Goluri în piese [%]", intrare: true }, { k: "pc", t: "Piese corecte [%]", f: "corecte / piese reale" }] }
  ],
  calculeaza: calculeazaL7,
  inaltimeGrafic: 300,
  intrebari() {
    return [
      { id: "q1", u: "", text: "Pragul Otsu calculat pe imaginea voastră cu iluminare neuniformă:", textSimplu: "Pragul Otsu (iluminare neuniformă)" },
      { id: "q2", u: "%", text: "Procentul din fundal clasificat ca obiect de pragul Otsu (iluminare neuniformă):", textSimplu: "Fundal clasificat obiect cu Otsu [%]" },
      { id: "q3", u: "%", text: "Procentul de goluri în piese la pragul adaptiv cu B = 31:", textSimplu: "Goluri la B = 31 [%]" },
      { id: "q4", u: "", text: "Numărul de piese în contact separate corect de watershed:", textSimplu: "Piese separate cu watershed" }
    ];
  },
  cerinte(D) { const l = RANDURI.filter(([k]) => D.t.t1[k].gas === ""); return l.length ? [`Tabelul 7.1: ${RANDURI.length - l.length}/${RANDURI.length} metode (lipsește „${l[0][1]}”)`] : []; },
  exemplu(D) {
    const ex = { otsuU: ["T = 123", 123, 6, 6, 0.00, 0.39], man: ["T = 150", 150, 6, 6, 0.02, 4.10], otsu: ["T = 119", 119, 5, 4, 39.22, 0.05], a31: ["B = 31, C = -12", "", 6, 5, 0.00, 13.38], a151: ["B = 151, C = -12", "", 6, 6, 0.26, 0.58], cor: ["k = 61, T = 49", 49, 6, 6, 0.01, 1.79], ws: ["markeri > 0.6·dmax", 123, 6, 6, 0.00, 0.30] };
    Object.entries(ex).forEach(([k, e]) => Object.assign(D.t.t1[k], { par: e[0], T: String(e[1]), gas: String(e[2]), cor: String(e[3]), fp: String(e[4]), fn: String(e[5]) }));
  },
  referat: {
    scop: "Compararea binarizării prin prag manual, metoda Otsu, prag adaptiv și corecția fundalului pe o imagine cu iluminare neuniformă, cu evaluarea față de piesele reale, și separarea pieselor în contact cu transformata distanță și watershed.",
    relatii: "g(x, y) = 1 dacă f(x, y) &gt; T; &nbsp; σ<sub>B</sub>²(T) = ω<sub>0</sub>ω<sub>1</sub>(μ<sub>1</sub> − μ<sub>0</sub>)²; &nbsp; T<sub>opt</sub> = argmax σ<sub>B</sub>²; &nbsp; T(x, y) = media<sub>B×B</sub> − C; &nbsp; B &gt; d<sub>max</sub>.",
    varianta: () => "Scena voastră: șase piese (plăcuță, două șaibe mari, două șaibe mici, piuliță) sub iluminare uniformă și neuniformă, cu gradientul propriu al fundalului, și o grămadă de șase șaibe în contact.",
    indicatii: "Explicați eșecul pragului global cu histograma, dimensionarea vecinătății B, efectul corecției fundalului, alegerea pragului markerilor pentru watershed și soluția pe care ați alege-o în producție…"
  },
  subsol: "Imaginile sunt sintetice (iluminare neuniformă, zgomot); Otsu, pragul adaptiv (media locală pe imaginea integrală), deschiderea morfologică, transformata distanță (chamfer 3-4) și watershed cu markeri rulează în browser. Evaluarea folosește masca reală a pieselor.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="512" height="384" aria-label="Imaginea și rezultatul segmentării"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
      <p class="nota" id="hist-titlu"></p>
      <canvas id="cv-hist" class="viz-canvas" width="512" height="140" aria-label="Histograma și pragul"></canvas>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Cablurile camerei și ale iluminării verificate</label>
      <label class="bifa"><input type="checkbox" id="ck-led"> Iluminarea reglată fără a privi direct sursa LED</label>
      <h2>Scena și metoda</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="scena" value="uniform"> Iluminare uniformă</label>
      <label class="bifa"><input type="radio" name="scena" value="neuniform" checked> Iluminare neuniformă</label>
      <label class="bifa"><input type="radio" name="scena" value="contact"> Piese în contact</label>
      <label class="camp">Metoda <select id="in-metoda">${METODE.map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label>
      <label class="camp" id="lb-T">Pragul T <span class="inline"><input type="range" id="in-T" min="0" max="255" value="120"><output id="o-T">120</output></span></label>
      <label class="camp" id="lb-B" title="Latura vecinătății pentru media locală; trebuie să depășească piesele.">Vecinătatea B [px] <span class="inline"><input type="range" id="in-B" min="11" max="251" step="2" value="151"><output id="o-B">151</output></span></label>
      <label class="camp" id="lb-C" title="Pixelul este obiect dacă depășește media locală − C.">Constanta C <span class="inline"><input type="range" id="in-C" min="-40" max="20" value="-12"><output id="o-C">-12</output></span></label>
      <label class="camp" id="lb-k" title="Latura pătratului pentru deschiderea care estimează fundalul.">Elementul pentru fundal [px] <span class="inline"><input type="range" id="in-k" min="21" max="141" step="2" value="61"><output id="o-k">61</output></span></label>
      <label class="camp" id="lb-frac" title="Markerii: pixelii cu distanța peste această fracțiune din maxim.">Pragul markerilor (· d<sub>max</sub>) <span class="inline"><input type="range" id="in-frac" min="0.2" max="0.95" step="0.05" value="0.6"><output id="o-frac">0,6</output></span></label>
      <label class="camp">Vederea <select id="in-vedere"><option value="supr">rezultatul peste imagine</option><option value="bin">imaginea binară</option><option value="aux" id="opt-aux">auxiliară</option></select></label>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $$("input[name=scena]").forEach(i => i.addEventListener("change", () => { sim.scena = i.value; if (sim.scena === "contact") sim.metoda = "ws"; else if (sim.metoda === "ws") sim.metoda = "otsu"; sincron(); ruleaza(); }));
      $("#in-metoda").addEventListener("change", e => { sim.metoda = e.target.value; if (sim.metoda === "ws") sim.scena = "contact"; else if (sim.scena === "contact") sim.scena = "neuniform"; sincron(); ruleaza(); });
      [["T", "T"], ["B", "B"], ["C", "C"], ["k", "k"], ["frac", "frac"]].forEach(([i, k]) => $("#in-" + i).addEventListener("input", e => { sim[k] = +e.target.value; $("#o-" + i).textContent = e.target.value.replace(".", ","); ruleazaCurand(); }));
      $("#in-vedere").addEventListener("change", e => { sim.vedere = e.target.value; deseneaza(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza(); C.stare(1, "Imagine 512 × 384 px", "inc");
    },
    aplicaEval() { sim.cache = {}; _h = { seed: null }; if ($("#cv-scena")) ruleaza(); },
    reset() { sim.cache = {}; },
    formule() {
      const r = sim.rez; if (!r) return [];
      if (sim.metoda === "adapt") return [["Pragul adaptiv (7.4)", `T(x, y) = media<sub>${sim.B}×${sim.B}</sub> − (${sim.C}); condiția B &gt; d<sub>max</sub> ≈ 152 px (plăcuța pe diagonală)`]];
      if (r.ws) return [["Watershed", `${r.ws.n} markeri (d &gt; ${fmt(sim.frac, 2)}·${fmt(r.ws.mx, 1)} px) → ${r.ev.gasite} regiuni`]];
      return [["Pragul (7.1)–(7.3)", `T = <b>${r.T}</b>; fundal ca obiect ${fmt(r.ev.fp, 2)} %, goluri ${fmt(r.ev.fn, 2)} %`]];
    }
  }
});
