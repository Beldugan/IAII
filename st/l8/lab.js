/* ST – Lucrarea 8. Traductor de presiune cu ieșire 4–20 mA. */
"use strict";
const PS = [["p0", 0], ["p25", 2.5], ["p5", 5], ["p75", 7.5], ["p10", 10]];
function parametri(seed) { const r = mulberry32((seed ^ 0x8a1bc4) >>> 0); return { seed, z: ind(r, -0.06, 0.06), s: ind(r, -0.08, 0.08), Rs: ind(r, 249.4, 250.6), sg: ind(r, 0.0003, 0.0006) }; }
function citeste(P, I, r) { if (I.stare === "rupt") return { u: 0, i: 0 }; const i = 4 + 16 * I.p / 10 + P.z + P.s * I.p / 10 * 1; const u = i * P.Rs / 1000 + gauss(r) * P.sg; return { u: Math.round(u / 0.000125) * 0.000125, i }; }
function calculeaza(D) {
  const cel = { t1: {} }; let e = 0, n = 0; const pts = [];
  PS.forEach(([k, p]) => { const u = num(D.t.t1[k].u); if (!Number.isFinite(u)) return; const i = u / 250 * 1000, pm = (i - 4) / 16 * 10; cel.t1[k] = { i: fmt(i, 3), pm: fmt(pm, 3), e: fmt(pm - p, 3) }; n++; e = Math.max(e, Math.abs(pm - p)); pts.push([p, pm - p]); });
  return { celule: cel, rezultate: [["Eroarea maximă", n ? `${fmt(e, 3)} bar (${fmt(e * 10, 2)} % FS)` : "—"], ["Curent la 10 bar", cel.t1.p10 ? `${cel.t1.p10.i} mA` : "—"]], verdicte: n ? [{ tip: "ok", text: "Eroarea provine din zeroul și domeniul traductorului și din toleranța rezistorului de 250 Ω. Un curent sub 3,6 mA semnalizează defect de buclă." }] : [], titluGrafic: "Eroarea presiunii măsurate", grafic: { xmin: 0, xmax: 10, ymin: -0.2, ymax: 0.2, xlab: "p [bar]", ylab: "Δp [bar]", serii: [{ tip: "pct", pts, culoare: 0 }] }, legenda: [["p măsurat − p", "var(--serie-0)", "pct"]], principal: { eticheta: "e max", valoare: n ? e : null } };
}
STLab({
  nr: 8, cod: "st-l8", titlu: "Traductoare de presiune cu ieșire 4–20 mA", scurt: "Presiune 4–20 mA", subtitlu: "Laborator virtual – buclă de curent, rezistor de 250 Ω, ADS1115, zero viu și detecția defectului",
  parametri, etichetaScena: "Buclă 4–20 mA",
  intrari: [{ k: "p", et: "Presiunea p [bar]", min: 0, max: 10, step: 0.05, val: 0, d: 2 }],
  alegeri: [{ k: "stare", et: "Starea buclei", val: "ok", opt: [["ok", "Normală"], ["rupt", "Fir întrerupt"]] }],
  indiciu: "Înregistrați la 0, 2,5, 5, 7,5, 10 bar. Treceți apoi pe „Fir întrerupt” și observați curentul 0 mA (sub 3,6 mA = defect).",
  citeste, afisaje: [{ t: "Manometru etalon", f: (R, I) => I.p, d: 2, u: "bar" }, { t: "U pe 250 Ω", k: "u", d: 4, u: "V" }],
  desen(g, W, H, P, I, R) { const tx = css("--text"), c0 = css("--serie-0"), y = H / 2; g.lineWidth = 2; g.strokeStyle = tx; g.strokeRect(40, y - 30, 110, 60); g.beginPath(); g.moveTo(150, y); g.lineTo(W - 150, y); g.stroke(); g.strokeStyle = I.stare === "rupt" ? css("--rau") || "red" : c0; g.strokeRect(W - 150, y - 30, 110, 60); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText("Traductor 24 V", 95, y - 4); g.fillText(`${fmt(I.p, 2)} bar`, 95, y + 16); g.fillText("250 Ω + ADS1115", W - 95, y - 4); g.fillText(`${fmt(R.u, 3)} V`, W - 95, y + 16); g.fillText(I.stare === "rupt" ? "BUCLĂ ÎNTRERUPTĂ" : `I = ${fmt(R.u / 0.25, 2)} mA`, W / 2, y - 10); },
  formule: (I, R) => [["Curent", `I = U/R = <b>${fmt(R.u / 250 * 1000, 3)} mA</b>`], ["Presiune", `p = (I − 4)/16·10`]],
  tabele: [{ id: "t1", titlu: "Tabelul 8.1. Buclă 4–20 mA", antetRand: "p [bar]", randuri: PS.map(([k, p]) => ({ k, et: String(p).replace(".", ",") })), coloane: [{ k: "u", t: "U [V]", intrare: true }, { k: "i", t: "I [mA]", f: "U/250" }, { k: "pm", t: "p<sub>m</sub> [bar]", f: "(I − 4)/16·10" }, { k: "e", t: "p<sub>m</sub> − p [bar]", f: "" }] }],
  date: [], calculeaza,
  inregistrare(I, R) { if (I.stare === "rupt") return { eroare: "Bucla este întreruptă (I ≈ 0 mA < 3,6 mA): defect – nu se înregistrează." }; const t = PS.find(([, p]) => Math.abs(I.p - p) < 0.06); if (!t) return { eroare: "Reglați presiunea la 0, 2,5, 5, 7,5 sau 10 bar (±0,05)." }; return { log: { p: I.p, u: R.u }, celule: [{ t: "t1", r: t[0], c: "u", v: R.u.toFixed(4) }], mesaj: `p = ${t[1]} bar înregistrat.` }; },
  intrebari() { return [{ id: "q1", u: "mA", text: "Curentul măsurat la 10 bar:", textSimplu: "I la 10 bar" }, { id: "q2", u: "bar", text: "Eroarea maximă de măsurare:", textSimplu: "eroare max" }, { id: "q3", u: "V", text: "Tensiunea teoretică pe 250 Ω la 5 bar:", textSimplu: "U la 5 bar" }]; },
  cerinte(D) { const n = PS.filter(([k]) => D.t.t1[k].u === "").length; return n ? [`Tabelul 8.1: ${5 - n}/5 trepte`] : []; },
  exemplu(D) { PS.forEach(([k, p]) => D.t.t1[k].u = (250 * (4 + 1.6 * p) / 1000).toFixed(4)); },
  referat: { scop: "Caracterizarea unei bucle 4–20 mA cu traductor de presiune: conversia curent–tensiune și presiune, eroarea și detecția defectului.", relatii: "I = 4 + 16·p/p<sub>max</sub> [mA]; &nbsp; U = I·R; &nbsp; p = (I − 4)/16·p<sub>max</sub>.", varianta: () => "Zeroul, domeniul și rezistorul sunt individuale.", indicatii: "De ce 4 mA (zero viu)? De ce curent și nu tensiune pe distanțe mari? Ce indică I &lt; 3,6 mA?" },
  subsol: "Alimentare 24 V; rezistor de măsură 250 Ω ⇒ 1…5 V.",
  teorie: `${NSSM()}<h2>8.1. Bucla 4–20 mA</h2>${EC("I = 4 + 16·p/p<sub>max</sub> [mA]", "8.1")}<p>Zeroul viu (4 mA) permite alimentarea pe 2 fire și diferențierea defectului (0 mA). Rezistorul de 250 Ω dă 1…5 V.</p>${CODUL("Python", `I = U/250*1000\np = (I-4)/16*10\nif I < 3.6: print("defect")`)}<h2>8.2. Cum se lucrează</h2><ol><li>Bifați NSSM; parcurgeți 0…10 bar; simulați ruperea firului.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>La 6 bar: I = 4 + 16·0,6 = 13,6 mA; U = 3,40 V pe 250 Ω.</p>`,
  intrebariCurs: [["De ce 4 mA?", "Zero viu: distinge 0 de defect."], ["Avantajul curentului?", "Imunitate la căderile pe fire."]],
  test: [{ q: "I la 50 % din domeniu:", o: ["12 mA", "10 mA", "8 mA", "20 mA"], c: 0, e: "4 + 8 = 12." }, { q: "I < 3,6 mA semnalează:", o: ["defect", "10 bar", "zero", "suprasarcină"], c: 0, e: "Standard NAMUR." }]
});
