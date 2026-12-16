/* API – funcții comune de desenare pe canvas (imagini în niveluri de gri, hărți de culori, etichete, săgeți) */
"use strict";
function laCanvas(cv, img, w, h, fn) {
  cv.width = w; cv.height = h; const g = cv.getContext("2d"), d = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const c = fn ? fn(img[i], i) : [img[i], img[i], img[i]]; d.data[4 * i] = c[0]; d.data[4 * i + 1] = c[1]; d.data[4 * i + 2] = c[2]; d.data[4 * i + 3] = 255; }
  g.putImageData(d, 0, 0); return g;
}
/** hartă de culori „inferno” simplificată pentru acumulatoare și harta corelației */
function cald(t) { t = Math.max(0, Math.min(1, t)); const st = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]]; const x = t * (st.length - 1), i = Math.min(st.length - 2, Math.floor(x)), f = x - i; return st[i].map((v, k) => Math.round(v + (st[i + 1][k] - v) * f)); }
function text(g, s, x, y, cul, fundal) {
  g.font = "600 12px system-ui, sans-serif"; const w = g.measureText(s).width;
  g.fillStyle = fundal || "rgba(10,16,24,.78)"; g.fillRect(x - 3, y - 12, w + 6, 16); g.fillStyle = cul || "#fff"; g.fillText(s, x, y);
}
function cruce(g, x, y, d, cul) { g.strokeStyle = cul; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - d, y); g.lineTo(x + d, y); g.moveTo(x, y - d); g.lineTo(x, y + d); g.stroke(); }
function sageata(g, x, y, ung, L, cul) { const c = Math.cos(ung * VIZ.RAD), s = Math.sin(ung * VIZ.RAD), x2 = x + L * c, y2 = y + L * s; g.strokeStyle = cul; g.fillStyle = cul; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 9 * c + 4.5 * s, y2 - 9 * s - 4.5 * c); g.lineTo(x2 - 9 * c - 4.5 * s, y2 - 9 * s + 4.5 * c); g.fill(); }

