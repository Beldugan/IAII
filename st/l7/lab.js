/* ST – Lucrarea 7. Traductoare tensometrice – punte Wheatstone în sfert de punte. */
"use strict";
const MS = [["m0", 0], ["m1", 1], ["m2", 2], ["m3", 3], ["m4", 4], ["m5", 5]], E = 5, G = 500;
function parametri(seed) { const r = mulberry32((seed ^ 0x7f9ab3) >>> 0); return { seed, k: ind(r, 2.0, 2.12), c: ind(r, 340, 420), off: ind(r, -4, 4), sg: ind(r, 0.002, 0.004) }; }
function citeste(P, I, r) { const eps = P.c * 1e-6 * I.m, dR = P.k * eps, Ub = E * dR / (4 + 2 * dR), U = G * Ub * 1000 + P.off * 0 + gauss(r) * P.sg * 1000 + P.off * G / 1000; return { ua: Math.round(U / 0.1) * 0.1, eps: eps * 1e6 }; }
function calculeaza(D) {
  const cel = { t1: {} }; const xs = [], ys = []; const u0 = num(D.t.t1.m0.ua);
  MS.forEach(([k, m]) => { const u = num(D.t.t1[k].ua); if (!Number.isFinite(u)) return; const ub = (u - (Number.isFinite(u0) ? u0 : 0)) / G; const eps = 4 * ub / (E * num(D.date.k) * 1000) * 1e6 * 1; cel.t1[k] = { ub: fmt(ub, 4), eps: fmt(eps, 1) }; if (m > 0) { xs.push(m); ys.push(eps); } });
  let S = NaN; if (xs.length >= 2) S = regresie(xs, ys).b;
  const rez = [["Sensibilitatea ε/m (LSQ)", Number.isFinite(S) ? `${fmt(S, 1)} µε/kg` : "—"], ["Variația ΔR/R la 5 kg", cel.t1.m5 ? `${fmt(num(cel.t1.m5.eps) * 1e-6 * num(D.date.k) * 100, 3)} %` : "—"]];
  const ser = MS.filter(([k]) => cel.t1[k]).map(([k, m]) => [m, num(cel.t1[k].eps)]);
  return { celule: cel, rezultate: rez, verdicte: Number.isFinite(S) ? [{ tip: "ok", text: "Semnalul punții este de ordinul milivolților; amplificatorul (G = 500) aduce ieșirea în domeniul ADS1115. Decalajul inițial se scade din toate citirile (tarare)." }] : [], titluGrafic: "Deformația specifică în funcție de masă", grafic: { xmin: 0, xmax: 5, ymin: 0, ymax: 2200, xlab: "m [kg]", ylab: "ε [µε]", serii: [{ tip: "pct", pts: ser, culoare: 0 }] }, legenda: [["ε", "var(--serie-0)", "pct"]], principal: { eticheta: "ε/m", valoare: Number.isFinite(S) ? S : null } };
}
STLab({
  nr: 7, cod: "st-l7", titlu: "Traductoare tensometrice", scurt: "Tensometrice", subtitlu: "Laborator virtual – tensometru 350 Ω în sfert de punte, amplificator G = 500, bară încastrată încărcată cu mase",
  parametri, stand: { dut: "bara", scop: true }, dut3d: I => ({ m: I.m }), dmm3d: (I, R) => ({ txt: fmt(R.ua, 1), u: "mV" }), scop3d: (I, R) => { const q = Date.now() % 997; return { tdiv: 2e-3, tdivT: "2 ms", titlu: "Ieșirea amplificatorului (G = 500)", nota: "", ch: [{ c: "#ffd400", vdiv: 0.2, vdivT: "200 mV", pos: 0, f: t => R.ua / 1000 + .0015 * ZG(Math.round(t * 4e4) + q) }] }; }, codPC: ["E, k, G = 5.0, 2.05, 500", "ua = float(ser.readline())        # mV", "ub = (ua - ua0) / G / 1000       # V", "eps = 4 * ub / (E * k)", "print(f\"eps = {eps * 1e6:.1f} ue\")"], etichetaScena: "Punte tensometrică",
  intrari: [{ k: "m", et: "Masa aplicată m [kg]", min: 0, max: 5, step: 1, val: 0, d: 0 }], alegeri: [],
  indiciu: "Înregistrați la 0, 1, …, 5 kg. Prima citire (0 kg) este decalajul (offsetul); scădeți-l la calcul.",
  citeste, afisaje: [{ t: "Masa", f: (R, I) => I.m, d: 0, u: "kg" }, { t: "Ieșire amplificator", k: "ua", d: 1, u: "mV" }],
  desen(g, W, H, P, I, R) { const tx = css("--text"), c0 = css("--serie-0"), y = H / 2; g.lineWidth = 3; g.strokeStyle = tx; g.beginPath(); g.moveTo(40, y); g.lineTo(W / 2 + 60, y + I.m * 3); g.stroke(); g.strokeStyle = c0; g.strokeRect(100, y - 8, 50, 8); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText(`${I.m} kg`, W / 2 + 60, y + 30 + I.m * 3); g.fillText(`Ua = ${fmt(R.ua, 1)} mV`, W - 100, y); g.fillText("tensometru", 125, y - 18); },
  formule: (I, R) => [["Puntea", `U<sub>b</sub> = U<sub>a</sub>/G = <b>${fmt(R.ua / G, 4)} mV</b>`], ["ε real (ascuns)", `${fmt(R.eps, 0)} µε`]],
  tabele: [{ id: "t1", titlu: "Tabelul 7.1. Încărcarea barei", antetRand: "m [kg]", randuri: MS.map(([k, m]) => ({ k, et: String(m) })), coloane: [{ k: "ua", t: "U<sub>a</sub> [mV]", intrare: true, neg: true }, { k: "ub", t: "U<sub>b</sub> [mV]", f: "(U<sub>a</sub> − U<sub>a0</sub>)/G" }, { k: "eps", t: "ε [µε]", f: "4U<sub>b</sub>/(E·k)" }] }],
  date: [{ k: "k", et: "Factorul tensometrului k", v: 2.05, fix: true }], calculeaza,
  inregistrare(I, R) { const t = MS.find(([, m]) => Math.abs(I.m - m) < 0.01); if (!t) return { eroare: "Alegeți o masă întreagă 0…5 kg." }; return { log: { m: I.m, ua: R.ua }, celule: [{ t: "t1", r: t[0], c: "ua", v: R.ua.toFixed(1) }], mesaj: `m = ${t[1]} kg înregistrat.` }; },
  intrebari() { return [{ id: "q1", u: "mV", text: "Tensiunea punții U<sub>b</sub> la 5 kg:", textSimplu: "Ub la 5 kg" }, { id: "q2", u: "µε/kg", text: "Sensibilitatea ε/m:", textSimplu: "eps/m" }, { id: "q3", u: "%", text: "ΔR/R la 5 kg:", textSimplu: "dR/R" }]; },
  cerinte(D) { const n = MS.filter(([k]) => D.t.t1[k].ua === "").length; return n ? [`Tabelul 7.1: ${6 - n}/6 trepte`] : []; },
  exemplu(D) { MS.forEach(([k, m]) => D.t.t1[k].ua = (G * 5 * 2.05 * 380e-6 * m / 4 * 1000).toFixed(1)); },
  referat: { scop: "Măsurarea deformației specifice cu un tensometru în sfert de punte Wheatstone și determinarea sensibilității barei la încărcare.", relatii: "ΔR/R = k·ε; &nbsp; U<sub>b</sub> ≈ E·k·ε/4; &nbsp; ε = 4U<sub>b</sub>/(E·k).", varianta: () => "Factorul k, sensibilitatea barei și decalajul sunt individuale.", indicatii: "Explicați de ce se folosește amplificator, de ce se face tararea și ce aduce puntea completă (4 tensometre)…" },
  subsol: "E = 5 V; G = 500; tensometru 350 Ω.",
  teorie: `${NSSM()}<h2>7.1. Tensometrul</h2>${EC("ΔR/R = k·ε, &nbsp; U<sub>b</sub> = E·ΔR/(4R + 2ΔR) ≈ E·k·ε/4", "7.1")}<p>Semnale de ordinul mV ⇒ amplificator de instrumentație (ex. INA125/HX711). Puntea completă dă sensibilitate de 4 ori mai mare și compensează temperatura.</p>${CODUL("Python – deformație", `E, k, G = 5.0, 2.05, 500\nUb = (Ua - Ua0) / G / 1000        # V\neps = 4*Ub/(E*k)                 # adimensional\nprint(eps*1e6, "ue")`)}<h2>7.2. Cum se lucrează</h2><ol><li>Bifați NSSM; înregistrați 0…5 kg.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>ε = 380 µε, k = 2,05, E = 5 V: U<sub>b</sub> = 5·2,05·380·10⁻⁶/4 = 0,974 mV; cu G = 500: 487 mV.</p>`,
  intrebariCurs: [["De ce puntea completă?", "Sensibilitate ×4 și compensarea temperaturii."], ["De ce tarare?", "Elimină dezechilibrul inițial al punții."]],
  test: [{ q: "ε = 500 µε, k = 2: ΔR/R =", o: ["0,1 %", "1 %", "0,01 %", "10 %"], c: 0, e: "2·500·10⁻⁶ = 10⁻³." }, { q: "Tensometrul transformă în rezistență:", o: ["deformația", "temperatura", "lumina", "presiunea acustică"], c: 0, e: "ΔR/R = kε." }]
});
