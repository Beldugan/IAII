/* ST – Lucrarea 3. Traductoare rezistive de temperatură Pt100/Pt1000 – măsurare ratiometrică cu 4 fire. */
"use strict";
const A = 3.9083e-3, B = -5.775e-7, RREF = 100, DELTA = 2, LSB = 0.03125; /* GAIN_FOUR: ±1,024 V / 32768 */
const TS = [["t0", 0], ["t25", 25], ["t50", 50], ["t75", 75], ["t100", 100]];
const rcvd = (R0, t) => R0 * (1 + A * t + B * t * t);
const tcvd = (R, R0) => (-A + Math.sqrt(A * A - 4 * B * (1 - R / R0))) / (2 * B);

function parametri(seed) {
  const r = mulberry32((seed ^ 0x3a5b71) >>> 0);
  return { seed, R0: ind(r, 99.92, 100.08), rc: ind(r, 0.26, 0.42), sg: ind(r, 0.012, 0.025) };
}
function citeste(P, I, r) {
  const Ia = I.i; let T = I.t; for (let k = 0; k < 4; k++) T = I.t + rcvd(P.R0, T) * Ia * Ia / 1000 / DELTA; /* autoîncălzire, I în mA → mW */
  const Rt = rcvd(P.R0, T) + (I.fire === "2" ? 2 * P.rc : 0);
  const q = x => Math.round(x / LSB) * LSB;
  return { ut: q(Rt * Ia + gauss(r) * P.sg), uref: q(RREF * Ia + gauss(r) * P.sg), dT: T - I.t };
}
function calculeaza(D, P) {
  const v = (r, c) => num(D.t.t1[r][c]), cel = { t1: {} }, R0 = 100; let maxL = 0, maxC = 0, nr = 0;
  TS.forEach(([k, t]) => {
    const ut = v(k, "ut"), ur = v(k, "uref"); if (!Number.isFinite(ut) || !Number.isFinite(ur)) return;
    const Rt = RREF * ut / ur, tc = tcvd(Rt, R0), tl = (Rt / R0 - 1) / 0.00385; nr++; maxL = Math.max(maxL, Math.abs(tl - t)); maxC = Math.max(maxC, Math.abs(tc - t));
    cel.t1[k] = { rt: fmt(Rt, 3), tc: fmt(tc, 2), tl: fmt(tl, 2), ec: fmt(tc - t, 2), el: fmt(tl - t, 2) };
  });
  const pts = TS.filter(([k]) => cel.t1[k]).map(([k, t]) => [t, num(cel.t1[k].tl.replace(",", "."))]);
  const rez = [["Rezistența Pt100 la 0 °C", cel.t1.t0 ? `${cel.t1.t0.rt} Ω` : "—"], ["Rezistența Pt100 la 100 °C", cel.t1.t100 ? `${cel.t1.t100.rt} Ω` : "—"], ["Eroarea maximă – relația liniară α = 0,00385", nr ? `${fmt(maxL, 2)} °C` : "—"], ["Eroarea maximă – relația Callendar–Van Dusen", nr ? `${fmt(maxC, 2)} °C` : "—"]];
  const verdicte = []; if (nr >= 3) verdicte.push({ tip: "ok", text: `Modelul liniar greșește până la ${fmt(maxL, 2)} °C pe 0…100 °C; Callendar–Van Dusen reduce eroarea la ${fmt(maxC, 2)} °C (restul: conexiune, autoîncălzire, rezoluție).` });
  if (nr && maxC > 0.8) verdicte.push({ tip: "rau", text: "Eroare mare după liniarizare: verificați conexiunea (2 fire?) și curentul de măsură (autoîncălzire)." });
  return { celule: cel, rezultate: rez, verdicte, titluGrafic: "Eroarea de liniaritate a Pt100: t măsurat − t referință", grafic: { xmin: 0, xmax: 100, ymin: -1.5, ymax: 1.5, xlab: "t [°C]", ylab: "Δt [°C]", serii: [{ tip: "pct", pts: TS.filter(([k]) => cel.t1[k]).map(([k, t]) => [t, num(cel.t1[k].el)]), culoare: 1 }, { tip: "pct", pts: TS.filter(([k]) => cel.t1[k]).map(([k, t]) => [t, num(cel.t1[k].ec)]), culoare: 0 }] }, legenda: [["liniar", "var(--serie-1)", "pct"], ["CVD", "var(--serie-0)", "pct"]], principal: { eticheta: "eroare CVD max", valoare: nr ? maxC : null } };
}
STLab({
  nr: 3, cod: "st-l3", titlu: "Traductoare rezistive de temperatură Pt100 și Pt1000", scurt: "Pt100 / Pt1000",
  subtitlu: "Laborator virtual – măsurare ratiometrică 4 fire cu ADS1115, autoîncălzire, liniarizare Callendar–Van Dusen",
  parametri, stand: { dut: "baiePt", scop: true }, dut3d: I => ({ t: I.t }), dmm3d: (I, R) => ({ txt: fmt(R.ut, 2), u: "mV" }), scop3d: (I, R) => { const q = Date.now() % 997; return { tdiv: 2e-3, tdivT: "2 ms", titlu: "Ut (CH1) și Uref (CH2)", nota: "", ch: [{ c: "#ffd400", vdiv: 0.1, vdivT: "100 mV", pos: 0, f: t => R.ut / 1000 + .0003 * ZG(Math.round(t * 4e4) + q) }, { c: "#00e5ff", vdiv: 0.1, vdivT: "100 mV", pos: -2, f: t => R.uref / 1000 + .0003 * ZG(Math.round(t * 4e4) + q + 7) }] }; }, codPC: ["A, B = 3.9083e-3, -5.775e-7", "def t_cvd(R, R0=100.0):", "    return (-A + (A*A - 4*B*(1 - R/R0))**0.5) / (2*B)", "ut, uref = map(float, ser.readline().split())  # mV", "Rt = 100.0 * ut / uref      # ratiometric", "print(f\"Rt = {Rt:.3f} ohm  t = {t_cvd(Rt):.2f} C\")"], etichetaScena: "Pt100 în baie termostatată",
  intrari: [{ k: "t", et: "Temperatura băii etalon t [°C]", min: 0, max: 100, step: 0.5, val: 0, d: 1 }, { k: "i", et: "Curentul de măsură I [mA]", min: 0.5, max: 5, step: 0.5, val: 1, d: 1 }],
  alegeri: [{ k: "fire", et: "Conexiunea Pt100", val: "4", opt: [["4", "4 fire (Kelvin)"], ["2", "2 fire (cablu 25 m)"]] }],
  indiciu: "Reglați baia la 0, 25, 50, 75, 100 °C și înregistrați. Comparați 4 fire / 2 fire și curenți diferiți – observați autoîncălzirea.",
  citeste, afisaje: [{ t: "Baie etalon", f: (R, I) => I.t, d: 1, u: "°C" }, { t: "U Pt100", k: "ut", d: 2, u: "mV" }, { t: "U Rref (100 Ω)", k: "uref", d: 2, u: "mV" }, { t: "Autoîncălzire", k: "dT", d: 2, u: "°C" }],
  desen(g, W, H, P, I, R) {
    const tx = css("--text"), c0 = css("--serie-0"), c1 = css("--serie-1"), y = H / 2; g.lineWidth = 2; g.font = "12px system-ui"; g.textAlign = "center";
    g.strokeStyle = c0; g.strokeRect(30, y - 40, 120, 80); g.fillStyle = tx; g.fillText("Baie termostat.", 90, y - 10); g.fillText(`${fmt(I.t, 1)} °C`, 90, y + 12);
    g.strokeStyle = tx; g.strokeRect(W / 2 - 50, y - 30, 100, 60); g.fillText("Pt100", W / 2, y - 6); g.fillText(`${fmt(R.ut, 1)} mV`, W / 2, y + 14);
    g.beginPath(); g.moveTo(150, y); g.lineTo(W / 2 - 50, y); g.stroke();
    g.strokeStyle = c1; g.strokeRect(W - 150, y - 40, 120, 80); g.fillStyle = tx; g.fillText("ADS1115", W - 90, y - 10); g.fillText(`${I.fire} fire · ${fmt(I.i, 1)} mA`, W - 90, y + 12);
    g.beginPath(); g.moveTo(W / 2 + 50, y); g.lineTo(W - 150, y); g.stroke();
  },
  formule: (I, R) => [["Raport ratiometric", `R<sub>t</sub> = R<sub>ref</sub>·U<sub>t</sub>/U<sub>ref</sub> = <b>${fmt(100 * R.ut / R.uref, 3)} Ω</b>`], ["Autoîncălzire", `ΔT = R·I²/δ = <b>${fmt(R.dT, 2)} °C</b>`]],
  tabele: [{ id: "t1", titlu: "Tabelul 3.1. Măsurarea Pt100 (R<sub>ref</sub> = 100 Ω)", antetRand: "t [°C]", randuri: TS.map(([k, t]) => ({ k, et: String(t) })),
    coloane: [{ k: "ut", t: "U<sub>t</sub> [mV]", intrare: true }, { k: "uref", t: "U<sub>ref</sub> [mV]", intrare: true }, { k: "rt", t: "R<sub>t</sub> [Ω]", f: "R<sub>ref</sub>·U<sub>t</sub>/U<sub>ref</sub>" }, { k: "tc", t: "t<sub>CVD</sub> [°C]", f: "inversa CVD" }, { k: "tl", t: "t<sub>lin</sub> [°C]", f: "(R<sub>t</sub>/100 − 1)/α" }, { k: "ec", t: "t<sub>CVD</sub> − t", f: "" }, { k: "el", t: "t<sub>lin</sub> − t", f: "" }] }],
  date: [], calculeaza,
  inregistrare(I, R) {
    const t = TS.find(([, x]) => Math.abs(I.t - x) < 0.51); if (!t) return { eroare: "Reglați baia la 0, 25, 50, 75 sau 100 °C (±0,5)." };
    return { log: { t: I.t, i: I.i, fire: I.fire, ut: R.ut, uref: R.uref }, celule: [{ t: "t1", r: t[0], c: "ut", v: R.ut.toFixed(3) }, { t: "t1", r: t[0], c: "uref", v: R.uref.toFixed(3) }], mesaj: `t = ${t[1]} °C înregistrat (${I.fire} fire, ${fmt(I.i, 1)} mA).` };
  },
  intrebari() { return [{ id: "q1", u: "Ω", text: "Rezistența R<sub>t</sub> la 100 °C (Tabelul 3.1):", textSimplu: "Rt la 100 C" }, { id: "q2", u: "°C", text: "Eroarea modelului liniar la 50 °C (t<sub>lin</sub> − t):", textSimplu: "eroare liniara 50 C" }, { id: "q3", u: "°C", text: "Eroarea maximă după Callendar–Van Dusen:", textSimplu: "eroare CVD" }, { id: "q4", u: "°C", text: "Autoîncălzirea afișată la I = 5 mA, t = 100 °C:", textSimplu: "autoincalzire 5 mA" }]; },
  cerinte(D) { const n = TS.filter(([k]) => D.t.t1[k].ut === "").length; return n ? [`Tabelul 3.1: ${5 - n}/5 trepte`] : []; },
  exemplu(D) { TS.forEach(([k, t]) => { const R = rcvd(100, t); Object.assign(D.t.t1[k], { ut: (R * 1).toFixed(2), uref: "100.00" }); }); },
  referat: { scop: "Măsurarea temperaturii cu un Pt100 în montaj ratiometric cu 4 fire și ADS1115, evaluarea erorii de liniaritate, a autoîncălzirii și a efectului rezistenței cablului în conexiunea cu 2 fire.", relatii: "R<sub>t</sub> = R<sub>ref</sub>·U<sub>t</sub>/U<sub>ref</sub>; &nbsp; R(t) = R<sub>0</sub>(1 + At + Bt²); &nbsp; t = [−A + √(A² − 4B(1 − R/R<sub>0</sub>))]/(2B); &nbsp; ΔT = R·I²/δ.", varianta: () => "R<sub>0</sub>, rezistența cablului și zgomotul sunt individuale.", indicatii: "Explicați de ce raportul U<sub>t</sub>/U<sub>ref</sub> elimină dependența de valoarea curentului; comparați 2 și 4 fire; stabiliți un curent de compromis…" },
  subsol: "A = 3,9083·10⁻³ °C⁻¹, B = −5,775·10⁻⁷ °C⁻², δ = 2 mW/°C.",
  teorie: `${NSSM()}
<h2>3.1. Pt100 – Callendar–Van Dusen</h2>${EC("R(t) = R<sub>0</sub>(1 + At + Bt²), &nbsp; A = 3,9083·10⁻³, B = −5,775·10⁻⁷, &nbsp; R<sub>0</sub> = 100 Ω", "3.1")}<p>Pt1000 are R<sub>0</sub> = 1000 Ω și aceleași A, B. Aproximația liniară folosește α = 0,00385 °C⁻¹.</p>
<h2>3.2. Montaj ratiometric cu 4 fire</h2><p>Același curent <i>I</i> trece prin Pt100 și prin <i>R</i><sub>ref</sub>; ADS1115 măsoară ambele tensiuni (canalele 0–1 și 2–3): <i>R</i><sub>t</sub> = <i>R</i><sub>ref</sub>·<i>U</i><sub>t</sub>/<i>U</i><sub>ref</sub>. Valoarea curentului se simplifică. Cu 4 fire, căderea pe cablurile de curent nu intră în <i>U</i><sub>t</sub>; cu 2 fire se adaugă 2<i>r</i><sub>c</sub> ≈ 0,5…0,8 Ω ≈ 1,5…2 °C.</p>
<h2>3.3. Autoîncălzirea</h2>${EC("ΔT = R·I²/δ; &nbsp; I = 5 mA ⇒ P = 2,5 mW ⇒ ΔT ≈ 1,25 °C", "3.5")}
${CODUL("Python – Pt100 cu ADS1115", `A, B = 3.9083e-3, -5.775e-7
def t_cvd(R, R0=100.0):
    return (-A + (A*A - 4*B*(1 - R/R0))**0.5) / (2*B)
Rt = 100.0 * ut_mV / uref_mV      # raport ratiometric
print(t_cvd(Rt))`)}
<h2>3.4. Cum se lucrează</h2><ol><li>Bifați NSSM; alegeți 4 fire, I = 1 mA și parcurgeți 0…100 °C.</li><li>Repetați la 5 mA și observați autoîncălzirea; apoi încercați 2 fire.</li><li>Interpretați fila <i>Determinări</i> și completați referatul.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>La 100 °C: <i>U</i><sub>t</sub> = 138,51 mV, <i>U</i><sub>ref</sub> = 100,00 mV ⇒ <i>R</i><sub>t</sub> = 138,51 Ω ⇒ <i>t</i> = 100,0 °C (CVD). Modelul liniar dă (1,3851 − 1)/0,00385 = 100,0 °C, dar la 50 °C: <i>R</i> = 119,40 Ω ⇒ <i>t</i><sub>lin</sub> = 50,4 °C (eroare ≈ +0,4 °C).</p>
<div class="problema"><h3>Problema 1</h3><p>Pt100 cu 2 fire, 25 m, 0,3 Ω/conductor, la 0 °C. Eroarea?</p><details class="sol"><summary>Rezolvare</summary><p>ΔR = 0,6 Ω ⇒ Δt ≈ 0,6/0,385 ≈ 1,56 °C.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Pt100, 5 mA, δ = 2 mW/°C. Autoîncălzirea la 0 °C?</p><details class="sol"><summary>Rezolvare</summary><p>P = 100·25·10⁻⁶ = 2,5 mW ⇒ 1,25 °C.</p></details></div>`,
  intrebariCurs: [["De ce montajul cu 4 fire?", "Eliberează măsurarea de rezistența cablurilor: curentul circulă pe o pereche, tensiunea se citește pe cealaltă."], ["De ce se alege un curent mic?", "Reduce autoîncălzirea P = RI²; compromis cu raportul semnal/zgomot."], ["Ce avantaj are măsurarea ratiometrică?", "Raportul U<sub>t</sub>/U<sub>ref</sub> nu depinde de valoarea sau derivele curentului."]],
  test: [{ q: "Rezistența unui Pt100 la 0 °C:", o: ["100 Ω", "1000 Ω", "138,5 Ω", "0 Ω"], c: 0, e: "R<sub>0</sub> = 100 Ω." }, { q: "Cu 4 fire se elimină:", o: ["zgomotul", "rezistența cablurilor", "autoîncălzirea", "neliniaritatea"], c: 1, e: "Perechea de tensiune nu conduce curent." }, { q: "Pt100, 2 mA: autoîncălzirea (δ = 2 mW/°C) la 0 °C:", o: ["0,2 °C", "2 °C", "0,02 °C", "1,25 °C"], c: 0, e: "P = 0,4 mW ⇒ 0,2 °C." }, { q: "Pt1000 față de Pt100:", o: ["același α", "α dublu", "α de 10 ori mai mic", "fără R<sub>0</sub>"], c: 0, e: "Sensibilitatea relativă e aceeași; absolută de 10 ori mai mare." }]
});
