/* API – Lucrarea 12. Citirea automată a codurilor de bare, a codurilor 2D și a textului (OCR).
   Simulator: eticheta cu EAN-13, QR sau DataMatrix (coduri proprii fiecărui student) și peretele containerului cu codul
   ISO 6346; degradări (rotire, zgomot, neclaritate, acoperire, compresie JPEG reală din browser); decodarea cu biblioteca
   ZXing (portarea JavaScript a celei folosite în multe cititoare industriale) și un OCR cu șabloane scris pentru lucrare. */
"use strict";
const M12 = MODELE["api-l12"];
const W = 480, H = 320, FONT = "bold 38px 'DejaVu Sans', 'Liberation Sans', Arial, sans-serif";
const sim = { pre: true, cod: "ean", th: 0, sc: 1, sg: 6, bl: 0, ac: 0, jpg: 0, corect: false, format: true, rez: null, ruleaza: 0 };
const P = () => Cadru.P;
const NUME = { ean: "EAN-13", qr: "QR", dm: "DataMatrix", cont: "Cod container (OCR)" };
const RAND1 = [["ean0", "EAN-13, frontal"], ["ean30", "EAN-13, înclinat 30°"], ["qrrot", "QR, rotit și zgomotos"], ["qr20", "QR, acoperit 20 %"], ["dm", "DataMatrix mic"], ["jpeg20", "JPEG calitate 20"], ["cont", "Cod container (OCR)"]];
const RAND4 = [["j90", "EAN-13, JPEG 90"], ["j50", "EAN-13, JPEG 50"], ["j20", "EAN-13, JPEG 20"], ["j10", "EAN-13, JPEG 10"], ["a10", "QR, acoperit 10 %"], ["a20", "QR, acoperit 20 %"], ["a30", "QR, acoperit 30 %"], ["a40", "QR, acoperit 40 %"]];
const COND = {
  ean0: s => s.cod === "ean" && Math.abs(s.th) <= 5 || "EAN-13 cu |θ| ≤ 5°", ean30: s => s.cod === "ean" && Math.abs(s.th) >= 25 && Math.abs(s.th) <= 35 || "EAN-13 înclinat cu 25…35°",
  qrrot: s => s.cod === "qr" && Math.abs(s.th) >= 20 && s.sg >= 10 || "QR cu |θ| ≥ 20° și zgomot σ ≥ 10", qr20: s => s.cod === "qr" && s.ac === 20 || "QR acoperit 20 %",
  dm: s => s.cod === "dm" && s.sc <= 0.7 || "DataMatrix cu mărimea ≤ 0,7", jpeg20: s => s.jpg === 20 || "JPEG calitate 20", cont: s => s.cod === "cont" || "codul containerului",
  j90: s => s.cod === "ean" && s.jpg === 90 && s.sc <= 0.65 || "EAN-13 cu mărimea ≤ 0,65, JPEG 90", j50: s => s.cod === "ean" && s.jpg === 50 && s.sc <= 0.65 || "EAN-13 cu mărimea ≤ 0,65, JPEG 50", j20: s => s.cod === "ean" && s.jpg === 20 && s.sc <= 0.65 || "EAN-13 cu mărimea ≤ 0,65, JPEG 20", j10: s => s.cod === "ean" && s.jpg === 10 && s.sc <= 0.65 || "EAN-13 cu mărimea ≤ 0,65, JPEG 10",
  a10: s => s.cod === "qr" && s.ac === 10 || "QR acoperit 10 %", a20: s => s.cod === "qr" && s.ac === 20 || "QR acoperit 20 %", a30: s => s.cod === "qr" && s.ac === 30 || "QR acoperit 30 %", a40: s => s.cod === "qr" && s.ac === 40 || "QR acoperit 40 %"
};

/* ------------------------------------------------------------------ simbolurile */
const contCod = () => P().cont + M12.iso6346(P().cont).C;
const qrText = () => { const c = contCod(); return `${c.slice(0, 4)} ${c.slice(4, 10)} ${c[10]} | 45G1 | MAX 30480 KG | PORT CONSTANTA SUD`; };
const ean13 = () => P().ean12 + M12.ean(P().ean12).c;
function asteptat(c) { return c === "ean" ? ean13() : c === "qr" ? qrText() : c === "dm" ? P().sn : contCod(); }
let _mat = {};
function matrice(c) {
  const k = c + P().seed; if (_mat[k]) return _mat[k];
  let m;
  if (c === "qr") { const h = new Map([[ZXing.EncodeHintType.ERROR_CORRECTION, "H"], [ZXing.EncodeHintType.MARGIN, 0]]); const b = new ZXing.QRCodeWriter().encode(qrText(), ZXing.BarcodeFormat.QR_CODE, 0, 0, h); m = { n: b.getWidth(), h: b.getHeight(), get: (x, y) => b.get(x, y) }; }
  else { const b = new ZXing.DataMatrixWriter().encode(P().sn, ZXing.BarcodeFormat.DATA_MATRIX, 0, 0, new Map()); m = { n: b.getWidth(), h: b.getHeight(), get: (x, y) => b.get(x, y) }; }
  return (_mat[k] = m);
}
/** desenează scena curată (fără zgomot) și întoarce zona codului */
function deseneazaCod(g) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.filter = "none";
  if (sim.cod === "cont") {
    g.fillStyle = "#5a2a24"; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) { const v = 0.5 + 0.5 * Math.sin(2 * Math.PI * x / 34); g.fillStyle = `rgba(0,0,0,${0.28 * v})`; g.fillRect(x, 0, 2, H); }
    g.translate(W / 2, H / 2); g.rotate(sim.th * Math.PI / 180); g.scale(sim.sc, sim.sc);
    const c = contCod(), t1 = c.slice(0, 4) + " " + c.slice(4, 10) + " ", t2 = c[10];
    g.font = FONT; g.textBaseline = "middle"; g.fillStyle = "#f2f2ee"; const w1 = g.measureText(t1).width, w2 = g.measureText(t2).width, x0 = -(w1 + w2 + 10) / 2;
    g.textAlign = "left"; g.fillText(t1, x0, 0); g.fillText(t2, x0 + w1 + 5, 0); g.strokeStyle = "#f2f2ee"; g.lineWidth = 3; g.strokeRect(x0 + w1 - 2, -27, w2 + 14, 54);
    g.font = "bold 16px 'DejaVu Sans', Arial, sans-serif"; g.fillText("45G1", x0, 46); g.font = "13px 'DejaVu Sans', Arial"; g.fillText("MAX. GROSS 30.480 KG", x0, -46);
    return { w: w1 + w2 + 10, h: 60 };
  }
  g.fillStyle = "#e9e7e1"; g.fillRect(0, 0, W, H);
  g.translate(W / 2, H / 2); g.rotate(sim.th * Math.PI / 180);
  let bw, bh;
  if (sim.cod === "ean") {
    const s = M12.moduleEan(ean13()), mw = 2.4 * sim.sc, hb = 90 * sim.sc; bw = 95 * mw; bh = hb;
    g.fillStyle = "#fff"; g.fillRect(-bw / 2 - 12 * mw, -hb / 2 - 8 * sim.sc, bw + 24 * mw, hb + 34 * sim.sc);
    g.fillStyle = "#111"; for (let i = 0; i < 95; i++) if (s[i] === "1") { const gard = i < 3 || (i >= 45 && i < 50) || i >= 92; g.fillRect(-bw / 2 + i * mw, -hb / 2, mw + 0.02, hb + (gard ? 8 * sim.sc : 0)); }
    const d = ean13(); g.font = `${Math.round(15 * sim.sc)}px 'DejaVu Sans Mono', monospace`; g.textAlign = "center"; g.textBaseline = "top";
    g.fillText(d[0], -bw / 2 - 6 * mw, hb / 2 + 2 * sim.sc); for (let i = 0; i < 6; i++) g.fillText(d[1 + i], -bw / 2 + (3 + 7 * i + 3.5) * mw, hb / 2 + 2 * sim.sc); for (let i = 0; i < 6; i++) g.fillText(d[7 + i], -bw / 2 + (50 + 7 * i + 3.5) * mw, hb / 2 + 2 * sim.sc);
  } else {
    const m = matrice(sim.cod), q = sim.cod === "qr" ? 4 : 2, s = (sim.cod === "qr" ? 4 : 8) * sim.sc; bw = m.n * s; bh = m.h * s;
    g.fillStyle = "#fff"; g.fillRect(-bw / 2 - q * s, -bh / 2 - q * s, bw + 2 * q * s, bh + 2 * q * s); g.fillStyle = "#111";
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.n; x++) if (m.get(x, y)) g.fillRect(-bw / 2 + x * s, -bh / 2 + y * s, s + 0.03, s + 0.03);
    g.font = "12px 'DejaVu Sans', Arial"; g.textAlign = "center"; g.textBaseline = "top"; g.fillText(sim.cod === "qr" ? "QR · ECC H" : P().sn, 0, bh / 2 + q * s + 4);
  }
  if (sim.ac > 0 && sim.cod !== "ean") { const r = Math.sqrt(sim.ac / 100 / Math.PI); g.fillStyle = "#8a7f72"; g.beginPath(); g.ellipse(0, 0.06 * bh, r * bw, r * bh, 0, 0, 7); g.fill(); }
  return { w: bw, h: bh };
}
/** imaginea degradată, ca niveluri de gri; promisiune (JPEG se decodează asincron) */
async function achizitie(k) {
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true });
  deseneazaCod(g); g.setTransform(1, 0, 0, 1, 0, 0);
  if (sim.bl > 0) { const t = document.createElement("canvas"); t.width = W; t.height = H; t.getContext("2d").drawImage(cv, 0, 0); g.filter = `blur(${sim.bl}px)`; g.drawImage(t, 0, 0); g.filter = "none"; }
  const id = g.getImageData(0, 0, W, H), D = id.data, rz = VIZ.mulb(P().seedZgomot + 7919 * k), gs = () => { const u = 1 - rz(), v = rz(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); };
  for (let i = 0; i < W * H; i++) { const y = 0.299 * D[4 * i] + 0.587 * D[4 * i + 1] + 0.114 * D[4 * i + 2] + sim.sg * gs(); D[4 * i] = D[4 * i + 1] = D[4 * i + 2] = y; }
  g.putImageData(id, 0, 0);
  if (sim.jpg) { const url = cv.toDataURL("image/jpeg", sim.jpg / 100), im = new Image(); await new Promise(r => { im.onload = r; im.src = url; }); g.drawImage(im, 0, 0); }
  const d2 = g.getImageData(0, 0, W, H).data, gr = new Uint8ClampedArray(W * H); for (let i = 0; i < W * H; i++) gr[i] = d2[4 * i];
  return { cv, gr };
}

/* ------------------------------------------------------------------ decodarea */
function orientare(gr) {
  let xx = 0, yy = 0, xy = 0;
  for (let y = 1; y < H - 1; y += 2) for (let x = 1; x < W - 1; x += 2) { const i = y * W + x, gx = gr[i + 1] - gr[i - 1], gy = gr[i + W] - gr[i - W]; xx += gx * gx; yy += gy * gy; xy += gx * gy; }
  return 0.5 * Math.atan2(2 * xy, xx - yy) * 180 / Math.PI;
}
function roteste(gr, a) {
  const o = new Uint8ClampedArray(W * H).fill(200), c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = x - W / 2, dy = y - H / 2, u = W / 2 + c * dx - s * dy, v = H / 2 + s * dx + c * dy, u0 = Math.floor(u), v0 = Math.floor(v), a = u - u0, b = v - v0;
    if (u0 >= 0 && v0 >= 0 && u0 < W - 1 && v0 < H - 1) { const i = v0 * W + u0; o[y * W + x] = (1 - b) * ((1 - a) * gr[i] + a * gr[i + 1]) + b * ((1 - a) * gr[i + W] + a * gr[i + W + 1]); } }
  return o;
}
const FMT = () => ({ ean: [ZXing.BarcodeFormat.EAN_13], qr: [ZXing.BarcodeFormat.QR_CODE], dm: [ZXing.BarcodeFormat.DATA_MATRIX] })[sim.cod];
function zxing(gr) {
  const r = new ZXing.MultiFormatReader(); r.setHints(new Map([[ZXing.DecodeHintType.TRY_HARDER, true], [ZXing.DecodeHintType.POSSIBLE_FORMATS, FMT()]]));
  try { const x = r.decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.RGBLuminanceSource(gr, W, H)))); return { text: x.getText(), pts: x.getResultPoints().map(p => [p.getX(), p.getY()]) }; } catch (e) { return null; }
}
/* OCR cu șabloane: Otsu, componente conexe, normalizare 16 × 24, corelație normalizată */
let _sab = null;
function sabloane() {
  if (_sab) return _sab; _sab = {};
  const cv = document.createElement("canvas"); cv.width = 60; cv.height = 60; const g = cv.getContext("2d", { willReadFrequently: true });
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") { g.fillStyle = "#000"; g.fillRect(0, 0, 60, 60); g.fillStyle = "#fff"; g.font = FONT; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText(ch, 30, 30);
    const d = g.getImageData(0, 0, 60, 60).data, b = new Uint8Array(3600); for (let i = 0; i < 3600; i++) b[i] = d[4 * i] > 127; _sab[ch] = normalizeaza(b, 60, bbox(b, 60, 60)); }
  return _sab;
}
function bbox(b, w, h) { let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (b[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return [x0, y0, x1, y1]; }
function normalizeaza(b, w, [x0, y0, x1, y1]) {
  const o = new Float32Array(16 * 24), bw = x1 - x0 + 1, bh = y1 - y0 + 1; let m = 0;
  for (let y = 0; y < 24; y++) for (let x = 0; x < 16; x++) { let s = 0, n = 0; const ya = y0 + y * bh / 24, yb = y0 + (y + 1) * bh / 24, xa = x0 + x * bw / 16, xb = x0 + (x + 1) * bw / 16;
    for (let yy = Math.floor(ya); yy < Math.ceil(yb); yy++) for (let xx = Math.floor(xa); xx < Math.ceil(xb); xx++) { s += b[yy * w + xx] ? 1 : 0; n++; } o[y * 16 + x] = s / n; m += s / n; }
  m /= 384; let q = 0; for (let i = 0; i < 384; i++) { o[i] -= m; q += o[i] * o[i]; } q = Math.sqrt(q) || 1; for (let i = 0; i < 384; i++) o[i] /= q; return o;
}
function ocr(gr) {
  const h = new Float64Array(256); gr.forEach(v => h[v]++); let s = 0, sb = 0, wb = 0, best = 0, T = 128; for (let k = 0; k < 256; k++) s += k * h[k];
  for (let k = 0; k < 256; k++) { wb += h[k]; if (!wb) continue; const wf = W * H - wb; if (!wf) break; sb += k * h[k]; const mb = sb / wb, mf = (s - sb) / wf, v = wb * wf * (mb - mf) ** 2; if (v > best) { best = v; T = k; } }
  const b = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) b[i] = gr[i] > T ? 1 : 0;
  const et = new Int32Array(W * H), comp = []; let n = 0;
  for (let i = 0; i < W * H; i++) { if (!b[i] || et[i]) continue; n++; const st = [i], px = []; et[i] = n; let x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (st.length) { const p = st.pop(), x = p % W, y = (p / W) | 0; px.push(p); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (b[q] && !et[q]) { et[q] = n; st.push(q); } } }
    comp.push({ id: n, px, x0, x1, y0, y1, h: y1 - y0 + 1, w: x1 - x0 + 1 }); }
  const mari = comp.filter(c => c.px.length > 25 && c.h > 14), hs = mari.map(c => c.h).sort((a, b) => a - b), hm = hs[Math.floor(hs.length / 2)] || 0;
  let car = mari.filter(c => c.h > 0.75 * hm && c.h < 1.3 * hm && c.w < 1.3 * hm);
  const yc = car.map(c => (c.y0 + c.y1) / 2).sort((a, b) => a - b)[Math.floor(car.length / 2)]; car = car.filter(c => Math.abs((c.y0 + c.y1) / 2 - yc) < 0.5 * hm).sort((a, b) => a.x0 - b.x0);
  const S = sabloane();
  const rez = car.map((c, k) => { const bb = new Uint8Array(c.w * c.h); c.px.forEach(p => { bb[((p / W | 0) - c.y0) * c.w + (p % W - c.x0)] = 1; }); const v = normalizeaza(bb, c.w, [0, 0, c.w - 1, c.h - 1]);
    let bc = "?", bs = -2; for (const ch in S) { if (sim.format && (k < 4 ? /\d/.test(ch) : /[A-Z]/.test(ch))) continue; let q = 0; for (let i = 0; i < 384; i++) q += v[i] * S[ch][i]; if (q > bs) { bs = q; bc = ch; } } return { c, ch: bc, s: bs }; });
  const text = rez.map(r => r.ch).join(""), ok11 = text.length === 11 && /^[A-Z]{4}\d{7}$/.test(text), cc = ok11 ? M12.iso6346(text.slice(0, 10)).C : NaN;
  return { text, rez, T, valid: ok11 && cc === +text[10], cc };
}
/** prefiltrarea Gauss 3 × 3 (lucrarea 4): reduce zgomotul înaintea binarizării cititorului */
function gauss3(gr) { const o = new Uint8ClampedArray(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = Math.min(H - 1, Math.max(0, y + dy)), xx = Math.min(W - 1, Math.max(0, x + dx)); s += gr[yy * W + xx] * (dx ? 1 : 2) * (dy ? 1 : 2); } o[y * W + x] = s / 16; } return o; }
async function citeste(k) {
  const A = await achizitie(k), t0 = performance.now();
  let r, unghi = 0, gr = A.gr;
  if (sim.cod === "ean" && sim.corect) { unghi = orientare(gr); gr = roteste(gr, unghi); }
  if (sim.pre) gr = gauss3(gr);
  if (sim.cod === "cont") { const o = ocr(gr); r = { text: o.text, ocr: o }; }
  else r = zxing(gr) || { text: null };
  return Object.assign(r, { A, ms: performance.now() - t0, unghi, ok: r.text === asteptat(sim.cod) });
}
async function ruleaza() {
  const id = ++sim.ruleaza, r = await citeste(0); if (id !== sim.ruleaza) return;
  sim.rez = r; deseneaza(); afisaje(); indiciu();
}
let _t = 0; const ruleazaCurand = () => { clearTimeout(_t); _t = setTimeout(ruleaza, 120); };

function deseneaza() {
  const r = sim.rez, cv = $("#cv-scena"); if (!r) return; cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.drawImage(r.A.cv, 0, 0);
  if (r.pts) { g.fillStyle = "#27d07a"; r.pts.forEach(p => { g.beginPath(); g.arc(p[0], p[1], 4, 0, 7); g.fill(); }); }
  if (r.ocr) { g.lineWidth = 1.5; g.font = "600 12px system-ui"; r.ocr.rez.forEach(q => { g.strokeStyle = r.ocr.valid ? "#27d07a" : "#ffd23f"; g.strokeRect(q.c.x0 - 1, q.c.y0 - 1, q.c.w + 2, q.c.h + 2); g.fillStyle = "#5ad1ff"; g.fillText(q.ch, q.c.x0, q.c.y1 + 14); }); }
  g.font = "600 12px system-ui"; g.fillStyle = r.ok ? "#27d07a" : "#ff5a5a"; g.strokeStyle = "rgba(0,0,0,.7)"; g.lineWidth = 3; const t = r.ok ? "✓ citit corect" : r.text ? "✗ citit greșit" : "✗ necitit"; g.strokeText(t, 8, 18); g.fillText(t, 8, 18);
}
function afisaje() {
  const r = sim.rez, A = (i, t, v, u) => { $(`#af${i}-t`).textContent = t; $(`#af${i}`).innerHTML = v; $(`#af${i}-u`).textContent = u; };
  A(1, "Textul decodat", r.text ? esc(r.text) : "—", NUME[sim.cod]);
  A(2, "Rezultatul", r.ok ? "corect" : r.text ? "greșit" : "eșec", sim.cod === "cont" && r.ocr ? (r.ocr.valid ? "cifra de control corespunde" : Number.isFinite(r.ocr.cc) ? `cifra de control calculată ${r.ocr.cc} ≠ ${r.text[10]} → respins` : "format invalid → respins") : sim.cod === "ean" && sim.corect ? `orientare estimată ${fmt(r.unghi, 1)}°` : "");
  A(3, "Timpul de decodare", fmt(r.ms, 1), "ms (fără achiziție)");
  A(4, "Degradări", `σ ${sim.sg} · θ ${sim.th}°`, [sim.bl ? `neclar ${sim.bl} px` : "", sim.ac ? `acoperit ${sim.ac} %` : "", sim.jpg ? `JPEG ${sim.jpg}` : "PNG"].filter(Boolean).join(" · "));
}
function indiciu() {
  const el = $("#indiciu"); if (!el) return;
  const rd = $("#in-rand").value, c = COND[rd](sim), t = c === true ? "Condițiile rândului sunt îndeplinite: „Citește × 10”." : `Rândul ales cere: ${c}.`;
  const lipsa = LAB && LAB.cerinte ? LAB.cerinte(Cadru.D) : [];
  el.innerHTML = esc(t) + (lipsa.length ? `<br><small>Mai lipsește: ${esc(lipsa[0])}${lipsa.length > 1 ? ` (+${lipsa.length - 1})` : ""}</small>` : "<br><small>Tabelele sunt complete → Determinări, Referat.</small>");
}
function sincron() {
  const ar = (id, v) => { $(id).style.display = v ? "" : "none"; }; ar("#lb-ac", sim.cod === "qr" || sim.cod === "dm"); ar("#lb-corect", sim.cod === "ean"); ar("#lb-format", sim.cod === "cont");
  [["th", sim.th], ["sg", sim.sg], ["bl", sim.bl], ["ac", sim.ac]].forEach(([k, v]) => { $("#in-" + k).value = v; $("#o-" + k).textContent = v; }); $("#in-sc").value = sim.sc; $("#o-sc").textContent = fmt(sim.sc, 2);
  $("#in-cod").value = sim.cod; $("#in-jpg").value = String(sim.jpg);
  Cadru.stare(2, NUME[sim.cod], "");
}
async function inregistreaza(ev, C) {
  const msg = $("#msg-inreg"), rd = $("#in-rand").value, c = COND[rd](sim);
  if (!$("#ck-cabluri").checked || !$("#ck-led").checked) { msg.textContent = "Bifați întâi pregătirea standului (NSSM)."; return; }
  if (c !== true) { msg.textContent = `Rândul ales cere: ${c}.`; return; }
  msg.textContent = "Se citește de 10 ori…"; let ok = 0, ms = 0, txt = "";
  for (let k = 0; k < 10; k++) { const r = await citeste(k + 1); if (r.ok) ok++; ms += r.ms; if (!txt && r.text) txt = r.text; }
  const t4 = rd in Object.fromEntries(RAND4), cel = t4 ? [{ t: "t4", r: rd, c: "ok", v: String(ok) }] : [{ t: "t1", r: rd, c: "ok", v: String(ok) }, { t: "t1", r: rd, c: "n", v: "10" }, { t: "t1", r: rd, c: "ms", v: (ms / 10).toFixed(1) }, { t: "t1", r: rd, c: "obs", v: [`θ ${sim.th}°`, `σ ${sim.sg}`, sim.bl ? `blur ${sim.bl}` : "", sim.ac ? `acop. ${sim.ac} %` : "", sim.jpg ? `JPEG ${sim.jpg}` : "", sim.cod === "ean" && sim.corect ? "cu corecția orientării" : "", sim.pre ? "prefiltrat" : "fără prefiltrare", sim.cod === "cont" ? (sim.format ? "cu format impus" : "fără format") : ""].filter(Boolean).join(", ") }];
  if (rd === "cont" && txt) cel.push({ t: "t3", r: "c", c: "ocr", v: txt });
  if (C.inregistreaza(ev, { log: Object.assign({ rand: rd }, sim, { rez: null }), celule: cel })) { msg.textContent = `Înregistrat: ${ok}/10 citiri corecte.`; indiciu(); }
}

/* ------------------------------------------------------------------ calculele */
function calculeazaL12(D, Pp) {
  Pp = Pp || Cadru.P; const v = (t, r, c) => num(((D.t[t] || {})[r] || {})[c]), cel = { t1: {}, t2: {}, t3: {}, t4: {} }, rele = { t2: {}, t3: {} };
  RAND1.forEach(([k]) => { const a = v("t1", k, "ok"), b = v("t1", k, "n"); cel.t1[k] = { rata: Number.isFinite(a) && b > 0 ? fmt(100 * a / b, 0) + " %" : "" }; });
  const E = M12.ean(Pp.ean12), I = M12.iso6346(Pp.cont);
  const s1 = v("t2", "e", "S"), c1 = v("t2", "e", "c"); cel.t2.e = { cod: Number.isFinite(c1) ? Pp.ean12 + c1 : "" }; const r2 = {}; if (Number.isFinite(s1) && s1 !== E.S) r2.S = true; if (Number.isFinite(c1) && c1 !== E.c) r2.c = true; if (Object.keys(r2).length) rele.t2.e = r2;
  const s3 = v("t3", "c", "S"), c3 = v("t3", "c", "C"), o = String(D.t.t3.c.ocr || "").replace(/\s/g, ""); const r3 = {}; if (Number.isFinite(s3) && s3 !== I.S) r3.S = true; if (Number.isFinite(c3) && c3 !== I.C) r3.C = true; if (Object.keys(r3).length) rele.t3.c = r3;
  const ov = /^[A-Z]{4}\d{7}$/.test(o) ? M12.iso6346(o.slice(0, 10)).C === +o[10] : null; cel.t3.c = { ver: o ? (ov === null ? "format invalid" : ov ? "acceptat" : "respins") : "" };
  RAND4.forEach(([k]) => { const a = v("t4", k, "ok"); cel.t4[k] = { rata: Number.isFinite(a) ? fmt(10 * a, 0) + " %" : "" }; });
  const jp = [["j90", 90], ["j50", 50], ["j20", 20], ["j10", 10]].map(([k, q]) => [q, 10 * v("t4", k, "ok")]).filter(p => Number.isFinite(p[1])), ac = [["a10", 10], ["a20", 20], ["a30", 30], ["a40", 40]].map(([k, q]) => [q, 10 * v("t4", k, "ok")]).filter(p => Number.isFinite(p[1]));
  const lim = ac.filter(p => p[1] >= 90).map(p => p[0]), e0 = v("t1", "ean0", "ok"), e30 = v("t1", "ean30", "ok");
  const rez = [["Cifra de control EAN-13", Object.keys(rele.t2).length ? "de corectat" : D.t.t2.e.c === "" ? "—" : "corectă"], ["Cifra de control ISO 6346", Object.keys(rele.t3).length ? "de corectat" : D.t.t3.c.C === "" ? "—" : "corectă"], ["Codul container citit prin OCR", o ? `${o} – ${cel.t3.c.ver}` : "—"], ["Acoperirea QR citită sigur (≥ 90 %)", lim.length ? `până la ${Math.max(...lim)} %` : "—"]];
  const verdicte = [];
  if (Number.isFinite(e0) && Number.isFinite(e30)) verdicte.push({ tip: "ok", text: `EAN-13: ${e0}/10 frontal, ${e30}/10 înclinat 30°${/corecț/.test(D.t.t1.ean30.obs || "") ? " (cu corecția orientării)" : " – cititorul 1D caută bare pe rânduri orizontale; estimarea orientării și rotirea imaginii rezolvă problema"}.` });
  if (jp.length >= 2) verdicte.push({ tip: "ok", text: `Compresia JPEG: ${jp.map(p => `q ${p[0]} → ${fmt(p[1], 0)} %`).join(", ")}. Artefactele de bloc 8 × 8 deplasează muchiile barelor; pentru citire și măsurare imaginile se păstrează în PNG.` });
  if (ac.length >= 2) verdicte.push({ tip: "ok", text: `QR cu corecție H (≈ 30 % din cuvinte) se citește ${lim.length ? `până la ${Math.max(...lim)} % acoperire` : "doar cu acoperire mică"}; când pata atinge pătratele de poziționare, detecția eșuează indiferent de corecția de erori.` });
  if (o && ov === false) verdicte.push({ tip: "atentie", text: "OCR-ul a confundat un caracter, dar cifra de control l-a respins – exact rolul ei la porțile terminalelor." });
  return { celule: cel, rele, rezultate: rez, verdicte, titluGrafic: "Rata de citire în funcție de compresie (EAN-13) și de acoperire (QR)",
    grafic: { xmin: 0, xmax: 100, ymin: 0, ymax: 105, xlab: "calitatea JPEG / acoperirea [%]", ylab: "citiri corecte [%]", serii: [{ tip: "linie", pts: jp.slice().sort((a, b) => a[0] - b[0]), culoare: 0 }, { tip: "pct", pts: jp, culoare: 0, eticheta: "EAN-13, JPEG" }, { tip: "linie", pts: ac, culoare: 1 }, { tip: "pct", pts: ac, culoare: 1, eticheta: "QR, acoperire" }] },
    legenda: [["EAN-13 – calitatea JPEG", "var(--serie-0)", "pct"], ["QR – acoperirea", "var(--serie-1)", "pct"]], principal: { eticheta: "c13", valoare: Number.isFinite(c1) ? c1 : null } };
}

/* ------------------------------------------------------------------ conținut didactic */
const HTML_TEORIE = `
<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Calculatoarele și standul de viziune se pornesc numai după verificarea cablurilor de alimentare; nu se deschid carcasele și nu se lucrează cu mâinile ude.</li>
<li>Sursele de iluminare LED nu se privesc direct de aproape; inelul LED și fundalul luminos se opresc când nu sunt folosite.</li>
<li>Camera și obiectivul se manipulează fără a atinge lentila și senzorul; capacul de protecție se montează la terminarea lucrării.</li>
<li>Cablurile USB/Ethernet se așază astfel încât să nu poată fi agățate; nu se consumă lichide lângă calculatoare și stand.</li></ul></div>
<h2>12.1. Scopul lucrării</h2>
<p>Studiul codurilor de bare 1D (EAN-13, Code 128) și 2D (QR, DataMatrix), citirea lor automată, recunoașterea optică a caracterelor (OCR) și verificarea datelor citite cu cifre de control, cu aplicație la codul de identificare a containerelor (ISO 6346). Se studiază și efectul compresiei JPEG asupra citirii. Lucrarea corespunde capitolului 13 al cursului.</p>
<h2>12.2. Noțiuni teoretice</h2>
<p>Codul de bare 1D codifică cifrele prin lățimi de bare și spații; EAN-13 are 95 de module (gărzi 101 – 6 cifre – 01010 – 6 cifre – 101), iar prima cifră se deduce din paritatea primelor șase. Cifra de control se calculează cu ponderile alternante 1 și 3. Codurile 2D (QR, DataMatrix) memorează sute de caractere într-o matrice de module și au corecție de erori Reed–Solomon (la QR, nivelurile L, M, Q, H refac ≈ 7, 15, 25, 30 % din cuvinte), astfel încât se citesc și dacă sunt parțial deteriorate. Calitatea marcajului se verifică după ISO/IEC 15416 (1D) și 15415 (2D).</p>
${EC("S = Σ<sub>i=1..12</sub> c<sub>i</sub> · w<sub>i</sub>", "12.1")}
${EC("w<sub>i</sub> ∈ {1, 3}", "12.2")}
${EC("c<sub>13</sub> = (10 − S mod 10) mod 10", "12.3")}
<p>Codul containerelor maritime după ISO 6346 are 4 litere (proprietar și categorie, ultima fiind de regulă U), 6 cifre și o cifră de control. Literele se transformă în numere (A = 10, B = 12, …, fără multiplii lui 11), fiecare caracter se înmulțește cu 2<sup>i</sup> (i = 0…9), iar cifra de control este restul împărțirii sumei la 11 (restul 10 devine 0):</p>
${EC("S = Σ<sub>i=0..9</sub> v<sub>i</sub> · 2<sup>i</sup>", "12.4")}
${EC("C = (S mod 11) mod 10", "12.5")}
<p>OCR-ul segmentează textul în caractere (binarizare, componente conexe) și le clasifică (șabloane sau rețele neuronale). Cunoașterea formatului (4 litere, apoi 7 cifre) reduce mult confuziile O/0, I/1, B/8, S/5. Compresia JPEG cu pierderi introduce artefacte de bloc de 8 × 8 pixeli care deformează muchiile barelor și ale caracterelor; imaginile pentru citire și măsurare se salvează fără pierderi (PNG).</p>
<h2>12.3. Aparatură și echipamente</h2>
<ul><li>Ambalaje cu coduri EAN-13, etichete cu Code 128, QR și DataMatrix (inclusiv deteriorate), fotografii de containere și plăcuțe cu text (în laboratorul virtual: codurile proprii fiecărui student, cu degradări reglabile).</li><li>Standul de viziune, PC cu Python, OpenCV, un motor OCR (Tesseract sau EasyOCR).</li></ul>
<h2>12.4. Modul de lucru</h2>
<ol><li>Se citesc codurile de bare și QR în condiții diferite; se notează rata de citire (Tabelul 12.1).</li>
<li>Se verifică manual cifra de control EAN-13 pentru codul propriu (Tabelul 12.2).</li>
<li>Se salvează aceeași imagine ca JPEG cu calitatea 90, 50, 20 și 10 și se repetă citirea (Tabelul 12.4).</li>
<li>Se aplică OCR pe codul de container și se verifică cifra de control ISO 6346 (Tabelul 12.3).</li>
<li>Se deteriorează codul QR (acoperire parțială) și se determină limita de citire (Tabelul 12.4).</li></ol>
<h3>Programul Python (standul real)</h3>
<pre class="cod">import cv2
g = cv2.imread("eticheta.png", 0)
txt, pts, _ = cv2.QRCodeDetector().detectAndDecode(g)
ok, info, tip, pts = cv2.barcode.BarcodeDetector().detectAndDecode(g)   # EAN, Code 128
# from pylibdmtx.pylibdmtx import decode; print(decode(g))           # DataMatrix
def ean13(d12):
    s = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(d12)); return (10 - s % 10) % 10
def iso6346(cod):                           # cod = "CSQU305438"
    v = {}; k = 10
    for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZ":
        k += (k % 11 == 0); v[ch] = k; k += 1
    s = sum((v[c] if c.isalpha() else int(c)) * 2**i for i, c in enumerate(cod))
    return s % 11 % 10
cv2.imwrite("q20.jpg", g, [cv2.IMWRITE_JPEG_QUALITY, 20])             # citirea după compresie
# import easyocr; print(easyocr.Reader(["en"]).readtext("container.png", allowlist="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"))</pre>
<h2>12.7. Interpretarea rezultatelor</h2>
<ul><li>Ce factori reduc rata de citire a codurilor 1D și 2D?</li><li>Cum influențează compresia JPEG citirea? De la ce calitate apar erori?</li><li>De ce o cifră de control nu detectează toate erorile de citire?</li></ul>
<h2>12.8. Relevanță practică</h2>
<p>Citirea codurilor asigură trasabilitatea în producție (DataMatrix gravat pe piese auto și componente electronice), în logistică și comerț (EAN, Code 128) și în porturi: la porțile terminalelor de containere, camerele citesc automat codurile ISO 6346 și numerele de înmatriculare ale camioanelor, iar la macarale se verifică identitatea containerului manipulat.</p>`;
function htmlProbleme() {
  return `<h2>Exemple rezolvate (din îndrumar)</h2>
<p><b>EAN-13.</b> Pentru primele 12 cifre 590123412345, suma ponderată (ponderi 1, 3, 1, 3, …) este S = 83:</p>
${EC("c<sub>13</sub> = (10 − 83 mod 10) mod 10 = 7", "12.6")}
<p>Codul complet este 5901234123457. <b>Container CSQU 305438.</b> Valorile caracterelor sunt C = 13, S = 30, Q = 28, U = 32, urmate de cifrele 3, 0, 5, 4, 3, 8:</p>
${EC("S = 13·1 + 30·2 + 28·4 + 32·8 + 3·16 + 0·32 + 5·64 + 4·128 + 3·256 + 8·512 = 6185", "12.7")}
${EC("C = 6185 mod 11 = 3", "12.8")}
<p>Codul complet este CSQU 305438 3. Dacă OCR-ul confundă o cifră (de exemplu 8 cu 3), cifra de control nu mai corespunde și citirea este respinsă – de aceea sistemele de la porțile terminalelor verifică întotdeauna cifra de control.</p>
<div class="problema"><h3>Problema 1</h3><p>Arătați că inversarea a două cifre vecine 1 și 6 într-un cod EAN-13 nu este detectată.</p>
<details class="sol"><summary>Rezolvare</summary><p>Contribuția perechii este 1·a + 3·b sau 3·a + b; diferența este 2(b − a) = 10 pentru a = 1, b = 6, adică multiplu de 10: suma modulo 10 nu se schimbă. Ponderile 1 și 3 nu prind inversările cu |a − b| = 5.</p></details></div>
<div class="problema"><h3>Problema 2</h3><p>Un cod QR versiunea 3 (29 × 29 module) trebuie citit sigur cu 3 pixeli pe modul. Ce câmp vizual maxim are o cameră de 1280 px lățime dacă eticheta are 20 mm?</p>
<details class="sol"><summary>Rezolvare</summary><p>Un modul = 20/29 = 0,69 mm → p<sub>ob</sub> ≤ 0,23 mm/px → FOV ≤ 1280 · 0,23 = 294 mm.</p></details></div>
<div class="problema"><h3>Problema 3</h3><p>De ce ISO 6346 folosește ponderi 2<sup>i</sup> și modulo 11, nu ponderi 1, 3 și modulo 10?</p>
<details class="sol"><summary>Rezolvare</summary><p>11 este prim, iar ponderile 2<sup>i</sup> mod 11 sunt toate diferite pentru i = 0…9: orice eroare pe un singur caracter și orice inversare a două caractere schimbă restul, deci sunt detectate. Prețul este restul 10, care se scrie 0 (și atunci câteva erori scapă).</p></details></div>`;
}
const INTREBARI = [
  ["Ce diferență este între codurile 1D și 2D?", "Codul 1D codifică informația pe o singură direcție (lățimi de bare), are capacitate mică și nu are corecție de erori; codul 2D folosește o matrice de module, memorează sute de caractere și are corecție Reed–Solomon."],
  ["Cum se calculează cifra de control EAN-13?", "S = Σ c<sub>i</sub>w<sub>i</sub> cu ponderile 1, 3 alternante pe primele 12 cifre; c<sub>13</sub> = (10 − S mod 10) mod 10."],
  ["Ce este corecția de erori Reed–Solomon?", "Un cod bloc care adaugă cuvinte de control calculate peste un corp finit; refăcând sistemul de ecuații, cititorul reconstruiește cuvintele de date pierdute (până la jumătate din numărul cuvintelor de control)."],
  ["Cum se calculează cifra de control a unui cod de container ISO 6346?", "Literele primesc valori 10…38 (fără multiplii lui 11), se face S = Σ v<sub>i</sub>2<sup>i</sup> pe primele 10 caractere și C = (S mod 11) mod 10."],
  ["De ce nu se folosește compresia JPEG pentru imaginile de inspecție?", "Este cu pierderi: artefactele de bloc 8 × 8 și „inelele” lângă muchii deplasează contururile și schimbă nivelurile, deci alterează citirea și măsurarea."]
];
const TEST = [
  { q: "Cifra de control pentru 400638133393 (EAN-13) este:", o: ["1", "3", "7", "0"], c: 0, e: "S = 4+0+0+18+3+24+1+9+3+9+9+9 = 89 → (10 − 9) mod 10 = 1." },
  { q: "Valoarea literei C în ISO 6346 este:", o: ["12", "13", "3", "11"], c: 1, e: "A = 10, B = 12 (11 sărit), C = 13." },
  { q: "Nivelul de corecție H al codului QR reface aproximativ:", o: ["7 %", "15 %", "30 %", "50 %"], c: 2, e: "L ≈ 7, M ≈ 15, Q ≈ 25, H ≈ 30 % din cuvinte." },
  { q: "Un cititor 1D care caută bare pe rânduri orizontale nu citește codul rotit cu 30° pentru că:", o: ["codul se șterge", "rândurile taie barele oblic și lățimile se deformează / rândul iese din cod", "JPEG-ul îl strică", "cifra de control e greșită"], c: 1, e: "Se estimează orientarea și se rotește imaginea sau se scanează pe mai multe direcții." },
  { q: "Artefactele JPEG apar în blocuri de:", o: ["4 × 4", "8 × 8", "16 × 16", "1 pixel"], c: 1, e: "DCT pe blocuri 8 × 8." },
  { q: "Constrângerea de format la OCR (4 litere + 7 cifre) ajută pentru că:", o: ["crește rezoluția", "elimină confuziile literă–cifră (O/0, B/8)", "calculează cifra de control", "accelerează camera"], c: 1, e: "Fiecare poziție se compară doar cu clasa permisă." }
];

/* ------------------------------------------------------------------ definiția lucrării */
Cadru.porneste({
  disc: "API", nr: 12, cod: "api-l12",
  titlu: "Citirea automată a codurilor de bare, a codurilor 2D și a textului (OCR)",
  scurt: "Coduri de bare, coduri 2D, OCR",
  subtitlu: "Laborator virtual – EAN-13, QR, DataMatrix (decodare ZXing), OCR pe codul de container ISO 6346, compresie JPEG, acoperire",
  parametri: M12.parametri,
  parametriDemo() { return M12.parametri(20261001); },
  tabele: [
    { id: "t1", titlu: "Tabelul 12.1. Citirea codurilor", antetRand: "Cod / condiții", randuri: RAND1.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "ok", t: "Citiri reușite", intrare: true }, { k: "n", t: "Încercări", intrare: true }, { k: "rata", t: "Rata", f: "reușite / încercări" }, { k: "ms", t: "Timp [ms]", intrare: true }, { k: "obs", t: "Observații", intrare: true, text: true }] },
    { id: "t2", get titlu() { return `Tabelul 12.2. Cifra de control EAN-13 pentru ${Cadru.P ? Cadru.P.ean12 : "…"}`; }, antetRand: "",
      randuri: [{ k: "e", et: "EAN-13" }], coloane: [{ k: "S", t: "S (12.1)", intrare: true, manualEval: true }, { k: "c", t: "c<sub>13</sub> (12.3)", intrare: true, manualEval: true }, { k: "cod", t: "Codul complet", f: "" }] },
    { id: "t3", get titlu() { return `Tabelul 12.3. Codul de container ${Cadru.P ? Cadru.P.cont.slice(0, 4) + " " + Cadru.P.cont.slice(4) : "…"} (ISO 6346)`; }, antetRand: "",
      randuri: [{ k: "c", et: "Container" }], coloane: [{ k: "S", t: "S (12.4)", intrare: true, manualEval: true }, { k: "C", t: "C (12.5)", intrare: true, manualEval: true }, { k: "ocr", t: "Citit prin OCR", intrare: true, text: true }, { k: "ver", t: "Verificarea cifrei de control", f: "" }] },
    { id: "t4", titlu: "Tabelul 12.4. Limitele de citire (10 încercări)", antetRand: "Condiții", randuri: RAND4.map(([k, et]) => ({ k, et })),
      coloane: [{ k: "ok", t: "Citiri reușite din 10", intrare: true }, { k: "rata", t: "Rata", f: "" }] }
  ],
  calculeaza: calculeazaL12,
  inaltimeGrafic: 300,
  intrebari(D) {
    return [
      { id: "q1", u: "", text: "Cifra de control a codului vostru EAN-13:", textSimplu: "c13" },
      { id: "q2", u: "", text: "Suma S (12.4) pentru codul vostru de container:", textSimplu: "S ISO 6346" },
      { id: "q3", u: "", text: "Cifra de control ISO 6346 a containerului vostru:", textSimplu: "C ISO 6346" },
      { id: "q4", u: "%", text: "Rata de citire a EAN-13 la JPEG calitate 10 (Tabelul 12.4):", textSimplu: "Rata JPEG 10" }
    ];
  },
  cerinte(D) {
    const l = [], a = RAND1.filter(([k]) => D.t.t1[k].ok === "").length, b = RAND4.filter(([k]) => D.t.t4[k].ok === "").length;
    if (a) l.push(`Tabelul 12.1: ${7 - a}/7 condiții`); if (D.t.t2.e.c === "") l.push("Tabelul 12.2: cifra de control EAN-13"); if (D.t.t3.c.C === "") l.push("Tabelul 12.3: cifra de control ISO 6346"); if (b) l.push(`Tabelul 12.4: ${8 - b}/8 condiții`);
    return l;
  },
  exemplu(D) { Object.assign(D.t.t2.e, { S: "83", c: "7" }); Object.assign(D.t.t3.c, { S: "6185", C: "3", ocr: "CSQU3054383" }); },
  referat: {
    scop: "Citirea automată a codurilor EAN-13, QR și DataMatrix în condiții diferite, verificarea manuală a cifrelor de control EAN-13 și ISO 6346, OCR pe codul de container și determinarea limitelor de citire la compresie JPEG și acoperire.",
    relatii: "S = Σc<sub>i</sub>w<sub>i</sub>, w ∈ {1, 3}, c<sub>13</sub> = (10 − S mod 10) mod 10; &nbsp; S = Σv<sub>i</sub>2<sup>i</sup>, C = (S mod 11) mod 10.",
    varianta: () => `Codurile voastre: EAN-13 ${Cadru.P.ean12}…, container ${Cadru.P.cont}…, DataMatrix „${Cadru.P.sn}”.`,
    indicatii: "Comparați citirea 1D și 2D, explicați rolul corecției orientării, al corecției de erori și al constrângerii de format, discutați graficul rată – compresie / acoperire și limitele cifrelor de control…"
  },
  subsol: "Codurile 1D și 2D se decodează cu ZXing (biblioteca @zxing/library, licență MIT/Apache); compresia JPEG este cea reală a browserului. OCR-ul este un clasificator cu șabloane scris pentru lucrare (Otsu, componente conexe, corelație normalizată); în Python se folosesc Tesseract sau EasyOCR.",
  continut: { teorie: HTML_TEORIE, probleme: htmlProbleme, intrebari: INTREBARI, test: TEST },
  sim: {
    html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      <canvas id="cv-scena" class="viz-canvas" width="480" height="320" aria-label="Imaginea achiziționată și rezultatul citirii"></canvas>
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
      <h2>Codul și condițiile</h2>
      <p class="indiciu" id="indiciu" aria-live="polite"></p>
      <label class="camp">Codul <select id="in-cod"><option value="ean">EAN-13</option><option value="qr">QR</option><option value="dm">DataMatrix</option><option value="cont">Cod container (OCR)</option></select></label>
      <label class="camp">Rotirea θ [°] <span class="inline"><input type="range" id="in-th" min="-45" max="45" value="0"><output id="o-th">0</output></span></label>
      <label class="camp" title="Mărimea modulului / a caracterelor față de cea nominală.">Mărimea <span class="inline"><input type="range" id="in-sc" min="0.4" max="1.6" step="0.01" value="1"><output id="o-sc">1</output></span></label>
      <label class="camp">Zgomot σ <span class="inline"><input type="range" id="in-sg" min="0" max="60" value="6"><output id="o-sg">6</output></span></label>
      <label class="camp">Neclaritate [px] <span class="inline"><input type="range" id="in-bl" min="0" max="4" step="0.5" value="0"><output id="o-bl">0</output></span></label>
      <label class="camp" id="lb-ac" title="Pată în mijlocul simbolului, ca procent din aria lui.">Acoperire [%] <span class="inline"><input type="range" id="in-ac" min="0" max="50" step="5" value="0"><output id="o-ac">0</output></span></label>
      <label class="camp">Salvare <select id="in-jpg"><option value="0">PNG (fără pierderi)</option><option value="90">JPEG 90</option><option value="50">JPEG 50</option><option value="20">JPEG 20</option><option value="10">JPEG 10</option></select></label>
      <label class="bifa" title="Gauss 3 × 3 înaintea decodării (lucrarea 4)."><input type="checkbox" id="ck-pre" checked> Prefiltrare Gauss 3 × 3</label>
      <label class="bifa" id="lb-corect"><input type="checkbox" id="ck-corect"> Corecția orientării (tensorul gradientului)</label>
      <label class="bifa" id="lb-format"><input type="checkbox" id="ck-format" checked> Format impus: 4 litere + 7 cifre</label>
      <label class="camp">Rândul din tabel <select id="in-rand">${RAND1.map(([k, et]) => `<option value="${k}">12.1 – ${et}</option>`).join("")}${RAND4.map(([k, et]) => `<option value="${k}">12.4 – ${et}</option>`).join("")}</select></label>
      <button type="button" class="primar lat" id="btn-inreg">● Citește × 10 și înregistrează</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
    </aside>
  </div>`,
    init(C) {
      ecranComplet($(".sim-grila"), $("#btn-ecran"));
      $("#in-cod").addEventListener("change", e => { sim.cod = e.target.value; if (sim.cod !== "qr" && sim.cod !== "dm") sim.ac = 0; sincron(); ruleaza(); });
      ["th", "sg", "bl", "ac"].forEach(k => $("#in-" + k).addEventListener("input", e => { sim[k] = +e.target.value; $("#o-" + k).textContent = e.target.value; ruleazaCurand(); indiciu(); }));
      $("#in-sc").addEventListener("input", e => { sim.sc = +e.target.value; $("#o-sc").textContent = fmt(sim.sc, 2); ruleazaCurand(); indiciu(); });
      $("#in-jpg").addEventListener("change", e => { sim.jpg = +e.target.value; ruleaza(); });
      $("#ck-corect").addEventListener("change", e => { sim.corect = e.target.checked; ruleaza(); });
      $("#ck-pre").addEventListener("change", e => { sim.pre = e.target.checked; ruleaza(); });
      $("#ck-format").addEventListener("change", e => { sim.format = e.target.checked; ruleaza(); });
      $("#in-rand").addEventListener("change", indiciu);
      $("#btn-inreg").addEventListener("click", e => inregistreaza(e, C));
      sincron(); ruleaza(); C.stare(1, "Cameră 480 × 320 px (decupaj)", "inc");
    },
    aplicaEval() { _mat = {}; if ($("#cv-scena")) { sincron(); ruleaza(); } },
    reset() { _mat = {}; },
    formule() { return []; }
  }
});
