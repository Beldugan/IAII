/* ST – nucleul comun al laboratoarelor virtuale de Senzori și traductoare.
   STLab(spec) construiește simulatorul „setați mărimea – citiți aparatele – înregistrați în tabel” peste cadrul comun (Cadru).
   Citirile se generează determinist din parametrii individuali ai studentului (decalaje, câștiguri, zgomot) și din zgomotul de moment. */
"use strict";

/** generator gaussian din mulberry32 */
function gauss(r) { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
/** parametru individual în [a, b] */
function ind(r, a, b) { return a + (b - a) * r(); }
const ZG = t => { const x = Math.sin(t * 12.9898e4 + 78.233) * 43758.5453; return x - Math.floor(x) - .5; };
const rotunjeste = (x, pas) => Math.round(x / pas) * pas;

const NSSM = extra => `<div class="nssm"><h3>Norme specifice de securitate și sănătate în muncă</h3><ul>
<li>Alimentarea de 24 V se pornește numai după verificarea cablajului de către cadrul didactic; montajele se modifică numai cu alimentarea oprită.</li>
<li>Senzorii industriali de 24 V nu se conectează niciodată direct la pinii plăcii Arduino (5 V): se folosește placa de interfață cu optocuploare.</li>
<li>Tensiunea pe intrările plăcii Arduino nu depășește 5 V, iar pe ADS1115, VDD + 0,3 V; se verifică cu multimetrul înainte de conectare.</li>${extra || ""}</ul></div>`;

const CODUL = (t, c) => `<h3>${t}</h3><pre class="cod">${c.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</pre>`;

function STLab(S) {
  const sim = { I: {}, R: {}, acc: 0, rnd: null, out: [], s3d: null };
  const pasi = S.intrari || [], alegeri = S.alegeri || [];
  const citeste = () => { sim.R = S.citeste(Cadru.P, sim.I, sim.rnd, sim); };
  const afis = () => {
    (S.afisaje || []).forEach((a, i) => {
      const v = a.f ? a.f(sim.R, sim.I, Cadru.P) : sim.R[a.k];
      $("#af" + (i + 1) + "-t").innerHTML = a.t; $("#af" + (i + 1)).textContent = typeof v === "number" ? fmt(v, a.d ?? 2) : (v ?? "—"); $("#af" + (i + 1) + "-u").innerHTML = a.u || "";
    });
  };
  const stare3d = () => {
    const I = sim.I, R = sim.R, P = Cadru.P, a0 = (S.afisaje || [])[0] || {}, v0 = a0.f ? a0.f(R, I, P) : R[a0.k];
    const val = a => { const v = a.f ? a.f(R, I, P) : R[a.k]; return typeof v === "number" ? fmt(v, a.d ?? 2) : String(v ?? "—"); };
    const dm = S.dmm3d ? S.dmm3d(I, R, P) : { txt: typeof v0 === "number" ? fmt(v0, a0.d ?? 2) : String(v0 ?? "—"), u: (a0.u || "").replace(/<[^>]*>/g, "") };
    return { dut: S.dut3d ? S.dut3d(I, R, P) : {}, dmm: dm, scop: S.scop3d ? S.scop3d(I, R, P) : null, ard: { tx: 1 },
      pc: { titlu: S.scurt, fisier: S.fisierPy || "citire.py", cod: S.codPC || [], out: sim.out, linieNoua: (S.afisaje || []).map(a => val(a)).join("   ") } };
  };
  const deseneaza = () => {
    if (sim.s3d) { try { sim.s3d.seteaza(stare3d()); } catch (e) { console.error(e); } return; }
    const cv = $("#cv-scena"); if (!cv || !S.desen) return;
    const dpr = devicePixelRatio || 1, W = cv.clientWidth || 520, H = S.inaltimeScena || 260;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px";
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = css("--suprafata"); g.fillRect(0, 0, W, H);
    S.desen(g, W, H, Cadru.P, sim.I, sim.R);
  };
  const initCommenzi = () => {
    pasi.forEach(p => {
      const e = $("#in-" + p.k), o = $("#o-" + p.k);
      e.addEventListener("input", () => { sim.I[p.k] = +e.value; o.textContent = (p.fmt || (v => fmt(v, p.d ?? 2)))(+e.value); citeste(); afis(); deseneaza(); });
    });
    alegeri.forEach(a => $("#sel-" + a.k).addEventListener("change", e => { sim.I[a.k] = e.target.value; citeste(); afis(); deseneaza(); }));
  };
  const lab = {
    disc: "ST", nr: S.nr, cod: S.cod, titlu: S.titlu, scurt: S.scurt, subtitlu: S.subtitlu,
    parametri: S.parametri, parametriDemo() { return S.parametri(20261001); },
    tabele: S.tabele, date: S.date, calculeaza: S.calculeaza, inaltimeGrafic: S.inaltimeGrafic || 340,
    intrebari: S.intrebari, cerinte: S.cerinte, exemplu: S.exemplu, referat: S.referat, subsol: S.subsol,
    continut: { teorie: S.teorie, probleme: S.probleme, intrebari: S.intrebariCurs, test: S.test },
    sim: {
      html: `<div class="sim-grila">
    <div class="card sim-scena">
      <button type="button" class="btn-ecran" id="btn-ecran">⛶ Ecran complet</button>
      ${S.stand ? `<div id="st3d" class="st3d"></div>` : ""}<canvas id="cv-scena" class="viz-canvas" ${S.stand ? 'style="display:none"' : ''} width="520" height="${S.inaltimeScena || 260}" aria-label="${esc(S.etichetaScena || "Montajul de măsură")}"></canvas>
      <div class="afisaje st-aparate">${(S.afisaje || []).map((a, i) => `<div class="afisaj"><span id="af${i + 1}-t"></span><b id="af${i + 1}"></b><small id="af${i + 1}-u"></small></div>`).join("")}</div>
    </div>
    <aside class="card sim-comenzi">
      <h2>Pregătire (NSSM)</h2>
      ${(S.pregatire || ["Montajul verificat de cadrul didactic, alimentarea oprită la modificări", "Tensiunile pe intrările convertoarelor verificate cu multimetrul"]).map((t, i) => `<label class="bifa"><input type="checkbox" class="ck-nssm" id="ck${i}"> ${t}</label>`).join("")}
      <h2>${S.titluComenzi || "Mărimea de intrare"}</h2>
      <p class="indiciu" id="indiciu" aria-live="polite">${S.indiciu || ""}</p>
      ${alegeri.map(a => `<label class="camp">${a.et}<select id="sel-${a.k}">${a.opt.map(([v, t]) => `<option value="${v}"${v === a.val ? " selected" : ""}>${t}</option>`).join("")}</select></label>`).join("")}
      ${pasi.map(p => `<label class="camp">${p.et} <span class="inline"><input type="range" id="in-${p.k}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.val}"><output id="o-${p.k}">${(p.fmt || (v => fmt(v, p.d ?? 2)))(p.val)}</output></span></label>`).join("")}
      <button type="button" class="primar lat" id="btn-inreg">● Înregistrează în tabel</button>
      <p class="nota" id="msg-inreg" aria-live="polite"></p>
      ${S.comenziExtra || ""}
    </aside>
  </div>`,
      init(C) {
        sim.rnd = mulberry32((C.P.seed ^ 0x57a3c1) >>> 0);
        pasi.forEach(p => sim.I[p.k] = p.val); alegeri.forEach(a => sim.I[a.k] = a.val);
        ecranComplet($(".sim-grila"), $("#btn-ecran")); initCommenzi();
        if (S.initExtra) S.initExtra(C, sim, { citeste, afis, deseneaza });
        $("#btn-inreg").addEventListener("click", e => {
          const msg = $("#msg-inreg");
          if (!$$(".ck-nssm").every(c => c.checked)) { msg.textContent = "Bifați mai întâi pregătirea (NSSM)."; return; }
          citeste(); afis(); deseneaza();
          const o = S.inregistrare(sim.I, sim.R, C.P, C.D);
          if (!o || o.eroare) { msg.textContent = (o && o.eroare) || "Nu se poate înregistra."; return; }
          if (C.inregistreaza(e, { log: o.log || {}, celule: o.celule })) msg.textContent = o.mesaj || "Citire înregistrată.";
        });
        if (S.stand) import(new URL("../comun/stand3d.js?v=1", location.href).href).then(m => { sim.s3d = m.creeazaStand($("#st3d"), S.stand); $("#cv-scena").style.display = "none"; citeste(); afis(); deseneaza(); })
          .catch(e => { console.warn("Stand 3D indisponibil, se folosește desenul 2D", e); const g = $("#st3d"); if (g) g.remove(); $("#cv-scena").style.display = "block"; deseneaza(); });
        citeste(); afis(); deseneaza(); C.stare(1, S.stare1 || "Simulator", "inc");
      },
      cadru(dt, C, activ) { if (!activ) return; sim.acc += dt; if (sim.acc > 0.4) { sim.acc = 0; citeste(); afis(); if (sim.s3d) { sim.out.push((S.afisaje || []).map(a => { const v = a.f ? a.f(sim.R, sim.I, Cadru.P) : sim.R[a.k]; return typeof v === "number" ? fmt(v, a.d ?? 2) : String(v ?? "—"); }).join("  ")); if (sim.out.length > 30) sim.out.shift(); } deseneaza(); } },
      redeseneaza() { deseneaza(); },
      aplicaEval() { sim.rnd = mulberry32((Cadru.P.seed ^ 0x57a3c1) >>> 0); },
      reset() { sim.rnd = mulberry32((Cadru.P.seed ^ 0x57a3c1) >>> 0); },
      formule() { return S.formule ? S.formule(sim.I, sim.R, Cadru.P) : []; }
    }
  };
  Cadru.porneste(lab);
}
