/* API – Lucrarea 9. Analiza obiectelor (blob analysis): scenele individuale (imaginea de învățare și imaginea nouă),
   cu piese de test, pete de murdărie și o sârmă subțire; folosit identic în aplicație și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l9"] = (function () {
  var POB = 0.1406, W = 512, H = 384;
  var CLASE = ["saiba-mare", "saiba-mica", "piulita", "placa"];
  var NUME = { "saiba-mare": "șaibă mare", "saiba-mica": "șaibă mică", piulita: "piuliță", placa: "plăcuță", zgomot: "zgomot (respins)" };
  function aseaza(r, tipuri) {
    for (var inc = 0; inc < 400; inc++) {
      var ob = [], ok = true;
      for (var i = 0; i < tipuri.length && ok; i++) {
        var t = tipuri[i], R = VIZ.razaPiesa({ tip: t, r: 3 }) + 7, pus = false;
        for (var k = 0; k < 300 && !pus; k++) {
          var x = R + r() * (W - 2 * R), y = R + r() * (H - 2 * R);
          if (ob.every(function (o) { return Math.hypot(o.x - x, o.y - y) > o.R + R; })) { ob.push({ tip: t, x: x, y: y, theta: r() * 180, R: R }); pus = true; }
        }
        ok = pus;
      }
      if (ok) return ob;
    }
    return null;
  }
  function scena(seed, tipuri) {
    var r = VIZ.mulb(seed >>> 0), ob = aseaza(r, tipuri), pete = [], pix = [];
    // 4 pete de murdărie (r = 2…3,5 px) și o sârmă subțire în diagonală (numai vecini pe diagonală)
    for (var k = 0; k < 4; k++) { for (var t = 0; t < 200; t++) { var x = 8 + r() * (W - 16), y = 8 + r() * (H - 16); if (ob.every(function (o) { return Math.hypot(o.x - x, o.y - y) > o.R + 6; })) { pete.push({ tip: "pata", x: x, y: y, r: 2 + r() * 1.5, R: 5 }); break; } } }
    for (t = 0; t < 400; t++) { var x0 = 10 + Math.floor(r() * (W - 60)), y0 = 10 + Math.floor(r() * (H - 60)), L = 26 + Math.floor(r() * 12);
      if (ob.concat(pete).every(function (o) { return Math.hypot(o.x - (x0 + L / 2), o.y - (y0 + L / 2)) > o.R + L * 0.75; })) { for (var i = 0; i < L; i++) pix.push([x0 + i, y0 + i, 205]); break; } }
    return { obiecte: ob, pete: pete, pixeli: pix };
  }
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x5bd1e995) >>> 0), n = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
    var tipA = ["placa", "saiba-mare", "saiba-mare", "saiba-mare", "saiba-mica", "saiba-mica", "piulita"];
    var tipB = ["placa"]; for (var i = 0, m = n(2, 3); i < m; i++) tipB.push("saiba-mare"); for (i = 0, m = n(1, 3); i < m; i++) tipB.push("saiba-mica"); for (i = 0, m = n(1, 2); i < m; i++) tipB.push("piulita");
    return { seed: seed, A: scena(seed * 3 + 1, tipA), B: scena(seed * 7 + 2, tipB), b0: 44 + r() * 12, gx: 0.02 + r() * 0.05, gy: (r() * 2 - 1) * 0.03, sigma: 2.5 + r() * 2.5, seedZgomot: (seed * 11 + 3) >>> 0, pob: POB };
  }
  /** numărul real de piese pe clase, pentru o scenă */
  function numara(sc) { var c = { zgomot: sc.pete.length + 1 }; CLASE.forEach(function (k) { c[k] = sc.obiecte.filter(function (o) { return o.tip === k; }).length; }); return c; }
  return { POB: POB, CLASE: CLASE, NUME: NUME, parametri: parametri, numara: numara };
})();
