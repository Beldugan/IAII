/* ST – Lucrarea 1. Lanțul de măsură și platforma de achiziție.
   Aceeași tensiune se citește cu multimetrul, cu ADC-ul de 14 biți al plăcii Arduino UNO R4 și cu ADS1115 (16 biți);
   fiecare student are propriile decalaje, câștiguri și zgomot ale celor două convertoare. */
"use strict";
const TREPTE = [["u05", "0,5 V", 0.5], ["u10", "1,0 V", 1.0], ["u20", "2,0 V", 2.0], ["u30", "3,0 V", 3.0], ["u35", "3,5 V", 3.5], ["u40", "4,0 V", 4.0]];
const QA = 5 / 16384, QB = 4.096 / 32768;            // pasul ADC Arduino [V] și ADS1115 la GAIN_ONE [V]
const NSER = 30;

function parametri(seed) {
  const r = mulberry32((seed ^ 0x1a2b3c) >>> 0);
  return { seed, offA: gauss(r) * 2.0, gA: 1 + gauss(r) * 0.002, sA: ind(r, 1.0, 1.7), offB: gauss(r) * 0.3, gB: 1 + gauss(r) * 0.0004, sB: ind(r, 1.6, 2.8), gm: gauss(r) * 0.0002 };
}
const ncA = (P, u, z) => Math.max(0, Math.min(16383, Math.round((u * P.gA + P.offA / 1000) / 5 * 16384 + z * P.sA)));
const ncB = (P, u, fs, z) => Math.max(-32768, Math.min(32767, Math.round((u * P.gB + P.offB / 1000) / fs * 32768 + z * P.sB * (4.096 / fs))));
const mm = (P, u, z) => Math.round((u * (1 + P.gm) + z * 0.0002) * 1000) / 1000;

function calculeaza(D, P) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {} }, rele = { t1: {} };
  const xs = [], ea = [], eb = [];
  TREPTE.forEach(([k, , u]) => {
    const ur = v("t1", k, "ur"), na = v("t1", k, "na"), nb = v("t1", k, "nb");
    const ua = na * QA, ub = nb * QB, eA = (ua - ur) * 1000, eB = (ub - ur) * 1000;
    cel.t1[k] = { ua: Number.isFinite(ua) ? fmt(ua, 4) : "", ub: Number.isFinite(ub) ? fmt(ub, 5) : "", ea: Number.isFinite(eA) ? fmt(eA, 2) : "", eb: Number.isFinite(eB) ? fmt(eB, 2) : "" };
    if (Number.isFinite(eA) && Number.isFinite(eB)) { xs.push(ur); ea.push(eA); eb.push(eB); }
    if (Number.isFinite(ur) && Math.abs(ur - u) > 0.05) rele.t1[k] = { ur: true };
  });
  const sA = v("t2", "a", "s"), sB = v("t2", "b", "s");
  cel.t2.a = { smv: Number.isFinite(sA) ? fmt(sA * QA * 1000, 3) : "", ua: Number.isFinite(sA) ? fmt(sA * QA * 1000 / Math.sqrt(NSER), 3) : "" };
  cel.t2.b = { smv: Number.isFinite(sB) ? fmt(sB * QB * 1000, 3) : "", ua: Number.isFinite(sB) ? fmt(sB * QB * 1000 / Math.sqrt(NSER), 3) : "" };
  const mx = a => a.length ? Math.max(...a.map(Math.abs)) : NaN;
  const rez = [["Pasul de cuantizare Arduino (14 biți, 5 V)", `${fmt(QA * 1e6, 1)} µV`], ["Pasul de cuantizare ADS1115 (GAIN_ONE)", `${fmt(QB * 1e6, 1)} µV`],
    ["Eroarea maximă Arduino", Number.isFinite(mx(ea)) ? `${fmt(mx(ea), 2)} mV` : "—"], ["Eroarea maximă ADS1115", Number.isFinite(mx(eb)) ? `${fmt(mx(eb), 3)} mV` : "—"],
    ["Zgomot Arduino / ADS1115 (abatere standard)", Number.isFinite(sA) && Number.isFinite(sB) ? `${fmt(sA * QA * 1000, 3)} mV / ${fmt(sB * QB * 1000, 3)} mV` : "—"]];
  const verdicte = [];
  if (Number.isFinite(mx(ea)) && Number.isFinite(mx(eb))) verdicte.push({ tip: mx(eb) < mx(ea) ? "ok" : "atentie", text: `ADS1115 are o eroare de ${fmt(mx(ea) / Math.max(mx(eb), 1e-9), 1)} ori mai mică: pasul său este de ${fmt(QA / QB, 2)} ori mai fin, iar PGA îi permite să folosească tot domeniul.` });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Eroarea convertoarelor față de multimetru",
    grafic: { xmin: 0, xmax: 5, ymin: Math.min(-1, ...ea, ...eb) * 1.2, ymax: Math.max(1, ...ea, ...eb) * 1.2, xlab: "U multimetru [V]", ylab: "eroare [mV]", serii: [{ tip: "linie", pts: xs.map((x, i) => [x, ea[i]]), culoare: 1 }, { tip: "pct", pts: xs.map((x, i) => [x, ea[i]]), culoare: 1 }, { tip: "linie", pts: xs.map((x, i) => [x, eb[i]]), culoare: 0 }, { tip: "pct", pts: xs.map((x, i) => [x, eb[i]]), culoare: 0 }] },
    legenda: [["Arduino (14 biți)", "var(--serie-1)"], ["ADS1115 (16 biți)", "var(--serie-0)"]], principal: { eticheta: "qA", valoare: QA * 1e6 } };
}

const cutie = (g, x, y, w, h, t, c) => { g.strokeStyle = c; g.lineWidth = 2; g.fillStyle = css("--suprafata"); g.fillRect(x, y, w, h); g.strokeRect(x, y, w, h); g.fillStyle = css("--text"); g.font = "12px system-ui"; g.textAlign = "center"; t.split("\n").forEach((s, i, a) => g.fillText(s, x + w / 2, y + h / 2 + 4 + (i - (a.length - 1) / 2) * 15)); };

STLab({
  nr: 1, cod: "st-l1", titlu: "Lanțul de măsură și platforma de achiziție", scurt: "Lanțul de măsură și platforma de achiziție",
  subtitlu: "Laborator virtual – Arduino UNO R4 (14 biți), ADS1115 (16 biți), multimetru de referință",
  parametri, stand: { dut: "calib", titluSursa: "Sursă reglabilă 0–5 V", scop: true }, dut3d: I => ({ txt: fmt(I.u, 3), u: "V" }), dmm3d: (I, R) => ({ txt: fmt(R.mm, 3), u: "V" }), scop3d: (I, R) => { const q = Date.now() % 997; return { tdiv: 2e-3, tdivT: "2 ms", titlu: "CH1 AC – zgomot la intrarea A0", nota: "Cuplaj AC · zgomotul vizibil pe intrare", ch: [{ c: "#ffd400", vdiv: 0.002, vdivT: "2 mV", pos: 0, f: t => .0006 * ZG(Math.round(t * 4e4) + q) }] }; }, codPC: ["import serial, statistics", "ser = serial.Serial(\"COM3\", 115200)", "ua, ub = [], []", "for k in range(30):", "    na, nb = map(int, ser.readline().split())", "    ua.append(na * 5.0 / 16384)", "    ub.append(nb * 4.096 / 32768)", "print(\"Arduino:\", statistics.mean(ua), statistics.stdev(ua))", "print(\"ADS1115:\", statistics.mean(ub), statistics.stdev(ub))"], etichetaScena: "Schema montajului: sursă, convertoare și multimetru",
  intrari: [{ k: "u", et: "Tensiunea de intrare U [V]", min: 0, max: 5, step: 0.005, val: 0.5, d: 3 }],
  alegeri: [{ k: "gain", et: "Domeniul ADS1115 (PGA)", val: "4.096", opt: [["4.096", "GAIN_ONE: ±4,096 V (125 µV)"], ["2.048", "GAIN_TWO: ±2,048 V (62,5 µV)"], ["1.024", "GAIN_FOUR: ±1,024 V (31,25 µV)"]] }],
  indiciu: "Reglați U la una din treptele tabelului, citiți cele trei aparate și înregistrați. Cu un domeniu PGA mai mic, ADS1115 saturează la 32767.",
  citeste(P, I, r) {
    const fs = +I.gain, u = I.u;
    return { mm: mm(P, u, gauss(r)), na: ncA(P, u, gauss(r)), nb: ncB(P, u, fs, gauss(r)), fs };
  },
  afisaje: [{ t: "Multimetru", k: "mm", d: 3, u: "V" }, { t: "Arduino A0 – cod N", k: "na", d: 0, u: "14 biți" }, { t: "ADS1115 – cod N", f: R => R.nb, d: 0, u: "16 biți" }, { t: "ADS1115 – saturat?", f: R => (R.nb >= 32767 ? "DA" : "nu") }],
  desen(g, W, H, P, I, R) {
    const c0 = css("--serie-0"), c1 = css("--serie-1"), tx = css("--text");
    cutie(g, 14, H / 2 - 28, 90, 56, "Sursă\nreglabilă", tx);
    cutie(g, W - 150, 18, 136, 56, `Arduino UNO R4\nA0 · N = ${R.na}`, c1); cutie(g, W - 150, H / 2 - 28, 136, 56, `ADS1115 (±${fmt(R.fs, 3)} V)\nN = ${R.nb}`, c0); cutie(g, W - 150, H - 74, 136, 56, `Multimetru\n${fmt(R.mm, 3)} V`, tx);
    g.strokeStyle = tx; g.lineWidth = 1.5; g.beginPath(); g.moveTo(104, H / 2); g.lineTo(W / 2, H / 2); [46, H / 2, H - 46].forEach(y => { g.moveTo(W / 2, H / 2); g.lineTo(W / 2, y); g.lineTo(W - 150, y); }); g.stroke();
    g.fillStyle = tx; g.font = "13px system-ui"; g.textAlign = "center"; g.fillText(`U = ${fmt(I.u, 3)} V`, 160, H / 2 - 12);
    const bar = (x, y, v, mx, col, t) => { g.fillStyle = css("--grila"); g.fillRect(x, y, 150, 8); g.fillStyle = col; g.fillRect(x, y, 150 * Math.min(1, Math.max(0, v / mx)), 8); g.fillStyle = tx; g.textAlign = "left"; g.font = "11px system-ui"; g.fillText(t, x, y - 4); };
    bar(14, H - 60, R.na, 16383, c1, "domeniul Arduino folosit"); bar(14, H - 30, R.nb, 32767 * (4.096 / R.fs) / (4.096 / R.fs), c0, "domeniul ADS1115 folosit");
  },
  formule: (I, R) => [["U citită de Arduino (1.1)", `U = N·U<sub>ref</sub>/2<sup>14</sup> = ${R.na}·5/16384 = <b>${fmt(R.na * QA, 4)} V</b>`], ["U citită de ADS1115", `U = N·q = ${R.nb}·${fmt(R.fs / 32768 * 1e6, 2)} µV = <b>${fmt(R.nb * R.fs / 32768, 5)} V</b>`]],
  tabele: [
    { id: "t1", titlu: "Tabelul 1.1. Compararea convertoarelor (domeniul ADS1115: GAIN_ONE, ±4,096 V)", antetRand: "Treapta", randuri: TREPTE.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "ur", t: "U multimetru [V]", intrare: true }, { k: "na", t: "N Arduino", intrare: true }, { k: "nb", t: "N ADS1115", intrare: true }, { k: "ua", t: "U Arduino [V]", f: "N·5/16384 (1.1)" }, { k: "ub", t: "U ADS1115 [V]", f: "N·4,096/32768" }, { k: "ea", t: "Δ Arduino [mV]", f: "(U<sub>Arduino</sub> − U<sub>mm</sub>)·1000" }, { k: "eb", t: "Δ ADS1115 [mV]", f: "(U<sub>ADS</sub> − U<sub>mm</sub>)·1000" }] },
    { id: "t2", titlu: "Tabelul 1.2. Zgomotul la U = 2,5 V (serie de 30 de citiri)", antetRand: "Convertor", randuri: [{ k: "a", et: "Arduino (14 biți)" }, { k: "b", et: "ADS1115 (16 biți)" }],
      coloane: [{ k: "m", t: "Medie N", intrare: true }, { k: "s", t: "Abatere standard s [cifre]", intrare: true }, { k: "smv", t: "s [mV]", f: "s·q" }, { k: "ua", t: "u<sub>A</sub> = s/√30 [mV]", f: "s/√N" }] }
  ],
  calculeaza, comenziExtra: `<h2>Serie de ${NSER} citiri la 2,5 V</h2><button type="button" id="btn-serie" data-doar-eval-sau-demo>Înregistrează seria (Tabelul 1.2)</button>`,
  initExtra(C, sim) {
    $("#btn-serie").addEventListener("click", e => {
      const P = C.P, a = [], b = []; for (let i = 0; i < NSER; i++) { a.push(ncA(P, 2.5, gauss(sim.rnd))); b.push(ncB(P, 2.5, 4.096, gauss(sim.rnd))); }
      const st = x => { const m = x.reduce((s, y) => s + y, 0) / x.length; return [m, Math.sqrt(x.reduce((s, y) => s + (y - m) * (y - m), 0) / (x.length - 1))]; };
      const [ma, sa] = st(a), [mb, sb] = st(b);
      if (C.inregistreaza(e, { log: { serie: 2.5 }, celule: [{ t: "t2", r: "a", c: "m", v: fmt(ma, 1).replace(",", ".") }, { t: "t2", r: "a", c: "s", v: fmt(sa, 2).replace(",", ".") }, { t: "t2", r: "b", c: "m", v: fmt(mb, 1).replace(",", ".") }, { t: "t2", r: "b", c: "s", v: fmt(sb, 2).replace(",", ".") }] })) $("#msg-inreg").textContent = "Seria de 30 de citiri a fost înregistrată în Tabelul 1.2.";
    });
  },
  inregistrare(I, R, P) {
    if (I.gain !== "4.096") return { eroare: "Pentru Tabelul 1.1 folosiți domeniul GAIN_ONE (±4,096 V)." };
    const t = TREPTE.find(([, , u]) => Math.abs(I.u - u) < 0.03);
    if (!t) return { eroare: "Reglați U la una din treptele 0,5; 1,0; 2,0; 3,0; 3,5; 4,0 V (±0,03 V)." };
    return { log: { u: I.u, mm: R.mm, na: R.na, nb: R.nb }, celule: [["ur", R.mm], ["na", R.na], ["nb", R.nb]].map(([c, v]) => ({ t: "t1", r: t[0], c, v: String(v) })), mesaj: `Treapta ${t[1]} înregistrată.` };
  },
  intrebari(D) {
    return [{ id: "q1", u: "mV", text: "Eroarea convertorului Arduino la treapta de 3,0 V (Tabelul 1.1):", textSimplu: "Eroare Arduino la 3 V" },
      { id: "q2", u: "mV", text: "Eroarea convertorului ADS1115 la treapta de 3,0 V (Tabelul 1.1):", textSimplu: "Eroare ADS1115 la 3 V" },
      { id: "q3", u: "", text: "Raportul dintre pasul de cuantizare al Arduino și al ADS1115 (GAIN_ONE):", textSimplu: "Raport pași" },
      { id: "q4", u: "mV", text: "Abaterea standard a citirilor ADS1115 (Tabelul 1.2):", textSimplu: "s ADS1115" }];
  },
  cerinte(D) { const l = [], a = TREPTE.filter(([k]) => D.t.t1[k].nb === "").length; if (a) l.push(`Tabelul 1.1: ${6 - a}/6 trepte`); if (D.t.t2.a.s === "" || D.t.t2.b.s === "") l.push("Tabelul 1.2: seria de zgomot"); return l; },
  exemplu(D) { [["u05", 0.5, 1639, 4003], ["u10", 1.0, 3278, 8000], ["u20", 2.0, 6556, 16001], ["u30", 3.0, 9834, 24000], ["u35", 3.5, 11473, 28000], ["u40", 4.0, 13112, 32000]].forEach(([k, u, a, b]) => Object.assign(D.t.t1[k], { ur: String(u), na: String(a), nb: String(b) })); Object.assign(D.t.t2.a, { m: "8192", s: "1.3" }); Object.assign(D.t.t2.b, { m: "20480", s: "2.1" }); },
  referat: { scop: "Identificarea blocurilor lanțului de măsură al platformei de achiziție și compararea experimentală a convertorului A/D al plăcii Arduino UNO R4 (14 biți) cu ADS1115 (16 biți) prin pasul de cuantizare, eroarea față de un multimetru de referință și zgomot.",
    relatii: "U = N·U<sub>ref</sub>/2<sup>n</sup>; &nbsp; q = U<sub>ref</sub>/2<sup>n</sup>; &nbsp; u<sub>A</sub> = s/√N.", varianta: () => "Decalajele, câștigurile și zgomotul convertoarelor sunt individuale.",
    indicatii: "Comparați pașii de cuantizare, erorile și zgomotul celor două convertoare; explicați de ce eroarea Arduino este dominată de câștig/decalaj și de pasul q, iar la ADS1115 de câștig; spuneți când este suficient ADC-ul intern…" },
  subsol: "Pasul ADC-ului Arduino este q = 5/16384 = 0,305 mV; la ADS1115 (GAIN_ONE) q = 4,096/32768 = 125 µV. Valorile din Tabelul 1.1 se rotunjesc ca pe afișajele reale.",
  teorie: `${NSSM()}
<h2>1.1. Lanțul de măsură</h2>
<p>Orice sistem de măsurare pornește de la un senzor. Informația parcurge un <b>lanț de măsură</b>: elementul sensibil transformă mărimea de măsurat într-o mărime electrică, <b>adaptorul</b> o condiționează (amplificare, filtrare, izolare, unificare), <b>convertorul A/D</b> o transformă în cod numeric, iar calculatorul aplică ecuația de calibrare și afișează rezultatul cu incertitudinea.</p>
<h2>1.2. Conversia analog–numerică</h2>
<p>Rezultatul unui convertor cu <i>n</i> biți și domeniu <i>U</i><sub>ref</sub> se transformă în tensiune cu relația:</p>${EC("U = N·U<sub>ref</sub> / 2<sup>n</sup>, &nbsp; q = U<sub>ref</sub> / 2<sup>n</sup>", "1.1")}
<p>Arduino UNO R4: 14 biți, 5 V → <i>q</i> = 0,305 mV. ADS1115 este un convertor sigma-delta de 16 biți cu amplificator programabil (PGA): ±6,144 V (187,5 µV); ±4,096 V (125 µV); ±2,048 V (62,5 µV); ±1,024 V (31,25 µV); ±0,512 V (15,6 µV); ±0,256 V (7,8 µV). Codul este în complement față de 2; peste domeniu se obține saturarea la 32767.</p>
<h2>1.3. Semnale unificate</h2>
<p>În industrie se folosesc 4–20 mA, 0–10 V și 0,2–1 bar. Pentru domeniul [<i>x</i><sub>min</sub>, <i>x</i><sub>max</sub>] cu ieșire 4–20 mA:</p>${EC("I = 4 + 16·(x − x<sub>min</sub>)/(x<sub>max</sub> − x<sub>min</sub>)", "1.2")}${EC("x = x<sub>min</sub> + (x<sub>max</sub> − x<sub>min</sub>)·(I − 4)/16", "1.3")}
<h2>1.4. Programul de achiziție</h2>
${CODUL("Arduino – citirea simultană", `#include <Wire.h>
#include <Adafruit_ADS1X15.h>
Adafruit_ADS1115 ads;
void setup() { Serial.begin(115200); analogReadResolution(14); ads.begin(0x48); ads.setGain(GAIN_ONE); }
void loop() {
  long s = 0; for (int i = 0; i < 16; i++) s += analogRead(A0);
  float uA = (s / 16.0) * 5.0 / 16384.0;
  float uB = ads.computeVolts(ads.readADC_SingleEnded(0));
  Serial.print(uA, 5); Serial.print(';'); Serial.println(uB, 5);
  delay(100);
}`)}
${CODUL("Python – salvare în CSV", `import csv, time, serial          # pip install pyserial
with serial.Serial("COM3", 115200, timeout=1) as s, open("date.csv", "w", newline="") as f:
    w = csv.writer(f); t0 = time.time()
    while time.time() - t0 < 30:
        l = s.readline().decode(errors="ignore").strip()
        if l.count(";") == 1: w.writerow([round(time.time() - t0, 3)] + l.split(";"))`)}
<h2>1.5. Cum se lucrează în simulator</h2>
<ol><li>Bifați pregătirea (NSSM).</li><li>Reglați U la o treaptă (0,5 … 4,0 V), citiți cele trei aparate și apăsați <b>Înregistrează în tabel</b>; repetați pentru cele șase trepte.</li><li>Încercați domeniile ±2,048 și ±1,024 V: ce se întâmplă la 3 V?</li><li>Înregistrați seria de 30 de citiri la 2,5 V pentru zgomot.</li><li>Interpretați erorile și completați referatul.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2>
<p>Un transmițător de presiune are domeniul 0…10 bar și ieșire 4–20 mA. La 13,6 mA, din (1.3): <i>p</i> = 10·(13,6 − 4)/16 = <b>6 bar</b>; pe un rezistor de sarcină de 250 Ω: <i>U</i> = 13,6 mA · 250 Ω = <b>3,4 V</b>.</p>
<p>Un traductor −50…+150 °C cu ieșire 0–10 V are <i>S</i> = 10 V/200 °C = 50 mV/°C; la 3,2 V, <i>t</i> = −50 + 3,2/0,05 = <b>14 °C</b>.</p>
<div class="problema"><h3>Problema 1</h3><p>Calculați pasul de cuantizare al unui convertor de 12 biți cu domeniul ±2,5 V.</p><details class="sol"><summary>Rezolvare</summary><p>q = 5 V/4096 = 1,22 mV.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Un curent de 2,1 mA este măsurat pe intrarea unui transmițător 4–20 mA. Cum se interpretează?</p><details class="sol"><summary>Rezolvare</summary><p>Este sub 3,6 mA (NAMUR NE 43): defect de buclă sau de senzor, nu o valoare de proces.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Cu câte eșantioane mediate se reduce zgomotul alb de 4 ori?</p><details class="sol"><summary>Rezolvare</summary><p>σ<sub>N</sub> = σ/√N → N = 16.</p></details></div>`,
  intrebariCurs: [["Care sunt blocurile lanțului de măsură și ce face adaptorul?", "Element sensibil, adaptor, convertor A/D, calculator. Adaptorul amplifică, filtrează, izolează, liniarizează, unifică semnalul."], ["De ce se preferă 4–20 mA pe distanțe mari?", "Curentul este același în toată bucla: rezistența firelor și perturbațiile induse nu afectează informația; zeroul viu permite alimentarea pe 2 fire și detecția defectelor."], ["Ce avantaj are medierea a N eșantioane?", "Reduce zgomotul alb de √N ori, dar nu elimină erorile sistematice."]],
  test: [{ q: "Pasul ADC Arduino UNO R4 (14 biți, 5 V) este:", o: ["0,305 mV", "1,22 mV", "125 µV", "4,88 mV"], c: 0, e: "5 V/16384 = 0,305 mV." }, { q: "ADS1115 cu GAIN_ONE are pasul:", o: ["62,5 µV", "125 µV", "187,5 µV", "31,25 µV"], c: 1, e: "±4,096 V pe 16 biți: 8,192/65536 = 125 µV." }, { q: "Un curent de 3,0 mA pe o buclă 4–20 mA indică:", o: ["0 % din domeniu", "defect de buclă", "presiune negativă", "depășire de domeniu"], c: 1, e: "Sub 3,6 mA este semnal de defect." }, { q: "Cu 16 eșantioane mediate, zgomotul alb scade de:", o: ["2 ori", "4 ori", "16 ori", "nu scade"], c: 1, e: "√16 = 4." }]
});
