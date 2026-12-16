/* API – Lucrarea 6. Detecția muchiilor: operatorii Sobel, Prewitt, Laplacian și Canny; conectarea contururilor și
   aproximarea lor poligonală.
   Simulator: piesele de test cu zgomotul senzorului; componentele gradientului, direcția, Laplacianul, Canny cu/fără netezire,
   lanțurile de muchii față de conturul real, inspecția unui pixel (vecinătatea 3 × 3 și gradientul Sobel calculat de mână)
   și aproximarea poligonală Douglas–Peucker. */
"use strict";
const M6 = MODELE["api-l6"];
const W = M6.W, H = M6.H;
const VEDERI = [["img", "Imaginea"], ["gx", "G<sub>x</sub> (Sobel)"], ["gy", "G<sub>y</sub> (Sobel)"], ["mag", "|G| Sobel"], ["magp", "|G| Prewitt"], ["dir", "Direcția gradientului"], ["lap", "Laplacian"], ["canny", "Canny"], ["poli", "Contururi și aproximare poligonală"]];
const sim = { v: "canny", net: true, lo: 40, hi: 110, eps: 3, sigmaDemo: null, pix: null, cache: {}, rez: null };
const P = () => Cadru.P;

function scena() { const s = !MOD.eval && sim.sigmaDemo != null ? sim.sigmaDemo : P().sigma, c = P().seed + "|" + s; if (!sim.cache[c]) { sim.cache = {}; sim.cache[c] = M6.scena(P(), s); } return sim.cache[c]; }
function masura(G, S, lap) { // răspunsul pe conturul real și zgomotul pe fundal (la peste 5 px de piese)
  let se = 0, ne = 0, s = 0, s2 = 0, n = 0;
  for (let y = 6; y < H - 6; y++) for (let x = 6; x < W - 6; x++) { const i = y * W + x; if (S.contur[i]) { se += Math.abs(lap ? lap[i] : G.m[i]); ne++; continue; } let lang = false; for (let d = -5; d <= 5 && !lang; d += 5) for (let e = -5; e <= 5; e += 5) if (S.b[i + d * W + e]) { lang = true; break; } if (lang) continue; const v = lap ? lap[i] : G.gx[i]; s += v; s2 += v * v; n++; }
  const sig = Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)); return { muchie: se / ne, zgomot: sig, snr: (se / ne) / sig };
}
function ruleaza() {
  const S = scena(), t0 = performance.now(), r = { v: sim.v, S };
  if (["gx", "gy", "mag", "dir"].includes(sim.v)) { r.G = M6.gradient(S.img, "sobel"); r.m = masura(r.G, S); }
  if (sim.v === "magp") { r.G = M6.gradient(S.img, "prewitt"); r.m = masura(r.G, S); }
  if (sim.v === "lap") { r.L = M6.laplacian(S.img); r.m = masura(null, S, r.L); }
  if (sim.v === "canny") { const im = sim.net ? VIZ.gauss5(S.img) : S.img; r.C = VIZ.canny(im, sim.lo, sim.hi); r.L = M6.lanturi(r.C.e, S.contur, 20); }
  if (sim.v === "poli") {
    const g = VIZ.gauss5(S.img), T = VIZ.otsu(g), b = Uint8Array.from(g, v => v > T ? 1 : 0), C = VIZ.componente(b, 8);
    r.obiecte = C.comp.filter(c => c.arie > 500).map(c => { const st = c.px.reduce((a, q) => q < a ? q : a), pts = VIZ.contur(C.et, c.id, st), poly = M6.dp(pts, sim.eps); let cx = 0, cy = 0; c.px.forEach(p => { cx += p % W; cy += (p / W) | 0; }); cx /= c.arie; cy /= c.arie;
      const pr = P().piese.reduce((a, q) => Math.hypot(q.x - cx, q.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? q : a); return { pts, poly, cx, cy, tip: pr.tip, A: c.arie }; });
  }
  r.ms = performance.now() - t0; sim.rez = r; deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 100); };

function semn(a, mx) { const t = Math.max(-1, Math.min(1, a / mx)); return t >= 0 ? [Math.round(128 + 127 * t), Math.round(128 + 40 * t), Math.round(128 - 100 * t)] : [Math.round(128 + 100 * t), Math.round(128 + 40 * t), Math.round(128 - 127 * t)]; }
function deseneaza() {
  const cv = $("#cv-scena"), r = sim.rez; if (!r) return; let g; const S = r.S;
  if (r.v === "gx" || r.v === "gy") { const a = r.v === "gx" ? r.G.gx : r.G.gy; g = laCanvas(cv, a, W, H, v => semn(v, 400)); text(g, `${r.v === "gx" ? "G_x" : "G_y"} Sobel: portocaliu pozitiv, albastru negativ · zgomotul pe fundal σ = ${fmt(r.m.zgomot, 1)}`, 8, H - 8); }
  else if (r.v === "mag" || r.v === "magp") { g = laCanvas(cv, r.G.m, W, H, v => { const q = Math.min(255, Math.round(v * 255 / 600)); return [q, q, q]; }); text(g, `|G| ${r.v === "mag" ? "Sobel" : "Prewitt"}: muchie ${fmt(r.m.muchie, 0)}, zgomot ${fmt(r.m.zgomot, 1)}, raport ${fmt(r.m.snr, 1)}`, 8, H - 8); }
  else if (r.v === "dir") { g = laCanvas(cv, r.G.m, W, H, (v, i) => { if (v < 60) return [14, 18, 24]; const a = Math.atan2(r.G.gy[i], r.G.gx[i]), k = Math.min(1, v / 400); return [Math.round(k * (128 + 127 * Math.cos(a))), Math.round(k * (128 + 127 * Math.cos(a - 2.094))), Math.round(k * (128 + 127 * Math.cos(a + 2.094)))]; }); text(g, "Direcția gradientului θ = atan2(G_y, G_x), colorată pe cercul nuanțelor (perpendiculară pe muchie)", 8, H - 8); }
  else if (r.v === "lap") { g = laCanvas(cv, r.L, W, H, v => semn(v, 300)); text(g, `Laplacian (8 vecini): treceri prin zero pe muchii · raport muchie/zgomot ${fmt(r.m.snr, 1)}`, 8, H - 8); }
  else if (r.v === "canny") {
    g = laCanvas(cv, r.C.e, W, H, (v, i) => v ? [255, 255, 255] : S.contur[i] ? [70, 30, 30] : [14, 18, 24]);
    const d = g.getImageData(0, 0, W, H); r.L.comp.comp.forEach(c => { if (c.arie < 20) c.px.forEach(p => { d.data[4 * p] = 255; d.data[4 * p + 1] = 80; d.data[4 * p + 2] = 80; }); }); g.putImageData(d, 0, 0);
    text(g, `Canny ${sim.net ? "cu" : "fără"} netezire, ${sim.lo}/${sim.hi}: ${r.L.n} lanțuri, ${r.L.scurte} scurte (< 20 px, roșu), acoperirea conturului ${fmt(r.L.acoperire, 1)} %`, 8, H - 8);
  }
  else {
    g = laCanvas(cv, S.img, W, H);
    if (r.obiecte) r.obiecte.forEach(o => { g.strokeStyle = "#5ad1ff"; g.lineWidth = 1; g.beginPath(); o.pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke();
      g.strokeStyle = "#ffd23f"; g.lineWidth = 2; g.beginPath(); o.poly.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.stroke(); g.fillStyle = "#ff9f1c"; o.poly.forEach(q => { g.beginPath(); g.arc(q[0], q[1], 3, 0, 7); g.fill(); }); text(g, `${o.poly.length} vârfuri`, o.cx - 26, o.cy + 4, "#ffd23f"); });
    if (r.v === "poli") text(g, `approxPolyDP, ε = ${fmt(sim.eps, 1)} px: albastru – conturul, galben – poligonul`, 8, H - 8);
  }
  if (sim.pix) { const [x, y] = sim.pix; g.strokeStyle = "#ffd23f"; g.lineWidth = 1.5; g.strokeRect(x - 1.5, y - 1.5, 3, 3); g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); }
}
function sobelPixel(x, y) {
  const I = scena().img, v = (dx, dy) => I[(y + dy) * W + x + dx], n = [[v(-1, -1), v(0, -1), v(1, -1)], [v(-1, 0), v(0, 0), v(1, 0)], [v(-1, 1), v(0, 1), v(1, 1)]];
  const gx = (n[0][2] + 2 * n[1][2] + n[2][2]) - (n[0][0] + 2 * n[1][0] + n[2][0]), gy = (n[2][0] + 2 * n[2][1] + n[2][2]) - (n[0][0] + 2 * n[0][1] + n[0][2]);
  return { n, gx, gy, G: Math.hypot(gx, gy), th: Math.atan2(gy, gx) * 180 / Math.PI };
}
function arataPixel() {
  const el = $("#pixel"); if (!sim.pix) { el.innerHTML = '<p class="nota">Faceți clic pe imagine, pe o muchie, pentru a vedea vecinătatea 3 × 3 și gradientul Sobel.</p>'; return; }
  const s = sobelPixel(...sim.pix);
  el.innerHTML = `<p class="nota">Pixelul (${sim.pix[0]}; ${sim.pix[1]}) – vecinătatea 3 × 3:</p><table class="tabel">${s.n.map(r => `<tr>${r.map(v => `<td class="calc">${Math.round(v)}</td>`).join("")}</tr>`).join("")}</table>
  <p>G<sub>x</sub> = <b>${Math.round(s.gx)}</b>, G<sub>y</sub> = <b>${Math.round(s.gy)}</b><br>G = √(G<sub>x</sub>² + G<sub>y</sub>²) = <b>${fmt(s.G, 1)}</b>, θ = <b>${fmt(s.th, 1)}°</b></p>`;
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  if (r.L && r.L.n != null) { A(1, "Lanțuri de muchii", r.L.n, "componente 8-conexe"); A(2, "Lanțuri scurte (false)", r.L.scurte, "< 20 px"); A(3, "Acoperirea conturului real", fmt(r.L.acoperire, 1), "% (±1 px)"); A(4, "Zgomotul imaginii", fmt(!MOD.eval && sim.sigmaDemo != null ? sim.sigmaDemo : P().sigma, 1), "σ [niveluri]"); }
  else if (r.m) { A(1, "Răspunsul pe muchii", fmt(r.m.muchie, 0), "media pe conturul real"); A(2, "Zgomotul pe fundal", fmt(r.m.zgomot, 1), "abaterea standard"); A(3, "Raportul muchie / zgomot", fmt(r.m.snr, 1), ""); A(4, "Timp", fmt(r.ms, 0), "ms"); }
  else if (r.obiecte) { const pl = r.obiecte.find(o => o.tip === "placa"), pi = r.obiecte.find(o => o.tip === "piulita"); A(1, "Obiecte", r.obiecte.length, "contururi exterioare"); A(2, "Vârfuri – plăcuță", pl ? pl.poly.length : "—", "colț teșit"); A(3, "Vârfuri – piuliță", pi ? pi.poly.length : "—", "hexagon"); A(4, "ε", fmt(sim.eps, 1), "px"); }
  else { A(1, "Imaginea", `${W} × ${H}`, "px"); A(2, "Zgomotul", fmt(P().sigma, 1), "σ"); A(3, "—", "", ""); A(4, "—", "", ""); }
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const t = sim.v === "canny" ? "Tabelul 6.1: fără netezire 40/110, apoi cu netezire 40/110, 20/60 și 80/200." : ["mag", "magp", "lap"].includes(sim.v) ? "Tabelul 6.3: înregistrați Sobel, Prewitt și Laplacianul." : ["gx", "gy", "dir"].includes(sim.v) ? "Faceți clic pe o muchie și înregistrați pixelul (Tabelul 6.2)." : sim.v === "poli" ? "Creșteți ε până la 6 vârfuri pentru piuliță; înregistrați." : "Alegeți un operator.";
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() { const ar = (id, v) => { $(id).style.display = v ? "" : "none"; }; ar("#ui-canny", sim.v === "canny"); ar("#lb-eps", sim.v === "poli"); $("#in-vedere").value = sim.v; }

function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), r = sim.rez, cel = [];
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (!MOD.eval && sim.sigmaDemo != null && Math.abs(sim.sigmaDemo - P().sigma) > 0.05) { msg.textContent = "Tabelele se completează cu zgomotul imaginii voastre (readuceți reglajul demonstrativ)."; return; }
  if (r.v === "canny") {
    const rd = !sim.net && sim.lo === 40 && sim.hi === 110 ? "n40" : sim.net && sim.lo === 40 && sim.hi === 110 ? "d40" : sim.net && sim.lo === 20 && sim.hi === 60 ? "d20" : sim.net && sim.lo === 80 && sim.hi === 200 ? "d80" : null;
    if (!rd) { msg.textContent = "Tabelul 6.1: fără netezire 40/110; cu netezire 40/110, 20/60, 80/200."; return; }
    cel.push({ t: "t1", r: rd, c: "n", v: String(r.L.n) }, { t: "t1", r: rd, c: "sc", v: String(r.L.scurte) }, { t: "t1", r: rd, c: "ac", v: r.L.acoperire.toFixed(1) });
  } else if (r.m) {
    const rd = r.v === "lap" ? "lap" : r.v === "magp" ? "prewitt" : "sobel";
    if (["gx", "gy", "dir"].includes(r.v) && sim.pix) { const s = sobelPixel(...sim.pix); cel.push({ t: "t2", r: "p", c: "x", v: String(sim.pix[0]) }, { t: "t2", r: "p", c: "y", v: String(sim.pix[1]) }, { t: "t2", r: "p", c: "gx", v: String(Math.round(s.gx)) }, { t: "t2", r: "p", c: "gy", v: String(Math.round(s.gy)) }, { t: "t2", r: "p", c: "th", v: s.th.toFixed(1) }); }
    else cel.push({ t: "t3", r: rd, c: "m", v: r.m.muchie.toFixed(0) }, { t: "t3", r: rd, c: "z", v: r.m.zgomot.toFixed(1) });
  } else if (r.obiecte) {
    ["placa", "piulita"].forEach(k => { const o = r.obiecte.find(q => q.tip === k); if (o) cel.push({ t: "t4", r: k, c: "eps", v: String(sim.eps) }, { t: "t4", r: k, c: "n", v: String(o.poly.length) }); });
  } else { msg.textContent = "Alegeți un operator."; return; }
  if (C.inregistreaza(ev, { log: { v: r.v, net: sim.net, lo: sim.lo, hi: sim.hi, eps: sim.eps, pix: sim.pix }, celule: cel })) { msg.textContent = `Înregistrat în tabel (${cel.length} valori).`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL6(D) {
  const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t2: {}, t3: {}, t4: {} }, rele = { t4: {} };
  const gx = v("t2", "p", "gx"), gy = v("t2", "p", "gy");
  cel.t2.p = { G: Number.isFinite(gx) && Number.isFinite(gy) ? fmt(Math.hypot(gx, gy), 1) : "", thc: Number.isFinite(gx) && Number.isFinite(gy) ? fmt(Math.atan2(gy, gx) * 180 / Math.PI, 1) : "" };
  ["sobel", "prewitt", "lap"].forEach(k => { const m = v("t3", k, "m"), z = v("t3", k, "z"); cel.t3[k] = { snr: m > 0 && z > 0 ? fmt(m / z, 1) : "" }; });
  const ast = { placa: 5, piulita: 6 }; ["placa", "piulita"].forEach(k => { const n = v("t4", k, "n"); cel.t4[k] = { ast: String(ast[k]) }; if (Number.isFinite(n) && n !== ast[k]) rele.t4[k] = { n: true }; });
  const sc = r => v("t1", r, "sc"), snr = k => { const m = v("t3", k, "m"), z = v("t3", k, "z"); return m / z; };
  const pts = [["d20", 60], ["d40", 110], ["d80", 200]].map(([k, x]) => [x, sc(k)]).filter(p => Number.isFinite(p[1])), ac = [["d20", 60], ["d40", 110], ["d80", 200]].map(([k, x]) => [x, v("t1", k, "ac")]).filter(p => Number.isFinite(p[1]));
  const rez = [
    ["Lanțuri scurte: fără / cu netezire (40/110)", `${Number.isFinite(sc("n40")) ? sc("n40") : "—"} / ${Number.isFinite(sc("d40")) ? sc("d40") : "—"}`],
    ["Raportul muchie/zgomot: Sobel / Prewitt / Laplacian", ["sobel", "prewitt", "lap"].map(k => Number.isFinite(snr(k)) ? fmt(snr(k), 1) : "—").join(" / ")],
    ["Gradientul în pixelul ales: G, θ", cel.t2.p.G ? `${cel.t2.p.G}; ${cel.t2.p.thc}°` : "—"],
    ["Vârfuri: plăcuță / piuliță", `${Number.isFinite(v("t4", "placa", "n")) ? v("t4", "placa", "n") : "—"} / ${Number.isFinite(v("t4", "piulita", "n")) ? v("t4", "piulita", "n") : "—"}`]
  ];
  const verdicte = [];
  if (Number.isFinite(sc("n40")) && Number.isFinite(sc("d40"))) verdicte.push({ tip: "ok", text: `Netezirea gaussiană reduce lanțurile scurte (muchii false din zgomot) de la ${sc("n40")} la ${sc("d40")}.` });
  if (Number.isFinite(snr("sobel")) && Number.isFinite(snr("prewitt"))) { const q = snr("sobel") / snr("prewitt"); verdicte.push({ tip: "ok", text: Math.abs(q - 1) < 0.05 ? `Sobel și Prewitt au practic același raport muchie/zgomot (${fmt(snr("sobel"), 1)} și ${fmt(snr("prewitt"), 1)}): Sobel dă un răspuns mai mare, dar și zgomot mai mare; avantajul lui este netezirea pe direcția muchiei și o direcție mai exactă.` : `Raportul muchie/zgomot: Sobel ${fmt(snr("sobel"), 1)}, Prewitt ${fmt(snr("prewitt"), 1)}.` }); }
  if (Number.isFinite(snr("lap"))) verdicte.push({ tip: "atentie", text: `Laplacianul (derivata a doua) are cel mai mic raport muchie/zgomot (${fmt(snr("lap"), 1)}): amplifică zgomotul; se folosește după netezire (LoG).` });
  if (Number.isFinite(v("t4", "piulita", "n"))) verdicte.push(v("t4", "piulita", "n") === 6 ? { tip: "ok", text: "Aproximarea poligonală dă 6 vârfuri pentru piulița hexagonală." } : { tip: "atentie", text: "Piulița nu are 6 vârfuri: ajustați ε (≈ 2 % din perimetru)." });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Canny cu netezire: lanțurile scurte și acoperirea conturului în funcție de pragul superior",
    grafic: { xmin: 40, xmax: 220, xticks: [60, 110, 200], ymin: 0, ymax: Math.max(110, ...pts.map(p => p[1] * 1.1)), xlab: "pragul superior Canny", ylab: "lanțuri scurte  ·  acoperire [%]", serii: [{ tip: "linie", pts, culoare: 1 }, { tip: "pct", pts, culoare: 1 }, { tip: "linie", pts: ac, culoare: 0 }, { tip: "pct", pts: ac, culoare: 0 }] },
    legenda: [["lanțuri scurte (< 20 px)", "var(--serie-1)", "pct"], ["acoperirea conturului real [%]", "var(--serie-0)", "pct"]], principal: { eticheta: "n_scurte", valoare: Number.isFinite(sc("d40")) ? sc("d40") : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>6.1. Scopul lucrării</h2>
<p>Calculul gradientului imaginii cu operatorii Sobel și Prewitt, detecția muchiilor cu Laplacianul și cu detectorul Canny, extragerea și aproximarea contururilor și studiul influenței zgomotului și a pragurilor. Lucrarea corespunde capitolului 8 al cursului.</p>
<h2>6.2. Noțiuni teoretice</h2>
<p>O muchie este o variație bruscă a nivelului de gri. Gradientul arată direcția și mărimea variației; derivatele se aproximează prin convoluție cu măști 3 × 3. Masca Sobel pe direcția x are rândurile (−1, 0, 1), (−2, 0, 2), (−1, 0, 1), iar cea pe y este transpusa ei; masca Prewitt are ponderile egale (1, 1, 1):</p>
${EC(`G<sub>x</sub> = ${FR("∂f", "∂x")}`, "6.1")}
${EC("G = √(G<sub>x</sub>² + G<sub>y</sub>²)", "6.2")}
${EC(`θ = arctg ${FR("G<sub>y</sub>", "G<sub>x</sub>")}`, "6.3")}
<p>Laplacianul (suma derivatelor a doua) are treceri prin zero pe muchii și nu depinde de orientare, dar amplifică puternic zgomotul. Detectorul Canny are patru etape: netezire gaussiană, calculul gradientului, suprimarea non-maximelor (subțierea muchiei la un pixel pe direcția gradientului) și pragul dublu cu histerezis: pixelii cu G peste pragul superior sunt muchii sigure, cei între praguri sunt păstrați numai dacă sunt conectați la o muchie sigură. Raportul recomandat între praguri este 2:1…3:1.</p>
<p>Harta de muchii se transformă în contururi (lanțuri de pixeli); aproximarea poligonală Douglas–Peucker păstrează din contur numai punctele aflate la mai mult de ε de dreapta care unește punctele vecine păstrate: o piuliță hexagonală dă 6 vârfuri, un dreptunghi 4 (plăcuța cu colțul teșit – 5).</p>
<h2>6.3. Aparatură și programe</h2>
<ul><li>Imaginile pieselor din lucrarea 1 (cu și fără zgomot); în laboratorul virtual: piesele cu zgomotul senzorului propriu fiecărui student.</li><li>PC cu Python, OpenCV, NumPy.</li></ul>
<h2>6.4. Modul de lucru</h2>
<ol><li>Calculați G<sub>x</sub>, G<sub>y</sub>, modulul și direcția gradientului cu Sobel și Prewitt și afișați-le; înregistrați răspunsul pe muchii și zgomotul pentru Sobel, Prewitt și Laplacian (Tabelul 6.3).</li>
<li>Faceți clic pe un pixel de pe o muchie, calculați manual gradientul Sobel din vecinătatea 3 × 3 și comparați cu valoarea dată (Tabelul 6.2).</li>
<li>Aplicați Canny cu trei perechi de praguri și cu/fără netezire; notați numărul de lanțuri, lanțurile scurte și acoperirea conturului (Tabelul 6.1).</li>
<li>Extrageți contururile exterioare și aproximați-le poligonal; identificați numărul de vârfuri pentru plăcuță și piulița hexagonală (Tabelul 6.4).</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2, numpy as np
g = cv2.GaussianBlur(cv2.imread("piese.png", 0), (5, 5), 1.0)
gx = cv2.Sobel(g, cv2.CV_32F, 1, 0); gy = cv2.Sobel(g, cv2.CV_32F, 0, 1)
mag, ang = cv2.cartToPolar(gx, gy, angleInDegrees=True)
lap = cv2.Laplacian(g, cv2.CV_32F, ksize=3)
e = cv2.Canny(g, 40, 110)
n, et, st, _ = cv2.connectedComponentsWithStats(e, connectivity=8)
print("lanțuri:", n - 1, "scurte:", (st[1:, cv2.CC_STAT_AREA] &lt; 20).sum())
_, b = cv2.threshold(g, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
cnt, _ = cv2.findContours(b, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
for c in cnt:
    if cv2.contourArea(c) &gt; 500:
        print(len(cv2.approxPolyDP(c, 3.0, True)), "vârfuri")</pre>
<h2>6.7. Interpretarea rezultatelor</h2>
<ul><li>Comparați Sobel și Prewitt; care este mai puțin sensibil la zgomot?</li>
<li>Cum influențează pragurile Canny continuitatea contururilor?</li>
<li>Câte vârfuri are aproximarea poligonală a piuliței? Ce parametru o influențează?</li></ul>
<h2>6.8. Relevanță practică</h2>
<p>Detecția muchiilor stă la baza măsurării dimensionale (poziția muchiilor determină dimensiunile piesei), a localizării pieselor pentru roboți, a verificării prezenței și a formei (garnituri, cleme, conectoare) și a detectării fisurilor.</p>`;
function htmlProbleme() {
  return `<h2>Exemplu rezolvat (din îndrumar)</h2>
<p>Vecinătatea 3 × 3 de pe o muchie verticală are toate cele trei coloane egale pe rânduri: stânga 50, mijloc 50, dreapta 200. Cu masca Sobel pe x:</p>
${EC("G<sub>x</sub> = (200 − 50) · (1 + 2 + 1) = 600", "6.4")}
${EC("G<sub>y</sub> = 0", "6.5")}
${EC("G = 600", "6.6")}
${EC("θ = 0°", "6.7")}
<p>Gradientul este orientat pe x (perpendicular pe muchie), iar mărimea lui este de patru ori saltul de nivel (factorul de normare al măștii Sobel). Canny cu pragurile 40/110 găsește conturul exterior și interior al fiecărei șaibe, al plăcuței și al piuliței; fără netezire, zgomotul produce numeroase muchii scurte false.</p>
<div class="problema"><h3>Problema 1</h3><p>Vecinătatea are rândurile (40, 60, 90), (50, 80, 120), (60, 100, 150). Calculați G<sub>x</sub>, G<sub>y</sub>, G și θ cu Sobel.</p>
<details class="sol"><summary>Rezolvare</summary><p>G<sub>x</sub> = (90 + 2·120 + 150) − (40 + 2·50 + 60) = 480 − 200 = 280; G<sub>y</sub> = (60 + 2·100 + 150) − (40 + 2·60 + 90) = 410 − 250 = 160; G = √(280² + 160²) = 322,5; θ = arctg(160/280) = 29,7°.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Zgomotul imaginii are σ = 8 niveluri. Ce abatere standard are G<sub>x</sub> calculat cu Sobel? Dar cu Prewitt? Saltul de 140 de niveluri al unei muchii dă ce răspuns în fiecare caz?</p>
<details class="sol"><summary>Rezolvare</summary><p>Sobel: σ·√(1 + 4 + 1 + 1 + 4 + 1) = 8·√12 = 27,7; răspunsul 4·140 = 560; raport 20,2. Prewitt: σ·√6 = 19,6; răspunsul 3·140 = 420; raport 21,4. Pentru un salt ideal rapoartele sunt apropiate (Prewitt chiar puțin mai bun); avantajul lui Sobel este netezirea pe direcția muchiei, care dă o direcție a gradientului mai exactă.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>Un pixel are G = 70 și este legat de o muchie sigură; altul are G = 70 și este izolat. Ce face Canny 40/110 cu fiecare?</p>
<details class="sol"><summary>Rezolvare</summary><p>Ambii sunt între praguri (muchii slabe): primul se păstrează prin histerezis (conectat la G &gt; 110), al doilea se elimină – așa se evită întreruperile contururilor fără a accepta zgomotul izolat.</p></details></div>`;
}
const INTREBARI = [
  ["Ce este gradientul unei imagini și ce informații dă?", "Vectorul derivatelor parțiale (G<sub>x</sub>, G<sub>y</sub>): modulul arată cât de bruscă este variația (tăria muchiei), direcția – orientarea, perpendiculară pe muchie."],
  ["Care sunt etapele detectorului Canny?", "Netezirea gaussiană, gradientul (Sobel), suprimarea non-maximelor, pragul dublu cu histerezis."],
  ["Ce rol are pragul dublu cu histerezis?", "Păstrează muchiile slabe numai dacă sunt legate de muchii sigure: contururi continue, fără muchii false izolate."],
  ["De ce se netezește imaginea înaintea detecției muchiilor?", "Derivata amplifică zgomotul de înaltă frecvență; netezirea reduce zgomotul și muchiile false, cu prețul unei ușoare lățiri a muchiilor."],
  ["Cum se obține un contur închis dintr-o hartă de muchii?", "Prin legarea pixelilor de muchie în lanțuri (findContours), după închiderea golurilor mici (histerezis, închidere morfologică) sau – mai sigur – din conturul unei regiuni segmentate."]
];
const TEST = [
  { q: "Masca Sobel pe x aplicată unui salt vertical de 100 de niveluri dă:", o: ["100", "200", "400", "0"], c: 2, e: "Factorul 1 + 2 + 1 = 4." },
  { q: "Direcția gradientului pe o muchie verticală este:", o: ["0° (orizontală)", "90°", "45°", "nedefinită"], c: 0, e: "Gradientul este perpendicular pe muchie." },
  { q: "Cel mai sensibil la zgomot este:", o: ["Sobel", "Prewitt", "Laplacianul", "Canny cu netezire"], c: 2, e: "Derivata a doua amplifică cel mai mult zgomotul." },
  { q: "Suprimarea non-maximelor în Canny:", o: ["elimină zgomotul", "subțiază muchiile la un pixel", "unește contururile", "calculează pragul"], c: 1, e: "Păstrează doar maximele locale pe direcția gradientului." },
  { q: "Raportul recomandat între pragurile Canny este:", o: ["1:1", "2:1…3:1", "10:1", "1:2"], c: 1, e: "De exemplu 40/110." },
  { q: "approxPolyDP pe conturul unei piulițe hexagonale, cu ε potrivit, dă:", o: ["4 vârfuri", "6 vârfuri", "8 vârfuri", "un cerc"], c: 1, e: "Douglas–Peucker păstrează colțurile." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 6, cod: "api-l6",
  titlu: "Detecția muchiilor: operatorii Sobel, Prewitt, Laplacian și Canny; conectarea contururilor și aproximarea lor poligonală",
  scurt: "Detecția muchiilor",
  subtitlu: "Laborator virtual – piesele de test cu zgomotul senzorului; gradientul, Canny, contururi",
  parametri: M6.parametri,
  parametriDemo() { return M6.parametri(20261001); },
  date: [],
  tabele: [
    { id: "t1", titlu: "Tabelul 6.1. Influența pragurilor Canny", antetRand: "Netezire, praguri",
      randuri: [{ k: "n40", et: "Nu, 40 / 110" }, { k: "d40", et: "Da, 40 / 110" }, { k: "d20", et: "Da, 20 / 60" }, { k: "d80", et: "Da, 80 / 200" }],
      coloane: [{ k: "n", t: "Lanțuri de muchii", intrare: true }, { k: "sc", t: "Lanțuri scurte (false)", intrare: true }, { k: "ac", t: "Acoperirea conturului real [%]", intrare: true }] },
    { id: "t2", titlu: "Tabelul 6.2. Gradientul Sobel într-un pixel de muchie", antetRand: "",
      randuri: [{ k: "p", et: "Pixelul ales" }],
      coloane: [{ k: "x", t: "x [px]", intrare: true }, { k: "y", t: "y [px]", intrare: true }, { k: "gx", t: "G<sub>x</sub>", intrare: true, neg: true }, { k: "gy", t: "G<sub>y</sub>", intrare: true, neg: true }, { k: "th", t: "θ (simulator) [°]", intrare: true, neg: true }, { k: "G", t: "G calculat", f: "√(G<sub>x</sub>² + G<sub>y</sub>²) (6.2)" }, { k: "thc", t: "θ calculat [°]", f: "atan2(G<sub>y</sub>, G<sub>x</sub>) (6.3)" }] },
    { id: "t3", titlu: "Tabelul 6.3. Sensibilitatea operatorilor la zgomot", antetRand: "Operator",
      randuri: [{ k: "sobel", et: "Sobel" }, { k: "prewitt", et: "Prewitt" }, { k: "lap", et: "Laplacian" }],
      coloane: [{ k: "m", t: "Răspunsul pe muchii", intrare: true }, { k: "z", t: "Zgomotul pe fundal (σ)", intrare: true }, { k: "snr", t: "Raport muchie/zgomot", f: "răspuns / σ" }] },
    { id: "t4", titlu: "Tabelul 6.4. Aproximarea poligonală", antetRand: "Piesa",
      randuri: [{ k: "placa", et: "Plăcuță (colț teșit)" }, { k: "piulita", et: "Piuliță hexagonală" }],
      coloane: [{ k: "eps", t: "ε [px]", intrare: true }, { k: "n", t: "Vârfuri", intrare: true }, { k: "ast", t: "Vârfuri așteptate", f: "plăcuța: 4 colțuri + teșitura = 5; piulița: 6" }] }
  ],
  calculeaza: calculeazaL6,
  inaltimeGrafic: 300,
  intrebari() {
    return [
      { id: "q1", u: "", text: "Numărul de lanțuri scurte (muchii false) date de Canny 40/110 fără netezire, pe imaginea voastră:", textSimplu: "Lanțuri scurte, Canny 40/110 fără netezire" },
      { id: "q2", u: "", text: "Raportul muchie/zgomot al operatorului Sobel:", textSimplu: "Raportul muchie/zgomot Sobel" },
      { id: "q3", u: "", text: "Modulul gradientului G în pixelul ales de voi (Tabelul 6.2):", textSimplu: "Modulul gradientului în pixelul ales" },
      { id: "q4", u: "px", text: "Cel mai mic ε pentru care piulița are 6 vârfuri:", textSimplu: "ε minim pentru 6 vârfuri" }
    ];
  },
  cerinte(D) {
    const l = [], a = ["n40", "d40", "d20", "d80"].filter(k => D.t.t1[k].n === ""), b = ["sobel", "prewitt", "lap"].filter(k => D.t.t3[k].m === "");
    if (a.length) l.push(`Tabelul 6.1: ${4 - a.length}/4 rânduri`); if (D.t.t2.p.gx === "") l.push("Tabelul 6.2: gradientul într-un pixel"); if (b.length) l.push(`Tabelul 6.3: ${3 - b.length}/3 operatori`); if (D.t.t4.piulita.n === "") l.push("Tabelul 6.4: aproximarea poligonală");
    return l;
  },
  exemplu(D) {
    Object.entries({ n40: [1338, 829, 100], d40: [16, 4, 100], d20: [26, 13, 100], d80: [16, 4, 100] }).forEach(([k, v]) => Object.assign(D.t.t1[k], { n: String(v[0]), sc: String(v[1]), ac: String(v[2]) }));
    Object.assign(D.t.t2.p, { x: "", y: "", gx: "600", gy: "0", th: "0" });
  },
  referat: {
    scop: "Calculul gradientului cu operatorii Sobel și Prewitt și al Laplacianului, compararea sensibilității lor la zgomot, detecția muchiilor cu Canny cu și fără netezire și cu diferite praguri, și aproximarea poligonală a contururilor pieselor.",
    relatii: "G<sub>x</sub> = ∂f/∂x; &nbsp; G = √(G<sub>x</sub>² + G<sub>y</sub>²); &nbsp; θ = arctg(G<sub>y</sub>/G<sub>x</sub>); &nbsp; ∇²f = ∂²f/∂x² + ∂²f/∂y²; &nbsp; Canny: T<sub>sus</sub>/T<sub>jos</sub> = 2…3.",
    varianta: D => `Imaginea voastră: plăcuță, piuliță, două șaibe mari și una mică, cu zgomotul senzorului σ = ${fmt(Cadru.P.sigma, 1)} niveluri.`,
    indicatii: "Comparați Sobel, Prewitt și Laplacianul ca sensibilitate la zgomot, explicați efectul netezirii și al pragurilor Canny asupra muchiilor false și a continuității, verificați calculul manual al gradientului și comentați vârfurile aproximării poligonale…"
  },
  subsol: "Imaginile sunt sintetice (randare cu supraeșantionare, zgomot gaussian); operatorii Sobel, Prewitt, Laplacian, detectorul Canny (ca în OpenCV, normă L1), urmărirea contururilor și approxPolyDP rulează în browser. Conturul real servește la evaluarea acoperirii.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="512" height="384" style="cursor:crosshair" aria-label="Imaginea pieselor și rezultatul operatorului"></canvas>
      <div class="afisaje">
        <div class="afisaj"><span id="af1-t"></span><b id="af1"></b><small id="af1-u"></small></div>
        <div class="afisaj"><span id="af2-t"></span><b id="af2"></b><small id="af2-u"></small></div>
        <div class="afisaj"><span id="af3-t"></span><b id="af3"></b><small id="af3-u"></small></div>
        <div class="afisaj"><span id="af4-t"></span><b id="af4"></b><small id="af4-u"></small></div>
      </div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      <label class="bifa"><input type="checkbox" id="ck-cabluri"> Cablurile camerei și ale iluminării verificate</label>
      <label class="bifa"><input type="checkbox" id="ck-led"> Iluminarea reglată fără a privi direct sursa LED</label>
      <h2>Operatorul</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="camp">Vederea <select id="in-vedere">${VEDERI.map(([k, t]) => `<option value="${k}">${t.replace(/<[^>]+>/g, "")}</option>`).join("")}</select></label>
      <div id="ui-canny">
        <label class="bifa"><input type="checkbox" id="ck-net" checked> Netezire gaussiană 5 × 5</label>
        <label class="camp" title="Pixelii sub pragul inferior nu sunt niciodată muchii.">Pragul inferior <span class="inline"><input type="range" id="in-lo" min="5" max="150" step="5" value="40"><output id="o-lo">40</output></span></label>
        <label class="camp" title="Pixelii peste pragul superior sunt muchii sigure.">Pragul superior <span class="inline"><input type="range" id="in-hi" min="20" max="300" step="5" value="110"><output id="o-hi">110</output></span></label>
      </div>
      <label class="camp" id="lb-eps" title="Distanța maximă a conturului față de poligon.">ε – approxPolyDP [px] <span class="inline"><input type="range" id="in-eps" min="0.5" max="8" step="0.5" value="3"><output id="o-eps">3</output></span></label>
      <label class="camp" data-doar-demo title="Doar în modul demonstrativ.">Zgomotul σ (demonstrativ) <span class="inline"><input type="range" id="in-sig" min="0" max="25" step="0.5"><output id="o-sig"></output></span></label>
      <h2>Pixelul inspectat</h2>
      <div id="pixel"></div>
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $("#in-vedere").value = sim.v;
      $("#in-vedere").addEventListener("change", e => { sim.v = e.target.value; sincron(); ruleaza(); });
      $("#ck-net").addEventListener("change", e => { sim.net = e.target.checked; ruleazaCurand(); });
      [["lo", "lo"], ["hi", "hi"], ["eps", "eps"]].forEach(([i, k]) => $("#in-" + i).addEventListener("input", e => { sim[k] = +e.target.value; $("#o-" + i).textContent = e.target.value.replace(".", ","); ruleazaCurand(); }));
      $("#in-sig").value = C.P.sigma.toFixed(1); $("#o-sig").textContent = fmt(C.P.sigma, 1);
      $("#in-sig").addEventListener("input", e => { sim.sigmaDemo = +e.target.value; $("#o-sig").textContent = e.target.value.replace(".", ","); ruleazaCurand(); });
      $("#cv-scena").addEventListener("click", e => { const R = e.target.getBoundingClientRect(), x = Math.round((e.clientX - R.left) * W / R.width), y = Math.round((e.clientY - R.top) * H / R.height); if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return; sim.pix = [x, y]; arataPixel(); deseneaza(); });
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); arataPixel(); ruleaza(); C.stare(1, "Imagine 512 × 384 px", "inc");
    },
    aplicaEval() { sim.cache = {}; sim.sigmaDemo = null; if ($("#cv-scena")) ruleaza(); },
    reset() { sim.cache = {}; },
    formule() {
      if (!sim.pix) return []; const s = sobelPixel(...sim.pix);
      return [["Sobel în pixelul ales (6.1)–(6.3)", `G<sub>x</sub> = ${Math.round(s.gx)}, G<sub>y</sub> = ${Math.round(s.gy)} → G = <b>${fmt(s.G, 1)}</b>, θ = <b>${fmt(s.th, 1)}°</b>`]];
    }
  }
});
