/* API – Lucrarea 5. Transformata Fourier 2D: spectrul imaginii, filtre trece-jos și trece-sus, eliminarea zgomotului periodic;
   inspecția texturilor.
   Simulator: imaginea 256 × 256 (piese, piese cu dungi periodice, textură cu defect) și spectrul ei centrat (log), FFT 2D,
   filtre gaussiene și notch cu vârfuri detectate automat sau alese cu un clic pe spectru. */
"use strict";
const M5 = MODELE["api-l5"];
const N = M5.N;
const sim = { scena: "dungi", filtru: "none", D0: 30, rn: 6, notch: [], vedere: "img", cache: {}, rez: null };
const P = () => Cadru.P;
const ROI = [4, 100, 40, 40];

function scena() { const c = P().seed + "|" + sim.scena; if (!sim.cache[c]) { const S = M5.scena(P(), sim.scena); S.F = M5.spectru(S.img); sim.cache[c] = S; } return sim.cache[c]; }
function contrastDefect(img, d) {
  let a = 0, na = 0, s = 0, s2 = 0, n = 0;
  for (let y = Math.max(0, Math.floor(d.y - 26)); y < Math.min(N, d.y + 26); y++) for (let x = Math.max(0, Math.floor(d.x - 26)); x < Math.min(N, d.x + 26); x++) { const r = Math.hypot(x - d.x, y - d.y), v = img[y * N + x]; if (r < d.r) { a += v; na++; } else if (r > 12 && r < 24) { s += v; s2 += v * v; n++; } }
  const m = s / n, sd = Math.sqrt(Math.max(1e-9, s2 / n - m * m)); return Math.abs(a / na - m) / sd;
}
function ruleaza() {
  const S = scena(), t0 = performance.now(), notch = sim.filtru === "notch" ? sim.notch.map(q => [q[0], q[1], sim.rn]) : null;
  const H = M5.filtru(sim.filtru === "notch" ? "none" : sim.filtru, sim.D0, notch), o = sim.filtru === "none" ? S.img : M5.invers(S.F, H);
  const r = { S, H, o, ms: performance.now() - t0 };
  if (sim.scena !== "textura") { r.sig = M5.sigmaZona(o, ...ROI); r.lat = M5.latimeMuchie(o, 128, 140, 175); } else r.c = contrastDefect(o, S.def);
  r.pk = M5.varfuri(S.F, 8, sim.scena === "textura" ? 4 : 2);
  sim.rez = r; deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 90); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return;
  cv.width = 2 * N + 12; cv.height = N; const g = cv.getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, cv.width, N);
  const tmp = document.createElement("canvas"); let mn = 1e9, mx = -1e9; r.o.forEach(v => { if (v < mn) mn = v; if (v > mx) mx = v; });
  const sc = sim.filtru === "ts" ? (v => Math.round(255 * (v - mn) / (mx - mn || 1))) : (v => Math.max(0, Math.min(255, Math.round(v))));
  laCanvas(tmp, r.o, N, N, v => { const q = sc(v); return [q, q, q]; }); g.drawImage(tmp, 0, 0);
  // spectrul (log, centrat) și filtrul
  const F = r.S.F, L = new Float32Array(N * N); let lm = 0; for (let i = 0; i < N * N; i++) { L[i] = Math.log1p(Math.hypot(F.re[i], F.im[i])); if (L[i] > lm) lm = L[i]; }
  const t2 = document.createElement("canvas"); laCanvas(t2, L, N, N, (v, i) => { const c = cald(v / lm), h = sim.filtru === "none" ? 1 : 0.25 + 0.75 * r.H[i]; return c.map(q => Math.round(q * h)); }); g.drawImage(t2, N + 12, 0);
  g.strokeStyle = "#27d07a"; g.lineWidth = 1.2; r.pk.forEach(p => { g.beginPath(); g.arc(N + 12 + p[1], p[2], 7, 0, 7); g.stroke(); });
  if (sim.filtru === "notch") { g.strokeStyle = "#ffd23f"; sim.notch.forEach(q => { g.beginPath(); g.arc(N + 12 + q[0], q[1], sim.rn, 0, 7); g.stroke(); }); }
  if (r.S.def && $("#ck-def").checked) { g.strokeStyle = "#ff5a5a"; g.setLineDash([3, 3]); g.beginPath(); g.arc(r.S.def.x, r.S.def.y, 14, 0, 7); g.stroke(); g.setLineDash([]); }
  if (sim.scena !== "textura") { g.strokeStyle = "rgba(90,209,255,.8)"; g.strokeRect(...ROI); g.beginPath(); g.moveTo(128, 140); g.lineTo(128, 175); g.stroke(); }
  g.font = "600 11px system-ui"; g.fillStyle = "#fff"; g.fillText("imaginea" + (sim.filtru !== "none" ? " filtrată" : ""), 6, 14); g.fillText("|F(u, v)| (log, centrat) – clic: notch", N + 18, 14);
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  const p = r.pk[0], u0 = p ? Math.hypot(p[1] - N / 2, p[2] - N / 2) : NaN;
  A(1, "Vârful cel mai puternic", p ? `(${p[1]}; ${p[2]})` : "—", `D = ${fmt(u0, 1)} de la centru`);
  if (sim.scena === "textura") { A(2, "Contrastul defectului", fmt(r.c, 2), "|Δmedie| / σ vecinătate"); A(3, "Vârfuri marcate", r.pk.length, "perechi simetrice ale texturii"); }
  else { A(2, "σ fundal (zona albastră)", fmt(r.sig, 1), "niveluri"); A(3, "Lățimea muchiei 10–90 %", fmt(r.lat, 2), "px (linia albastră)"); }
  A(4, "Filtrul", { none: "fără", tj: `trece-jos D₀ = ${sim.D0}`, ts: `trece-sus D₀ = ${sim.D0}`, notch: `notch, ${sim.notch.length} discuri r = ${sim.rn}` }[sim.filtru], `FFT + IFFT ${fmt(r.ms, 0)} ms`);
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const t = sim.scena === "dungi" ? (sim.filtru === "none" ? "Înregistrați originalul; măsurați perioada T a dungilor pe imagine (Tabelul 5.2)." : sim.filtru === "notch" ? "Detectați vârfurile (sau clic pe ele), apoi înregistrați." : "Înregistrați trece-jos cu D₀ = 10, 30, 60 și trece-sus cu D₀ = 30.") : sim.scena === "textura" ? "Înregistrați contrastul defectului fără filtru, apoi după notch pe cele 4 vârfuri." : "Observați unde apar în spectru muchiile orizontale și verticale.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() { const ar = (id, v) => { $(id).style.display = v ? "" : "none"; }; ar("#lb-D0", sim.filtru === "tj" || sim.filtru === "ts"); ar("#lb-def", sim.scena === "textura"); $("#in-filtru").value = sim.filtru; Cadru.stare(2, { piese: "Piese", dungi: "Piese cu zgomot periodic", textura: "Textură cu defect" }[sim.scena], ""); }
function detecteaza() { const pk = M5.varfuri(scena().F, 8, sim.scena === "textura" ? 4 : 2); sim.notch = pk.map(p => [p[1], p[2]]); sim.filtru = "notch"; sincron(); ruleaza(); }

function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, cel = [];
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (sim.scena === "dungi") {
    const rd = sim.filtru === "none" ? "orig" : sim.filtru === "notch" ? "notch" : (sim.filtru === "tj" && [10, 30, 60].includes(sim.D0)) ? "tj" + sim.D0 : (sim.filtru === "ts" && sim.D0 === 30) ? "ts30" : null;
    if (!rd) { msg.textContent = "Tabelul 5.1: trece-jos cu D₀ = 10, 30, 60; trece-sus cu D₀ = 30; notch."; return; }
    if (rd === "notch" && !sim.notch.length) { msg.textContent = "Alegeți vârfurile pentru notch."; return; }
    cel.push({ t: "t1", r: rd, c: "s", v: r.sig.toFixed(1) }, { t: "t1", r: rd, c: "lat", v: r.lat.toFixed(2) });
    if (rd === "orig" && r.pk[0]) cel.push({ t: "t2", r: "d", c: "u0", v: String(Math.abs(r.pk[0][1] - N / 2)) });
    if (rd === "notch") cel.push({ t: "t1", r: rd, c: "par", v: String(sim.rn) });
  } else if (sim.scena === "textura") {
    if (sim.filtru !== "none" && sim.filtru !== "notch") { msg.textContent = "Textura: fără filtru și cu notch."; return; }
    cel.push({ t: "t3", r: sim.filtru === "none" ? "ina" : "dupa", c: "c", v: r.c.toFixed(2) });
  } else { msg.textContent = "Scena „Piese” este pentru observarea spectrului; tabelele folosesc dungile și textura."; return; }
  if (C.inregistreaza(ev, { log: { scena: sim.scena, filtru: sim.filtru, D0: sim.D0, notch: sim.notch, rn: sim.rn }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL5(D) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t3: {} }, rele = { t2: {} }, s0 = v("t1", "orig", "s");
  ["orig", "tj10", "tj30", "tj60", "ts30", "notch"].forEach(k => { const s = v("t1", k, "s"); cel.t1[k] = { ds: Number.isFinite(s) && s0 > 0 ? fmt(100 * (s - s0) / s0, 0) + " %" : "" }; });
  const T = v("t2", "d", "T"), u0 = v("t2", "d", "u0"), uc = N / T; cel.t2.d = { uc: Number.isFinite(uc) ? fmt(uc, 1) : "", poz: Number.isFinite(uc) ? `${fmt(N / 2 - uc, 0)} și ${fmt(N / 2 + uc, 0)}` : "" };
  if (Number.isFinite(uc) && Number.isFinite(u0) && Math.abs(uc - u0) > 2) rele.t2.d = { u0: true };
  const ci = v("t3", "ina", "c"), cd = v("t3", "dupa", "c"); cel.t3.ina = { g: "" }; cel.t3.dupa = { g: Number.isFinite(ci) && Number.isFinite(cd) && ci > 0 ? fmt(cd / ci, 1) + " ×" : "" };
  const pts = [10, 30, 60].map(d => [d, v("t1", "tj" + d, "s")]).filter(p => Number.isFinite(p[1])), lat = [10, 30, 60].map(d => [d, v("t1", "tj" + d, "lat")]).filter(p => Number.isFinite(p[1]));
  const sn = v("t1", "notch", "s"), ln = v("t1", "notch", "lat");
  const rez = [["σ fundal: original / notch", `${Number.isFinite(s0) ? fmt(s0, 1) : "—"} / ${Number.isFinite(sn) ? fmt(sn, 1) : "—"}`], ["Lățimea muchiei: original / notch / trece-jos D₀ = 10", `${[v("t1", "orig", "lat"), ln, v("t1", "tj10", "lat")].map(x => Number.isFinite(x) ? fmt(x, 2) : "—").join(" / ")} px`], ["Poziția vârfurilor u<sub>0</sub> = M/T (5.3)", cel.t2.d.uc ? `${cel.t2.d.uc} → u = ${cel.t2.d.poz}` : "—"], ["Contrastul defectului: înainte / după notch", `${Number.isFinite(ci) ? fmt(ci, 2) : "—"} / ${Number.isFinite(cd) ? fmt(cd, 2) : "—"}`]];
  const verdicte = [];
  if (Number.isFinite(sn) && Number.isFinite(v("t1", "tj10", "lat"))) verdicte.push({ tip: "ok", text: `Notch-ul reduce zgomotul periodic (σ ${fmt(s0, 1)} → ${fmt(sn, 1)}) fără a lăți muchia (${fmt(ln, 2)} px); trece-jos cu D₀ = 10 îl reduce și el, dar lățește muchia la ${fmt(v("t1", "tj10", "lat"), 2)} px.` });
  if (Number.isFinite(uc) && Number.isFinite(u0)) verdicte.push(Math.abs(uc - u0) <= 2 ? { tip: "ok", text: `Vârful măsurat (u<sub>0</sub> = ${u0}) corespunde perioadei T = ${T} px: M/T = ${fmt(uc, 1)}.` } : { tip: "atentie", text: `Vârful măsurat (${u0}) nu corespunde perioadei T = ${T} px (M/T = ${fmt(uc, 1)}): remăsurați perioada dungilor.` });
  if (Number.isFinite(ci) && Number.isFinite(cd)) verdicte.push({ tip: cd > ci ? "ok" : "atentie", text: `Eliminarea componentelor periodice ale texturii crește contrastul defectului de ${fmt(cd / ci, 1)} ori.` });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Filtrul gaussian trece-jos: σ fundal și lățimea muchiei în funcție de D<sub>0</sub>",
    grafic: { xmin: 0, xmax: 70, xticks: [0, 10, 30, 60], ymin: 0, ymax: Math.max(25, ...pts.map(p => p[1] * 1.15), ...lat.map(p => p[1] * 1.15)), xlab: "D₀ [pixeli de frecvență]", ylab: "σ fundal  ·  lățimea muchiei [px]", serii: [{ tip: "linie", pts, culoare: 0 }, { tip: "pct", pts, culoare: 0 }, { tip: "linie", pts: lat, culoare: 1 }, { tip: "pct", pts: lat, culoare: 1 }, ...(Number.isFinite(sn) ? [{ tip: "linie", pts: [[0, sn], [70, sn]], culoare: 2, punctat: true }] : [])] },
    legenda: [["σ fundal – trece-jos", "var(--serie-0)", "pct"], ["lățimea muchiei – trece-jos", "var(--serie-1)", "pct"], ["σ fundal – notch", "var(--serie-2)"]], principal: { eticheta: "u0", valoare: Number.isFinite(u0) ? u0 : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>5.1. Scopul lucrării</h2>
<p>Calculul și interpretarea spectrului unei imagini cu transformata Fourier discretă 2D, filtrarea trece-jos și trece-sus în domeniul frecvență și eliminarea zgomotului periodic cu un filtru notch; aplicarea la inspecția texturilor. Lucrarea corespunde capitolului 6 al cursului.</p>
<h2>5.2. Noțiuni teoretice</h2>
<p>Transformata Fourier discretă a unei imagini f(x, y) de M × N pixeli descompune imaginea în componente sinusoidale; modulul |F(u, v)| arată cât de mult conține imaginea din fiecare frecvență spațială. Frecvențele joase (în centrul spectrului, după centrare) corespund variațiilor lente, iar cele înalte – muchiilor și zgomotului. O muchie verticală dă în spectru o linie orizontală (energie pe direcția u), iar una orizontală – o linie verticală.</p>
${EC("F(u, v) = Σ<sub>x</sub> Σ<sub>y</sub> f(x, y) · e<sup>−j·2π·(u·x/M + v·y/N)</sup>", "5.1")}
${EC("G(u, v) = H(u, v) · F(u, v)", "5.2")}
<p>Filtrarea în frecvență înmulțește spectrul cu funcția de transfer H(u, v) și aplică transformata inversă; teorema convoluției arată că aceasta este echivalentă cu o convoluție în domeniul spațial. Un model periodic (dungi, textura unei țesături, vibrația camerei) apare în spectru ca perechi de vârfuri simetrice; pentru o perioadă de T pixeli pe direcția x, vârful se află la:</p>
${EC("u<sub>0</sub> = M / T", "5.3")}
${EC("D(u, v) = √[(u − M/2)² + (v − N/2)²]", "5.4")}
${EC("H<sub>G</sub>(u, v) = e<sup>−D² / (2·D<sub>0</sub>²)</sup>", "5.5")}
<p>Filtrul trece-sus gaussian este 1 − H<sub>G</sub>. Filtrul notch anulează discuri mici în jurul vârfurilor zgomotului periodic și lasă restul spectrului neschimbat: elimină dungile fără a estompa muchiile. Pe o textură regulată, eliminarea vârfurilor ei face ca un defect (o zonă unde textura este întreruptă sau deplasată) să iasă în evidență.</p>
<h2>5.3. Aparatură și programe</h2>
<ul><li>Imagini de test: piese cu zgomot periodic adăugat, textură de țesătură sau tablă striată cu defect (în laboratorul virtual: imagini 256 × 256 cu perioada dungilor și textura proprii fiecărui student).</li><li>PC cu Python, NumPy, OpenCV, Matplotlib.</li></ul>
<h2>5.4. Modul de lucru</h2>
<ol><li>Calculați și afișați spectrul (logaritmic, centrat) pentru imaginea pieselor și pentru imaginea cu dungi.</li>
<li>Identificați vârfurile zgomotului periodic, măsurați perioada T a dungilor pe imagine și verificați poziția vârfurilor cu relația (5.3) (Tabelul 5.2).</li>
<li>Aplicați filtre gaussiene trece-jos cu D<sub>0</sub> = 10, 30 și 60 și trece-sus cu D<sub>0</sub> = 30; comparați cu filtrele spațiale din lucrarea 4 (Tabelul 5.1).</li>
<li>Construiți filtrul notch, eliminați dungile și măsurați abaterea standard a fundalului și lățimea muchiei înainte și după.</li>
<li>Pe imaginea texturii eliminați componentele periodice și evidențiați defectul (Tabelul 5.3).</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import numpy as np, cv2
g = cv2.imread("piese_dungi.png", 0).astype(float); M = g.shape[0]
F = np.fft.fftshift(np.fft.fft2(g)); S = np.log1p(np.abs(F))           # spectrul pentru afișare
yy, xx = np.indices(F.shape); D = np.hypot(xx - M / 2, yy - M / 2)
Hlp = np.exp(-D**2 / (2 * 30**2))                                       # trece-jos, D0 = 30
H = np.ones_like(S); S2 = S.copy(); S2[D &lt; 8] = 0
for v, u in np.argwhere(S2 &gt; np.sort(S2.ravel())[-3]):                  # cele două vârfuri ale dungilor
    H[(yy - v)**2 + (xx - u)**2 &lt; 36] = 0                                # notch
r = np.real(np.fft.ifft2(np.fft.ifftshift(F * H)))</pre>
<h2>5.7. Interpretarea rezultatelor</h2>
<ul><li>Unde apar în spectru muchiile verticale și orizontale ale pieselor?</li>
<li>De ce filtrul notch este mai potrivit decât un trece-jos pentru zgomotul periodic?</li>
<li>Ce se întâmplă cu imaginea dacă se păstrează doar faza sau doar modulul spectrului?</li></ul>
<h2>5.8. Relevanță practică</h2>
<p>Analiza în frecvență se folosește la inspecția materialelor cu textură regulată (țesături, hârtie, tablă, ecrane), la eliminarea interferențelor periodice din imagini și la estimarea neclarității de mișcare pentru restaurare. Aceleași noțiuni stau la baza compresiei JPEG (lucrarea 12) și a rețelelor convoluționale (lucrarea 13).</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Imaginea are 256 × 256 pixeli și dungi verticale cu perioada T = 8 pixeli pe direcția x. În spectrul centrat, vârfurile apar la:</p>
${EC("u<sub>0</sub> = 256 / 8 = 32", "5.6")}
${EC("u = 128 ± 32 = 96 și 160", "5.7")}
<p>Filtrul notch anulează două discuri cu raza de 6 pixeli în jurul acestor puncte; restul spectrului rămâne neschimbat, deci muchiile pieselor se păstrează. Un filtru trece-jos care ar elimina frecvența 32 ar trebui să aibă D<sub>0</sub> mult sub 32 și ar estompa puternic toată imaginea.</p>
<div class="problema"><h3>Problema 1</h3><p>Dungile au perioada de 12 px, iar imaginea are 512 × 512 px. Unde apar vârfurile? Dar dacă dungile sunt înclinate la 45°?</p>
<details class="sol"><summary>Rezolvare</summary><p>u<sub>0</sub> = 512/12 = 42,7 → u = 256 ± 42,7 pe axa orizontală. La 45°, vârfurile sunt pe diagonală, la aceeași distanță de centru: (256 ± 30,2; 256 ± 30,2), cu semne opuse pe cele două axe (perechea simetrică față de centru).</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Cu D<sub>0</sub> = 10, cât din componenta de la D = 32 mai rămâne după filtrul gaussian trece-jos? Dar cu D<sub>0</sub> = 30?</p>
<details class="sol"><summary>Rezolvare</summary><p>H = e<sup>−32²/(2·10²)</sup> = e<sup>−5,12</sup> = 0,006 (dispare); cu D<sub>0</sub> = 30: e<sup>−0,57</sup> = 0,57 – dungile rămân cu 57 % din amplitudine.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>De ce imaginea reconstruită doar din fază seamănă mai mult cu originalul decât cea reconstruită doar din modul?</p>
<details class="sol"><summary>Rezolvare</summary><p>Faza codifică poziția muchiilor și a structurilor (unde se aliniază componentele sinusoidale); modulul spune doar câtă energie are fiecare frecvență. Fără fază, structurile se „împrăștie”; fără modul, contururile rămân recognoscibile.</p></details></div>`;
}
const INTREBARI = [
  ["Ce reprezintă un punct din spectrul Fourier al unei imagini?", "Amplitudinea (și faza) unei componente sinusoidale 2D cu frecvența (u, v): cât de mult conține imaginea din acel model periodic, cu acea orientare."],
  ["Unde se află frecvențele joase după centrarea spectrului?", "În centrul spectrului; frecvențele cresc spre margini."],
  ["Cum se calculează poziția în spectru a unui model periodic?", "u<sub>0</sub> = M/T față de centru, pe direcția perpendiculară pe dungi (5.3); apar două vârfuri simetrice."],
  ["Ce spune teorema convoluției?", "Convoluția în domeniul spațial este produsul în domeniul frecvență (și invers): f ∗ h ↔ F·H."],
  ["Ce este un filtru notch?", "Un filtru care anulează benzi înguste (discuri mici) în jurul unor frecvențe date și lasă restul spectrului nemodificat; elimină zgomotul periodic."]
];
const TEST = [
  { q: "Dungile verticale cu perioada T = 16 px pe o imagine de 256 px dau vârfuri la distanța:", o: ["16", "8", "32", "128"], c: 0, e: "u₀ = 256/16 = 16." },
  { q: "Un filtru trece-jos în frecvență:", o: ["accentuează muchiile", "netezește imaginea", "elimină fundalul", "nu schimbă nimic"], c: 1, e: "Păstrează variațiile lente, atenuează muchiile și zgomotul." },
  { q: "Componenta din centrul spectrului (u = v = 0) este:", o: ["zgomotul", "media (nivelul mediu) imaginii", "cea mai înaltă frecvență", "muchiile"], c: 1, e: "F(0, 0) = suma pixelilor." },
  { q: "Pentru dungi periodice se preferă:", o: ["trece-jos cu D₀ mic", "notch pe vârfurile dungilor", "trece-sus", "egalizarea histogramei"], c: 1, e: "Notch-ul elimină doar frecvențele dungilor, muchiile rămân." },
  { q: "O muchie verticală a unei piese dă în spectru:", o: ["o linie verticală", "o linie orizontală", "un singur punct", "un cerc"], c: 1, e: "Variația este pe direcția x, deci energia apare pe axa u." },
  { q: "Teorema convoluției spune că filtrarea în frecvență G = H·F este echivalentă cu:", o: ["o convoluție în spațiu", "o adunare", "o rotație", "o binarizare"], c: 0, e: "f ∗ h ↔ F·H." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 5, cod: "api-l5",
  titlu: "Transformata Fourier 2D: spectrul imaginii, filtre trece-jos și trece-sus, eliminarea zgomotului periodic; inspecția texturilor",
  scurt: "Transformata Fourier 2D",
  subtitlu: "Laborator virtual – FFT 2D 256 × 256, filtre gaussiene, notch, textură cu defect",
  parametri: M5.parametri,
  parametriDemo() { return M5.parametri(20261001); },
  date: [{ k: "M", et: "Dimensiunea imaginii M = N [px]", v: 256, fix: true }],
  tabele: [
    { id: "t1", titlu: "Tabelul 5.1. Filtrarea în frecvență (piese cu zgomot periodic)", antetRand: "Filtrul",
      randuri: [{ k: "orig", et: "Fără filtru" }, { k: "tj10", et: "Trece-jos Gauss, D₀ = 10" }, { k: "tj30", et: "Trece-jos Gauss, D₀ = 30" }, { k: "tj60", et: "Trece-jos Gauss, D₀ = 60" }, { k: "ts30", et: "Trece-sus Gauss, D₀ = 30" }, { k: "notch", et: "Notch (±u₀)" }],
      coloane: [{ k: "par", t: "Raza notch [px]", intrare: true }, { k: "s", t: "σ fundal", intrare: true }, { k: "lat", t: "Lățimea muchiei 10–90 % [px]", intrare: true }, { k: "ds", t: "Δσ față de original", f: "(σ − σ<sub>orig</sub>)/σ<sub>orig</sub>" }] },
    { id: "t2", titlu: "Tabelul 5.2. Poziția vârfurilor zgomotului periodic", antetRand: "",
      randuri: [{ k: "d", et: "Dungile" }],
      coloane: [{ k: "T", t: "Perioada T măsurată pe imagine [px]", intrare: true, manualEval: true }, { k: "u0", t: "u<sub>0</sub> măsurat în spectru", intrare: true }, { k: "uc", t: "u<sub>0</sub> = M/T", f: "(5.3)" }, { k: "poz", t: "Pozițiile vârfurilor u", f: "M/2 ± u<sub>0</sub>" }] },
    { id: "t3", titlu: "Tabelul 5.3. Inspecția texturii", antetRand: "",
      randuri: [{ k: "ina", et: "Fără filtru" }, { k: "dupa", et: "Notch pe vârfurile texturii" }],
      coloane: [{ k: "c", t: "Contrastul defectului", intrare: true }, { k: "g", t: "Câștigul", f: "contrast după / contrast înainte" }] }
  ],
  calculeaza: calculeazaL5,
  inaltimeGrafic: 300,
  intrebari(D) {
    return [
      { id: "q1", u: "px", text: "Perioada T a dungilor din imaginea voastră:", textSimplu: "Perioada dungilor T" },
      { id: "q2", u: "", text: "Distanța u<sub>0</sub> a vârfurilor zgomotului periodic față de centrul spectrului:", textSimplu: "u0 al vârfurilor" },
      { id: "q3", u: "", text: "Abaterea standard a fundalului după filtrul notch:", textSimplu: "σ fundal după notch" },
      { id: "q4", u: "px", text: "Lățimea muchiei după filtrul trece-jos cu D<sub>0</sub> = 10:", textSimplu: "Lățimea muchiei, trece-jos D0 = 10" }
    ];
  },
  cerinte(D) {
    const l = [], a = ["orig", "tj10", "tj30", "tj60", "ts30", "notch"].filter(k => D.t.t1[k].s === "");
    if (a.length) l.push(`Tabelul 5.1: ${6 - a.length}/6 filtre`); if (D.t.t2.d.T === "") l.push("Tabelul 5.2: perioada T măsurată pe imagine"); if (D.t.t3.ina.c === "" || D.t.t3.dupa.c === "") l.push("Tabelul 5.3: textura înainte și după notch");
    return l;
  },
  exemplu(D) {
    Object.entries({ orig: [20.3, 1.63], tj10: [2.2, 10.52], tj30: [13.9, 3.71], tj60: [18.3, 2.30], ts30: [7.0, 7.56], notch: [5.3, 1.64] }).forEach(([k, v]) => Object.assign(D.t.t1[k], { s: String(v[0]), lat: String(v[1]) }));
    D.t.t1.notch.par = "6"; Object.assign(D.t.t2.d, { T: "8", u0: "32" });
  },
  referat: {
    scop: "Calculul spectrului 2D al imaginilor, verificarea poziției vârfurilor zgomotului periodic, compararea filtrelor gaussiene trece-jos și trece-sus cu filtrul notch (zgomotul fundalului și lățimea muchiilor) și evidențierea unui defect într-o textură regulată.",
    relatii: "F(u, v) = ΣΣ f(x, y)e<sup>−j2π(ux/M + vy/N)</sup>; &nbsp; G = H·F; &nbsp; u<sub>0</sub> = M/T; &nbsp; D = √[(u − M/2)² + (v − N/2)²]; &nbsp; H<sub>G</sub> = e<sup>−D²/(2D<sub>0</sub>²)</sup>.",
    varianta: () => "Imaginile voastre: piese cu dungi verticale de perioadă și amplitudine proprii; textură cu perioadele și defectul propriu.",
    indicatii: "Comparați spectrul pieselor cu cel al imaginii cu dungi, verificați relația u₀ = M/T, explicați compromisul zgomot–muchii al filtrului trece-jos, avantajul notch-ului și câștigul de contrast al defectului texturii…"
  },
  subsol: "Imaginile sunt sintetice; FFT 2D radix-2, filtrele gaussiene și notch și transformata inversă rulează în browser. σ fundal se măsoară în zona albastră (fără piese), lățimea muchiei pe marginea de sus a plăcuței (linia albastră).",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="524" height="256" style="cursor:crosshair;image-rendering:pixelated" aria-label="Imaginea (stânga) și spectrul ei (dreapta)"></canvas>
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
      <h2>Imaginea și filtrul</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="scena" value="piese"> Piese</label>
      <label class="bifa"><input type="radio" name="scena" value="dungi" checked> Piese cu zgomot periodic (dungi)</label>
      <label class="bifa"><input type="radio" name="scena" value="textura"> Textură cu defect</label>
      <label class="bifa" id="lb-def"><input type="checkbox" id="ck-def"> Arată poziția defectului</label>
      <label class="camp">Filtrul <select id="in-filtru"><option value="none">fără</option><option value="tj">trece-jos gaussian</option><option value="ts">trece-sus gaussian</option><option value="notch">notch</option></select></label>
      <label class="camp" id="lb-D0" title="Frecvența de tăiere (distanța în spectru, în pixeli de frecvență).">D₀ <span class="inline"><input type="range" id="in-D0" min="5" max="100" step="5" value="30"><output id="o-D0">30</output></span></label>
      <div id="ui-notch">
        <label class="camp" title="Raza discurilor anulate în jurul vârfurilor.">Raza notch [px] <span class="inline"><input type="range" id="in-rn" min="2" max="14" value="6"><output id="o-rn">6</output></span></label>
        <div class="rand-butoane"><button type="button" id="btn-det">Detectează vârfurile</button><button type="button" id="btn-sterge">Șterge</button></div>
      </div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $$("input[name=scena]").forEach(i => i.addEventListener("change", () => { sim.scena = i.value; sim.notch = []; if (sim.filtru === "notch") sim.filtru = "none"; sincron(); ruleaza(); }));
      $("#in-filtru").addEventListener("change", e => { sim.filtru = e.target.value; sincron(); ruleaza(); });
      $("#ck-def").addEventListener("change", deseneaza);
      [["D0", "D0"], ["rn", "rn"]].forEach(([i, k]) => $("#in-" + i).addEventListener("input", e => { sim[k] = +e.target.value; $("#o-" + i).textContent = e.target.value; ruleazaCurand(); }));
      $("#btn-det").addEventListener("click", detecteaza);
      $("#btn-sterge").addEventListener("click", () => { sim.notch = []; ruleaza(); });
      $("#cv-scena").addEventListener("click", e => { const R = e.target.getBoundingClientRect(), x = (e.clientX - R.left) * (2 * N + 12) / R.width - N - 12, y = (e.clientY - R.top) * N / R.height; if (x < 0 || x >= N) return; const u = Math.round(x), v = Math.round(y); sim.notch.push([u, v], [N - u, N - v]); sim.filtru = "notch"; sincron(); ruleaza(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza(); C.stare(1, "Imagine 256 × 256 px · FFT radix-2", "inc");
    },
    aplicaEval() { sim.cache = {}; sim.notch = []; if ($("#cv-scena")) ruleaza(); },
    reset() { sim.cache = {}; },
    formule() { const r = sim.rez; if (!r || !r.pk[0]) return []; const p = r.pk[0], u0 = Math.abs(p[1] - N / 2); return [["Perioada din poziția vârfului (5.3)", `u<sub>0</sub> = ${u0} → T = M/u<sub>0</sub> = 256/${u0} = <b>${fmt(N / u0, 2)} px</b>`]]; }
  }
});
