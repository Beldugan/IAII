/* API – Lucrarea 11. Parametrii individuali ai scenei (poziția și orientarea pieselor, iluminarea, zgomotul senzorului)
   și calibrarea mână–ochi a robotului; folosit identic în aplicație și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l11"] = (function () {
  var POB = 0.1406;                       // scara în planul pieselor [mm/px] (lucrarea 9)
  var SLOTURI = [["saiba-mare", 88, 98], ["saiba-mica", 424, 92], ["saiba-mica", 82, 290], ["saiba-mare", 424, 290], ["saiba-mare", 168, 316], ["piulita", 336, 318]];
  var ROTIRI = [0, 5, 10, 20, 30, 45];    // rotirile plăcuței pe masa rotativă [°]
  function parametri(seed) {
    var r = VIZ.mulb(seed >>> 0), j = function (a) { return (r() * 2 - 1) * a; };
    var semn = r() < 0.5 ? 1 : -1, theta = 90 + semn * (18 + r() * 52);        // 20…72° sau 108…160° față de axa x
    var px = 256 + j(10), py = 186 + j(8);
    var piese = SLOTURI.map(function (s) { return { tip: s[0], x: s[1] + j(7), y: s[2] + j(5), theta: s[0] === "piulita" ? r() * 60 : 0 }; });
    return {
      seed: seed, theta: +theta.toFixed(1), px: +px.toFixed(1), py: +py.toFixed(1), piese: piese,
      sine: [{ y: 14 + j(2), deg: j(1.2) }, { y: 370 + j(2), deg: j(1.2) }],
      b0: 46 + r() * 12, gx: 0.03 + r() * 0.05, gy: j(0.03), sigma: 2.5 + r() * 3, seedZgomot: (seed * 7 + 13) >>> 0,
      // calibrarea mână–ochi: centrul imaginii (u0, v0) ↦ (X0, Y0) în baza robotului; axa u a imaginii face unghiul φ cu axa X_R
      X0: +(360 + r() * 60).toFixed(1), Y0: +(-40 + r() * 80).toFixed(1), phi: [90, -90, 180][Math.floor(r() * 3) % 3], u0: 256, v0: 192, pob: POB
    };
  }
  /** coordonatele robotului pentru centrul (u, v) [px] și orientarea θ_L [°] din imagine */
  function robot(u, v, thL, P) {
    var f = P.phi * Math.PI / 180, du = (u - P.u0) * P.pob, dv = (v - P.v0) * P.pob;
    // camera privește în jos: axa v a imaginii (în jos) și axa Y a robotului (în sus, privit de deasupra) au sensuri opuse – transformarea conține o simetrie
    var X = P.X0 + Math.cos(f) * du + Math.sin(f) * dv, Y = P.Y0 + Math.sin(f) * du - Math.cos(f) * dv;
    var t = P.phi - thL; t = ((t + 90) % 180 + 180) % 180 - 90;                 // gripper paralel: (−90°, 90°]
    if (t === -90) t = 90;
    return { X: X, Y: Y, theta: t };
  }
  return { POB: POB, ROTIRI: ROTIRI, parametri: parametri, robot: robot };
})();
