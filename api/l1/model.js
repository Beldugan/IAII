/* API – Lucrarea 1. Sistemul de viziune: parametrii individuali ai standului (distanțele de lucru, planul principal al
   obiectivului, sensibilitatea, banda) și relațiile de proiectare (mărire, câmp vizual, pixelul pe obiect, debit, neclaritate).
   Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l1"] = (function () {
  var CAM = { M: 1920, N: 1200, ps: 0.00586, Lx: 11.25, Ly: 7.03 };
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x5be0cd19) >>> 0), alege = function (a) { return a[Math.floor(r() * a.length) % a.length]; };
    return { seed: seed, WD: { 8: alege([250, 300, 350]), 16: alege([350, 400, 450]), 25: alege([450, 500, 550]) }, dWD: 4 + Math.round(r() * 8), df: 1 + (r() - 0.5) * 0.03,
      R0: 480 + Math.round(r() * 40), K: 70 + Math.round(r() * 40), unghi: -25 + r() * 50, fc: alege([30, 50, 60, 100]), v: alege([0.2, 0.3, 0.5, 0.8]), seedZgomot: (seed * 19 + 1) >>> 0 };
  }
  function m(f, WD) { return f / (WD - f); }
  /** mărirea reală: planul principal este cu dWD mai departe, iar focala reală diferă puțin de cea nominală */
  function mReal(P, f, WD) { var fe = f * P.df; return fe / (WD + P.dWD - fe); }
  function fov(f, WD) { var q = m(f, WD); return [CAM.Lx / q, CAM.Ly / q]; }
  function fovReal(P, f, WD) { var q = mReal(P, f, WD); return [CAM.Lx / q, CAM.Ly / q]; }
  function pob(f, WD) { return CAM.ps / m(f, WD); }
  function debit(fc, b) { return CAM.M * CAM.N * (b || 8) * fc / 1e6; }
  return { CAM: CAM, parametri: parametri, m: m, mReal: mReal, fov: fov, fovReal: fovReal, pob: pob, debit: debit };
})();
