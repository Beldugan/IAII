/* API – Lucrarea 12. Codurile individuale (EAN-13, QR, DataMatrix, codul de container ISO 6346), cifrele de control
   (12.1)–(12.5) și codificarea EAN-13 în module. Folosit și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l12"] = (function () {
  var PROP = ["CSQU", "MSCU", "MAEU", "TGHU", "HLXU", "CMAU", "OOLU", "TCNU", "SEGU", "BMOU"];
  function valIso(ch) { var k = 10; for (var c = 65; c <= 90; c++) { if (k % 11 === 0) k++; if (String.fromCharCode(c) === ch) return k; k++; } return NaN; }
  /** ISO 6346: S = Σ v_i·2^i (i = 0…9), C = (S mod 11) mod 10 */
  function iso6346(cod) { var S = 0; for (var i = 0; i < 10; i++) { var ch = cod[i]; S += (/[A-Z]/.test(ch) ? valIso(ch) : +ch) * Math.pow(2, i); } return { S: S, C: S % 11 % 10 }; }
  /** EAN-13: S = Σ c_i·w_i, w = 1, 3, 1, 3…; c13 = (10 − S mod 10) mod 10 */
  function ean(d12) { var S = 0; for (var i = 0; i < 12; i++) S += +d12[i] * (i % 2 ? 3 : 1); return { S: S, c: (10 - S % 10) % 10 }; }
  function parametri(seed) {
    var r = VIZ.mulb((seed ^ 0x2545f491) >>> 0), d = "594"; for (var i = 0; i < 9; i++) d += Math.floor(r() * 10);
    var cont = PROP[Math.floor(r() * PROP.length) % PROP.length]; for (i = 0; i < 6; i++) cont += Math.floor(r() * 10);
    return { seed: seed, ean12: d, cont: cont, sn: "SN " + (1000 + Math.floor(r() * 9000)) + "-" + (10 + Math.floor(r() * 90)), seedZgomot: (seed * 29 + 3) >>> 0 };
  }
  var L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  var PAR = ["LLLLLL", "LLGLGL", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
  function inv(s) { return s.replace(/./g, function (c) { return c === "1" ? "0" : "1"; }); }
  /** cele 95 de module ale codului EAN-13 (1 = bară) */
  function moduleEan(d13) {
    var s = "101", p = PAR[+d13[0]];
    for (var i = 1; i <= 6; i++) { var l = L[+d13[i]]; s += p[i - 1] === "L" ? l : inv(l).split("").reverse().join(""); }
    s += "01010"; for (i = 7; i <= 12; i++) s += inv(L[+d13[i]]); return s + "101";
  }
  return { PROP: PROP, valIso: valIso, iso6346: iso6346, ean: ean, parametri: parametri, moduleEan: moduleEan };
})();
