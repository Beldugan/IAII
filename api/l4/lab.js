/* API – Lucrarea 4. Filtrarea în domeniul spațial: convoluția, filtre liniare și neliniare.
   Simulator: imaginea pieselor 256 × 256 cu zgomot gaussian sau impulsiv propriu, filtrele de medie, Gauss, median,
   bilateral și de accentuare; stânga – intrarea, dreapta – ieșirea; măsurătorile se fac pe zona și linia albastră. */
"use strict";
const M4 = MODELE["api-l4"];
const N = M4.N;
const sim = { zg: "gauss", F: { tip: "none", k: 3, sg: 1.2, sc: 50 }, cache: {}, rez: null, lupa: false };
const P = () => Cadru.P;
const RAND = [["orig", "Fără filtru"], ["m3", "Medie 3 × 3"], ["m5", "Medie 5 × 5"], ["g12", "Gauss 5 × 5, σ = 1,2"], ["md5", "Median 5 × 5"], ["bil", "Bilateral (d = 9, σ<sub>c</sub> = 50, σ<sub>s</sub> = 7)"]];

function imagini() {
  const c = P().seed + "|" + sim.zg;
  if (!sim.cache[c]) { if (!sim.cache.cur || sim.cache.curSeed !== P().seed) { sim.cache.cur = M4.curata(P()); sim.cache.curSeed = P().seed; } sim.cache[c] = M4.zgomot(sim.cache.cur, P(), sim.zg); }
  return { c: sim.cache.cur, z: sim.cache[c] };
}
function randCurent() {
  const F = sim.F;
  if (F.tip === "none") return "orig";
  if (F.tip === "medie" && (F.k === 3 || F.k === 5)) return "m" + F.k;
  if (F.tip === "gauss" && F.k === 5 && Math.abs(F.sg - 1.2) < 0.01) return "g12";
  if (F.tip === "median" && F.k === 5) return "md5";
  if (F.tip === "bilateral" && F.sc === 50) return "bil";
  if (F.tip === "acc") return "acc";
  return null;
}
function ruleaza() {
  const I = imagini(), t0 = performance.now(), o = M4.filtreaza(I.z, sim.F), ms = performance.now() - t0;
  sim.rez = { I, o, ms, sig: M4.sigmaZona(o), sig0: M4.sigmaZona(I.z), lat: M4.latimeMuchie(o), imp: M4.impulsivi(o, I.c), imp0: M4.impulsivi(I.z, I.c), fac: M4.factor(sim.F) };
  deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 120); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return;
  cv.width = 2 * N + 12; cv.height = N; const g = cv.getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, cv.width, N);
  const gri = v => { const q = Math.max(0, Math.min(255, Math.round(v))); return [q, q, q]; };
  [[r.I.z, 0], [r.o, N + 12]].forEach(([im, x0]) => {
    const t = document.createElement("canvas"); laCanvas(t, im, N, N, gri);
    if (sim.lupa) { g.imageSmoothingEnabled = false; g.drawImage(t, 96, 120, 64, 64, x0, 0, N, N); }
    else { g.drawImage(t, x0, 0); g.strokeStyle = "rgba(90,209,255,.85)"; g.lineWidth = 1; g.strokeRect(x0 + M4.ROI[0], M4.ROI[1], M4.ROI[2], M4.ROI[3]); g.beginPath(); g.moveTo(x0 + 128, 140); g.lineTo(x0 + 128, 175); g.stroke(); }
  });
  g.font = "600 11px system-ui"; g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 3;
  [["intrarea" + (sim.lupa ? " (lupă 4×)" : ""), 6], ["ieșirea filtrului" + (sim.lupa ? " (lupă 4×)" : ""), N + 18]].forEach(([s, x]) => { g.strokeText(s, x, 14); g.fillText(s, x, 14); });
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "σ fundal (zona albastră)", fmt(r.sig, 2), `intrare ${fmt(r.sig0, 2)}` + (Number.isFinite(r.fac) ? ` · teoretic ${fmt(r.sig0 * r.fac, 2)}` : ""));
  A(2, "Pixeli impulsivi", r.imp, `|g − f| > 60 · intrare ${r.imp0}`);
  A(3, "Lățimea muchiei 10–90 %", fmt(r.lat, 2), "px (linia albastră)");
  A(4, "Timpul de calcul", fmt(r.ms, r.ms < 10 ? 1 : 0), "ms (în browser)");
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const rd = randCurent(), t = rd === "acc" ? "Accentuarea: înregistrați cu zgomot gaussian (Tabelul 4.3)." : !rd ? "Pentru Tabelul 4.1 folosiți exact filtrele din tabel (k = 3/5, σ = 1,2, σ<sub>c</sub> = 50)." : sim.zg === "fara" ? "Tabelele folosesc imaginea cu zgomot gaussian și cea cu zgomot impulsiv." : sim.zg === "gauss" ? "Zgomot gaussian: se înregistrează σ, lățimea muchiei și timpul." : "Zgomot impulsiv: se înregistrează pixelii rămași.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = t + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  const F = sim.F, ar = (id, v) => { $(id).style.display = v ? "" : "none"; };
  ar("#lb-k", F.tip === "medie" || F.tip === "gauss" || F.tip === "median"); ar("#lb-sg", F.tip === "gauss"); ar("#lb-sc", F.tip === "bilateral");
  $("#in-filtru").value = F.tip; $("#in-k").value = String(F.k);
  Cadru.stare(2, { gauss: `Zgomot gaussian σ = ${P().sigma}`, impuls: `Zgomot impulsiv ${P().p} %`, fara: "Fără zgomot" }[sim.zg], "");
}
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, rd = randCurent(), cel = [];
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (sim.zg === "fara") { msg.innerHTML = "Alegeți zgomotul gaussian sau impulsiv."; return; }
  if (!rd) { msg.innerHTML = "Filtrul nu este unul din tabel (medie 3/5, Gauss 5 × 5 σ = 1,2, median 5, bilateral σ<sub>c</sub> = 50, accentuare)."; return; }
  if (rd === "acc") { if (sim.zg !== "gauss") { msg.textContent = "Accentuarea se înregistrează pe imaginea cu zgomot gaussian."; return; } cel.push({ t: "t3", r: "a", c: "s0", v: r.sig0.toFixed(2) }, { t: "t3", r: "a", c: "s1", v: r.sig.toFixed(2) }); }
  else if (sim.zg === "gauss") { cel.push({ t: "t1", r: rd, c: "s", v: r.sig.toFixed(2) }, { t: "t1", r: rd, c: "lat", v: r.lat.toFixed(2) }, { t: "t1", r: rd, c: "ms", v: r.ms.toFixed(1) }); if (rd === "orig") cel.push({ t: "t3", r: "a", c: "s0", v: r.sig.toFixed(2) }); }
  else cel.push({ t: "t1", r: rd, c: "imp", v: String(r.imp) });
  if (C.inregistreaza(ev, { log: { zg: sim.zg, F: Object.assign({}, sim.F) }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL4(D, Pp) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t3: {} }, rele = { t2: {} };
  const s0 = v("t1", "orig", "s"), fact = { m3: 1 / 3, m5: 1 / 5, g12: M4.factor({ tip: "gauss", k: 5, sg: 1.2 }) };
  RAND.forEach(([k]) => { cel.t1[k] = { teor: fact[k] && Number.isFinite(s0) ? fmt(s0 * fact[k], 2) : k === "orig" ? "" : "—" }; });
  const VV = M4.vecinatate(Pp || Cadru.P), me = v("t2", "v", "medie"), md = v("t2", "v", "mediana");
  cel.t2.v = { atip: Number.isFinite(md) ? fmt(Math.max(...VV.v.map(q => Math.abs(q - md))), 0) : "" };
  if (Number.isFinite(me) && Math.abs(me - VV.medie) > 0.6) rele.t2.v = Object.assign(rele.t2.v || {}, { medie: true });
  if (Number.isFinite(md) && md !== VV.mediana) rele.t2.v = Object.assign(rele.t2.v || {}, { mediana: true });
  const a0 = v("t3", "a", "s0"), a1 = v("t3", "a", "s1"); cel.t3.a = { fm: Number.isFinite(a0) && Number.isFinite(a1) && a0 > 0 ? fmt(a1 / a0, 2) : "", ft: fmt(M4.factor({ tip: "acc" }), 2) };
  const pts = RAND.map(([k, et], i) => ({ i, et, p: [v("t1", k, "s"), v("t1", k, "lat")] })).filter(q => q.p.every(Number.isFinite));
  const best = (c, lower) => { const l = RAND.map(([k, et]) => [et, v("t1", k, c)]).filter(q => Number.isFinite(q[1]) && q[0] !== "Fără filtru"); return l.length ? l.reduce((a, b) => (lower ? b[1] < a[1] : b[1] > a[1]) ? b : a) : null; };
  const bi = best("imp", true), bs = best("s", true), bl = best("lat", true);
  const rez = [["σ fundal fără filtru", Number.isFinite(s0) ? fmt(s0, 2) : "—"], ["Cel mai mic σ fundal", bs ? `${fmt(bs[1], 2)} – ${bs[0]}` : "—"], ["Cei mai puțini pixeli impulsivi rămași", bi ? `${bi[1]} – ${bi[0]}` : "—"], ["Cea mai îngustă muchie (după filtrare)", bl ? `${fmt(bl[1], 2)} px – ${bl[0]}` : "—"], ["Accentuarea: σ ieșire / σ intrare", cel.t3.a.fm ? `${cel.t3.a.fm} (teoretic ${cel.t3.a.ft})` : "—"]];
  const verdicte = [];
  const m3 = v("t1", "m3", "s"); if (Number.isFinite(m3) && Number.isFinite(s0)) verdicte.push({ tip: Math.abs(m3 - s0 / 3) < 0.25 * s0 / 3 ? "ok" : "atentie", text: `Media 3 × 3 reduce σ de la ${fmt(s0, 1)} la ${fmt(m3, 2)} (teoretic σ/√9 = ${fmt(s0 / 3, 2)}).` });
  const imd = v("t1", "md5", "imp"), im3 = v("t1", "m5", "imp"); if (Number.isFinite(imd) && Number.isFinite(im3)) verdicte.push({ tip: imd < im3 ? "ok" : "atentie", text: `Pentru zgomotul impulsiv, medianul 5 × 5 lasă ${imd} pixeli, media 5 × 5 – ${im3}: medianul elimină impulsurile, media le împrăștie.` });
  const lb = v("t1", "bil", "lat"), lm5 = v("t1", "m5", "lat"); if (Number.isFinite(lb) && Number.isFinite(lm5)) verdicte.push({ tip: "ok", text: `Muchia: ${fmt(lb, 2)} px după bilateral față de ${fmt(lm5, 2)} px după media 5 × 5 – bilateralul netezește fără a lăți contururile.` });
  if (rele.t2.v) verdicte.push({ tip: "atentie", text: "Recalculați media sau mediana vecinătății 3 × 3 din Tabelul 4.2." });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Compromisul zgomot – muchie: lățimea muchiei în funcție de σ fundal",
    grafic: { xmin: 0, xmax: Math.max(20, ...pts.map(q => q.p[0] * 1.1)), ymin: 0, ymax: Math.max(5, ...pts.map(q => q.p[1] * 1.2)), xlab: "σ fundal [niveluri]", ylab: "lățimea muchiei [px]", serii: pts.map(q => ({ tip: "pct", pts: [q.p], culoare: q.i, r: 5, eticheta: q.et.replace(/<[^>]+>/g, "") })) },
    legenda: RAND.map(([, et], i) => [et, `var(--serie-${i})`, "pct"]), principal: { eticheta: "s_m3", valoare: Number.isFinite(m3) ? m3 : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>4.1. Scopul lucrării</h2>
<p>Studiul convoluției discrete, al filtrelor de netezire liniare (medie, Gauss) și neliniare (median, bilateral), al efectului lor asupra zgomotului și a muchiilor și alegerea filtrului potrivit pentru tipul de zgomot. Lucrarea corespunde capitolului 5 al cursului.</p>
<h2>4.2. Noțiuni teoretice</h2>
<p>Filtrarea liniară înlocuiește fiecare pixel cu o combinație ponderată a vecinilor, cu ponderile date de nucleul (masca) w de dimensiune (2a + 1) × (2b + 1). Filtrul de medie are toate ponderile egale, iar filtrul Gauss are ponderile după o funcție gaussiană cu abaterea σ:</p>
${EC("g(x, y) = Σ<sub>s=−a..a</sub> Σ<sub>t=−b..b</sub> w(s, t) · f(x + s, y + t)", "4.1")}
${EC("w(s, t) = 1/(2·π·σ²) · e<sup>−(s² + t²)/(2·σ²)</sup>", "4.2")}
<p>Pentru zgomot gaussian necorelat cu abaterea σ, filtrul de medie pe n pixeli reduce abaterea de √n ori, dar estompează muchiile. În general, pentru un nucleu normat, σ<sub>ieș</sub> = σ · √(Σw²) – pentru Gauss 5 × 5 cu σ = 1,2 factorul este ≈ 0,25. Filtrul median (neliniar) înlocuiește pixelul cu mediana vecinilor; el elimină zgomotul impulsiv („sare și piper”, pixeli defecți) și păstrează muchiile. Filtrul bilateral ponderează vecinii și după diferența de nivel, deci netezește zonele uniforme fără a estompa contururile.</p>
${EC("σ<sub>ieș</sub> = σ / √n", "4.3")}
<p>Masca de accentuare [0 −1 0; −1 5 −1; 0 −1 0] adună la imagine laplacianul cu semn schimbat: muchiile devin mai abrupte, dar zgomotul crește de √(5² + 4·1²) = 5,39 ori.</p>
<h2>4.3. Aparatură și echipamente</h2>
<ul><li>Imagini de test cu zgomot gaussian și impulsiv (generate în Python sau achiziționate la expunere scurtă și amplificare mare); în laboratorul virtual: imaginea pieselor 256 × 256 cu zgomot gaussian și impulsiv propriu fiecărui student.</li><li>PC cu Python, OpenCV, NumPy.</li></ul>
<h2>4.4. Modul de lucru</h2>
<ol><li>Se adaugă imaginii zgomot gaussian (σ ≈ 15) și, separat, zgomot impulsiv (câteva procente din pixeli).</li>
<li>Se aplică filtrele de medie 3 × 3 și 5 × 5, Gauss, median și bilateral; se măsoară abaterea standard într-o zonă uniformă a fundalului (Tabelul 4.1).</li>
<li>Se măsoară lățimea tranziției unei muchii (10–90 %) după fiecare filtru.</li>
<li>Se calculează manual rezultatul filtrelor de medie și median pentru vecinătatea 3 × 3 dată (Tabelul 4.2).</li>
<li>Se aplică masca de accentuare și se observă amplificarea zgomotului (Tabelul 4.3).</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np, time
g = cv2.imread("piese.png", 0).astype(np.float32)
z = np.clip(g + np.random.normal(0, 15, g.shape), 0, 255).astype(np.uint8)   # zgomot gaussian
m5 = cv2.blur(z, (5, 5))
ga = cv2.GaussianBlur(z, (5, 5), 1.2)
me = cv2.medianBlur(z, 5)
t = time.perf_counter(); bi = cv2.bilateralFilter(z, 9, 50, 7); print((time.perf_counter() - t) * 1e3, "ms")
k = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]], np.float32)            # accentuare
sh = cv2.filter2D(z, -1, k)
print(z[100:140, 4:44].std(), m5[100:140, 4:44].std())                      # σ fundal</pre>
<h2>4.7. Interpretarea rezultatelor</h2>
<ul><li>Care filtru este potrivit pentru zgomotul gaussian și care pentru cel impulsiv?</li>
<li>Cum se modifică lățimea muchiei cu dimensiunea filtrului? Ce înseamnă aceasta pentru o măsurare dimensională?</li>
<li>De ce accentuarea amplifică zgomotul?</li></ul>
<h2>4.8. Relevanță practică</h2>
<p>Filtrarea este etapa de preprocesare din aproape orice aplicație: reducerea zgomotului înaintea binarizării și a detecției muchiilor, eliminarea pixelilor defecți ai senzorului, netezirea texturilor care ar da detecții false. Pentru măsurare se folosesc filtre mici, care păstrează poziția muchiilor.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Vecinătatea 3 × 3 a unui pixel defect (alb, 255) pe un fond uniform cu valoarea 10 este: opt pixeli de 10 și pixelul central de 255. Filtrul de medie dă:</p>
${EC("g = (8 · 10 + 255) / 9 = 37,2", "4.4")}
<p>Pixelul defect rămâne vizibil și „împrăștie” eroarea în vecini. Mediana celor nouă valori ordonate (10, 10, 10, 10, 10, 10, 10, 10, 255) este 10, deci filtrul median elimină complet defectul. Pentru zgomot gaussian cu σ = 15, media 3 × 3 (n = 9) dă σ = 15/3 = 5, iar media 5 × 5 (n = 25) dă σ = 3, cu prețul unei muchii mai late.</p>
<div class="problema"><h3>Problema 1</h3><p>Muchia ideală (treaptă) trece prin filtrul de medie 5 × 5. Pe câți pixeli se întinde tranziția? Dar după medianul 5 × 5?</p>
<details class="sol"><summary>Rezolvare</summary><p>Media pe 5 pixeli transformă treapta într-o rampă de 5 pixeli (lățimea 10–90 % ≈ 4 px); medianul păstrează treapta (o muchie dreaptă rămâne treaptă, deoarece majoritatea vecinilor sunt de aceeași parte).</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Ce abatere standard rămâne după Gauss 5 × 5 cu σ = 1,2 aplicat pe zgomot cu σ = 16?</p>
<details class="sol"><summary>Rezolvare</summary><p>√Σw² ≈ 0,25 → σ<sub>ieș</sub> ≈ 4. Gaussul atenuează zgomotul mai puțin decât media 5 × 5 (factor 0,20), dar lățește mai puțin muchia.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>De ce filtrul bilateral nu elimină zgomotul impulsiv?</p>
<details class="sol"><summary>Rezolvare</summary><p>Ponderea de nivel e<sup>−Δ²/(2σ<sub>c</sub>²)</sup> a vecinilor față de un pixel impulsiv (Δ ≈ 200) este practic zero: pixelul defect „se vede” doar pe el însuși și rămâne neschimbat. Pentru impulsuri se aplică întâi medianul.</p></details></div>`;
}
const INTREBARI = [
  ["Ce este convoluția unei imagini cu un nucleu?", "Fiecare pixel al ieșirii este suma vecinilor lui ponderați cu valorile nucleului (relația 4.1); nucleul se deplasează peste toată imaginea."],
  ["De ce filtrul median nu este un filtru liniar?", "Mediana unei sume nu este suma medianelor; ordonarea valorilor nu se poate scrie ca o combinație liniară fixă de pixeli."],
  ["Cum reduce media pe n pixeli zgomotul gaussian?", "Pentru zgomot necorelat abaterea scade de √n ori: σ<sub>ieș</sub> = σ/√n (4.3)."],
  ["Ce avantaj are filtrul bilateral?", "Ponderează vecinii și după diferența de nivel, deci netezește zonele uniforme fără a estompa muchiile."],
  ["Ce efect are dimensiunea nucleului asupra muchiilor?", "Cu cât nucleul este mai mare, cu atât tranziția se lățește mai mult; poziția muchiei devine mai incertă pentru măsurare."]
];
const TEST = [
  { q: "Media 5 × 5 reduce zgomotul gaussian necorelat de:", o: ["5 ori", "25 ori", "√5 ori", "2,5 ori"], c: 0, e: "√25 = 5." },
  { q: "Pentru pixeli defecți (alb/negru) se folosește filtrul:", o: ["de medie", "Gauss", "median", "de accentuare"], c: 2, e: "Medianul ignoră valorile extreme." },
  { q: "Suma ponderilor unui nucleu de netezire normat este:", o: ["0", "1", "9", "nucleul nu este normat"], c: 1, e: "Astfel nivelul mediu al imaginii rămâne același." },
  { q: "Masca [0 −1 0; −1 5 −1; 0 −1 0]:", o: ["netezește", "accentuează muchiile și zgomotul", "elimină impulsurile", "binarizează"], c: 1, e: "Este imaginea minus laplacianul." },
  { q: "Filtrul care netezește zonele uniforme fără a lăți muchiile este:", o: ["media", "Gauss", "bilateral", "accentuarea"], c: 2, e: "Ponderile depind și de diferența de nivel." },
  { q: "Media vecinătății (10 × 8, 255) este:", o: ["10", "37,2", "255", "132,5"], c: 1, e: "(80 + 255)/9 = 37,2." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 4, cod: "api-l4",
  titlu: "Filtrarea în domeniul spațial: convoluția, filtre liniare și neliniare",
  scurt: "Filtrarea în domeniul spațial",
  subtitlu: "Laborator virtual – zgomot gaussian și impulsiv, medie, Gauss, median, bilateral, accentuare",
  parametri: M4.parametri,
  parametriDemo() { return M4.parametri(20261001); },
  date: [{ k: "sg", et: "Zgomotul gaussian σ (imaginea voastră)", get v() { return Cadru.P ? Cadru.P.sigma : 15; }, fix: true }, { k: "pi", et: "Zgomotul impulsiv [% pixeli]", get v() { return Cadru.P ? Cadru.P.p : 4; }, fix: true }],
  tabele: [
    { id: "t1", titlu: "Tabelul 4.1. Compararea filtrelor", antetRand: "Filtrul",
      randuri: RAND.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "s", t: "σ fundal (zgomot gaussian)", intrare: true }, { k: "teor", t: "σ teoretic", f: "σ<sub>0</sub>·√Σw² (4.3)" }, { k: "imp", t: "Pixeli impulsivi rămași", intrare: true }, { k: "lat", t: "Lățimea muchiei [px]", intrare: true }, { k: "ms", t: "Timp [ms]", intrare: true }] },
    { id: "t2", titlu: "Tabelul 4.2. Calculul manual pe vecinătatea 3 × 3", antetRand: "Vecinătatea",
      randuri: [{ k: "v", get et() { return Cadru.P && Cadru.P.vecin ? [0, 3, 6].map(i => Cadru.P.vecin.slice(i, i + 3).join("  ")).join(" / ") : "—"; } }],
      coloane: [{ k: "medie", t: "Media (filtrul 3 × 3)", intrare: true, manualEval: true }, { k: "mediana", t: "Mediana", intrare: true, manualEval: true }, { k: "atip", t: "Abaterea maximă față de mediană", f: "max |f<sub>i</sub> − mediana|" }] },
    { id: "t3", titlu: "Tabelul 4.3. Accentuarea (zgomot gaussian)", antetRand: "",
      randuri: [{ k: "a", et: "Masca [0 −1 0; −1 5 −1; 0 −1 0]" }],
      coloane: [{ k: "s0", t: "σ fundal intrare", intrare: true }, { k: "s1", t: "σ fundal după accentuare", intrare: true }, { k: "fm", t: "Factor măsurat", f: "σ<sub>după</sub> / σ<sub>intrare</sub>" }, { k: "ft", t: "Factor teoretic", f: "√Σw² = √29" }] }
  ],
  calculeaza: calculeazaL4,
  inaltimeGrafic: 300,
  intrebari(D) {
    return [
      { id: "q1", u: "", text: "σ fundal după filtrul de medie 3 × 3:", textSimplu: "σ după media 3 × 3" },
      { id: "q2", u: "", text: "Pixelii impulsivi rămași după filtrul median 5 × 5:", textSimplu: "Pixeli impulsivi după median 5 × 5" },
      { id: "q3", u: "", text: "Media vecinătății 3 × 3 din Tabelul 4.2:", textSimplu: "Media vecinătății" },
      { id: "q4", u: "", text: "Mediana vecinătății 3 × 3 din Tabelul 4.2:", textSimplu: "Mediana vecinătății" }
    ];
  },
  cerinte(D) {
    const l = [], s = RAND.filter(([k]) => D.t.t1[k].s === "").length, i = RAND.filter(([k]) => D.t.t1[k].imp === "").length;
    if (s) l.push(`Tabelul 4.1, zgomot gaussian: ${6 - s}/6 filtre`); if (i) l.push(`Tabelul 4.1, zgomot impulsiv: ${6 - i}/6 filtre`);
    if (D.t.t2.v.medie === "" || D.t.t2.v.mediana === "") l.push("Tabelul 4.2: media și mediana calculate manual"); if (D.t.t3.a.s1 === "") l.push("Tabelul 4.3: accentuarea");
    return l;
  },
  exemplu(D) {
    const e = { orig: [15.2, 1607, 1.49, 0.3], m3: [5.06, 107, 2.70, 4], m5: [2.91, 126, 4.11, 6], g12: [3.75, 54, 3.28, 3], md5: [3.59, 26, 2.27, 35], bil: [2.34, 1329, 1.67, 425] };
    Object.entries(e).forEach(([k, v]) => Object.assign(D.t.t1[k], { s: String(v[0]), imp: String(v[1]), lat: String(v[2]), ms: String(v[3]) }));
    Object.assign(D.t.t2.v, { medie: "127.1", mediana: "110" }); Object.assign(D.t.t3.a, { s0: "15.2", s1: "81.99" });
  },
  referat: {
    scop: "Compararea filtrelor de netezire liniare și neliniare pe zgomot gaussian și impulsiv (abaterea fundalului, impulsurile rămase, lățimea muchiei, timpul de calcul), calculul manual al mediei și medianei unei vecinătăți și efectul accentuării asupra zgomotului.",
    relatii: "g(x, y) = ΣΣ w(s, t)·f(x + s, y + t); &nbsp; w = e<sup>−(s²+t²)/(2σ²)</sup>/(2πσ²); &nbsp; σ<sub>ieș</sub> = σ/√n = σ·√Σw².",
    varianta: () => `Imaginea voastră: zgomot gaussian σ = ${Cadru.P.sigma}, zgomot impulsiv ${Cadru.P.p} %; vecinătatea 3 × 3: ${Cadru.P.vecin.join(", ")}.`,
    indicatii: "Comparați σ măsurat cu σ/√n, explicați de ce medianul învinge la zgomotul impulsiv și bilateralul la păstrarea muchiilor, discutați compromisul zgomot – lățimea muchiei din grafic și amplificarea zgomotului de către accentuare…"
  },
  subsol: "Imaginile sunt sintetice; convoluția, medianul și bilateralul rulează în browser (timpii sunt ai calculatorului vostru, nu ai OpenCV). σ fundal se măsoară în zona albastră, lățimea muchiei pe marginea de sus a plăcuței (linia albastră).",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="524" height="256" style="image-rendering:pixelated" aria-label="Imaginea cu zgomot (stânga) și imaginea filtrată (dreapta)"></canvas>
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
      <h2>Zgomotul și filtrul</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="zg" value="gauss" checked> Zgomot gaussian</label>
      <label class="bifa"><input type="radio" name="zg" value="impuls"> Zgomot impulsiv</label>
      <label class="bifa"><input type="radio" name="zg" value="fara"> Fără zgomot</label>
      <label class="camp">Filtrul <select id="in-filtru"><option value="none">fără</option><option value="medie">medie (box)</option><option value="gauss">Gauss</option><option value="median">median</option><option value="bilateral">bilateral</option><option value="acc">accentuare</option></select></label>
      <label class="camp" id="lb-k">Nucleul <select id="in-k"><option value="3">3 × 3</option><option value="5">5 × 5</option><option value="7">7 × 7</option></select></label>
      <label class="camp" id="lb-sg" title="Abaterea gaussianei nucleului.">σ nucleu <span class="inline"><input type="range" id="in-sg" min="0.5" max="3" step="0.1" value="1.2"><output id="o-sg">1,2</output></span></label>
      <label class="camp" id="lb-sc" title="Diferența de nivel peste care vecinii nu mai contează (σ de culoare).">σ<sub>c</sub> bilateral <span class="inline"><input type="range" id="in-sc" min="10" max="150" step="10" value="50"><output id="o-sc">50</output></span></label>
      <label class="bifa"><input type="checkbox" id="ck-lupa"> Lupă 4× pe colțul plăcuței</label>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $$("input[name=zg]").forEach(i => i.addEventListener("change", () => { sim.zg = i.value; sincron(); ruleaza(); }));
      $("#in-filtru").addEventListener("change", e => { sim.F.tip = e.target.value; if (sim.F.tip === "median" || sim.F.tip === "gauss") sim.F.k = 5; sincron(); ruleaza(); });
      $("#in-k").addEventListener("change", e => { sim.F.k = +e.target.value; ruleaza(); });
      $("#in-sg").addEventListener("input", e => { sim.F.sg = +e.target.value; $("#o-sg").textContent = fmt(sim.F.sg, 1); ruleazaCurand(); });
      $("#in-sc").addEventListener("input", e => { sim.F.sc = +e.target.value; $("#o-sc").textContent = e.target.value; ruleazaCurand(); });
      $("#ck-lupa").addEventListener("change", e => { sim.lupa = e.target.checked; deseneaza(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza(); C.stare(1, "Imagine 256 × 256 px", "inc");
    },
    aplicaEval() { sim.cache = {}; if ($("#cv-scena")) { sincron(); ruleaza(); } },
    reset() { sim.cache = {}; },
    formule() { const r = sim.rez; if (!r || !Number.isFinite(r.fac)) return []; return [["Zgomotul la ieșire (nucleu liniar)", `σ<sub>ieș</sub> = σ·√Σw² = ${fmt(r.sig0, 2)} · ${fmt(r.fac, 3)} = <b>${fmt(r.sig0 * r.fac, 2)}</b> (măsurat ${fmt(r.sig, 2)})`]]; }
  }
});
