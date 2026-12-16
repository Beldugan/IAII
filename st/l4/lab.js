/* ST – Lucrarea 4. Termistoare NTC și termocuple (K cu MAX6675) comparate cu un Pt100 etalon. */
"use strict";
const TS = [["t0", 0], ["t25", 25], ["t50", 50], ["t75", 75], ["t100", 100]], K0 = 273.15;
const rntc = (P, t) => P.R25 * Math.exp(P.beta * (1 / (t + K0) - 1 / (25 + K0)));
function parametri(seed) {
  const r = mulberry32((seed ^ 0x4c6d83) >>> 0);
  return { seed, R25: ind(r, 9800, 10200), beta: ind(r, 3900, 4000), off: ind(r, -0.9, 0.9), gain: ind(r, -0.004, 0.004), sg: ind(r, 0.1, 0.2) };
}
function citeste(P, I, r) {
  const tt = I.t + P.off + P.gain * (I.t - 25) + gauss(r) * P.sg;
  return { rn: Math.round(rntc(P, I.t) * (1 + gauss(r) * 0.0005)), tc: Math.round(tt / 0.25) * 0.25 };
}
function calculeaza(D, P) {
  const v = (r, c) => num(D.t.t1[r][c]), cel = { t1: {} }; let eN = 0, eT = 0, n = 0;
  const r0 = v("t0", "rn"), r100 = v("t100", "rn"), r25 = v("t25", "rn");
  let beta = NaN; if (Number.isFinite(r0) && Number.isFinite(r100)) beta = Math.log(r0 / r100) / (1 / K0 - 1 / (100 + K0));
  TS.forEach(([k, t]) => {
    const rn = v(k, "rn"), tt = v(k, "tc"), o = {}; 
    if (Number.isFinite(rn) && Number.isFinite(beta) && Number.isFinite(r25)) { const tb = 1 / (1 / (25 + K0) + Math.log(rn / r25) / beta) - K0; o.tb = fmt(tb, 2); o.en = fmt(tb - t, 2); eN = Math.max(eN, Math.abs(tb - t)); n++; }
    if (Number.isFinite(tt)) { o.et = fmt(tt - t, 2); eT = Math.max(eT, Math.abs(tt - t)); }
    cel.t1[k] = o;
  });
  const rez = [["Constanta β (puncte 0 și 100 °C)", Number.isFinite(beta) ? `${fmt(beta, 0)} K` : "—"], ["Eroarea maximă a NTC (model β)", n ? `${fmt(eN, 2)} °C` : "—"], ["Eroarea maximă a termocuplului K", TS.some(([k]) => Number.isFinite(v(k, "tc"))) ? `${fmt(eT, 2)} °C` : "—"]];
  const verdicte = []; if (n >= 3) verdicte.push({ tip: eN < 2 ? "ok" : "rau", text: eN < 2 ? `Modelul β se potrivește pe 0…100 °C (eroare maximă ${fmt(eN, 2)} °C); în afara acestui interval eroarea crește, iar Steinhart–Hart cu trei puncte ar fi mai bun.` : `Eroare mare (${fmt(eN, 2)} °C): verificați valorile din tabel.` });
  const ser = k => TS.filter(([r]) => cel.t1[r] && cel.t1[r][k]).map(([r, t]) => [t, num(cel.t1[r][k])]);
  return { celule: cel, rezultate: rez, verdicte, titluGrafic: "Erorile NTC și termocuplului față de etalon", grafic: { xmin: 0, xmax: 100, ymin: -3, ymax: 3, xlab: "t etalon [°C]", ylab: "Δt [°C]", serii: [{ tip: "pct", pts: ser("en"), culoare: 0 }, { tip: "pct", pts: ser("et"), culoare: 1 }] }, legenda: [["NTC (β)", "var(--serie-0)", "pct"], ["TC tip K", "var(--serie-1)", "pct"]], principal: { eticheta: "β", valoare: Number.isFinite(beta) ? beta : null } };
}
STLab({
  nr: 4, cod: "st-l4", titlu: "Termistoare NTC și termocuple", scurt: "NTC și termocuple",
  subtitlu: "Laborator virtual – caracterizarea unui NTC (model β) și a unui termocuplu K cu MAX6675 față de un Pt100 etalon",
  parametri, stand: { dut: "baieNtc" }, dut3d: I => ({ t: I.t }), dmm3d: (I, R) => ({ txt: fmt(R.rn, 0), u: "Ω" }), codPC: ["import math", "def t_ntc(R, R25=10000, beta=3950):", "    return 1/(1/298.15 + math.log(R/R25)/beta) - 273.15", "r_ntc = float(input(\"R NTC [ohm]: \"))", "print(f\"t NTC = {t_ntc(r_ntc):.2f} C\")", "print(\"t TC (MAX6675) =\", ser.readline().decode())"], etichetaScena: "NTC și termocuplu K în baie termostatată",
  intrari: [{ k: "t", et: "Temperatura etalon t [°C]", min: 0, max: 100, step: 0.5, val: 0, d: 1 }],
  alegeri: [],
  indiciu: "Aduceți baia la 0, 25, 50, 75, 100 °C și înregistrați. β se calculează din punctele de 0 și 100 °C.",
  citeste, afisaje: [{ t: "Pt100 etalon", f: (R, I) => I.t, d: 1, u: "°C" }, { t: "R NTC", k: "rn", d: 0, u: "Ω" }, { t: "MAX6675 (tip K)", k: "tc", d: 2, u: "°C" }],
  desen(g, W, H, P, I, R) {
    const tx = css("--text"), c0 = css("--serie-0"), c1 = css("--serie-1"), y = H / 2; g.lineWidth = 2; g.font = "12px system-ui"; g.textAlign = "center";
    g.strokeStyle = tx; g.strokeRect(W / 2 - 60, y - 45, 120, 90); g.fillStyle = tx; g.fillText("Baie termostatată", W / 2, y - 20); g.fillText(`${fmt(I.t, 1)} °C`, W / 2, y + 4);
    g.strokeStyle = c0; g.strokeRect(30, y - 50, 120, 40); g.fillStyle = tx; g.fillText(`NTC ${fmt(R.rn, 0)} Ω`, 90, y - 25);
    g.strokeStyle = c1; g.strokeRect(30, y + 10, 120, 40); g.fillStyle = tx; g.fillText(`TC K ${fmt(R.tc, 2)} °C`, 90, y + 35);
    g.strokeStyle = tx; g.beginPath(); g.moveTo(150, y - 30); g.lineTo(W / 2 - 60, y - 30); g.moveTo(150, y + 30); g.lineTo(W / 2 - 60, y + 30); g.stroke();
  },
  formule: (I, R, P) => [["NTC", `R = <b>${fmt(R.rn, 0)} Ω</b>`], ["Termocuplu", `t<sub>TC</sub> = <b>${fmt(R.tc, 2)} °C</b>`]],
  tabele: [{ id: "t1", titlu: "Tabelul 4.1. NTC și termocuplu K", antetRand: "t etalon [°C]", randuri: TS.map(([k, t]) => ({ k, et: String(t) })),
    coloane: [{ k: "rn", t: "R<sub>NTC</sub> [Ω]", intrare: true }, { k: "tc", t: "t<sub>TC</sub> [°C]", intrare: true, neg: true }, { k: "tb", t: "t<sub>β</sub> [°C]", f: "1/(1/298,15 + ln(R/R<sub>25</sub>)/β) − 273,15" }, { k: "en", t: "t<sub>β</sub> − t", f: "" }, { k: "et", t: "t<sub>TC</sub> − t", f: "" }] }],
  date: [], calculeaza,
  inregistrare(I, R) {
    const t = TS.find(([, x]) => Math.abs(I.t - x) < 0.51); if (!t) return { eroare: "Reglați baia la 0, 25, 50, 75 sau 100 °C (±0,5)." };
    return { log: { t: I.t, rn: R.rn, tc: R.tc }, celule: [{ t: "t1", r: t[0], c: "rn", v: String(R.rn) }, { t: "t1", r: t[0], c: "tc", v: R.tc.toFixed(2) }], mesaj: `t = ${t[1]} °C înregistrat.` };
  },
  intrebari() { return [{ id: "q1", u: "K", text: "Constanta β determinată din punctele 0 și 100 °C:", textSimplu: "beta" }, { id: "q2", u: "°C", text: "Eroarea NTC (model β) la 50 °C:", textSimplu: "eroare NTC 50 C" }, { id: "q3", u: "°C", text: "Eroarea termocuplului la 100 °C:", textSimplu: "eroare TC 100 C" }, { id: "q4", u: "°C", text: "Rezoluția MAX6675 (valoarea unui pas):", textSimplu: "rezolutie" }]; },
  cerinte(D) { const n = TS.filter(([k]) => D.t.t1[k].rn === "").length; return n ? [`Tabelul 4.1: ${5 - n}/5 trepte`] : []; },
  exemplu(D) { const P = { R25: 10000, beta: 3950 }; TS.forEach(([k, t]) => Object.assign(D.t.t1[k], { rn: String(Math.round(rntc(P, t))), tc: t.toFixed(2) })); },
  referat: { scop: "Caracterizarea unui termistor NTC cu modelul β și a unui termocuplu de tip K citit cu MAX6675, prin comparație cu un Pt100 etalon.", relatii: "R(T) = R<sub>25</sub>·exp[β(1/T − 1/T<sub>25</sub>)]; &nbsp; β = ln(R<sub>0</sub>/R<sub>100</sub>)/(1/T<sub>0</sub> − 1/T<sub>100</sub>); &nbsp; T = [1/T<sub>25</sub> + ln(R/R<sub>25</sub>)/β]<sup>−1</sup>.", varianta: () => "R<sub>25</sub>, β, offsetul și câștigul termocuplului sunt individuale.", indicatii: "Comparați sensibilitatea NTC (%/°C) cu cea a termocuplului; explicați de ce eroarea β crește în afara punctelor de calibrare; discutați compensarea joncțiunii reci…" },
  subsol: "T [K] = t [°C] + 273,15. MAX6675: rezoluție 0,25 °C, 12 biți.",
  teorie: `${NSSM()}
<h2>4.1. Termistorul NTC</h2>${EC("R(T) = R<sub>25</sub>·exp[β(1/T − 1/T<sub>25</sub>)], &nbsp; α = −β/T²", "4.1")}<p>Pentru β = 3950 K, la 25 °C: α ≈ −4,4 %/°C. Neliniaritate puternică; se folosește modelul β (două puncte) sau Steinhart–Hart (trei puncte).</p>
<h2>4.2. Termocuplul K</h2><p>Efectul Seebeck: tensiune proporțională cu diferența dintre joncțiunea caldă și cea rece (≈ 41 µV/°C). MAX6675 realizează compensarea joncțiunii reci și conversia pe 12 biți (0,25 °C).</p>
${CODUL("Python – NTC, model β", `import math
def t_ntc(R, R25=10000, beta=3950):
    return 1/(1/298.15 + math.log(R/R25)/beta) - 273.15`)}
<h2>4.3. Cum se lucrează</h2><ol><li>Bifați NSSM; parcurgeți 0…100 °C și înregistrați.</li><li>Observați β calculat și erorile în fila <i>Determinări</i>.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>NTC 10 kΩ, β = 3950 K: R(0 °C) = 33 621 Ω, R(100 °C) = 698 Ω (relația β). Sensibilitatea la 25 °C: α = −3950/298,15² = −4,44 %/°C.</p>
<div class="problema"><h3>Problema 1</h3><p>R(25 °C) = 10 kΩ, β = 3950 K. Care este R la 50 °C?</p><details class="sol"><summary>Rezolvare</summary><p>R = 10000·exp[3950(1/323,15 − 1/298,15)] ≈ 3 588 Ω.</p></details></div>`,
  intrebariCurs: [["De ce este necesară compensarea joncțiunii reci?", "Tensiunea termocuplului depinde de diferența T<sub>cald</sub> − T<sub>rece</sub>; fără compensare, citirea este afectată de temperatura mediului."], ["Ce limitează modelul β?", "Presupune β constant; în realitate depinde de temperatură, deci eroarea crește în afara punctelor de calibrare."]],
  test: [{ q: "Un NTC la creșterea temperaturii:", o: ["își scade rezistența", "și-o crește", "o păstrează", "devine 0"], c: 0, e: "Coeficient de temperatură negativ." }, { q: "Pasul MAX6675 este:", o: ["0,25 °C", "1 °C", "0,01 °C", "0,5 °C"], c: 0, e: "12 biți pe 0…1023,75 °C." }]
});
