/* API – Lucrarea 14. Evaluarea portofoliului de lucrări și aplicația de inspecție realizată în echipă.
   Simulator: lanțul complet de prelucrare (prefiltru → binarizare → morfologie → etichetare → filtru de arie → reguli de clasificare →
   măsurare în mm), reglat pe imaginea de reglaj și verificat pe imaginea nouă: precizie, sensibilitate, F1 și eroarea dimensională. */
"use strict";
const M14 = MODELE["api-l14"], W = VIZ.W, H = VIZ.H, CLASE = M14.CLASE, NUME = M14.NUME;
VIZ.setDMC(false);
const COL = { "saiba-mare": "#30b0ff", "saiba-mica": "#34c759", piulita: "#ff9500", placa: "#af52de", zgomot: "#8e8e93" };
const PRE = [["fara", "Fără prefiltru"], ["gauss", "Gauss 5 × 5"], ["median", "Median 5 × 5"]], MORF = [["fara", "Fără"], ["deschidere", "Deschidere 3 × 3"], ["inchidere", "Închidere 3 × 3"]];
const LUCRARI = ["Sistemul de viziune și achiziția", "Spații de culoare", "Histograma și operațiile punctuale", "Filtrarea spațială", "Transformata Fourier 2D", "Detecția muchiilor", "Segmentarea", "Morfologie matematică", "Analiza obiectelor (blob)", "Calibrarea și măsurarea", "Localizarea pieselor", "Coduri de bare, QR, OCR", "Învățarea profundă pentru inspecție"];
const sim = { scena: "B", pre: "fara", pragAuto: true, prag: 115, morf: "fara", vedere: "orig", reg: { Amin: 0, Amare: 3800, Aplaca: 6000, C: 0.88 }, img: null, cheie: "", rez: null };
const P = () => Cadru.P;

function imagine() {
  const cheie = P().seed + "|" + sim.scena;
  if (cheie !== sim.cheie) { const sc = P()[sim.scena]; sim.img = VIZ.randeaza({ P: P(), piese: sc.obiecte.concat(sc.pete), sine: [], pixeli: sc.pixeli }); sim.cheie = cheie; }
  return sim.img;
}
function eroziune(b) { const o = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (b[i] && b[i - 1] && b[i + 1] && b[i - W] && b[i + W] && b[i - W - 1] && b[i - W + 1] && b[i + W - 1] && b[i + W + 1]) o[i] = 1; } return o; }
function dilatare(b) { const o = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (b[i] || b[i - 1] || b[i + 1] || b[i - W] || b[i + W] || b[i - W - 1] || b[i - W + 1] || b[i + W - 1] || b[i + W + 1]) o[i] = 1; } return o; }
function clasifica(o) { const r = sim.reg; if (o.A < r.Amin) return "zgomot"; if (o.A > r.Aplaca) return "placa"; if (o.A > r.Amare) return "saiba-mare"; return o.C >= r.C ? "saiba-mica" : "piulita"; }
function adevar(o) { const sc = P()[sim.scena]; let best = null, d = 1e9; sc.obiecte.forEach(q => { const e = Math.hypot(q.x - o.cx, q.y - o.cy); if (e < d) { d = e; best = q; } }); return best && d < 12 ? best.tip : "zgomot"; }

function ruleaza() {
  const t0 = performance.now(); let g = imagine();
  if (sim.pre === "gauss") g = VIZ.gauss5(g, W, H); else if (sim.pre === "median") g = VIZ.median5(g, W, H);
  const T = sim.pragAuto ? VIZ.otsu(g) : sim.prag; let bin = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) bin[i] = g[i] > T ? 1 : 0;
  if (sim.morf === "deschidere") bin = dilatare(eroziune(bin)); else if (sim.morf === "inchidere") bin = eroziune(dilatare(bin));
  const C = VIZ.componente(bin, 8);
  const ob = C.comp.map(c => { const p = c.arie >= 3 ? VIZ.proprietati(C.et, c) : { id: c.id, A: c.arie, P: c.arie * 2, Ac: 0, C: 0, cx: c.px.reduce((s, p) => s + p % W, 0) / c.arie, cy: c.px.reduce((s, p) => s + ((p / W) | 0), 0) / c.arie, theta: 0, E: 1, contur: c.px.map(p => [p % W, (p / W) | 0]), bbox: [c.x0, c.y0, c.x1, c.y1] }; p.clasa = clasifica(p); p.real = p.clasa === "zgomot" ? null : adevar(p); p.corect = p.clasa !== "zgomot" && p.real === p.clasa; return p; });
  const valide = ob.filter(o => o.clasa !== "zgomot"), reale = M14.numara(P()[sim.scena]), pob = P().pob;
  const st = {}; CLASE.forEach(k => st[k] = { det: valide.filter(o => o.clasa === k).length, ok: valide.filter(o => o.clasa === k && o.corect).length, real: reale[k] });
  const mari = valide.filter(o => o.clasa === "saiba-mare" && o.corect), dmm = mari.length ? mari.reduce((s, o) => s + Math.max(o.bbox[2] - o.bbox[0] + 1, o.bbox[3] - o.bbox[1] + 1), 0) / mari.length * pob : NaN;
  const TP = CLASE.reduce((s, k) => s + st[k].ok, 0), DET = CLASE.reduce((s, k) => s + st[k].det, 0), REAL = CLASE.reduce((s, k) => s + st[k].real, 0);
  sim.rez = { T, bin, et: C.et, ob, valide, st, dmm, TP, DET, REAL, F1: DET + REAL ? 2 * TP / (DET + REAL) : 0, ms: performance.now() - t0 };
  if (!sim.pragAuto) $("#val-prag").textContent = T; else { $("#in-prag").value = T; $("#val-prag").textContent = T + " (Otsu)"; }
  deseneaza(); afisaje(); indiciu();
}
let _t = 0; const curand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 90); };

function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return; let g;
  if (sim.vedere === "bin") g = laCanvas(cv, r.bin, W, H, v => v ? [236, 240, 245] : [16, 22, 30]); else g = laCanvas(cv, sim.img, W, H);
  r.ob.forEach(o => { const z = o.clasa === "zgomot"; g.strokeStyle = z ? COL.zgomot : (o.corect ? "#27d07a" : "#ff5a5a"); g.lineWidth = z ? 1 : 2.5; if (z) g.setLineDash([3, 3]); g.beginPath(); g.rect(o.bbox[0] - 2, o.bbox[1] - 2, o.bbox[2] - o.bbox[0] + 5, o.bbox[3] - o.bbox[1] + 5); g.stroke(); g.setLineDash([]);
    if (!z) text(g, NUME[o.clasa].split(" ")[0] + (o.clasa === "saiba-mare" ? ` ${fmt((Math.max(o.bbox[2] - o.bbox[0] + 1, o.bbox[3] - o.bbox[1] + 1)) * P().pob, 1)} mm` : ""), o.bbox[0], o.bbox[1] - 5, "#fff", o.corect ? "rgba(20,110,60,.85)" : "rgba(160,30,30,.85)"); });
  text(g, `${sim.scena === "B" ? "Imaginea nouă" : "Imaginea de reglaj"} · prag T = ${r.T} · ${r.valide.length} piese · F1 = ${fmt(r.F1, 2)} · ${fmt(r.ms, 0)} ms`, 8, H - 8);
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "Piese detectate / reale", `${r.DET} / ${r.REAL}`, "după filtrul de arie"); A(2, "Corect clasificate", r.TP, `din ${r.DET} detectate`);
  A(3, "F1 global", fmt(r.F1, 3), "2TP/(det + real)"); A(4, "Ø șaibă mare măsurat", Number.isFinite(r.dmm) ? fmt(r.dmm, 2) : "—", `mm (nominal ${fmt(M14.DNMM, 2)})`);
}
function indiciu() {
  const el = $("#indiciu"); if (!el || !sim.rez) return; const r = sim.rez; let t;
  if (sim.scena === "A") t = "Reglați lanțul pe imaginea de reglaj până când toate piesele au chenar verde; apoi treceți pe imaginea nouă.";
  else if (r.F1 < 0.9) t = "Pe imaginea nouă încă există erori (chenar roșu / piese ratate): reveniți la reglaj sau schimbați lanțul.";
  else t = "Lanțul funcționează pe imaginea nouă: înregistrați rezultatele (Tabelele 14.1–14.3).";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez;
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (sim.scena !== "B") { msg.textContent = "Rezultatele se înregistrează pe imaginea nouă (verificarea lanțului)."; return; }
  const cel = [{ t: "t1", r: "cfg", c: "pre", v: PRE.find(p => p[0] === sim.pre)[1] }, { t: "t1", r: "cfg", c: "T", v: String(r.T) }, { t: "t1", r: "cfg", c: "morf", v: MORF.find(p => p[0] === sim.morf)[1] }, { t: "t1", r: "cfg", c: "Amin", v: String(sim.reg.Amin) }];
  CLASE.forEach(k => cel.push({ t: "t2", r: k, c: "real", v: String(r.st[k].real) }, { t: "t2", r: k, c: "det", v: String(r.st[k].det) }, { t: "t2", r: k, c: "ok", v: String(r.st[k].ok) }));
  if (Number.isFinite(r.dmm)) cel.push({ t: "t3", r: "mare", c: "dm", v: r.dmm.toFixed(2) });
  if (C.inregistreaza(ev, { log: { pre: sim.pre, morf: sim.morf, T: r.T, reg: Object.assign({}, sim.reg), TP: r.TP, DET: r.DET, REAL: r.REAL, F1: +r.F1.toFixed(3), dmm: +r.dmm.toFixed(3) }, celule: cel })) { msg.textContent = `Înregistrat (${cel.length} valori).`; C.mesajTemporar("Valorile au fost trecute în Tabelele 14.1–14.3.", ""); indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL14(D) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t2: {}, t3: {}, t4: {} }, dn = num(D.date.dn);
  let TP = 0, DET = 0, REAL = 0, n2 = 0; const pP = [], pR = [];
  CLASE.forEach((k, i) => { const real = v("t2", k, "real"), det = v("t2", k, "det"), ok = v("t2", k, "ok"); if (![real, det, ok].every(Number.isFinite)) { cel.t2[k] = {}; return; }
    const pr = det ? ok / det : 0, se = real ? ok / real : 0; cel.t2[k] = { p: fmt(pr, 2), s: fmt(se, 2) }; TP += ok; DET += det; REAL += real; n2++; pP.push([i + 1, pr]); pR.push([i + 1, se]); });
  const F1 = DET + REAL ? 2 * TP / (DET + REAL) : NaN, dm = v("t3", "mare", "dm");
  cel.t3.mare = Number.isFinite(dm) ? { e: fmt(dm - dn, 2), er: fmt((dm - dn) / dn * 100, 1) } : {};
  let nr = 0, S = 0, nn = 0; LUCRARI.forEach((_, i) => { const k = "l" + (i + 1), p = (D.t.t4[k] || {}).pred, nt = v("t4", k, "nota"); if (p === "Da") nr++; if (Number.isFinite(nt)) { S += nt; nn++; } });
  const medie = nn ? S / nn : NaN;
  const rez = [["Piese detectate corect / detectate / reale", n2 ? `${TP} / ${DET} / ${REAL}` : "—"], ["Scorul F1 global al aplicației", Number.isFinite(F1) ? fmt(F1, 3) : "—"], ["Eroarea de măsurare a șaibei mari", Number.isFinite(dm) ? `${fmt(dm - dn, 2)} mm (${fmt((dm - dn) / dn * 100, 1)} %)` : "—"], ["Referate predate / media notelor", `${nr} din ${LUCRARI.length}` + (Number.isFinite(medie) ? ` · ${fmt(medie, 2)}` : "")]];
  const ver = []; if (n2 === 4) ver.push({ tip: F1 >= 0.9 ? "ok" : "atentie", text: F1 >= 0.9 ? `Aplicația atinge F1 = ${fmt(F1, 2)} pe imaginea nouă: lanțul se generalizează.` : `F1 = ${fmt(F1, 2)} < 0,90: lanțul reglat pe imaginea de reglaj nu se generalizează – reluați reglajul.` });
  if (Number.isFinite(dm)) ver.push({ tip: Math.abs(dm - dn) / dn < 0.02 ? "ok" : "atentie", text: `Eroarea dimensională ${fmt((dm - dn) / dn * 100, 1)} % (rezoluția de 1 px = ${fmt(num(D.date.pob), 3)} mm ≈ ${fmt(num(D.date.pob) / dn * 100, 1)} % din diametru).` });
  if (nr < LUCRARI.length) ver.push({ tip: "atentie", text: `Portofoliul este incomplet: ${LUCRARI.length - nr} referate nepredate.` });
  return { celule: cel, rele: {}, rezultate: rez, verdicte: ver, titluGrafic: "Precizia și sensibilitatea pe clase (imaginea nouă)", grafic: { xmin: 0.5, xmax: 4.5, xticks: [1, 2, 3, 4], ymin: 0, ymax: 1.05, yticks: [0, 0.25, 0.5, 0.75, 1], xlab: "clasa (1 șaibă mare · 2 șaibă mică · 3 piuliță · 4 plăcuță)", ylab: "valoare", serii: [{ tip: "pct", pts: pP, culoare: 0, r: 6 }, { tip: "pct", pts: pR, culoare: 1, r: 6 }] }, legenda: [["precizie", "var(--serie-0)", "pct"], ["sensibilitate", "var(--serie-1)", "pct"]], principal: { eticheta: "F1", valoare: Number.isFinite(F1) ? +F1.toFixed(3) : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>În lucrul în echipă, fiecare membru verifică montajul înainte de pornire; modificările se fac numai cu alimentarea oprită.</li></ul></div>
<h2>14.1. Scopul lucrării</h2>
<p>Lucrarea încheie semestrul: se predă portofoliul (referatele lucrărilor 1–13) și se prezintă o <b>aplicație de inspecție</b> realizată în echipă, care combină metodele studiate. În simulator, lanțul de prelucrare se reglează pe imaginea de reglaj și se verifică pe imaginea nouă, ca într-o aplicație industrială reală.</p>
<h2>14.2. Lanțul de inspecție</h2>
<p>O aplicație de viziune industrială are, în general, aceleași blocuri: <b>achiziție</b> (cameră, obiectiv, iluminare – lucrarea 1), <b>prelucrare preliminară</b> (corecția contrastului, filtrarea zgomotului – lucrările 3–5), <b>segmentare</b> (prag Otsu/adaptiv – lucrarea 7), <b>curățare morfologică</b> (deschidere, închidere – lucrarea 8), <b>analiza obiectelor</b> (etichetare, arie, circularitate – lucrarea 9), <b>decizie</b> (reguli sau clasificator – lucrările 9 și 13) și <b>măsurare</b> în mm după calibrare (lucrarea 10).</p>
<h2>14.3. Evaluarea rezultatelor</h2>
<p>Pentru fiecare clasă se numără piesele detectate (<i>det</i>), cele corect clasificate (<i>ok</i>) și cele reale (<i>real</i>):</p>
${EC("Precizia = ok / det, &nbsp; Sensibilitatea = ok / real", "14.1")}
${EC("F1 = 2·TP / (det + real)", "14.2")}
<p>Eroarea dimensională se raportează la mărimea unui pixel: un obiect măsurat în pixeli are incertitudinea de cel puțin ±½ px ≈ ±½ p<sub>ob</sub>; aria se transformă în mm² cu p<sub>ob</sub>², iar diametrul – cu p<sub>ob</sub>.</p>
<h2>14.4. Cum se lucrează</h2>
<ol><li>Pe <b>imaginea de reglaj</b> alegeți prefiltrul, pragul și morfologia, apoi reglați filtrul de arie și regulile până toate piesele au chenar verde.</li>
<li>Treceți pe <b>imaginea nouă</b> și verificați dacă lanțul se generalizează (F1 ≥ 0,90); dacă nu, reveniți la reglaj.</li>
<li>Apăsați <b>Înregistrează</b>: se completează Tabelele 14.1–14.3.</li>
<li>Completați <b>Tabelul 14.4 (portofoliul)</b>: pentru fiecare lucrare, dacă referatul a fost predat și nota.</li></ol>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat</h2>
<p>O aplicație detectează 7 piese, dintre care 6 corect clasificate; în imagine sunt 8 piese reale. Atunci: precizia = 6/7 = 0,857; sensibilitatea = 6/8 = 0,750; F1 = 2·6/(7 + 8) = 0,800.</p>
<p>Șaiba mare are Ø nominal 80 px; cu p<sub>ob</sub> = 0,1406 mm/px: 80·0,1406 = 11,25 mm. Dacă se măsoară 81 px: 11,39 mm (eroare +0,14 mm = 1,3 %).</p>
<div class="problema"><h3>Problema 1</h3><p>Un sistem inspectează 200 de piese: 20 sunt NOK. Sistemul respinge 22 de piese, dintre care 18 sunt NOK. Calculați precizia, sensibilitatea și numărul de piese NOK ratate.</p>
<details class="sol"><summary>Rezolvare</summary><p>Precizia = 18/22 = 0,818; sensibilitatea = 18/20 = 0,90; NOK ratate = 20 − 18 = 2 (false negative); false pozitive = 22 − 18 = 4.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Rezoluția spațială a sistemului este 0,1406 mm/px. Ce toleranță dimensională minimă poate fi verificată fiabil pe un diametru măsurat în pixeli, dacă se cere ca incertitudinea de cuantizare să fie sub 10 % din toleranță?</p>
<details class="sol"><summary>Rezolvare</summary><p>Incertitudinea de cuantizare ≈ ±0,5 px = ±0,07 mm; toleranța ≥ 10·0,07 ≈ 0,7 mm (±0,35 mm). Pentru toleranțe mai strânse se mărește rezoluția (obiectiv/senzor) sau se folosește precizia subpixel.</p></details></div>`;
}
const INTREBARI = [
  ["Care sunt blocurile unei aplicații de inspecție vizuală și în ce ordine se așază?", "Achiziție (cameră, obiectiv, iluminare) → prelucrare preliminară → segmentare → curățare morfologică → analiza obiectelor → decizie → măsurare/comunicare cu PLC sau robot."],
  ["De ce se verifică lanțul pe o imagine nouă, nu doar pe cea de reglaj?", "Pe imaginea de reglaj parametrii se pot supraajusta; verificarea pe date noi arată dacă regulile se generalizează."],
  ["Ce arată precizia și sensibilitatea și când este mai importantă fiecare?", "Precizia – câte dintre piesele respinse chiar sunt defecte; sensibilitatea – câte dintre defecte sunt prinse. La inspecția de siguranță se urmărește sensibilitatea mare."],
  ["Ce limitează precizia unei măsurări dimensionale din imagine?", "Mărimea pixelului (p<sub>ob</sub>), distorsiunea obiectivului, calibrarea, iluminarea și metoda de detecție a muchiei."]
];
const TEST = [
  { q: "O aplicație detectează 10 piese, 8 corect; în imagine sunt 12 piese reale. Sensibilitatea este:", o: ["0,80", "0,67", "0,83", "1,0"], c: 1, e: "8/12 = 0,67 (precizia este 8/10 = 0,80)." },
  { q: "F1 pentru TP = 8, det = 10, real = 12 este:", o: ["0,73", "0,80", "0,67", "0,90"], c: 0, e: "2·8/(10 + 12) = 0,727." },
  { q: "Pentru eliminarea punctelor izolate din imaginea binară se folosește:", o: ["deschiderea", "închiderea", "dilatarea", "gradientul morfologic"], c: 0, e: "Deschiderea elimină obiectele mai mici decât elementul structural." },
  { q: "Cu p<sub>ob</sub> = 0,14 mm/px, o muchie cu incertitudine de ±1 px are incertitudinea:", o: ["±0,14 mm", "±1,4 mm", "±0,014 mm", "±0,7 mm"], c: 0, e: "1 px · 0,14 mm/px." },
  { q: "Regulile reglate pe imaginea de reglaj dau F1 mic pe imaginea nouă. Cauza probabilă:", o: ["supraajustarea pragurilor", "camera defectă", "lipsa unui calculator", "tensiunea rețelei"], c: 0, e: "Parametrii prea specifici nu se generalizează." }
];
const SLIDERE = [["Amin", "A<sub>min</sub> – filtrul de zgomot [px]", 0, 1500, 10, "Componentele mai mici sunt respinse ca zgomot."], ["Amare", "A<sub>mare</sub> – peste: șaibă mare [px]", 1000, 6000, 50, "Peste această arie: șaibă mare."], ["Aplaca", "A<sub>placă</sub> – peste: plăcuță [px]", 4000, 12000, 100, "Peste această arie: plăcuță."], ["C", "C<sub>prag</sub> – circularitatea", 0.6, 1, 0.01, "Sub prag: piuliță."]];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 14, cod: "api-l14",
  titlu: "Evaluarea portofoliului de lucrări de laborator și prezentarea unei aplicații de inspecție realizate în echipă",
  scurt: "Portofoliul și aplicația de inspecție",
  subtitlu: "Laborator virtual – lanțul complet de inspecție reglat pe imaginea de reglaj și verificat pe imaginea nouă; portofoliul lucrărilor 1–13",
  parametri: M14.parametri,
  parametriDemo() { return M14.parametri(20261001); },
  date: [{ k: "pob", et: "p<sub>ob</sub> [mm/px]", v: M14.POB, fix: true }, { k: "dn", et: "Ø nominal șaibă mare [mm]", v: +M14.DNMM.toFixed(3), fix: true }],
  tabele: [
    { id: "t1", titlu: "Tabelul 14.1. Lanțul de prelucrare folosit", antetRand: "", randuri: [{ k: "cfg", et: "Configurația aleasă" }],
      coloane: [{ k: "pre", t: "Prefiltru", intrare: true, tip: "select", optiuni: PRE.map(p => p[1]), manualEval: true }, { k: "T", t: "Prag T", intrare: true }, { k: "morf", t: "Morfologie", intrare: true, tip: "select", optiuni: MORF.map(p => p[1]), manualEval: true }, { k: "Amin", t: "A<sub>min</sub> [px]", intrare: true }] },
    { id: "t2", titlu: "Tabelul 14.2. Rezultatele pe imaginea nouă", antetRand: "Clasa", randuri: CLASE.map(k => ({ k, et: NUME[k] })),
      coloane: [{ k: "real", t: "Reale", intrare: true }, { k: "det", t: "Detectate", intrare: true }, { k: "ok", t: "Corect clasificate", intrare: true }, { k: "p", t: "Precizia", f: "ok/det" }, { k: "s", t: "Sensibilitatea", f: "ok/real" }] },
    { id: "t3", titlu: "Tabelul 14.3. Măsurarea dimensională", antetRand: "Piesa", randuri: [{ k: "mare", et: "Șaibă mare (Ø exterior)" }],
      coloane: [{ k: "dm", t: "Ø măsurat [mm]", intrare: true }, { k: "e", t: "Eroarea [mm]", f: "Ø<sub>m</sub> − Ø<sub>nom</sub>" }, { k: "er", t: "Eroarea [%]", f: "e/Ø<sub>nom</sub>" }] },
    { id: "t4", titlu: "Tabelul 14.4. Portofoliul de referate", antetRand: "Lucrarea", randuri: LUCRARI.map((t, i) => ({ k: "l" + (i + 1), et: `L${i + 1} – ${t}` })),
      coloane: [{ k: "pred", t: "Referat predat", intrare: true, tip: "select", optiuni: ["Da", "Nu"], manualEval: true }, { k: "nota", t: "Nota", intrare: true, manualEval: true }] }
  ],
  calculeaza: calculeazaL14, inaltimeGrafic: 320,
  intrebari() {
    return [
      { id: "q1", u: "", text: "Numărul total de piese reale din imaginea voastră nouă:", textSimplu: "Piese reale în imaginea nouă" },
      { id: "q2", u: "", text: "Scorul F1 global obținut pe imaginea nouă (Tabelul 14.2):", textSimplu: "F1 global" },
      { id: "q3", u: "mm", text: "Diametrul exterior măsurat al șaibei mari:", textSimplu: "Ø șaibă mare măsurat" },
      { id: "q4", u: "px", text: "Valoarea pragului de binarizare folosit:", textSimplu: "Pragul T" }
    ];
  },
  cerinte(D) {
    const l = []; if (D.t.t1.cfg.T === "") l.push("Tabelul 14.1: configurația lanțului");
    if (CLASE.some(k => D.t.t2[k].det === "")) l.push("Tabelul 14.2: rezultatele pe imaginea nouă");
    if (D.t.t3.mare.dm === "") l.push("Tabelul 14.3: diametrul măsurat");
    const n = LUCRARI.filter((_, i) => D.t.t4["l" + (i + 1)].pred === "").length; if (n) l.push(`Tabelul 14.4: ${LUCRARI.length - n}/${LUCRARI.length} lucrări completate`);
    return l;
  },
  exemplu(D) {
    Object.assign(D.t.t1.cfg, { pre: PRE[1][1], T: "115", morf: MORF[1][1], Amin: "300" });
    [["saiba-mare", 3, 3, 3], ["saiba-mica", 2, 2, 2], ["piulita", 1, 1, 1], ["placa", 1, 1, 1]].forEach(([k, r, d, o]) => Object.assign(D.t.t2[k], { real: String(r), det: String(d), ok: String(o) }));
    D.t.t3.mare.dm = "11.30";
    LUCRARI.forEach((_, i) => Object.assign(D.t.t4["l" + (i + 1)], { pred: "Da", nota: "9" }));
  },
  referat: {
    scop: "Integrarea metodelor studiate într-o aplicație de inspecție vizuală (prelucrare preliminară, segmentare, morfologie, analiza obiectelor, reguli de decizie, măsurare în mm), evaluarea ei cantitativă (precizie, sensibilitate, F1, eroare dimensională) și întocmirea portofoliului lucrărilor de laborator.",
    relatii: "Precizia = ok/det; &nbsp; Sensibilitatea = ok/real; &nbsp; F1 = 2·TP/(det + real); &nbsp; Ø [mm] = Ø [px]·p<sub>ob</sub>; &nbsp; incertitudinea de cuantizare ≈ ±½·p<sub>ob</sub>.",
    varianta: () => "Imaginea de reglaj și imaginea nouă (piese, pete, iluminare, zgomot) sunt individuale, ca în lucrarea 9.",
    indicatii: "Descrieți aplicația (blocurile alese și lucrarea din care provine fiecare), parametrii reglați, rezultatele pe imaginea nouă, comparația cu imaginea de reglaj, limitele (iluminare, zgomot, piese în contact) și îmbunătățirile posibile; atașați lista referatelor 1–13…"
  },
  subsol: "Imaginile sunt sintetice, ca în lucrarea 9; prelucrările rulează în browser ca în OpenCV. Echipa prezintă aplicația la ultima ședință.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="512" height="384" aria-label="Imaginea pieselor cu rezultatul inspecției"></canvas>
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
      <h2>Lanțul de inspecție</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="bifa"><input type="radio" name="scena" value="A"> Imaginea de reglaj</label>
      <label class="bifa"><input type="radio" name="scena" value="B" checked> Imaginea nouă (verificare)</label>
      <label class="camp">Vederea <select id="in-vedere"><option value="orig">imaginea cu rezultatul</option><option value="bin">imaginea binară</option></select></label>
      <label class="camp">Prefiltru <select id="sel-pre">${PRE.map(([k, t]) => `<option value="${k}"${k === sim.pre ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="bifa"><input type="checkbox" id="ck-otsu" checked> Pragul Otsu (automat)</label>
      <label class="camp">Pragul manual T <span class="inline"><input type="range" id="in-prag" min="40" max="220" step="1" value="115" disabled><output id="val-prag">115</output></span></label>
      <label class="camp">Morfologie <select id="sel-morf">${MORF.map(([k, t]) => `<option value="${k}"${k === sim.morf ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      <h2>Filtrul și regulile</h2>
      <div id="slidere"></div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $("#slidere").innerHTML = SLIDERE.map(([k, et, a, b, p, tt]) => `<label class="camp" title="${esc(tt)}">${et} <span class="inline"><input type="range" data-r="${k}" min="${a}" max="${b}" step="${p}" value="${sim.reg[k]}"><output data-o="${k}">${String(sim.reg[k]).replace(".", ",")}</output></span></label>`).join("");
      $$("#slidere input").forEach(i => i.addEventListener("input", () => { sim.reg[i.dataset.r] = +i.value; $(`output[data-o="${i.dataset.r}"]`).textContent = i.value.replace(".", ","); curand(); }));
      $$("input[name=scena]").forEach(i => i.addEventListener("change", () => { sim.scena = i.value; ruleaza(); C.stare(2, sim.scena === "A" ? "Imaginea de reglaj" : "Imaginea nouă", ""); }));
      $("#in-vedere").addEventListener("change", e => { sim.vedere = e.target.value; deseneaza(); });
      $("#sel-pre").addEventListener("change", e => { sim.pre = e.target.value; ruleaza(); }); $("#sel-morf").addEventListener("change", e => { sim.morf = e.target.value; ruleaza(); });
      $("#ck-otsu").addEventListener("change", e => { sim.pragAuto = e.target.checked; $("#in-prag").disabled = sim.pragAuto; ruleaza(); });
      $("#in-prag").addEventListener("input", e => { sim.prag = +e.target.value; curand(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      ruleaza(); C.stare(1, "Imagine 512 × 384 px · p_ob = 0,1406 mm/px", "inc"); C.stare(2, "Imaginea nouă", "");
    },
    aplicaEval() { sim.cheie = ""; if ($("#cv-scena")) ruleaza(); },
    reset() { sim.cheie = ""; },
    formule() { const r = sim.rez; if (!r) return []; return [["Precizia globală (14.1)", `${r.TP}/${r.DET} = <b>${fmt(r.DET ? r.TP / r.DET : 0, 3)}</b>`], ["Sensibilitatea globală (14.1)", `${r.TP}/${r.REAL} = <b>${fmt(r.REAL ? r.TP / r.REAL : 0, 3)}</b>`], ["F1 (14.2)", `2·${r.TP}/(${r.DET} + ${r.REAL}) = <b>${fmt(r.F1, 3)}</b>`]]; }
  }
});
