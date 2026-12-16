/* ST – Lucrarea 6. Encodere incrementale. */
"use strict";
const TH = [["a90", 90], ["a180", 180], ["a360", 360], ["a720", 720], ["a1800", 1800]];
function parametri(seed) { const r = mulberry32((seed ^ 0x6e8fa2) >>> 0); return { seed, N: [500, 600, 1000, 1024][Math.floor(r() * 4)] }; }
function citeste(P, I) { const m = +I.mod; const c = Math.round(I.a / 360 * P.N * m); return { c, f: P.N * m }; }
function calculeaza(D, P) {
  const cel = { t1: {} }; let e = 0, n = 0; const res = {}; const N = num(D.date && D.date.N);
  TH.forEach(([k, a]) => { const c = num(D.t.t1[k].c), m = num(D.t.t1[k].m); if (!Number.isFinite(c) || !Number.isFinite(m) || !Number.isFinite(N)) return; const am = c * 360 / (N * m); cel.t1[k] = { am: fmt(am, 3), r: fmt(360 / (N * m), 4), e: fmt(am - a, 3) }; n++; e = Math.max(e, Math.abs(am - a)); });
  const rez = [["Rezoluția unghiulară (ultima treaptă)", cel.t1.a1800 ? `${cel.t1.a1800.r} °` : "—"], ["Eroarea maximă", n ? `${fmt(e, 3)} °` : "—"]];
  const ser = TH.filter(([k]) => cel.t1[k]).map(([k, a]) => [a, num(cel.t1[k].e)]);
  return { celule: cel, rezultate: rez, verdicte: n ? [{ tip: "ok", text: "Eroarea este de ordinul rezoluției: cuantizarea numărului de impulsuri. Decodarea ×4 reduce pasul de 4 ori." }] : [], titluGrafic: "Eroarea unghiului măsurat", grafic: { xmin: 0, xmax: 1800, ymin: -1, ymax: 1, xlab: "θ [°]", ylab: "Δθ [°]", serii: [{ tip: "pct", pts: ser, culoare: 0 }] }, legenda: [["θ măsurat − θ", "var(--serie-0)", "pct"]], principal: { eticheta: "e max", valoare: n ? e : null } };
}
STLab({
  nr: 6, cod: "st-l6", titlu: "Encodere incrementale", scurt: "Encodere", subtitlu: "Laborator virtual – numărarea impulsurilor A/B, decodare ×1/×2/×4, rezoluție unghiulară",
  parametri, stand: { dut: "encoder", scop: true }, dut3d: I => ({ a: I.a }), dmm3d: (I, R) => ({ txt: fmt(R.c, 0), u: "imp" }), scop3d: (I, R) => ({ tdiv: 1e-3, tdivT: "1 ms", titlu: "A (CH1) / B (CH2) în cuadratură", nota: "B este defazat cu 90° față de A", ch: [{ c: "#ffd400", vdiv: 2, vdivT: "2 V", pos: 1, f: t => ((t * 500) % 1 < .5 ? 5 : 0) }, { c: "#00e5ff", vdiv: 2, vdivT: "2 V", pos: -3, f: t => (((t * 500) + .75) % 1 < .5 ? 5 : 0) }] }), codPC: ["N = 1000          # impulsuri / tură", "m = 4             # decodare x4", "c = int(ser.readline())", "theta = c * 360.0 / (N * m)", "print(f\"c = {c}  theta = {theta:.3f} grade\")"], etichetaScena: "Encoder incremental",
  intrari: [{ k: "a", et: "Unghiul de rotație θ [°]", min: 0, max: 1800, step: 1, val: 0, d: 0 }],
  alegeri: [{ k: "mod", et: "Decodare", val: "1", opt: [["1", "×1"], ["2", "×2"], ["4", "×4"]] }],
  indiciu: "Rotiți la 90, 180, 360, 720, 1800° și notați numărul de impulsuri și factorul de decodare. Numărul de impulsuri pe tură N este individual – citiți-l din cele 360° (o tură).",
  citeste, afisaje: [{ t: "Unghi (limb)", f: (R, I) => I.a, d: 0, u: "°" }, { t: "Impulsuri numărate", k: "c", d: 0 }, { t: "Factor decodare", f: (R, I) => I.mod, d: 0 }],
  desen(g, W, H, P, I, R) { const tx = css("--text"), c0 = css("--serie-0"), cx = W / 2, cy = H / 2, rr = Math.min(H / 2 - 20, 70); g.lineWidth = 2; g.strokeStyle = tx; g.beginPath(); g.arc(cx, cy, rr, 0, 2 * Math.PI); g.stroke(); const a = I.a * Math.PI / 180; g.strokeStyle = c0; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + rr * Math.cos(a), cy - rr * Math.sin(a)); g.stroke(); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText(`${R.c} impulsuri`, cx, cy + rr + 16); },
  formule: (I, R) => [["Impulsuri", `c = <b>${R.c}</b>`], ["Unghi", `θ = c·360/(N·m)`]],
  tabele: [{ id: "t1", titlu: "Tabelul 6.1. Numărarea impulsurilor", antetRand: "θ [°]", randuri: TH.map(([k, a]) => ({ k, et: String(a) })), coloane: [{ k: "m", t: "m (×1/2/4)", intrare: true }, { k: "c", t: "Impulsuri", intrare: true }, { k: "am", t: "θ<sub>m</sub> [°]", f: "c·360/(N·m)" }, { k: "r", t: "Rezoluție [°]", f: "360/(N·m)" }, { k: "e", t: "θ<sub>m</sub> − θ [°]", f: "" }] }],
  date: [{ k: "N", et: "Impulsuri pe tură N (determinat la prima treaptă de 360°)", v: "", fix: false }], calculeaza,
  inregistrare(I, R) { const t = TH.find(([, a]) => Math.abs(I.a - a) < 0.6); if (!t) return { eroare: "Reglați unghiul la 90, 180, 360, 720 sau 1800°." }; return { log: { a: I.a, c: R.c, mod: I.mod }, celule: [{ t: "t1", r: t[0], c: "m", v: I.mod }, { t: "t1", r: t[0], c: "c", v: String(R.c) }], mesaj: `θ = ${t[1]}° înregistrat (×${I.mod}).` }; },
  intrebari() { return [{ id: "q1", u: "", text: "Numărul de impulsuri pe tură N al encoderului:", textSimplu: "N" }, { id: "q2", u: "°", text: "Rezoluția unghiulară cu decodare ×4:", textSimplu: "rezolutie x4" }, { id: "q3", u: "°", text: "Eroarea maximă din Tabelul 6.1:", textSimplu: "eroare max" }]; },
  cerinte(D) { const n = TH.filter(([k]) => D.t.t1[k].c === "").length; return n ? [`Tabelul 6.1: ${5 - n}/5 trepte`, "Completați N în câmpul de date"] : []; },
  exemplu(D) { D.date.N = "1000"; TH.forEach(([k, a]) => Object.assign(D.t.t1[k], { m: "4", c: String(Math.round(a / 360 * 4000)) })); },
  referat: { scop: "Determinarea numărului de impulsuri pe tură și a rezoluției unui encoder incremental în decodare ×1, ×2, ×4.", relatii: "θ = c·360°/(N·m); &nbsp; rezoluția = 360°/(N·m); &nbsp; v = Δc/(N·m·Δt).", varianta: () => "Numărul de impulsuri pe tură N este individual.", indicatii: "Explicați rolul canalului B (sensul), al impulsului de zero și al decodării în cuadratură…" },
  subsol: "m = 1, 2 sau 4 după numărul de fronturi folosite din A și B.",
  teorie: `${NSSM()}<h2>6.1. Encoderul incremental</h2><p>Canalele A și B sunt defazate cu 90°; fazele dau sensul, fronturile dau pasul. Cu decodare ×4 se numără toate cele 4 fronturi: pasul devine 360°/(4N).</p>${EC("θ = c·360°/(N·m)", "6.1")}${CODUL("Arduino – numărare cu întreruperi", `volatile long c = 0;\nvoid isrA(){ c += (digitalRead(2) == digitalRead(3)) ? -1 : 1; }\nvoid setup(){ pinMode(2,INPUT_PULLUP); pinMode(3,INPUT_PULLUP); attachInterrupt(digitalPinToInterrupt(2), isrA, CHANGE); Serial.begin(115200);}\nvoid loop(){ Serial.println(c); delay(100);}`)}<h2>6.2. Cum se lucrează</h2><ol><li>Bifați NSSM; la 360° în ×1 citiți N.</li><li>Completați tabelul cu ×1, ×2, ×4.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>N = 1000, ×4: pasul = 360/4000 = 0,09°; la 90° se numără 1000 de impulsuri; frecvența la 3000 rpm: 50 rot/s·4000 = 200 kHz.</p>`,
  intrebariCurs: [["De ce două canale?", "Defazajul de 90° permite stabilirea sensului."], ["Ce dă impulsul Z?", "Referința de zero o dată pe tură."]],
  test: [{ q: "N = 600, ×4: rezoluția este:", o: ["0,15°", "0,6°", "0,3°", "0,05°"], c: 0, e: "360/2400 = 0,15°." }, { q: "Sensul de rotație rezultă din:", o: ["defazajul A/B", "amplitudine", "Z", "tensiune"], c: 0, e: "Cuadratura." }]
});
