/* ST – Lucrarea 13. Senzori digitali și rețele de senzori (DS18B20, 1-Wire). */
"use strict";
const RS = [["r9", 9], ["r10", 10], ["r11", 11], ["r12", 12]], TC = { 9: 94, 10: 188, 11: 375, 12: 750 };
function parametri(seed) { const r = mulberry32((seed ^ 0xdf6019) >>> 0); return { seed, off: ind(r, -0.35, 0.35) }; }
function citeste(P, I) { let raw = Math.floor((I.t + P.off) / 0.0625); const mask = { 9: ~7, 10: ~3, 11: ~1, 12: ~0 }[I.res]; raw = raw & mask; return { raw, tc: TC[I.res], hex: raw.toString(16).toUpperCase().padStart(4, "0") }; }
function calculeaza(D) {
  const cel = { t1: {} }; let n = 0; const pts = [];
  RS.forEach(([k, b]) => { const raw = num(D.t.t1[k].raw), t = num(D.t.t1[k].t); if (!Number.isFinite(raw) || !Number.isFinite(t)) return; const tm = raw * 0.0625, q = 0.0625 * Math.pow(2, 12 - b); cel.t1[k] = { tm: fmt(tm, 4), q: fmt(q, 4), e: fmt(tm - t, 3) }; n++; pts.push([b, tm - t]); });
  const tc = num(D.t.t1.r12.tc);
  return { celule: cel, rezultate: [["Rezoluția la 9 biți", "0,5 °C"], ["Rezoluția la 12 biți", "0,0625 °C"], ["Interogare secvențială 8 senzori (12 biți)", `${fmt(8 * 750 / 1000, 2)} s`], ["Conversie simultană (Skip ROM + Convert T)", "0,75 s"]], verdicte: n ? [{ tip: "ok", text: "Rezoluția mai mare costă timp de conversie (94 → 750 ms). Pe magistrala 1-Wire conversia se poate lansa simultan pentru toți senzorii." }] : [], titluGrafic: "Eroarea față de etalon în funcție de rezoluție", grafic: { xmin: 8, xmax: 13, ymin: -0.8, ymax: 0.8, xlab: "biți", ylab: "Δt [°C]", serii: [{ tip: "pct", pts, culoare: 0 }] }, legenda: [["t citit − t etalon", "var(--serie-0)", "pct"]], principal: { eticheta: "e", valoare: pts.length ? Math.max(...pts.map(p => Math.abs(p[1]))) : null } };
}
STLab({
  nr: 13, cod: "st-l13", titlu: "Senzori digitali și rețele de senzori", scurt: "Senzori digitali / rețele", subtitlu: "Laborator virtual – DS18B20 pe 1-Wire: registru brut, rezoluție 9…12 biți, timp de conversie",
  parametri, etichetaScena: "DS18B20 pe magistrala 1-Wire",
  intrari: [{ k: "t", et: "Temperatura etalon t [°C]", min: 15, max: 45, step: 0.1, val: 25, d: 1 }],
  alegeri: [{ k: "res", et: "Rezoluție", val: "12", opt: [["9", "9 biți"], ["10", "10 biți"], ["11", "11 biți"], ["12", "12 biți"]] }],
  indiciu: "Pentru fiecare rezoluție 9…12 notați t etalon, registrul brut (zecimal) și timpul de conversie.",
  citeste, afisaje: [{ t: "Etalon", f: (R, I) => I.t, d: 1, u: "°C" }, { t: "Registru brut (hex)", f: R => R.hex }, { t: "Registru brut (zecimal)", k: "raw", d: 0 }, { t: "Timp conversie", k: "tc", d: 0, u: "ms" }],
  desen(g, W, H, P, I, R) { const tx = css("--text"), c0 = css("--serie-0"), y = H / 2; g.lineWidth = 2; g.strokeStyle = tx; g.strokeRect(30, y - 30, 100, 60); g.strokeStyle = c0; g.beginPath(); g.moveTo(130, y); g.lineTo(W - 130, y); g.stroke(); g.strokeRect(W - 130, y - 30, 100, 60); g.fillStyle = tx; g.font = "12px system-ui"; g.textAlign = "center"; g.fillText("Arduino", 80, y); g.fillText("DS18B20", W - 80, y - 6); g.fillText(`0x${R.hex}`, W - 80, y + 14); g.fillText("1-Wire (DQ + 4,7 kΩ)", W / 2, y - 10); },
  formule: (I, R) => [["Temperatura", `t = raw·0,0625 = <b>${fmt(R.raw * 0.0625, 4)} °C</b>`]],
  tabele: [{ id: "t1", titlu: "Tabelul 13.1. Rezoluția DS18B20", antetRand: "Rezoluție", randuri: RS.map(([k, b]) => ({ k, et: `${b} biți` })), coloane: [{ k: "t", t: "t etalon [°C]", intrare: true }, { k: "raw", t: "Registru (zec.)", intrare: true }, { k: "tc", t: "t<sub>conv</sub> [ms]", intrare: true }, { k: "tm", t: "t citit [°C]", f: "raw·0,0625" }, { k: "q", t: "Pas [°C]", f: "0,0625·2<sup>12−b</sup>" }, { k: "e", t: "t citit − t etalon", f: "" }] }],
  date: [], calculeaza,
  inregistrare(I, R) { const t = RS.find(([, b]) => b === +I.res); return { log: { t: I.t, res: I.res, raw: R.raw }, celule: [{ t: "t1", r: t[0], c: "t", v: I.t.toFixed(1) }, { t: "t1", r: t[0], c: "raw", v: String(R.raw) }, { t: "t1", r: t[0], c: "tc", v: String(R.tc) }], mesaj: `Rezoluția ${t[1]} biți înregistrată.` }; },
  intrebari() { return [{ id: "q1", u: "°C", text: "Rezoluția senzorului la 10 biți:", textSimplu: "rezolutie 10 biti" }, { id: "q2", u: "ms", text: "Timpul de conversie la 12 biți:", textSimplu: "tconv 12" }, { id: "q3", u: "s", text: "Timpul de interogare secvențială a 8 senzori (12 biți):", textSimplu: "8 senzori" }]; },
  cerinte(D) { const n = RS.filter(([k]) => D.t.t1[k].raw === "").length; return n ? [`Tabelul 13.1: ${4 - n}/4`] : []; },
  exemplu(D) { RS.forEach(([k, b]) => Object.assign(D.t.t1[k], { t: "25.0", raw: String(Math.floor(25 / 0.0625) & ~((1 << (12 - b)) - 1)), tc: String(TC[b]) })); },
  referat: { scop: "Citirea unui senzor digital de temperatură pe magistrala 1-Wire și analiza compromisului rezoluție–timp de conversie.", relatii: "t = raw·0,0625 °C; &nbsp; pasul = 0,0625·2<sup>12−b</sup>; &nbsp; t<sub>conv</sub>: 94, 188, 375, 750 ms.", varianta: () => "Offsetul senzorului este individual.", indicatii: "Comparați senzorul digital cu cel analogic (Pt100 + ADS1115); discutați I²C, SPI, 1-Wire, Modbus RTU, adresarea și lungimea magistralei…" },
  subsol: "Biții inferiori ai registrului sunt nedefiniți la rezoluții mici.",
  teorie: `${NSSM()}<h2>13.1. Senzori digitali</h2><p>Elementul sensibil, convertorul și interfața sunt integrate; datele ies direct în cod. Magistrale uzuale: 1-Wire, I²C (adrese pe 7 biți), SPI, RS-485 Modbus RTU (CRC16).</p>${EC("t = raw·0,0625 °C (16 biți, complement față de 2)", "13.1")}${CODUL("Arduino – DS18B20", `#include <OneWire.h>\n#include <DallasTemperature.h>\nOneWire ow(2); DallasTemperature s(&ow);\nvoid setup(){ s.begin(); s.setResolution(12); Serial.begin(115200);}\nvoid loop(){ s.requestTemperatures(); Serial.println(s.getTempCByIndex(0)); }`)}<h2>13.2. Cum se lucrează</h2><ol><li>Bifați NSSM; înregistrați cele patru rezoluții.</li></ol>`,
  probleme: () => `<h2>Exemplu rezolvat</h2><p>Registru 0x0191 = 401 ⇒ t = 401·0,0625 = 25,0625 °C. La 9 biți pasul este 0,5 °C, deci citirea devine 25,0 °C.</p>`,
  intrebariCurs: [["De ce 4,7 kΩ pe 1-Wire?", "Pull-up pe linia cu colector deschis."], ["Avantajul rețelei?", "Mai mulți senzori pe aceeași magistrală, cablaj redus."]],
  test: [{ q: "Pasul la 11 biți:", o: ["0,125 °C", "0,25 °C", "0,5 °C", "0,0625 °C"], c: 0, e: "0,0625·2." }, { q: "Pentru 8 senzori, 12 biți, conversie simultană:", o: ["0,75 s", "6 s", "94 ms", "1 ms"], c: 0, e: "Toți converg în paralel." }]
});
