/* API – Lucrarea 2. Spații de culoare și segmentarea după culoare.
   Simulator: imaginea color a capacelor (proprie fiecărui student), sonda de pixel (B, G, R, H, S, V, Y), masca după
   intervale în RGB sau HSV (convenția OpenCV), numărarea obiectelor și iluminarea redusă la jumătate. */
"use strict";
const M2 = MODELE["api-l2"];
const W = M2.W, H = M2.H;
const NUME = { rosu: "Roșu", verde: "Verde", albastru: "Albastru", galben: "Galben" };
const CULORI = { rosu: "#ff4d4d", verde: "#36d06a", albastru: "#4c8dff", galben: "#ffd23f" };
const plin = sp => sp === "hsv" ? [[0, 179], [0, 255], [0, 255]] : [[0, 255], [0, 255], [0, 255]];
const sim = { L: 1, sp: "hsv", c: "rosu", I: {}, cache: {}, probe: null, rez: null };
M2.CLASE.forEach(c => { sim.I[c] = { rgb: plin("rgb"), hsv: plin("hsv") }; });
const P = () => Cadru.P;

function imagine() { const k = P().seed + "|" + sim.L; if (!sim.cache[k]) sim.cache[k] = M2.scena(P(), sim.L); return sim.cache[k]; }
function ruleaza() {
  const img = imagine(), m = M2.masca(img, sim.sp, sim.I[sim.c][sim.sp]), o = M2.obiecte(m, 60);
  sim.rez = { img, m, o, ev: M2.evalueaza(P(), o.ob, sim.c) };
  deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 50); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return;
  cv.width = 2 * W + 12; cv.height = H; const g = cv.getContext("2d"); g.fillStyle = "#0b1118"; g.fillRect(0, 0, cv.width, H);
  const t = document.createElement("canvas"); laCanvas(t, r.img, W, H, (v, i) => [r.img[3 * i], r.img[3 * i + 1], r.img[3 * i + 2]]);
  g.drawImage(t, 0, 0);
  const cc = CULORI[sim.c].match(/\w\w/g).map(h => parseInt(h, 16)), t2 = document.createElement("canvas");
  laCanvas(t2, r.m, W, H, (v, i) => v ? cc : [Math.round(r.img[3 * i] * 0.18), Math.round(r.img[3 * i + 1] * 0.18), Math.round(r.img[3 * i + 2] * 0.18)]); g.drawImage(t2, W + 12, 0);
  r.o.ob.forEach(q => { const t = P().ob.find(o => Math.hypot(o.x - q.x, o.y - q.y) < o.R), ok = t && t.c === sim.c; cruce(g, W + 12 + q.x, q.y, 6, ok ? "#27d07a" : "#ff5a5a", 2); });
  if (sim.probe) { g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.strokeRect(sim.probe.x - 3, sim.probe.y - 3, 7, 7); }
  g.font = "600 11px system-ui"; g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.65)"; g.lineWidth = 3;
  [[`imaginea (iluminare ${sim.L === 1 ? "100" : "50"} %) – clic: sonda`, 6], [`masca ${sim.sp.toUpperCase()} – ${NUME[sim.c].toLowerCase()}`, W + 18]].forEach(([s, x]) => { g.strokeText(s, x, 14); g.fillText(s, x, 14); });
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; }, p = sim.probe;
  A(1, "Sonda: B, G, R", p ? `${p.B}, ${p.G}, ${p.R}` : "—", p ? `pixelul (${p.x}; ${p.y})` : "clic pe imagine");
  A(2, "Sonda: H, S, V (OpenCV)", p ? `${p.h.H}, ${p.h.S}, ${p.h.V}` : "—", p ? `H = ${fmt(p.h.Hg, 1)}° · Y = ${fmt(p.h.Y, 1)}` : "");
  A(3, "Obiecte găsite", r.o.ob.length, `${r.ev.ok} corecte, ${r.ev.gresit} greșite (aria ≥ 60 px)`);
  A(4, "Masca", fmt(100 * r.m.reduce((a, b) => a + b, 0) / (W * H), 1) + " %", "din pixelii imaginii");
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const I = sim.I[sim.c][sim.sp], tot = I.every((q, k) => q[0] === plin(sim.sp)[k][0] && q[1] === plin(sim.sp)[k][1]);
  const t = !sim.probe ? "Clic pe un capac: sonda citește B, G, R și H, S, V." : tot ? "Restrângeți intervalele în jurul valorilor citite până rămân doar capacele clasei." : sim.sp === "hsv" && sim.c === "rosu" && I[0][0] <= I[0][1] ? "Roșul ocupă ambele capete ale lui H: puneți H<sub>min</sub> &gt; H<sub>max</sub> (interval circular)." : sim.L === 0.5 ? "Iluminare 50 %: înregistrați fără a modifica intervalele (Tabelul 2.2)." : "Înregistrați: valorile sondei și numărul de obiecte.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = t + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  const I = sim.I[sim.c][sim.sp], lab = sim.sp === "hsv" ? ["H", "S", "V"] : ["R", "G", "B"], mx = sim.sp === "hsv" ? [179, 255, 255] : [255, 255, 255];
  [0, 1, 2].forEach(k => { $(`#et-${k}`).textContent = lab[k]; ["a", "b"].forEach((e, j) => { const i = $(`#in-${k}${e}`); i.max = mx[k]; i.value = I[k][j]; $(`#o-${k}${e}`).textContent = I[k][j]; }); });
  $$("input[name=sp]").forEach(i => { i.checked = i.value === sim.sp; }); $$("input[name=lum]").forEach(i => { i.checked = +i.value === sim.L; }); $("#in-cls").value = sim.c;
  Cadru.stare(2, `Iluminare ${sim.L === 1 ? 100 : 50} % · ${sim.sp.toUpperCase()}`, "");
}
function sonda(e) {
  const R0 = e.target.getBoundingClientRect(), x = Math.round((e.clientX - R0.left) * (2 * W + 12) / R0.width), y = Math.round((e.clientY - R0.top) * H / R0.height);
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const img = imagine(), i = 3 * (y * W + x), R = img[i], G = img[i + 1], B = img[i + 2]; sim.probe = { x, y, R, G, B, h: M2.hsv(R, G, B) }; deseneaza(); afisaje(); indiciu();
}
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, cel = [], p = sim.probe;
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (sim.L === 1) {
    const t = p && P().ob.find(o => Math.hypot(o.x - p.x, o.y - p.y) < o.R - 2);
    if (t && t.c === sim.c) [["B", p.B], ["G", p.G], ["R", p.R], ["H", p.h.H], ["S", p.h.S], ["V", p.h.V]].forEach(([c, v]) => cel.push({ t: "t1", r: sim.c, c, v: String(v) }));
    if (sim.sp === "hsv") cel.push({ t: "t1", r: sim.c, c: "n", v: String(r.o.ob.length) });
  }
  if (sim.c === "rosu") cel.push({ t: "t2", r: sim.sp, c: sim.L === 1 ? "n100" : "n50", v: String(r.o.ob.length) });
  if (!cel.length) { msg.textContent = sim.L === 1 ? `Puneți sonda pe un capac ${NUME[sim.c].toLowerCase()} sau treceți în HSV.` : "La 50 % se înregistrează doar capacele roșii (Tabelul 2.2)."; return; }
  if (C.inregistreaza(ev, { log: { L: sim.L, sp: sim.sp, c: sim.c, I: sim.I[sim.c][sim.sp], probe: p && [p.x, p.y] }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL2(D, Pp) {
  Pp = Pp || Cadru.P; const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t3: {} }, rele = { t1: {}, t3: {} };
  M2.CLASE.forEach(c => { const R = v("t1", c, "R"), G = v("t1", c, "G"), B = v("t1", c, "B"), h = [R, G, B].every(Number.isFinite) ? M2.hsv(R, G, B) : null, Hm = v("t1", c, "H"), n = v("t1", c, "n");
    cel.t1[c] = { hc: h ? `${h.H} (${fmt(h.Hg, 1)}°)` : "", y: h ? fmt(h.Y, 1) : "", real: Pp.n[c] };
    const rl = {}; if (h && Number.isFinite(Hm) && Math.min(Math.abs(Hm - h.H), 180 - Math.abs(Hm - h.H)) > 1) rl.H = true; if (Number.isFinite(n) && n !== Pp.n[c]) rl.n = true; if (Object.keys(rl).length) rele.t1[c] = rl; });
  ["rgb", "hsv"].forEach(s => { const a = v("t2", s, "n100"), b = v("t2", s, "n50"); cel.t2[s] = { real: Pp.n.rosu, st: Number.isFinite(a) && Number.isFinite(b) ? (a === b && a === Pp.n.rosu ? "stabilă" : `${Math.max(0, Pp.n.rosu - b)} pierdute la 50 %`) : "" }; });
  const X = Pp.px, h = M2.hsv(X.R, X.G, X.B), adev = { V: [h.V / 255, h.V, 0.005, 0.5], S: [h.Sn, h.S, 0.01, 1.5], H: [h.Hg, h.H, 0.3, 1], Y: [h.Y, Math.round(h.Y), 0.3, 1] };
  Object.entries(adev).forEach(([k, [m, c, tm, tc]]) => { const a = v("t3", k, "man"), b = v("t3", k, "cv"), rl = {}; if (Number.isFinite(a) && Math.abs(a - m) > tm) rl.man = true; if (Number.isFinite(b) && Math.abs(b - c) > tc) rl.cv = true; if (Object.keys(rl).length) rele.t3[k] = rl; });
  const r1 = v("t2", "rgb", "n50"), r2 = v("t2", "hsv", "n50"), cor = M2.CLASE.filter(c => v("t1", c, "n") === Pp.n[c]).length, cmp = M2.CLASE.filter(c => Number.isFinite(v("t1", c, "n"))).length;
  const rez = [["Clasele numărate corect (HSV, 100 %)", cmp ? `${cor} din ${cmp}` : "—"], ["Capace roșii la 50 %: RGB / HSV", `${Number.isFinite(r1) ? r1 : "—"} / ${Number.isFinite(r2) ? r2 : "—"} (reale ${Pp.n.rosu})`], ["Conversia manuală a pixelului", ["V", "S", "H", "Y"].some(k => D.t.t3[k].man === "") ? "incompletă" : Object.keys(rele.t3).length ? "de corectat (valorile marcate)" : "corectă"]];
  const verdicte = [];
  if (Number.isFinite(r1) && Number.isFinite(r2)) verdicte.push({ tip: r2 >= r1 ? "ok" : "atentie", text: `La iluminare redusă la jumătate, masca RGB găsește ${r1} capace roșii, iar masca HSV ${r2}: în HSV scade doar V, nuanța și saturația rămân aproape aceleași.` });
  if (Object.keys(rele.t1).some(c => rele.t1[c].H)) verdicte.push({ tip: "atentie", text: "Nuanța H înregistrată nu corespunde valorilor B, G, R din același rând (relația 2.3, împărțită la 2 în OpenCV)." });
  if (cmp && cor < cmp) verdicte.push({ tip: "atentie", text: "Unele clase nu sunt numărate corect: restrângeți intervalele (de exemplu, separați galbenul de portocaliu prin H)." });
  const pts = M2.CLASE.map((c, i) => ({ i, c, p: [v("t1", c, "H"), v("t1", c, "S")] })).filter(q => q.p.every(Number.isFinite));
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Culorile măsurate în planul H–S (OpenCV)",
    grafic: { xmin: 0, xmax: 180, xticks: [0, 30, 60, 90, 120, 150, 180], ymin: 0, ymax: 260, xlab: "H (0…179)", ylab: "S (0…255)", serii: pts.map(q => ({ tip: "pct", pts: [q.p], culoare: CULORI[q.c], r: 7, eticheta: NUME[q.c] })) },
    legenda: M2.CLASE.map(c => [NUME[c], CULORI[c], "pct"]), principal: { eticheta: "n_rosu", valoare: Number.isFinite(v("t1", "rosu", "n")) ? v("t1", "rosu", "n") : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>2.1. Scopul lucrării</h2>
<p>Studiul reprezentării culorii în spațiile RGB, HSV, CIE Lab și în niveluri de gri, al conversiilor dintre ele și aplicarea segmentării după culoare la sortarea pieselor și verificarea culorii ambalajelor. Lucrarea corespunde capitolului 3 al cursului.</p>
<h2>2.2. Noțiuni teoretice</h2>
<p>Senzorul color are un filtru Bayer: fiecare pixel măsoară o singură componentă (R, G sau B), iar celelalte două se interpolează. În spațiul RGB, iluminarea influențează toate cele trei canale, de aceea pentru segmentarea după culoare se preferă spații care separă nuanța de luminozitate: HSV (nuanță H, saturație S, valoare V) sau CIE Lab. Pentru un pixel cu componentele normate R, G, B:</p>
${EC("V = max(R, G, B)", "2.1")}
${EC("S = [V − min(R, G, B)] / V", "2.2")}
${EC("H = 60° · (G − B) / [V − min(R, G, B)] &nbsp; (dacă V = R)", "2.3")}
${EC("Y = 0,299·R + 0,587·G + 0,114·B", "2.4")}
<p>Dacă maximul este G, H = 120° + 60°·(B − R)/(V − min); dacă este B, H = 240° + 60°·(R − G)/(V − min); la un rezultat negativ se adună 360°. Relația (2.4) dă luminanța (nivelul de gri) după recomandarea ITU-R BT.601, folosită și de funcția cv2.cvtColor. În OpenCV, pentru imagini pe 8 biți, nuanța H se memorează împărțită la 2 (0…179), iar S și V pe 0…255. Culoarea roșie se află la ambele capete ale scalei H, deci masca se obține din două intervale (în simulator: un interval circular, cu H<sub>min</sub> &gt; H<sub>max</sub>).</p>
<p>În CIE Lab, L* este luminozitatea, iar a* (verde–roșu) și b* (albastru–galben) sunt coordonatele cromatice; distanța euclidiană ΔE dintre două culori corespunde aproximativ diferenței percepute, de aceea Lab se folosește la verificarea culorii ambalajelor și a vopselelor.</p>
<h2>2.3. Aparatură și echipamente</h2>
<ul><li>Standul de viziune cu camera color și inelul LED alb.</li><li>Capace și piese colorate (roșu, verde, albastru, galben), cartele de culoare, ambalaje (în laboratorul virtual: scena proprie fiecărui student, cu capace portocalii ca distractori).</li><li>PC cu Python, OpenCV, NumPy.</li></ul>
<h2>2.4. Modul de lucru</h2>
<ol><li>Se achiziționează imaginea capacelor colorate cu iluminare uniformă.</li>
<li>Se afișează separat canalele B, G, R și H, S, V și se notează valorile pentru câte un pixel din fiecare culoare (Tabelul 2.1).</li>
<li>Se stabilesc intervalele H, S, V pentru fiecare culoare și se numără obiectele din fiecare clasă.</li>
<li>Se reduce intensitatea iluminării la jumătate și se verifică stabilitatea segmentării în RGB și în HSV (Tabelul 2.2).</li>
<li>Se compară conversia în niveluri de gri și în HSV calculată manual cu cea dată de OpenCV (Tabelul 2.3).</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2
img = cv2.imread("capace.png"); hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
print(img[120, 85], hsv[120, 85])                                   # sonda: B, G, R și H, S, V
m = cv2.inRange(hsv, (0, 120, 70), (10, 255, 255)) | \
    cv2.inRange(hsv, (170, 120, 70), (179, 255, 255))               # roșu: două intervale H
n, lab, st, c = cv2.connectedComponentsWithStats(m)
print("capace roșii:", sum(st[1:, cv2.CC_STAT_AREA] &gt;= 60))
gri = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)                         # Y = 0,299R + 0,587G + 0,114B</pre>
<h2>2.7. Interpretarea rezultatelor</h2>
<ul><li>De ce segmentarea în HSV este mai robustă la variația iluminării decât în RGB?</li>
<li>Ce culori sunt greu de separat și de ce (de exemplu, galben și portocaliu)?</li>
<li>Ce efect are reflexia speculară (lucioasă) asupra saturației?</li></ul>
<h2>2.8. Relevanță practică</h2>
<p>Segmentarea după culoare se folosește la sortarea produselor agricole și alimentare, la verificarea prezenței și a culorii capacelor, a etichetelor și a cablurilor din conectoare, la citirea culorilor rezistoarelor și la inspecția tipăriturilor de pe ambalaje.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Un pixel roșu are R = 200, G = 40, B = 30. Valoarea maximă este R, minimul este B:</p>
${EC("V = 200 / 255 = 0,784", "2.5")}
${EC("S = (200 − 30) / 200 = 0,85", "2.6")}
${EC("H = 60° · (40 − 30) / (200 − 30) = 3,5°", "2.7")}
${EC("Y = 0,299 · 200 + 0,587 · 40 + 0,114 · 30 = 86,7", "2.8")}
<p>În OpenCV pixelul are H = 3,5/2 ≈ 2, S = 0,85 · 255 ≈ 217 și V = 200; el intră în primul interval al măștii roșii. Dacă iluminarea scade la jumătate, V scade la ≈ 100, dar H și S rămân aproape neschimbate, deci segmentarea în HSV rămâne stabilă.</p>
<div class="problema"><h3>Problema 1</h3><p>Calculați H, S, V (OpenCV) pentru pixelul albastru B = 190, G = 70, R = 35.</p>
<details class="sol"><summary>Rezolvare</summary><p>V = 190, min = 35, S = 155/190 = 0,816 → 208; maximul este B: H = 240 + 60·(35 − 70)/155 = 226,5° → 113.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Pe capacul roșu apare o reflexie aproape albă (R = 250, G = 235, B = 230). Este pixelul în masca roșie (S ≥ 120)?</p>
<details class="sol"><summary>Rezolvare</summary><p>S = (250 − 230)/250 = 0,08 → 20 &lt; 120: pixelul lipsește din mască. Reflexiile speculare fac „găuri” în mască; se umplu cu închiderea morfologică (lucrarea 8) sau se evită cu iluminare difuză / polarizare.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>De ce un prag pe R (R &gt; 150) nu mai găsește capacele roșii când lumina scade la jumătate?</p>
<details class="sol"><summary>Rezolvare</summary><p>Toate cele trei componente se înjumătățesc: R ≈ 100 &lt; 150. Raporturile dintre ele (care dau H și S) rămân aceleași, deci un prag pe H și S nu este afectat.</p></details></div>`;
}
const INTREBARI = [
  ["Ce este filtrul Bayer?", "O matrice de filtre colorate (de obicei RGGB) pusă peste senzor: fiecare pixel măsoară o singură componentă, iar celelalte două se interpolează din vecini (demosaicing)."],
  ["De ce roșul necesită două intervale de nuanță în OpenCV?", "Nuanța este un unghi: roșul este în jurul lui 0° = 360°, deci la ambele capete ale scalei 0…179."],
  ["Cum se calculează nivelul de gri dintr-o imagine color?", "Y = 0,299R + 0,587G + 0,114B (ITU-R BT.601), ponderile urmând sensibilitatea ochiului."],
  ["Ce avantaj are spațiul CIE Lab pentru măsurarea diferențelor de culoare?", "Este aproximativ uniform perceptual: distanța ΔE dintre două culori corespunde diferenței văzute, independent de zona spațiului."],
  ["De ce iluminarea pentru inspecția culorii trebuie să fie albă și stabilă?", "Culoarea măsurată este produsul dintre reflectanța obiectului și spectrul sursei; o sursă colorată sau variabilă deplasează nuanța și face intervalele să nu mai fie valabile."]
];
const TEST = [
  { q: "Un pixel cu R = G = B = 128 are saturația:", o: ["0", "128", "255", "0,5"], c: 0, e: "V − min = 0." },
  { q: "În OpenCV, nuanța unui verde pur (120°) se memorează ca:", o: ["120", "60", "240", "85"], c: 1, e: "H/2 = 60." },
  { q: "La înjumătățirea iluminării, în HSV se modifică în principal:", o: ["H", "S", "V", "toate la fel"], c: 2, e: "V = max(R, G, B) se înjumătățește; raporturile rămân." },
  { q: "Ponderea cea mai mare în Y (BT.601) o are:", o: ["R", "G", "B", "sunt egale"], c: 1, e: "0,587·G." },
  { q: "Reflexia speculară pe un capac colorat are:", o: ["saturație mare", "saturație mică", "nuanță aleatoare cu S mare", "V mic"], c: 1, e: "Lumina reflectată direct are culoarea sursei (albă)." },
  { q: "Galbenul și portocaliul se separă cel mai bine după:", o: ["V", "S", "H", "Y"], c: 2, e: "Au saturație și luminozitate asemănătoare, dar nuanțe diferite (≈ 25–30 față de ≈ 12–15 în OpenCV)." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 2, cod: "api-l2",
  titlu: "Spații de culoare și segmentarea după culoare",
  scurt: "Spații de culoare",
  subtitlu: "Laborator virtual – RGB, HSV (OpenCV), luminanța Y, segmentarea capacelor colorate, iluminare redusă",
  parametri: M2.parametri,
  parametriDemo() { return M2.parametri(20261001); },
  tabele: [
    { id: "t1", titlu: "Tabelul 2.1. Valorile culorilor (iluminare 100 %)", antetRand: "Culoare",
      randuri: M2.CLASE.map(c => ({ k: c, et: NUME[c] })),
      coloane: [{ k: "B", t: "B", intrare: true }, { k: "G", t: "G", intrare: true }, { k: "R", t: "R", intrare: true }, { k: "H", t: "H (OpenCV)", intrare: true }, { k: "S", t: "S", intrare: true }, { k: "V", t: "V", intrare: true }, { k: "hc", t: "H din B, G, R", f: "(2.3) / 2" }, { k: "y", t: "Y", f: "(2.4)" }, { k: "n", t: "Obiecte găsite (HSV)", intrare: true }, { k: "real", t: "Obiecte reale", f: "numărate pe imagine" }] },
    { id: "t2", titlu: "Tabelul 2.2. Stabilitatea segmentării capacelor roșii la iluminare redusă (aceleași intervale)", antetRand: "Spațiul",
      randuri: [{ k: "rgb", et: "RGB" }, { k: "hsv", et: "HSV" }],
      coloane: [{ k: "n100", t: "Găsite la 100 %", intrare: true }, { k: "n50", t: "Găsite la 50 %", intrare: true }, { k: "real", t: "Reale", f: "" }, { k: "st", t: "Stabilitatea", f: "" }] },
    { id: "t3", get titlu() { const p = Cadru.P && Cadru.P.px; return `Tabelul 2.3. Conversia manuală a pixelului R = ${p ? p.R : "…"}, G = ${p ? p.G : "…"}, B = ${p ? p.B : "…"}`; }, antetRand: "Mărimea",
      randuri: [{ k: "V", et: "V (2.1)" }, { k: "S", et: "S (2.2)" }, { k: "H", et: "H (2.3)" }, { k: "Y", et: "Y (2.4)" }],
      coloane: [{ k: "man", t: "Calcul manual (V, S normate; H în grade)", intrare: true, manualEval: true }, { k: "cv", t: "Valoarea OpenCV pe 8 biți", intrare: true, manualEval: true }] }
  ],
  calculeaza: calculeazaL2,
  inaltimeGrafic: 300,
  intrebari(D) {
    return [
      { id: "q1", u: "", text: "Nuanța H (OpenCV) a capacului roșu înregistrat:", textSimplu: "H capac roșu" },
      { id: "q2", u: "", text: "Numărul capacelor albastre:", textSimplu: "Capace albastre" },
      { id: "q3", u: "", text: "Capacele roșii găsite de masca RGB la iluminare 50 %:", textSimplu: "Roșii RGB 50 %" },
      { id: "q4", u: "", text: "Luminanța Y a pixelului din Tabelul 2.3:", textSimplu: "Y pixel" }
    ];
  },
  cerinte(D) {
    const l = [], a = M2.CLASE.filter(c => D.t.t1[c].H === "").length, b = M2.CLASE.filter(c => D.t.t1[c].n === "").length, c = ["rgb", "hsv"].flatMap(s => ["n100", "n50"].map(k => D.t.t2[s][k])).filter(x => x === "").length, d = ["V", "S", "H", "Y"].filter(k => D.t.t3[k].man === "" || D.t.t3[k].cv === "").length;
    if (a) l.push(`Tabelul 2.1: sonda pe ${4 - a}/4 culori`); if (b) l.push(`Tabelul 2.1: numărarea ${4 - b}/4 clase`); if (c) l.push(`Tabelul 2.2: ${4 - c}/4 valori`); if (d) l.push("Tabelul 2.3: conversia manuală");
    return l;
  },
  exemplu(D) {
    const e = { rosu: [33, 39, 202, 179, 214, 202, 3], verde: [62, 163, 41, 62, 191, 163, 2], albastru: [195, 74, 36, 112, 208, 195, 4], galben: [41, 196, 220, 27, 206, 220, 2] };
    Object.entries(e).forEach(([k, v]) => Object.assign(D.t.t1[k], { B: String(v[0]), G: String(v[1]), R: String(v[2]), H: String(v[3]), S: String(v[4]), V: String(v[5]), n: String(v[6]) }));
    Object.assign(D.t.t2.rgb, { n100: "3", n50: "0" }); Object.assign(D.t.t2.hsv, { n100: "3", n50: "3" });
  },
  referat: {
    scop: "Citirea componentelor RGB și HSV ale culorilor, conversia manuală RGB → HSV și → Y, segmentarea capacelor după culoare cu numărarea lor și compararea stabilității segmentării RGB și HSV la iluminare redusă.",
    relatii: "V = max(R, G, B); &nbsp; S = (V − min)/V; &nbsp; H = 60°(G − B)/(V − min) (V = R); &nbsp; Y = 0,299R + 0,587G + 0,114B; &nbsp; OpenCV: H/2, 255·S, V.",
    varianta: () => `Scena voastră: ${M2.CLASE.map(c => NUME[c].toLowerCase()).join(", ")} și portocaliu (distractor); pixelul de convertit: R = ${Cadru.P.px.R}, G = ${Cadru.P.px.G}, B = ${Cadru.P.px.B}.`,
    indicatii: "Dați intervalele H, S, V alese pentru fiecare clasă, explicați intervalul circular al roșului, comparați RGB cu HSV la 50 %, discutați separarea galben – portocaliu și efectul reflexiilor asupra saturației…"
  },
  subsol: "Imaginea color este sintetică: capace cu umbrire, reflexie speculară, gradient de iluminare și zgomot pe fiecare canal. Conversiile urmează convenția OpenCV (H 0…179, S și V 0…255); obiectele cu aria sub 60 px nu se numără.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="652" height="240" style="cursor:crosshair" aria-label="Imaginea color (stânga) și masca (dreapta)"></canvas>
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
      <label class="bifa"><input type="checkbox" id="ck-led"> Inelul LED alb reglat fără a-l privi direct</label>
      <h2>Iluminarea și masca</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <div class="rand-butoane"><label class="bifa"><input type="radio" name="lum" value="1" checked> 100 %</label><label class="bifa"><input type="radio" name="lum" value="0.5"> 50 %</label></div>
      <div class="rand-butoane"><label class="bifa"><input type="radio" name="sp" value="hsv" checked> HSV</label><label class="bifa"><input type="radio" name="sp" value="rgb"> RGB</label></div>
      <label class="camp">Clasa <select id="in-cls"><option value="rosu">roșu</option><option value="verde">verde</option><option value="albastru">albastru</option><option value="galben">galben</option></select></label>
      ${[0, 1, 2].map(k => `<div class="camp"><b id="et-${k}"></b> min / max
        <span class="inline"><input type="range" id="in-${k}a" min="0" max="255" value="0"><output id="o-${k}a">0</output></span>
        <span class="inline"><input type="range" id="in-${k}b" min="0" max="255" value="255"><output id="o-${k}b">255</output></span></div>`).join("")}
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $$("input[name=lum]").forEach(i => i.addEventListener("change", () => { sim.L = +i.value; if (sim.probe) { const img = imagine(), p = sim.probe, j = 3 * (p.y * W + p.x); Object.assign(p, { R: img[j], G: img[j + 1], B: img[j + 2] }); p.h = M2.hsv(p.R, p.G, p.B); } sincron(); ruleaza(); }));
      $$("input[name=sp]").forEach(i => i.addEventListener("change", () => { sim.sp = i.value; sincron(); ruleaza(); }));
      $("#in-cls").addEventListener("change", e => { sim.c = e.target.value; sincron(); ruleaza(); });
      [0, 1, 2].forEach(k => ["a", "b"].forEach((e, j) => $(`#in-${k}${e}`).addEventListener("input", ev => { sim.I[sim.c][sim.sp][k][j] = +ev.target.value; $(`#o-${k}${e}`).textContent = ev.target.value; ruleazaCurand(); })));
      $("#cv-scena").addEventListener("click", sonda);
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza(); C.stare(1, "Cameră color 320 × 240 px", "inc");
    },
    aplicaEval() { sim.cache = {}; sim.probe = null; if ($("#cv-scena")) { sincron(); ruleaza(); } },
    reset() { sim.cache = {}; },
    formule() { const p = sim.probe; if (!p) return []; const mn = Math.min(p.R, p.G, p.B), V = Math.max(p.R, p.G, p.B); return [["Sonda (2.1)–(2.4)", `V = ${V}/255 = ${fmt(V / 255, 3)}; S = (${V} − ${mn})/${V} = ${fmt(p.h.Sn, 3)} → ${p.h.S}; H = ${fmt(p.h.Hg, 1)}° → ${p.h.H}; Y = <b>${fmt(p.h.Y, 1)}</b>`]]; }
  }
});
