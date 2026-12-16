/* ST – Lucrarea 5. Traductor potențiometric de deplasare liniară 0…100 mm. */
"use strict";
const XS = [["x0", 0], ["x20", 20], ["x40", 40], ["x60", 60], ["x80", 80], ["x100", 100]], EN = 5;
function parametri(seed) { const r = mulberry32((seed ^ 0x5d7e91) >>> 0); return { seed, Rp: ind(r, 9.8, 10.2) * 1000, E: ind(r, 4.97, 5.03), sg: ind(r, 0.0003, 0.0008) }; }
function citeste(P, I, r) { const a = I.x / 100, RL = I.sarcina === "inf" ? 1e12 : 22000; const U = P.E * a / (1 + (P.Rp / RL) * a * (1 - a)) + gauss(r) * P.sg; return { u: Math.round(U / 0.000125) * 0.000125 }; }
function calculeaza(D) {
  const cel = { t1: {} }; let e = 0, n = 0, em = 0; const pts = [];
  XS.forEach(([k, x]) => { const u = num(D.t.t1[k].u); if (!Number.isFinite(u)) return; const xm = u / EN * 100; cel.t1[k] = { xm: fmt(xm, 2), e: fmt(xm - x, 2) }; n++; pts.push([x, xm - x]); if (Math.abs(xm - x) > e) { e = Math.abs(xm - x); } });
  const S = n > 1 && cel.t1.x100 && cel.t1.x0 ? (num(D.t.t1.x100.u) - num(D.t.t1.x0.u)) / 100 : NaN;
  const rez = [["Eroarea maximă de măsurare", n ? `${fmt(e, 2)} mm (${fmt(e, 2)} % FS)` : "—"], ["Sensibilitatea medie (capete)", Number.isFinite(S) ? `${fmt(S * 1000, 2)} mV/mm` : "—"]];
  const v = []; if (n >= 4) v.push({ tip: e > 0.8 ? "rau" : "ok", text: e > 0.8 ? "Eroare mare: sarcina divizorului (neliniaritate) și tensiunea de alimentare reală diferă de 5,000 V. Măsurarea ratiometrică (U/E măsurat) elimină al doilea efect." : "Eroarea rămasă provine din abaterea alimentării și, eventual, din sarcina divizorului." });
  return { celule: cel, rezultate: rez, verdicte: v, titluGrafic: "Eroarea de măsurare a deplasării", grafic: { xmin: 0, xmax: 100, ymin: -4, ymax: 4, xlab: "x [mm]", ylab: "Δx [mm]", serii: [{ tip: "pct", pts, culoare: 0 }] }, legenda: [["x măsurat − x", "var(--serie-0)", "pct"]], principal: { eticheta: "e max", valoare: n ? e : null } };
}
STLab({
  nr: 5, cod: "st-l5", titlu: "Traductoare de deplasare liniară", scurt: "Deplasare liniară", subtitlu: "Laborator virtual – traductor potențiometric 10 kΩ / 100 mm cu ADS1115: sarcina divizorului și alimentarea",
  parametri, stand: { dut: "pot" }, dut3d: I => ({ x: I.x }), dmm3d: (I, R) => ({ txt: fmt(R.u, 4), u: "V" }), codPC: ["from adafruit_ads1x15 import ADS1115", "E = 5.0                       # V, alimentarea potențiometrului", "u = float(ser.readline())     # V", "x = u / E * 100.0            # mm", "print(f\"U = {u:.4f} V   x = {x:.2f} mm\")"], etichetaScena: "Traductor potențiometric",
  intrari: [{ k: "x", et: "Poziția cursorului x [mm]", min: 0, max: 100, step: 0.5, val: 0, d: 1 }],
  alegeri: [{ k: "sarcina", et: "Sarcina divizorului", val: "inf", opt: [["inf", "ADS1115 (≈ 6 MΩ)"], ["22", "Sarcină 22 kΩ"]] }],
  indiciu: "Aduceți cursorul la 0, 20, …, 100 mm și înregistrați tensiunea. Repetați cu sarcina de 22 kΩ pentru a vedea neliniaritatea.",
  citeste, afisaje: [{ t: "Poziție etalon (rigla)", f: (R, I) => I.x, d: 1, u: "mm" }, { t: "Tensiunea cursorului", k: "u", d: 4, u: "V" }],
  desen(g, W, H, P, I, R) { const tx = css("--text"), c0 = css("--serie-0"), y = H / 2, x0 = 60, x1 = W - 60, xp = x0 + (x1 - x0) * I.x / 100; g.lineWidth = 3; g.strokeStyle = tx; g.strokeRect(x0, y - 14, x1 - x0, 28); g.strokeStyle = c0; g.beginPath(); g.moveTo(xp, y - 34); g.lineTo(xp, y + 34); g.stroke(); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText(`x = ${fmt(I.x, 1)} mm`, xp, y - 42); g.fillText(`U = ${fmt(R.u, 4)} V`, xp, y + 54); g.fillText("0 mm", x0, y + 30); g.fillText("100 mm", x1, y + 30); },
  formule: (I, R) => [["Măsurarea", `x = U/E·100 = <b>${fmt(R.u / EN * 100, 2)} mm</b> (E = 5,000 V nominal)`]],
  tabele: [{ id: "t1", titlu: "Tabelul 5.1. Traductor potențiometric", antetRand: "x [mm]", randuri: XS.map(([k, x]) => ({ k, et: String(x) })), coloane: [{ k: "u", t: "U [V]", intrare: true }, { k: "xm", t: "x<sub>m</sub> [mm]", f: "U/E·100" }, { k: "e", t: "x<sub>m</sub> − x [mm]", f: "" }] }],
  date: [], calculeaza,
  inregistrare(I, R) { const t = XS.find(([, x]) => Math.abs(I.x - x) < 0.26); if (!t) return { eroare: "Reglați poziția la 0, 20, 40, 60, 80 sau 100 mm (±0,25)." }; return { log: { x: I.x, u: R.u, sarcina: I.sarcina }, celule: [{ t: "t1", r: t[0], c: "u", v: R.u.toFixed(4) }], mesaj: `x = ${t[1]} mm înregistrat.` }; },
  intrebari() { return [{ id: "q1", u: "mm", text: "Eroarea maximă de măsurare (Tabelul 5.1):", textSimplu: "eroare max" }, { id: "q2", u: "mV/mm", text: "Sensibilitatea medie a traductorului:", textSimplu: "S" }, { id: "q3", u: "V", text: "Tensiunea la x = 50 mm cu alimentare 5,000 V, fără sarcină:", textSimplu: "U la 50 mm" }]; },
  cerinte(D) { const n = XS.filter(([k]) => D.t.t1[k].u === "").length; return n ? [`Tabelul 5.1: ${6 - n}/6 trepte`] : []; },
  exemplu(D) { XS.forEach(([k, x]) => D.t.t1[k].u = (5 * x / 100).toFixed(4)); },
  referat: { scop: "Caracterizarea unui traductor potențiometric de deplasare cu ADS1115: sensibilitate, eroare și efectul sarcinii divizorului și al tensiunii de alimentare.", relatii: "U = E·a/[1 + (R<sub>p</sub>/R<sub>L</sub>)·a(1 − a)], a = x/x<sub>max</sub>; &nbsp; x = U/E·x<sub>max</sub>.", varianta: () => "R<sub>p</sub>, alimentarea reală și zgomotul sunt individuale.", indicatii: "Explicați de ce sarcina mică introduce neliniaritate și de ce măsurarea ratiometrică elimină eroarea de alimentare…" },
  subsol: "Pentru R<sub>L</sub> ≫ R<sub>p</sub> caracteristica este liniară.",
  teorie: `${NSSM()}<h2>5.1. Traductorul potențiometric</h2>${EC("U = E·a / [1 + (R<sub>p</sub>/R<sub>L</sub>)·a(1 − a)]", "5.1")}<p>Cu R<sub>L</sub> → ∞, U = E·a. Se folosesc și traductoare inductive (LVDT) și capacitive, fără contact; potențiometrul are uzură și zgomot de contact.</p>${CODUL("Arduino – citire ADS1115", `#include <Adafruit_ADS1X15.h>\nAdafruit_ADS1115 ads;\nvoid setup(){ Serial.begin(115200); ads.begin(0x48); ads.setGain(GAIN_ONE); }\nvoid loop(){ float u = ads.computeVolts(ads.readADC_SingleEnded(0)); Serial.println(u / 5.0 * 100.0); delay(100); }`)}<h2>5.2. Cum se lucrează</h2><ol><li>Bifați NSSM; parcurgeți 0…100 mm cu sarcină ∞.</li><li>Repetați cu 22 kΩ (rescrieți tabelul) și comparați.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>La x = 50 mm și 5,000 V: U = 2,500 V. Cu R<sub>L</sub> = 22 kΩ și R<sub>p</sub> = 10 kΩ: U = 5·0,5/(1 + 0,4545·0,25) = 2,245 V ⇒ x = 44,9 mm (eroare −5,1 mm).</p>`,
  intrebariCurs: [["Când este liniară caracteristica potențiometrului?", "Când R<sub>L</sub> ≫ R<sub>p</sub>."], ["Ce avantaj are măsurarea ratiometrică?", "Elimină dependența de tensiunea de alimentare."]],
  test: [{ q: "Cu R<sub>L</sub> → ∞, U la a = 0,3 și E = 5 V:", o: ["1,5 V", "3,0 V", "0,3 V", "5 V"], c: 0, e: "U = E·a = 1,5 V." }, { q: "Sarcina finită a divizorului produce:", o: ["neliniaritate", "histerezis", "zgomot alb", "nimic"], c: 0, e: "Termenul (R<sub>p</sub>/R<sub>L</sub>)a(1−a)." }]
});
