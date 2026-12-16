/* API – Lucrarea 14. Aplicația de inspecție integratoare: scenele individuale sunt cele din lucrarea 9 (imaginea de reglaj A și imaginea nouă B),
   cu aceleași piese; folosit identic în aplicație și pe serverul Apps Script. */
var MODELE = typeof MODELE !== "undefined" ? MODELE : {};
MODELE["api-l14"] = (function () {
  var M9 = MODELE["api-l9"], DN = 80; /* diametrul exterior nominal al șaibei mari [px] */
  function parametri(seed) { var p = M9.parametri(seed * 5 + 17); p.seed = seed; p.seedBaza = seed * 5 + 17; return p; }
  return { POB: M9.POB, DN: DN, DNMM: DN * M9.POB, CLASE: M9.CLASE, NUME: M9.NUME, parametri: parametri, numara: M9.numara };
})();
