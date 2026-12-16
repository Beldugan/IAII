/* ST – Lucrarea 10. Senzori ultrasonici (timp de zbor) și optici. */
"use strict";
const DS = [["d02", 0.2], ["d05", 0.5], ["d10", 1], ["d20", 2], ["d30", 3]];
function parametri(seed) { const r = mulberry32((seed ^ 0xac3de6) >>> 0); return { seed, off: ind(r, -8, 8), sg: ind(r, 1.5, 3.5) }; }
const cs = T => 331.3 + 0.606 * T;
function citeste(P, I, r) { const lim = I.suprafata === "moale" ? 2.2 : 4; if (I.d > lim) return { te: 0 }; const te = 2 * I.d / cs(I.T) * 1e6 + P.off + gauss(r) * P.sg; return { te: Math.round(te) }; }
function calculeaza(D) {
  const cel = { t1: {} }; let e1 = 0, e2 = 0, n = 0; const p1 = [], p2 = [];
  DS.forEach(([k, d]) => { const te = num(D.t.t1[k].te), T = num(D.t.t1[k].T); if (!Number.isFinite(te) || !Number.isFinite(T)) return; const d1 = 343 * te / 2e6, d2 = cs(T) * te / 2e6; cel.t1[k] = { d1: fmt(d1, 3), d2: fmt(d2, 3), e1: fmt((d1 - d) * 1000, 1), e2: fmt((d2 - d) * 1000, 1) }; n++; e1 = Math.max(e1, Math.abs(d1 - d)); e2 = Math.max(e2, Math.abs(d2 - d)); p1.push([d, (d1 - d) * 1000]); p2.push([d, (d2 - d) * 1000]); });
  return { celule: cel, rezultate: [["Eroarea maximă cu c = 343 m/s", n ? `${fmt(e1 * 1000, 1)} mm` : "—"], ["Eroarea maximă cu c(T) compensat", n ? `${fmt(e2 * 1000, 1)} mm` : "—"]], verdicte: n >= 3 ? [{ tip: "ok", text: "Compensarea vitezei sunetului cu temperatura reduce eroarea sistematică; rămâne offsetul de întârziere și rezoluția de 1 µs ≈ 0,17 mm." }] : [], titluGrafic: "Eroarea distanței (mm) în funcție de distanță", grafic: { xmin: 0, xmax: 3, ymin: -40, ymax: 40, xlab: "d [m]", ylab: "Δd [mm]", serii: [{ tip: "pct", pts: p1, culoare: 1 }, { tip: "pct", pts: p2, culoare: 0 }] }, legenda: [["c = 343", "var(--serie-1)", "pct"], ["c(T)", "var(--serie-0)", "pct"]], principal: { eticheta: "e max", valoare: n ? e2 * 1000 : null } };
}
STLab({
  nr: 10, cod: "st-l10", titlu: "Senzori optici și ultrasonici", scurt: "Optic / ultrasonic", subtitlu: "Laborator virtual – senzor ultrasonic HC-SR04: timpul de zbor, viteza sunetului în funcție de temperatură, țintă dură/moale",
  parametri, etichetaScena: "Senzor ultrasonic",
  intrari: [{ k: "d", et: "Distanța reală d (riglă laser) [m]", min: 0.1, max: 4, step: 0.05, val: 0.2, d: 2 }, { k: "T", et: "Temperatura aerului T [°C]", min: 0, max: 40, step: 1, val: 20, d: 0 }],
  alegeri: [{ k: "suprafata", et: "Suprafața țintei", val: "dura", opt: [["dura", "Dură (placă)"], ["moale", "Moale (textil)"]] }],
  indiciu: "Reglați d la 0,2; 0,5; 1; 2; 3 m, notați echo (µs) și temperatura. Repetați la altă temperatură și observați efectul. Ținta moale nu mai întoarce ecou peste ≈ 2 m.",
  citeste, afisaje: [{ t: "Distanță riglă", f: (R, I) => I.d, d: 2, u: "m" }, { t: "Timp ecou", k: "te", d: 0, u: "µs" }, { t: "Temperatura", f: (R, I) => I.T, d: 0, u: "°C" }],
  desen(g, W, H, P, I, R) { const tx = css("--text"), c0 = css("--serie-0"), y = H / 2, x0 = 60, xt = x0 + 40 + I.d * (W - 200) / 4; g.lineWidth = 2; g.strokeStyle = tx; g.strokeRect(30, y - 20, 30, 40); g.strokeStyle = c0; g.beginPath(); g.moveTo(60, y); g.lineTo(xt, y); g.stroke(); g.strokeStyle = tx; g.strokeRect(xt, y - 35, 12, 70); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText(R.te ? `echo ${R.te} µs` : "fără ecou", (60 + xt) / 2, y - 12); },
  formule: (I, R) => [["Viteza sunetului", `c = 331,3 + 0,606·T = <b>${fmt(cs(I.T), 1)} m/s</b>`], ["Distanța", `d = c·t/2`]],
  tabele: [{ id: "t1", titlu: "Tabelul 10.1. Timp de zbor", antetRand: "d [m]", randuri: DS.map(([k, d]) => ({ k, et: String(d).replace(".", ",") })), coloane: [{ k: "te", t: "t<sub>e</sub> [µs]", intrare: true }, { k: "T", t: "T [°C]", intrare: true }, { k: "d1", t: "d (343) [m]", f: "343·t/2" }, { k: "d2", t: "d (c(T)) [m]", f: "c(T)·t/2" }, { k: "e1", t: "Δd (343) [mm]", f: "" }, { k: "e2", t: "Δd (c(T)) [mm]", f: "" }] }],
  date: [], calculeaza,
  inregistrare(I, R) { const t = DS.find(([, d]) => Math.abs(I.d - d) < 0.026); if (!t) return { eroare: "Reglați d la 0,2; 0,5; 1; 2 sau 3 m." }; if (!R.te) return { eroare: "Nu există ecou (țintă prea îndepărtată/moale)." }; return { log: { d: I.d, T: I.T, te: R.te }, celule: [{ t: "t1", r: t[0], c: "te", v: String(R.te) }, { t: "t1", r: t[0], c: "T", v: String(I.T) }], mesaj: `d = ${t[1]} m înregistrat.` }; },
  intrebari() { return [{ id: "q1", u: "m/s", text: "Viteza sunetului la 20 °C:", textSimplu: "c la 20 C" }, { id: "q2", u: "mm", text: "Eroarea maximă cu c = 343 m/s:", textSimplu: "eroare 343" }, { id: "q3", u: "mm", text: "Eroarea maximă cu c(T):", textSimplu: "eroare c(T)" }, { id: "q4", u: "mm", text: "Echivalentul distanței al unui pas de 1 µs:", textSimplu: "rezolutie" }]; },
  cerinte(D) { const n = DS.filter(([k]) => D.t.t1[k].te === "").length; return n ? [`Tabelul 10.1: ${5 - n}/5 trepte`] : []; },
  exemplu(D) { DS.forEach(([k, d]) => Object.assign(D.t.t1[k], { te: String(Math.round(2 * d / cs(20) * 1e6)), T: "20" })); },
  referat: { scop: "Măsurarea distanței cu un senzor ultrasonic prin timp de zbor, evaluarea efectului temperaturii asupra vitezei sunetului și a suprafeței țintei.", relatii: "d = c·t/2; &nbsp; c = 331,3 + 0,606·T [m/s].", varianta: () => "Offsetul de întârziere și zgomotul sunt individuale.", indicatii: "Comparați principiul ultrasonic cu cel optic (triangulare, timp de zbor); discutați zona moartă și lobul…" },
  subsol: "1 µs de timp de zbor ≈ 0,17 mm.",
  teorie: `${NSSM()}<h2>10.1. Ultrasonic – timp de zbor</h2>${EC("d = c·t/2, &nbsp; c = 331,3 + 0,606·T", "10.1")}<p>Senzorii optici folosesc intensitatea reflectată (bariere, difuz), triangulația (PSD/CMOS) sau timpul de zbor al luminii (laser).</p>${CODUL("Arduino – HC-SR04", `pinMode(9,OUTPUT); pinMode(10,INPUT);\ndigitalWrite(9,HIGH); delayMicroseconds(10); digitalWrite(9,LOW);\nunsigned long t = pulseIn(10, HIGH);\nfloat d = (331.3 + 0.606*T) * t / 2e6;`)}<h2>10.2. Cum se lucrează</h2><ol><li>Bifați NSSM; parcurgeți distanțele la 20 °C, apoi la altă temperatură.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>d = 1 m, T = 20 °C: c = 343,4 m/s, t = 5824 µs. La 0 °C c = 331,3 m/s: citind 5824 µs cu 343 m/s se obține 1,0 m → real 0,966 m (eroare 3,4 %).</p>`,
  intrebariCurs: [["De ce depinde distanța de temperatură?", "c crește cu ≈ 0,6 m/s pe °C."], ["Ce este zona moartă?", "Distanța minimă la care ecoul nu mai poate fi separat de emisie."]],
  test: [{ q: "c la 20 °C ≈", o: ["343 m/s", "300 m/s", "331 m/s", "1500 m/s"], c: 0, e: "331,3 + 12,1." }, { q: "t = 5,8 ms ⇒ d ≈", o: ["1 m", "2 m", "0,5 m", "4 m"], c: 0, e: "343·5,8e-3/2." }]
});
