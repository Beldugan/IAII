/* ST – Lucrarea 2. Caracteristicile statice ale traductoarelor și incertitudinea de măsurare.
   Traductor de presiune 0…10 bar cu ieșire în mV: sensibilitate, neliniaritate, histerezis și zgomot individuale. */
"use strict";
const PT = [["p0", 0], ["p2", 2], ["p4", 4], ["p6", 6], ["p8", 8], ["p10", 10]], NS = 10;

function parametri(seed) {
  const r = mulberry32((seed ^ 0x2b3c4d) >>> 0);
  return { seed, S: ind(r, 9.8, 10.2), y0: ind(r, -0.25, 0.5), bow: ind(r, 0.012, 0.024), hy: ind(r, 0.25, 0.5), sg: ind(r, 0.03, 0.07), q: 0.01 };
}
const adevarat = (P, p, dir) => P.y0 + P.S * p + P.bow * p * (10 - p) + (dir === "up" ? -1 : 1) * P.hy / 2 * Math.sin(Math.PI * p / 10);
const citire = (P, p, dir, z) => Math.round((adevarat(P, p, dir) + z * P.sg) / P.q) * P.q;

function calculeaza(D) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {} }, xs = [], yc = [], yd = [], sc = [];
  PT.forEach(([k, p]) => { const a = v("t1", k, "yc"), b = v("t1", k, "yd"); if (Number.isFinite(a)) { xs.push(p); yc.push(a); } if (Number.isFinite(b)) yd.push([p, b]); });
  let S = NaN, y0 = NaN, el = NaN, elc = NaN, eh = NaN, fso = NaN;
  if (xs.length >= 3) {
    const g = regresie(xs, yc); S = g.b; y0 = g.a; fso = Math.max(...yc) - Math.min(...yc);
    const dev = xs.map((x, i) => yc[i] - (y0 + S * x)); el = Math.max(...dev.map(Math.abs)) / fso * 100;
    const Sc = (yc[yc.length - 1] - yc[0]) / (xs[xs.length - 1] - xs[0]); elc = Math.max(...xs.map((x, i) => Math.abs(yc[i] - (yc[0] + Sc * (x - xs[0]))))) / fso * 100;
    PT.forEach(([k, p]) => { const a = v("t1", k, "yc"), b = v("t1", k, "yd"), i = xs.indexOf(p); cel.t1[k] = { dev: i >= 0 ? fmt(yc[i] - (y0 + S * p), 3) : "", dh: Number.isFinite(a) && Number.isFinite(b) ? fmt(b - a, 3) : "" }; });
    const dh = PT.map(([k]) => Math.abs(v("t1", k, "yd") - v("t1", k, "yc"))).filter(Number.isFinite); if (dh.length) eh = Math.max(...dh) / fso * 100;
  }
  const m = v("t2", "a", "m"), s = v("t2", "a", "s"), q = P0().q, e = num(D.date.e);
  let U = NaN; if (Number.isFinite(s) && Number.isFinite(e)) { const uA = s / Math.sqrt(NS), uB1 = q / (2 * Math.sqrt(3)), uB2 = e / Math.sqrt(3); cel.t2.a = { ua: fmt(uA, 4), ub1: fmt(uB1, 4), ub2: fmt(uB2, 4), uc: fmt(Math.hypot(uA, uB1, uB2), 4), U: fmt(2 * Math.hypot(uA, uB1, uB2), 3) }; U = 2 * Math.hypot(uA, uB1, uB2); }
  const rez = [["Sensibilitatea S (dreapta LSQ)", Number.isFinite(S) ? `${fmt(S, 3)} mV/bar` : "—"], ["Termenul liber y<sub>0</sub>", Number.isFinite(y0) ? `${fmt(y0, 3)} mV` : "—"], ["Neliniaritatea față de dreapta LSQ", Number.isFinite(el) ? `${fmt(el, 2)} % FS` : "—"], ["Neliniaritatea față de dreapta prin capete", Number.isFinite(elc) ? `${fmt(elc, 2)} % FS` : "—"], ["Histerezisul", Number.isFinite(eh) ? `${fmt(eh, 2)} % FS` : "—"], ["Incertitudinea extinsă la 5 bar (k = 2)", Number.isFinite(U) ? `± ${fmt(U, 3)} mV` : "—"]];
  const verdicte = []; if (Number.isFinite(el) && Number.isFinite(elc)) verdicte.push({ tip: "ok", text: `Neliniaritatea depinde de dreapta de referință: ${fmt(el, 2)} % față de LSQ și ${fmt(elc, 2)} % față de dreapta prin capete – de aceea dreapta trebuie precizată.` });
  if (Number.isFinite(U)) verdicte.push({ tip: "ok", text: "Incertitudinea este dominată de componenta de tip B (certificatul de etalonare): repetarea măsurării nu o îmbunătățește." });
  const ser = [{ tip: "pct", pts: xs.map((x, i) => [x, yc[i]]), culoare: 0 }, { tip: "pct", pts: yd, culoare: 1, gol: true }]; if (Number.isFinite(S)) ser.unshift({ tip: "linie", pts: [[0, y0], [10, y0 + 10 * S]], culoare: 2, punctat: true });
  return { celule: cel, rezultate: rez, verdicte, titluGrafic: "Caracteristica statică y(p) a traductorului", grafic: { xmin: 0, xmax: 10, ymin: 0, ymax: 105, xlab: "p [bar]", ylab: "y [mV]", serii: ser }, legenda: [["dreapta LSQ", "var(--serie-2)"], ["creștere", "var(--serie-0)", "pct"], ["descreștere", "var(--serie-1)", "gol"]], principal: { eticheta: "S", valoare: Number.isFinite(S) ? S : null } };
}
const P0 = () => Cadru.P;

STLab({
  nr: 2, cod: "st-l2", titlu: "Caracteristicile statice ale traductoarelor și incertitudinea de măsurare", scurt: "Caracteristici statice și incertitudine",
  subtitlu: "Laborator virtual – etalonarea unui traductor de presiune 0…10 bar: sensibilitate, neliniaritate, histerezis, incertitudine",
  parametri, stand: { dut: "pompa", cuTrad: true }, dut3d: I => ({ p: I.p }), dmm3d: (I, R) => ({ txt: fmt(R.y, 2), u: "mV" }), codPC: ["import numpy as np", "p = np.array([0, 2, 4, 6, 8, 10.0])", "yc = np.array([...])   # mV, creștere", "S, y0 = np.polyfit(p, yc, 1)", "fso = yc.max() - yc.min()", "dev = yc - (S * p + y0)", "print(f\"S = {S:.3f} mV/bar\")", "print(f\"eps_l = {abs(dev).max() / fso * 100:.2f} % FS\")"], etichetaScena: "Etalonarea traductorului de presiune",
  intrari: [{ k: "p", et: "Presiunea de referință p [bar]", min: 0, max: 10, step: 0.05, val: 0, d: 2 }],
  alegeri: [{ k: "dir", et: "Sensul de variație al presiunii", val: "up", opt: [["up", "Creștere (↑)"], ["down", "Descreștere (↓)"]] }],
  indiciu: "Aduceți presiunea la o treaptă (0, 2, …, 10 bar) <b>din sensul ales</b> și înregistrați. Histerezisul apare la parcurgerea în sens invers.",
  citeste(P, I, r) { return { y: citire(P, I.p, I.dir, gauss(r)) }; },
  afisaje: [{ t: "Manometru etalon", f: (R, I) => I.p, d: 2, u: "bar" }, { t: "Ieșirea traductorului", k: "y", d: 2, u: "mV" }, { t: "Sensul", f: (R, I) => (I.dir === "up" ? "↑ creștere" : "↓ descreștere") }],
  desen(g, W, H, P, I, R) {
    const tx = css("--text"), c0 = css("--serie-0"), c1 = css("--serie-1"), x0 = 40, x1 = W - 40, y = H / 2;
    g.strokeStyle = tx; g.lineWidth = 2; g.strokeRect(x0, y - 36, 130, 72); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText("Sursă de presiune", x0 + 65, y - 14); g.fillText(`${fmt(I.p, 2)} bar`, x0 + 65, y + 8);
    g.beginPath(); g.moveTo(x0 + 130, y); g.lineTo(W / 2 - 40, y); g.stroke(); g.strokeStyle = c0; g.strokeRect(W / 2 - 40, y - 36, 120, 72); g.fillStyle = tx; g.fillText("Traductor", W / 2 + 20, y - 8); g.fillText(`${fmt(R.y, 2)} mV`, W / 2 + 20, y + 14);
    g.strokeStyle = tx; g.beginPath(); g.moveTo(W / 2 + 80, y); g.lineTo(x1 - 130, y); g.stroke(); g.strokeStyle = c1; g.strokeRect(x1 - 130, y - 36, 130, 72); g.fillStyle = tx; g.fillText("ADS1115", x1 - 65, y - 8); g.fillText("A0–A1", x1 - 65, y + 14);
    const a = I.p / 10 * Math.PI; g.strokeStyle = tx; g.beginPath(); g.arc(x0 + 65, y + 90 - 8, 30, Math.PI, 2 * Math.PI); g.stroke(); g.strokeStyle = c1; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + 65, y + 82); g.lineTo(x0 + 65 + 26 * Math.cos(Math.PI + a), y + 82 + 26 * Math.sin(Math.PI + a)); g.stroke();
  },
  formule: (I, R, P) => [["Valoarea de referință", `p = <b>${fmt(I.p, 2)} bar</b>`], ["Ieșirea măsurată", `y = <b>${fmt(R.y, 2)} mV</b>`]],
  tabele: [
    { id: "t1", titlu: "Tabelul 2.1. Etalonarea traductorului (mV)", antetRand: "p [bar]", randuri: PT.map(([k, p]) => ({ k, et: String(p) })),
      coloane: [{ k: "yc", t: "y ↑ [mV]", intrare: true, neg: true }, { k: "yd", t: "y ↓ [mV]", intrare: true, neg: true }, { k: "dev", t: "Abatere față de LSQ [mV]", f: "y − (y<sub>0</sub> + S·p)" }, { k: "dh", t: "Histerezis y↓ − y↑ [mV]", f: "y<sub>d</sub> − y<sub>c</sub>" }] },
    { id: "t2", titlu: "Tabelul 2.2. Incertitudinea la p = 5 bar (10 citiri)", antetRand: "Seria", randuri: [{ k: "a", et: "5 bar" }],
      coloane: [{ k: "m", t: "Medie [mV]", intrare: true, neg: true }, { k: "s", t: "s [mV]", intrare: true }, { k: "ua", t: "u<sub>A</sub> [mV]", f: "s/√10" }, { k: "ub1", t: "u<sub>B1</sub> [mV]", f: "q/(2√3)" }, { k: "ub2", t: "u<sub>B2</sub> [mV]", f: "e<sub>lim</sub>/√3" }, { k: "uc", t: "u<sub>c</sub> [mV]", f: "√(u<sub>A</sub>² + u<sub>B1</sub>² + u<sub>B2</sub>²)" }, { k: "U", t: "U (k = 2) [mV]", f: "2·u<sub>c</sub>" }] }
  ],
  date: [{ k: "e", et: "Eroarea limită din certificat e<sub>lim</sub> [mV]", v: 0.1, fix: true }],
  calculeaza, comenziExtra: `<h2>Serie de ${NS} citiri la 5 bar</h2><button type="button" id="btn-serie">Înregistrează seria (Tabelul 2.2)</button>`,
  initExtra(C, sim) {
    $("#btn-serie").addEventListener("click", e => {
      const a = []; for (let i = 0; i < NS; i++) a.push(citire(C.P, 5, "up", gauss(sim.rnd)));
      const m = a.reduce((s, x) => s + x, 0) / NS, s = Math.sqrt(a.reduce((t, x) => t + (x - m) * (x - m), 0) / (NS - 1));
      if (C.inregistreaza(e, { log: { serie: 5, n: NS }, celule: [{ t: "t2", r: "a", c: "m", v: m.toFixed(3) }, { t: "t2", r: "a", c: "s", v: s.toFixed(4) }] })) $("#msg-inreg").textContent = "Seria de 10 citiri la 5 bar a fost înregistrată.";
    });
  },
  inregistrare(I, R) {
    const t = PT.find(([, p]) => Math.abs(I.p - p) < 0.06); if (!t) return { eroare: "Reglați presiunea la una din treptele 0, 2, 4, 6, 8, 10 bar (±0,05)." };
    return { log: { p: I.p, dir: I.dir, y: R.y }, celule: [{ t: "t1", r: t[0], c: I.dir === "up" ? "yc" : "yd", v: R.y.toFixed(2) }], mesaj: `p = ${t[1]} bar (${I.dir === "up" ? "↑" : "↓"}) înregistrat.` };
  },
  intrebari() { return [{ id: "q1", u: "mV/bar", text: "Sensibilitatea S (dreapta LSQ):", textSimplu: "S" }, { id: "q2", u: "% FS", text: "Neliniaritatea față de dreapta LSQ:", textSimplu: "eps_l LSQ" }, { id: "q3", u: "% FS", text: "Histerezisul maxim:", textSimplu: "eps_h" }, { id: "q4", u: "mV", text: "Incertitudinea extinsă U la 5 bar (k = 2):", textSimplu: "U" }]; },
  cerinte(D) { const l = []; const a = PT.filter(([k]) => D.t.t1[k].yc === "").length, b = PT.filter(([k]) => D.t.t1[k].yd === "").length; if (a) l.push(`Tabelul 2.1 (↑): ${6 - a}/6`); if (b) l.push(`Tabelul 2.1 (↓): ${6 - b}/6`); if (D.t.t2.a.s === "") l.push("Tabelul 2.2: seria de 10 citiri"); return l; },
  exemplu(D) { [[0.10, 0.35], [20.42, 20.80], [40.86, 41.30], [61.05, 61.48], [80.98, 81.30], [100.20, 100.20]].forEach(([a, b], i) => Object.assign(D.t.t1["p" + 2 * i], { yc: String(a), yd: String(b) })); Object.assign(D.t.t2.a, { m: "5.00", s: "0.0258" }); },
  referat: { scop: "Etalonarea unui traductor de presiune și determinarea sensibilității, a neliniarității (față de dreapta celor mai mici pătrate și față de dreapta prin capete), a histerezisului și a incertitudinii extinse a unei măsurări.", relatii: "S = (nΣxy − ΣxΣy)/(nΣx² − (Σx)²); &nbsp; ε<sub>l</sub> = max|y − (Sx + y<sub>0</sub>)|/FSO; &nbsp; ε<sub>h</sub> = max|y<sub>d</sub> − y<sub>c</sub>|/FSO; &nbsp; u<sub>c</sub> = √(u<sub>A</sub>² + u<sub>B1</sub>² + u<sub>B2</sub>²); &nbsp; U = 2u<sub>c</sub>.", varianta: () => "Sensibilitatea, neliniaritatea, histerezisul și zgomotul traductorului sunt individuale.", indicatii: "Comparați cele două drepte de referință, explicați histerezisul și precizați ce componentă domină incertitudinea și de ce repetarea nu o reduce…" },
  subsol: "Trecerea de la y(p) la presiune se face cu relația p = (y − y₀)/S. FSO = y(10 bar) − y(0).",
  teorie: `${NSSM()}
<h2>2.1. Caracteristica statică</h2><p>Caracteristica statică <i>y</i> = <i>f</i>(<i>x</i>) leagă ieșirea de intrare în regim staționar. Dreapta celor mai mici pătrate <i>y</i> = <i>Sx</i> + <i>y</i><sub>0</sub> are:</p>${EC("S = (nΣx<sub>i</sub>y<sub>i</sub> − Σx<sub>i</sub>Σy<sub>i</sub>)/(nΣx<sub>i</sub>² − (Σx<sub>i</sub>)²), &nbsp; y<sub>0</sub> = ȳ − S·x̄", "2.4")}
<h2>2.2. Neliniaritate și histerezis</h2><p>Neliniaritatea ε<sub>l</sub> = max|<i>y</i><sub>i</sub> − (<i>Sx</i><sub>i</sub> + <i>y</i><sub>0</sub>)|/FSO depinde de dreapta de referință (LSQ sau prin capete). Histerezisul ε<sub>h</sub> = max|<i>y</i><sub>d</sub> − <i>y</i><sub>c</sub>|/FSO, cu <i>y</i><sub>c</sub> la creștere și <i>y</i><sub>d</sub> la descreștere.</p>
<h2>2.3. Incertitudinea</h2><p>Tip A: <i>u</i><sub>A</sub> = <i>s</i>/√<i>N</i>. Tip B: din rezoluție, <i>u</i><sub>B1</sub> = <i>q</i>/(2√3), și din certificat, <i>u</i><sub>B2</sub> = <i>e</i><sub>lim</sub>/√3. Compunerea și extinderea:</p>${EC("u<sub>c</sub> = √(u<sub>A</sub>² + u<sub>B1</sub>² + u<sub>B2</sub>²), &nbsp; U = k·u<sub>c</sub>, &nbsp; k = 2", "2.x")}
${CODUL("Python – prelucrarea etalonării", `import numpy as np
x  = np.array([0, 2, 4, 6, 8, 10.0]); yc = np.array([0.10, 20.42, 40.86, 61.05, 80.98, 100.20])
S, y0 = np.polyfit(x, yc, 1); FSO = yc.max() - yc.min()
print(f"S={S:.3f} y0={y0:.3f} eps_l={abs(yc-(S*x+y0)).max()/FSO*100:.2f} %")`)}
<h2>2.4. Cum se lucrează</h2><ol><li>Bifați NSSM; alegeți sensul ↑ și parcurgeți treptele 0 … 10 bar, înregistrând la fiecare.</li><li>Alegeți sensul ↓ și parcurgeți treptele de la 10 la 0.</li><li>Înregistrați seria de 10 citiri la 5 bar.</li><li>Calculele se fac automat în fila <i>Determinări</i>; interpretați-le în referat.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>Senzor 0…10 bar: 0 → 0,10; 2 → 20,42; 4 → 40,86; 6 → 61,05; 8 → 80,98; 10 → 100,20 mV. Rezultă <i>S</i> = <b>10,034 mV/bar</b>, <i>y</i><sub>0</sub> = 0,432 mV; abaterea maximă față de LSQ 0,57 mV → ε<sub>l</sub> = 0,57/100,10 = <b>0,57 %</b>; față de dreapta prin capete 0,89 mV → <b>0,89 %</b>. La descreștere (0,35 … 100,20) histerezisul maxim este 0,44 mV → <b>0,44 % FS</b>.</p>
<p>Temperatura unei băi (10 citiri, rezoluție 0,01 °C, certificat ±0,10 °C): medie 25,110 °C; <i>s</i> = 0,0258; <i>u</i><sub>A</sub> = 0,0082; <i>u</i><sub>B1</sub> = 0,0029; <i>u</i><sub>B2</sub> = 0,0577; <i>u</i><sub>c</sub> = 0,0584 → <i>T</i> = <b>(25,11 ± 0,12) °C</b>, <i>k</i> = 2.</p>
<div class="problema"><h3>Problema 1</h3><p>Un Pt100 (δ = 2 mW/°C) este parcurs de 5 mA. Ce eroare de autoîncălzire apare?</p><details class="sol"><summary>Rezolvare</summary><p>P = 100·(5·10⁻³)² = 2,5 mW → ΔT = 1,25 °C.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Un semnal de vibrații are componente până la 1 kHz. Ce frecvență de eșantionare alegeți?</p><details class="sol"><summary>Rezolvare</summary><p>Teoretic &gt; 2 kHz; pentru FFT ≥ 2,56 kHz, practic 5…10 kHz, cu filtru anti-aliasing.</p></details></div>`,
  intrebariCurs: [["Prin ce diferă sensibilitatea, pragul de sensibilitate și rezoluția?", "Sensibilitatea este panta caracteristicii; pragul – cea mai mică variație care produce o schimbare detectabilă; rezoluția – cea mai mică diferență distinsă pe scară."], ["De ce se precizează dreapta de referință la neliniaritate?", "Valoarea ε<sub>l</sub> diferă: dreapta LSQ dă de regulă cea mai mică valoare."], ["De ce repetarea nu reduce componenta de tip B?", "Eroarea certificatului este sistematică, aceeași la fiecare citire."]],
  test: [{ q: "Neliniaritatea cea mai mică se obține, de regulă, față de:", o: ["dreapta prin capete", "dreapta LSQ", "dreapta prin zero", "parabola"], c: 1, e: "LSQ minimizează abaterile pătratice." }, { q: "Histerezisul este diferența între:", o: ["două traductoare", "ieșirea la creștere și la descreștere", "zero și plajă", "două temperaturi"], c: 1, e: "Definiția ε<sub>h</sub>." }, { q: "Pentru k = 2 incertitudinea extinsă este:", o: ["u<sub>c</sub>", "2u<sub>c</sub>", "u<sub>c</sub>/2", "u<sub>A</sub>+u<sub>B</sub>"], c: 1, e: "U = k·u<sub>c</sub>." }, { q: "u<sub>B2</sub> pentru e<sub>lim</sub> = ±0,10 (distribuție dreptunghiulară):", o: ["0,0577", "0,05", "0,10", "0,0289"], c: 0, e: "0,10/√3 = 0,0577." }]
});
