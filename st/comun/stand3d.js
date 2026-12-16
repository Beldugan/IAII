/* ST – stand 3D realist pentru laboratoarele de Senzori și traductoare (three.js).
   Banca de lucru cu: montajul de încercare (specific fiecărei lucrări), placa Arduino UNO R4 Minima, modulul ADS1115 pe placa de test,
   placa de interfață 24 V → 5 V, multimetrul, osciloscopul, sursa/calibratorul și calculatorul cu codul Python și consola.
   creeazaStand(gazda, cfg) → { seteaza(stare) }. Unități: metri. */
import * as THREE from "./vendor/three.module.min.js";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const mat = o => { const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = 0.7; return m; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const add = (p, o) => { o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const box = (p, w, h, d, m, x, y, z, r = 0) => { const o = add(p, new THREE.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), m)); o.position.set(x, y, z); return o; };
const cyl = (p, r1, r2, h, m, x, y, z, seg = 32) => { const o = add(p, new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m)); o.position.set(x, y, z); return o; };
const tub = (pts, r, m, seg = 40) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v => Array.isArray(v) ? V(...v) : v)), seg, r, 8), m); o.castShadow = true; return o; };
const tex = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, x: c.getContext("2d"), t }; };
const ecr = (p, e, w, h, x, y, z, rot) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: e.t })); o.position.set(x, y, z); if (rot) o.rotation.set(...rot); p.add(o); return o; };
const M = {
  inox: mat({ color: 0xc9ced3, roughness: .25, metalness: .95 }), alu: mat({ color: 0xbfc5cb, roughness: .35, metalness: .9 }), crom: mat({ color: 0xeef1f4, roughness: .12, metalness: 1 }),
  alama: mat({ color: 0xc9a043, roughness: .3, metalness: 1 }), negru: mat({ color: 0x1b1d20, roughness: .5 }), alb: mat({ color: 0xf2f2ee, roughness: .45 }), gri: mat({ color: 0x3b3f45, roughness: .6 }),
  griD: mat({ color: 0x8b9199, roughness: .5, metalness: .3 }), cauciuc: mat({ color: 0x141516, roughness: .85 }), galben: mat({ color: 0xf2b705, roughness: .6 }), rosu: mat({ color: 0xc62828, roughness: .5 }),
  verde: mat({ color: 0x2e8b3e, roughness: .5 }), pcbT: mat({ color: 0x00778c, roughness: .5 }), pcbR: mat({ color: 0xb71c1c, roughness: .5 }), pcbA: mat({ color: 0x16337a, roughness: .5 }), aur: mat({ color: 0xd8b25a, roughness: .3, metalness: 1 }),
  albastru: mat({ color: 0x1e5aa8, roughness: .6 }), portocaliu: mat({ color: 0xe8741a, roughness: .55 }), otel: mat({ color: 0x9ea5ac, roughness: .35, metalness: .95 }), lemn: mat({ color: 0xb98c5a, roughness: .7 }),
  sticla: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, transmission: 1, thickness: .004, ior: 1.47, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false })
};
const fir = (sc, a, b, c, r = .0011, sag = .03) => { a = Array.isArray(a) ? V(...a) : a; b = Array.isArray(b) ? V(...b) : b; const m = a.clone().lerp(b, .5); m.y = Math.max(a.y, b.y) + sag; const o = tub([a, a.clone().lerp(m, .5).setY(Math.max(a.y, b.y) + sag * .8), m, m.clone().lerp(b, .5).setY(Math.max(a.y, b.y) + sag * .8), b], r, mat({ color: c, roughness: .6 }), 30); sc.add(o); return o; };

/* ---------------------------------------------------------------- scena */
function scena(gazda, cfg) {
  gazda.innerHTML = `<div class="m3d a3d"><canvas></canvas><div class="m3d-ajutor">trageți = rotire · rotița = zoom · clic dreapta = deplasare</div><div class="m3d-vederi"></div></div>`;
  const cont = gazda.querySelector(".m3d"), canvas = cont.querySelector("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;
  const camera = new THREE.PerspectiveCamera(32, 2, .01, 30), ctl = new OrbitControls(camera, canvas);
  ctl.enableDamping = true; ctl.minDistance = .12; ctl.maxDistance = 5; ctl.maxPolarAngle = Math.PI * .55;
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(.6, 2.2, 1.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1, bottom: -1, near: .5, far: 6 }); sun.shadow.bias = -.0004; scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x50555a, .5));
  const blat = new THREE.Mesh(new RoundedBoxGeometry(3.2, .04, .86, 2, .008), mat({ color: 0xd9dcd5, roughness: .55, metalness: .02 })); blat.position.y = -.02; blat.receiveShadow = true; scene.add(blat);
  const perete = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), mat({ color: 0xeef1f3, roughness: .9 })); perete.position.set(0, .9, -.43); perete.receiveShadow = true; scene.add(perete);
  const tema = () => { const t = document.documentElement.getAttribute("data-theme"), inchis = t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches); scene.background = new THREE.Color(inchis ? 0x1a1f25 : 0xdfe4e8); perete.material.color.set(inchis ? 0x2a3038 : 0xeef1f3); };
  tema(); addEventListener("schimbare-tema", tema);
  const vederi = Object.assign({ "Ansamblu": [[.15, .62, 2.0], [.15, .17, 0]], "Montaj": [[-.65, .5, .95], [-.65, .1, 0]], "Electronică": [[-.1, .38, .55], [-.12, .02, .07]], "Multimetru": [[.2, .4, .55], [.2, .02, .17]], "Osciloscop": [[.55, .34, .75], [.55, .1, -.12]], "Calculator": [[1.12, .42, .95], [1.12, .24, -.2]] }, cfg.vederi || {});
  if (!cfg.scop) delete vederi["Osciloscop"];
  const bar = cont.querySelector(".m3d-vederi"); let tinta = null;
  const aplica = (n, rapid) => { let [c, t] = vederi[n]; if (n === "Ansamblu") { const f = Math.max(1, 2.15 / (camera.aspect || 2)); c = c.map((v, i) => t[i] + (v - t[i]) * f); } tinta = { c: V(...c), t: V(...t) }; if (rapid) { camera.position.copy(tinta.c); ctl.target.copy(tinta.t); tinta = null; } bar.querySelectorAll("button").forEach(b => b.classList.toggle("activ", b.textContent === n)); };
  Object.keys(vederi).forEach(n => { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.onclick = () => aplica(n); bar.appendChild(b); });
  aplica(cfg.vedere || "Ansamblu", true);
  const tip = document.createElement("div"); tip.className = "a3d-tip"; tip.hidden = true; cont.appendChild(tip); const etichete = [];
  const rc = new THREE.Raycaster(), mp = new THREE.Vector2();
  canvas.addEventListener("pointermove", e => { if (e.buttons) { tip.hidden = true; return; } const r = canvas.getBoundingClientRect(); mp.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); rc.setFromCamera(mp, camera);
    const h = rc.intersectObjects(etichete, false)[0]; canvas.style.cursor = h ? "help" : ""; if (h) { const c = cont.getBoundingClientRect(); tip.textContent = h.object.userData.et; tip.style.left = (e.clientX - c.left + 14) + "px"; tip.style.top = (e.clientY - c.top + 10) + "px"; tip.hidden = false; } else tip.hidden = true; });
  canvas.addEventListener("pointerleave", () => { tip.hidden = true; });
  const eticheta = (o, et) => { o.userData.et = et; etichete.push(o); return o; };
  const bucla = []; let sc_prim = 0;
  let tP = performance.now(); const cadru = t => { requestAnimationFrame(cadru); if (!cont.getClientRects().length) return; const dt = Math.min(.1, (t - tP) / 1000); tP = t;
    if (tinta) { camera.position.lerp(tinta.c, Math.min(1, dt * 5)); ctl.target.lerp(tinta.t, Math.min(1, dt * 5)); if (camera.position.distanceTo(tinta.c) < .004) tinta = null; }
    bucla.forEach(f => f(dt)); ctl.update(); const w = cont.clientWidth, h = cont.clientHeight; if (canvas.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (!sc_prim) { sc_prim = 1; aplica(cfg.vedere || "Ansamblu", true); } } renderer.render(scene, camera); };
  requestAnimationFrame(cadru);
  return { scene, eticheta, bucla, camera, ctl, cont };
}

/* ---------------------------------------------------------------- aparate comune */
function arduino(sc, pos, et) {
  const G = new THREE.Group(); G.position.copy(pos); sc.scene.add(G);
  const T = tex(1024, 780), tx = T.x; tx.fillStyle = "#00778c"; tx.fillRect(0, 0, 1024, 780); tx.fillStyle = "#e8f4f6"; tx.font = "bold 70px system-ui"; tx.fillText("UNO R4", 300, 340); tx.font = "bold 50px system-ui"; tx.fillText("MINIMA", 330, 410); tx.font = "30px system-ui"; tx.fillText("ARDUINO", 60, 80); T.t.needsUpdate = true;
  const p = box(G, .0686, .0016, .0534, mat({ color: 0xffffff, map: T.t, roughness: .5 }), 0, .0095, 0, .001); sc.eticheta(p, "Arduino UNO R4 Minima (RA4M1, ADC 14 biți, 5 V)");
  [[-.0315, -.019], [.0315, -.019], [-.0315, .019], [.0315, .019]].forEach(([x, z]) => cyl(G, .0016, .0016, .008, M.alb, x, .004, z, 10));
  box(G, .0075, .0035, .0085, M.crom, -.0325, .0123, -.0085); box(G, .0095, .011, .0135, M.negru, -.0315, .0155, .016);
  const chip = box(G, .0105, .0016, .0105, M.negru, .004, .0112, .001); chip.rotation.y = Math.PI / 4;
  box(G, .0016, .0016, .0016, M.alu, 0, .013, 0);
  [-.0245, .0245].forEach(z => box(G, .0515, .0085, .0025, M.negru, .0035, .0138, z)); box(G, .0033, .0085, .0105, M.negru, -.0045, .0138, .0245);
  const led = (x, z, c) => cyl(G, .0007, .0007, .0008, new THREE.MeshBasicMaterial({ color: c }), x, .0103, z, 8);
  const L = led(.0155, -.012, 0x332a11), TX = led(.0155, -.0095, 0x332a11), RX = led(.0155, -.0075, 0x332a11), ON = led(.0155, -.0145, 0x113311);
  cyl(G, .0018, .0018, .0025, M.rosu, .02, .0115, -.015, 12); sc.eticheta(G.children.at(-1), "RESET");
  const A = { A0: V(pos.x + .0075, .0185, pos.z + .0245), V5: V(pos.x - .0075, .0185, pos.z + .0245 - 0), SDA: V(pos.x + .0185, .0185, pos.z - .0245), SCL: V(pos.x + .0205, .0185, pos.z - .0245), GND: V(pos.x - .0035, .0185, pos.z + .0245), usb: V(pos.x - .0345, .0135, pos.z - .0085) };
  return { G, A, upd(s) { ON.material.color.set(0x3cff4a); L.material.color.set(s && s.L ? 0xffd04a : 0x332a11); TX.material.color.set(s && s.tx ? 0xffd04a : 0x332a11); RX.material.color.set(s && s.tx ? 0xffd04a : 0x332a11); } };
}
function ads(sc, pos) {
  const G = new THREE.Group(); G.position.copy(pos); sc.scene.add(G);
  const T = tex(512, 340), x = T.x; x.fillStyle = "#1a3f9c"; x.fillRect(0, 0, 512, 340); x.fillStyle = "#fff"; x.font = "bold 58px system-ui"; x.fillText("ADS1115", 40, 120); x.font = "36px system-ui"; x.fillText("16-bit ADC · I²C", 40, 190); x.font = "28px system-ui"; ["VDD GND SCL SDA ADDR ALRT A0 A1 A2 A3"].forEach(t => x.fillText(t, 20, 320)); T.t.needsUpdate = true;
  sc.eticheta(box(G, .0275, .0016, .0175, mat({ color: 0xffffff, map: T.t, roughness: .5 }), 0, .0125, 0, .0006), "Modul ADS1115 (16 biți, I²C 0x48, PGA)");
  box(G, .004, .0012, .003, M.negru, .004, .0143, -.001); [-.0125, .0125].forEach(xx => box(G, .0015, .0085, .0015, M.aur, xx, .0085, .0), 0);
  box(G, .0235, .0025, .0025, M.negru, 0, .0143, .0078); box(G, .0235, .0025, .0025, M.negru, 0, .0143, -.0078);
  return { G, pin: { SCL: V(pos.x - .007, .018, pos.z - .0078), SDA: V(pos.x - .0035, .018, pos.z - .0078), VDD: V(pos.x - .0115, .018, pos.z - .0078), GND: V(pos.x - .0095, .018, pos.z - .0078), A0: V(pos.x + .0055, .018, pos.z + .0078), A1: V(pos.x + .0085, .018, pos.z + .0078) } };
}
function placaTest(sc, pos) {
  const G = new THREE.Group(); G.position.copy(pos); sc.scene.add(G);
  const T = tex(1320, 440), x = T.x; x.fillStyle = "#f3f1ea"; x.fillRect(0, 0, 1320, 440); x.fillStyle = "#c62828"; x.fillRect(20, 14, 1280, 4); x.fillStyle = "#1565c0"; x.fillRect(20, 422, 1280, 4);
  x.fillStyle = "#bdb8ad"; for (let i = 0; i < 60; i++) { for (let j = 0; j < 2; j++) { x.fillRect(30 + i * 21, 26 + j * 18, 8, 8); x.fillRect(30 + i * 21, 384 + j * 18, 8, 8); } for (let j = 0; j < 10; j++) x.fillRect(30 + i * 21, 90 + j * 26 + (j > 4 ? 20 : 0), 8, 8); }
  T.t.needsUpdate = true;
  sc.eticheta(box(G, .165, .009, .055, mat({ color: 0xf3f1ea, map: T.t, roughness: .7 }), 0, .0045, 0, .002), "Placă de test (breadboard)");
  return G;
}
function interfata(sc, pos) {
  const G = new THREE.Group(); G.position.copy(pos); sc.scene.add(G);
  const T = tex(720, 480), x = T.x; x.fillStyle = "#b71c1c"; x.fillRect(0, 0, 720, 480); x.fillStyle = "#fff"; x.font = "bold 40px system-ui"; x.fillText("INTERFAȚĂ 24 V → 5 V", 40, 70); x.font = "28px system-ui"; x.fillText("4 × optocuplor PC817", 40, 120);
  x.fillStyle = "#d8b25a"; for (let i = 0; i < 8; i++) x.fillRect(40 + i * 80, 400, 40, 50); T.t.needsUpdate = true;
  sc.eticheta(box(G, .09, .0016, .06, mat({ color: 0xffffff, map: T.t, roughness: .5 }), 0, .008, 0, .001), "Placa de interfață cu optocuploare (24 V → 5 V)");
  [-.02, .005].forEach(xx => box(G, .0085, .004, .006, M.negru, xx, .0108, .006));
  [-.03, -.015, 0, .015, .03].forEach(xx => box(G, .0075, .011, .008, M.verde, xx, .0145, -.024));
  return { G, in: V(pos.x, .02, pos.z - .024), out: V(pos.x, .014, pos.z + .02) };
}
function multimetru(sc, pos, tint) {
  const DM = new THREE.Group(); DM.position.copy(pos); DM.rotation.set(-1.1, 0, 0); sc.scene.add(DM);
  sc.eticheta(box(DM, .085, .17, .035, M.galben, 0, 0, 0, .01), "Multimetru digital"); box(DM, .072, .155, .006, M.gri, 0, 0, .016, .006);
  const E = tex(320, 128); ecr(DM, E, .06, .024, 0, .052, .0195);
  const kn = cyl(DM, .019, .02, .008, M.negru, 0, -.008, .022); kn.rotation.x = Math.PI / 2; box(kn, .004, .009, .018, M.galben, 0, .0045, .006);
  [[.02, M.rosu], [-.02, M.negru]].forEach(([x, m]) => { const b = cyl(DM, .0045, .0045, .004, m, x, -.06, .02, 16); b.rotation.x = Math.PI / 2; });
  const BR = V(pos.x + .02, .03, pos.z + .06), BN = V(pos.x - .02, .03, pos.z + .06);
  const sonda = c => { const g = new THREE.Group(); sc.scene.add(g); cyl(g, .0006, .0006, .018, M.crom, 0, .009, 0, 8); cyl(g, .0032, .0032, .05, mat({ color: c, roughness: .5 }), 0, .045, 0, 16); return g; };
  const sR = sonda(0xd32f2f), sN = sonda(0x1b1d20); let f1, f2;
  function conecteaza(a, b) { [f1, f2].forEach(f => f && sc.scene.remove(f)); sR.position.copy(a); sN.position.copy(b); sR.rotation.set(0, 0, .5); sN.rotation.set(0, 0, -.5);
    f1 = fir(sc.scene, BR, a.clone().add(V(-.0165, .075, 0)), 0xd32f2f, .0013, .02); f2 = fir(sc.scene, BN, b.clone().add(V(.0165, .075, 0)), 0x1b1d20, .0013, .02); }
  let uk = ""; return { conecteaza, upd(d) { if (!d) return; const k = d.txt + d.u + (d.mod || ""); if (k === uk) return; uk = k; const { x, c } = E; x.fillStyle = "#bfd0b0"; x.fillRect(0, 0, c.width, c.height); x.fillStyle = "#1d2414"; x.font = "bold 74px 'Courier New',monospace"; x.textAlign = "right"; x.fillText(d.txt, 290, 92); x.font = "bold 22px system-ui"; x.fillText(d.u, 300, 120); x.textAlign = "left"; x.fillText("AUTO", 10, 26); E.t.needsUpdate = true; kn.rotation.y = d.mod === "A" ? -1.05 : d.mod === "R" ? 1.05 : 0; } };
}
function osciloscop(sc, pos) {
  const G = new THREE.Group(); G.position.copy(pos); G.rotation.y = -.15; sc.scene.add(G);
  sc.eticheta(box(G, .36, .17, .26, mat({ color: 0xcfd3d8, roughness: .5, metalness: .2 }), 0, .085, 0, .008), "Osciloscop digital cu 2 canale");
  box(G, .36, .02, .24, M.gri, 0, .012, -.01, .004);
  box(G, .25, .15, .018, M.negru, -.04, .09, .124, .004);
  const E = tex(800, 480); ecr(G, E, .23, .138, -.04, .09, .1335);
  for (let i = 0; i < 4; i++) { const k = cyl(G, .0075, .008, .01, M.negru, .105, .13 - i * .03, .13); k.rotation.x = Math.PI / 2; box(k, .001, .01, .006, M.alb, 0, .005, 0); }
  [-.14, -.1].forEach((x, i) => { const b = cyl(G, .006, .006, .012, M.crom, x, .03, .13); b.rotation.x = Math.PI / 2; });
  box(G, .02, .01, .004, M.rosu, .105, .03, .13);
  const BNC = [V(pos.x - .14 - .035, .03, pos.z + .15), V(pos.x - .1 - .03, .03, pos.z + .15)];
  let uk = ""; return { BNC, upd(s, force) {
    const k = JSON.stringify(s); if (k === uk && !force) return; uk = k; const { x, c } = E, W = c.width, H = c.height; x.fillStyle = "#0a0e12"; x.fillRect(0, 0, W, H);
    const gx = 40, gy = 30, gw = W - 80, gh = H - 100; x.strokeStyle = "#233036"; x.lineWidth = 1; for (let i = 0; i <= 10; i++) { x.beginPath(); x.moveTo(gx + gw * i / 10, gy); x.lineTo(gx + gw * i / 10, gy + gh); x.stroke(); } for (let j = 0; j <= 8; j++) { x.beginPath(); x.moveTo(gx, gy + gh * j / 8); x.lineTo(gx + gw, gy + gh * j / 8); x.stroke(); }
    x.strokeStyle = "#3a4b52"; x.beginPath(); x.moveTo(gx, gy + gh / 2); x.lineTo(gx + gw, gy + gh / 2); x.moveTo(gx + gw / 2, gy); x.lineTo(gx + gw / 2, gy + gh); x.stroke();
    if (s) { s.ch.forEach(ch => { x.strokeStyle = ch.c; x.lineWidth = 2.2; x.beginPath(); for (let i = 0; i <= 500; i++) { const t = i / 500 * 10 * s.tdiv, v = ch.f(t), yy = gy + gh / 2 - (v / ch.vdiv + (ch.pos || 0)) * gh / 8; if (i) x.lineTo(gx + gw * i / 500, Math.max(gy, Math.min(gy + gh, yy))); else x.moveTo(gx, yy); } x.stroke(); });
      x.font = "bold 20px 'Courier New',monospace"; x.textAlign = "left"; s.ch.forEach((ch, i) => { x.fillStyle = ch.c; x.fillText(`CH${i + 1} ${ch.vdivT}/div`, gx + i * 250, H - 42); }); x.fillStyle = "#fff"; x.fillText(`${s.tdivT}/div`, gx + 520, H - 42); x.fillStyle = "#7dff8a"; x.fillText(s.titlu || "AUTO", gx, 20); if (s.nota) { x.fillStyle = "#ffd400"; x.fillText(s.nota, gx, H - 14); } }
    E.t.needsUpdate = true; } };
}
const SINT = [[/\b(import|from|def|for|while|if|else|elif|return|in|as|print|with|try|except)\b/g, "#569cd6"], [/("[^"]*"|'[^']*'|f"[^"]*")/g, "#ce9178"], [/(#.*$)/g, "#6a9955"], [/\b(\d+\.?\d*)\b/g, "#b5cea8"]];
function calculator(sc, pos) {
  const G = new THREE.Group(); G.position.copy(pos); G.rotation.y = -.25; sc.scene.add(G);
  box(G, .56, .34, .03, M.negru, 0, .31, 0, .008); sc.eticheta(G.children.at(-1), "Monitor – mediul Python");
  box(G, .05, .14, .03, M.gri, 0, .08, -.02); box(G, .22, .008, .15, M.gri, 0, .004, -.03, .003);
  const E = tex(1280, 720); ecr(G, E, .53, .30, 0, .31, .0155);
  box(G, .44, .02, .14, mat({ color: 0x2a2c30, roughness: .6 }), -.03, .01, .24, .006); for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) box(G, .026, .004, .022, mat({ color: 0xcfd2d6, roughness: .6 }), -.03 - .195 + c * .03, .022, .205 + r * .026);
  box(G, .035, .02, .06, M.negru, .3, .01, .24, .01);
  const MP = box(sc.scene, .22, .05, .22, M.negru, pos.x + .1, .025, pos.z + .06, .01); sc.eticheta(MP, "Unitatea PC");
  let uk = ""; return { usb: V(pos.x + .01, .03, pos.z + .17), upd(s) {
    const k = JSON.stringify(s); if (k === uk) return; uk = k; const { x, c } = E; x.fillStyle = "#1e1e1e"; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = "#323233"; x.fillRect(0, 0, c.width, 36); x.fillStyle = "#cccccc"; x.font = "20px system-ui"; x.fillText(`${s.fisier || "citire.py"} — Python 3.12 — ${s.titlu || ""}`, 16, 25);
    x.fillStyle = "#252526"; x.fillRect(0, 36, 60, 470); x.font = "22px 'Courier New',monospace";
    (s.cod || []).slice(0, 17).forEach((l, i) => { x.fillStyle = "#858585"; x.textAlign = "right"; x.fillText(String(i + 1), 48, 74 + i * 26); x.textAlign = "left"; x.fillStyle = "#d4d4d4"; x.fillText(l, 76, 74 + i * 26);
      let m; SINT.forEach(([re, col]) => { re.lastIndex = 0; while ((m = re.exec(l))) { x.fillStyle = col; x.fillText(m[0], 76 + x.measureText(l.slice(0, m.index)).width * 1, 74 + i * 26); } }); });
    x.fillStyle = "#1e1e1e"; x.fillRect(0, 506, c.width, 6); x.fillStyle = "#333"; x.fillRect(0, 512, c.width, 30); x.fillStyle = "#ccc"; x.font = "18px system-ui"; x.fillText("TERMINAL  ·  COM3 115200 baud", 16, 533);
    x.font = "20px 'Courier New',monospace"; (s.out || []).slice(-6).forEach((l, i) => { x.fillStyle = "#4ec9b0"; x.fillText(l, 16, 568 + i * 26); }); x.fillStyle = "#ccc"; x.fillText(">>> _", 16, 568 + Math.min(6, (s.out || []).length) * 26);
    E.t.needsUpdate = true; } };
}
function sursa(sc, G, pos, et, unit) {
  const P = new THREE.Group(); P.position.copy(pos); G.add(P);
  sc.eticheta(box(P, .17, .08, .13, mat({ color: 0x3b4252, roughness: .5 }), 0, .04, 0, .006), et);
  const E = tex(400, 160); ecr(P, E, .1, .04, -.02, .056, .0655); box(P, .1, .044, .002, M.negru, -.02, .056, .0645);
  const k = cyl(P, .012, .013, .012, M.negru, .055, .056, .066); k.rotation.x = Math.PI / 2; box(k, .002, .012, .008, M.alb, 0, .006, 0);
  [[-.04, M.rosu], [-.01, M.negru]].forEach(([x, m]) => { const b = cyl(P, .0048, .0048, .008, m, x, .018, .066); b.rotation.x = Math.PI / 2; });
  let uk = ""; return { P, jack: [V(pos.x - .04, .018, pos.z + .07), V(pos.x - .01, .018, pos.z + .07)], upd(t, u) { const kk = t + u; if (kk === uk) return; uk = kk; const { x, c } = E; x.fillStyle = "#0b1a10"; x.fillRect(0, 0, 400, 160); x.fillStyle = "#6dff8b"; x.font = "bold 92px 'Courier New',monospace"; x.textAlign = "right"; x.fillText(t, 330, 112); x.font = "bold 40px system-ui"; x.textAlign = "left"; x.fillText(u, 340, 112); E.t.needsUpdate = true; k.rotation.y = -parseFloat(String(t).replace(",", ".")) * .12; } };
}
function manometru(G, pos, r) {
  const g = new THREE.Group(); g.position.copy(pos); G.add(g);
  const T = tex(512, 512); const x = T.x;
  const cadran = () => { x.fillStyle = "#fafafa"; x.fillRect(0, 0, 512, 512); x.strokeStyle = "#111"; x.fillStyle = "#111"; x.lineWidth = 3; x.font = "bold 34px system-ui"; x.textAlign = "center"; x.textBaseline = "middle";
    for (let i = 0; i <= 50; i++) { const a = (-225 + i * 270 / 50) * Math.PI / 180, l = i % 5 ? 14 : 30; x.lineWidth = i % 5 ? 2 : 4; x.beginPath(); x.moveTo(256 + 205 * Math.cos(a), 256 + 205 * Math.sin(a)); x.lineTo(256 + (205 - l) * Math.cos(a), 256 + (205 - l) * Math.sin(a)); x.stroke(); if (i % 5 === 0) x.fillText(String(i / 5), 256 + 150 * Math.cos(a), 256 + 150 * Math.sin(a)); }
    x.font = "bold 30px system-ui"; x.fillText("bar", 256, 330); x.font = "22px system-ui"; x.fillText("Manometru de referință cl. 0,25", 256, 372); };
  cadran(); T.t.needsUpdate = true;
  const corp = cyl(g, r, r, .02, M.crom, 0, 0, 0); corp.rotation.x = Math.PI / 2; const fata = new THREE.Mesh(new THREE.CircleGeometry(r * .93, 48), new THREE.MeshBasicMaterial({ map: T.t })); fata.position.z = .0105; g.add(fata);
  const ac = box(g, .0016, r * .85, .0012, M.rosu, 0, 0, .012); ac.geometry.translate(0, r * .35, 0);
  return { g, upd(p) { ac.rotation.z = -((-225 + p * 27) * Math.PI / 180) - Math.PI / 2 + Math.PI; ac.rotation.z = (225 - p * 27) * Math.PI / 180 + Math.PI / 2 - Math.PI / 2; } };
}
function termometru(G, pos) {
  const g = new THREE.Group(); g.position.copy(pos); G.add(g); box(g, .1, .035, .06, M.alb, 0, .0175, 0, .005); const E = tex(256, 100); ecr(g, E, .056, .022, 0, .02, .0306); g.children.at(-1).rotation.x = 0; 
  let uk = ""; return { upd(t) { if (t === uk) return; uk = t; const { x, c } = E; x.fillStyle = "#aab79c"; x.fillRect(0, 0, 256, 100); x.fillStyle = "#1b2416"; x.font = "bold 62px 'Courier New',monospace"; x.textAlign = "right"; x.fillText(t, 205, 76); x.font = "bold 26px system-ui"; x.textAlign = "left"; x.fillText("°C", 212, 76); E.t.needsUpdate = true; } };
}

/* ---------------------------------------------------------------- montaje de încercare (DUT) */
function baie(G, sc, varianta) {
  box(G, .22, .06, .24, M.alb, 0, .03, 0, .008); const placa = cyl(G, .09, .09, .006, new THREE.MeshPhysicalMaterial({ color: 0x111214, roughness: .12, clearcoat: 1, emissive: 0xff2a00, emissiveIntensity: 0 }), 0, .063, 0, 48);
  const bt = cyl(G, .016, .018, .018, M.negru, .07, .03, .122); bt.rotation.x = Math.PI / 2;
  const pahar = add(G, new THREE.Mesh(new THREE.CylinderGeometry(.068, .066, .2, 40, 1, true), M.sticla)); pahar.position.y = .17; sc.eticheta(pahar, "Pahar Berzelius 2 l cu apă (baie termostatată)");
  const apa = add(G, new THREE.Mesh(new THREE.CylinderGeometry(.064, .064, .13, 40), new THREE.MeshPhysicalMaterial({ color: 0x9fd2f0, roughness: .05, transmission: .85, thickness: .1, ior: 1.33, transparent: true, opacity: .7 }))); apa.position.y = .13;
  cyl(G, .08, .08, .012, M.negru, 0, .071, 0, 40).visible = false; cyl(G, .008, .008, .4, M.inox, -.13, .2, -.1, 12); box(G, .08, .01, .08, M.inox, -.13, .005, -.1);
  const brat = cyl(G, .004, .004, .15, M.inox, -.06, .35, -.1, 10); brat.rotation.z = Math.PI / 2;
  const sondaPt = (x, z, r, h, m, y0 = .31) => cyl(G, r, r, h, m, x, y0 - h / 2 + .02, z, 14);
  const fire = [];
  if (varianta === "pt100") { sondaPt(.015, .0, .0035, .26, M.inox); fire.push(V(.015, .33, 0)); sc.eticheta(G.children.at(-1), "Sonda Pt100 (4 fire, Ø 6 mm, inox)"); }
  if (varianta === "ntc") { sondaPt(-.02, .02, .0018, .24, M.inox); sondaPt(.025, -.015, .0022, .26, M.inox); sondaPt(.0, .03, .0035, .26, M.inox); sc.eticheta(G.children.at(-1), "Pt100 etalon"); sc.eticheta(G.children.at(-2), "Termocuplu K (inox Ø 4 mm)"); sc.eticheta(G.children.at(-3), "NTC 10 kΩ (bilă de sticlă)"); fire.push(V(-.02, .33, .02), V(.025, .33, -.015)); }
  if (varianta === "ds") { sondaPt(.02, .0, .0035, .22, mat({ color: 0xb8bcc2, roughness: .3, metalness: .9 })); sc.eticheta(G.children.at(-1), "DS18B20 etanș (inox, cablu 3 fire)"); sondaPt(-.03, .02, .0035, .26, M.inox); fire.push(V(.02, .33, 0)); }
  const termo = termometru(G, V(.12, 0, .2)); sc.eticheta(G.children.at(-1).children[0] || G.children.at(-1), "Termometru digital etalon");
  return { fire, upd(d) { const t = d.t ?? 20, h = Math.max(0, Math.min(1, (t - 20) / 80)); placa.material.emissiveIntensity = h * .9; apa.material.color.setRGB(.62 + .3 * h, .82 - .15 * h, .94 - .45 * h); termo.upd(t.toFixed(1)); } };
}
function pompa(G, sc, pos, cuTrad) {
  const g = new THREE.Group(); g.position.copy(pos); G.add(g);
  box(g, .16, .05, .1, M.gri, 0, .025, 0, .008); cyl(g, .018, .018, .1, M.alu, -.03, .1, 0, 24); const maner = cyl(g, .004, .004, .15, M.crom, .02, .1, 0, 8); maner.rotation.z = 1.3; sc.eticheta(maner, "Pompă manuală de presiune");
  const mano = manometru(g, V(.04, .13, .02), .045); sc.eticheta(g.children.at(-1).children[0], "Manometru de referință 0…10 bar");
  const rob = cyl(g, .009, .009, .03, M.alama, .06, .06, -.03, 14);
  let trad = null; if (cuTrad) { const t = new THREE.Group(); t.position.set(.2, .03, .0); g.add(t); const c = cyl(t, .013, .013, .06, M.alu, 0, .03, 0, 6); sc.eticheta(c, "Traductor de presiune 0…10 bar (4–20 mA)"); box(t, .03, .02, .03, M.negru, 0, .07, 0, .004); const pc = cyl(t, .0045, .0045, .004, M.alama, 0, .082, 0, 12); trad = t;
    G.add(tub([V(pos.x + .06, .06, pos.z - .03), V(pos.x + .1, .02, pos.z - .08), V(pos.x + .16, .02, pos.z - .05), V(pos.x + .2, .03, pos.z)], .0035, mat({ color: 0x1b6cff, roughness: .5 }), 30)); }
  return { out: trad ? V(pos.x + .2, .08, pos.z) : null, upd(d) { mano.upd(d.p || 0); maner.rotation.z = 1.3 - (d.p || 0) * .03; } };
}
function calibrator(G, sc, pos, et, unit) { const s = sursa(sc, G, pos, et, unit); return { upd(d) { s.upd(d.txt, d.u); }, jack: s.jack }; }
function pot(G, sc) {
  box(G, .5, .018, .06, M.alu, 0, .009, 0, .002); const T = tex(1600, 100), x = T.x; x.fillStyle = "#f4f2e6"; x.fillRect(0, 0, 1600, 100); x.fillStyle = "#111"; x.font = "bold 30px system-ui"; x.textAlign = "center";
  for (let i = 0; i <= 100; i++) { x.fillRect(40 + i * 15, 0, i % 10 ? 2 : 4, i % 10 ? 28 : 44); if (i % 10 === 0) x.fillText(String(i), 41 + i * 15, 80); } T.t.needsUpdate = true; sc.eticheta(box(G, .402, .0005, .02, mat({ map: T.t, roughness: .6 }), 0, .0188, -.018), "Riglă gradată în mm");
  box(G, .43, .016, .018, M.negru, 0, .026, .012, .003); sc.eticheta(G.children.at(-1), "Traductor potențiometric liniar 10 kΩ / 100 mm");
  const cr = new THREE.Group(); G.add(cr); box(cr, .03, .03, .05, M.albastru, 0, .04, .0, .004); box(cr, .002, .028, .02, M.rosu, 0, .02, -.03).castShadow = true; sc.eticheta(cr.children[0], "Cursorul (poziția x)");
  return { fire: [V(-.215, .03, .012)], upd(d) { cr.position.x = -.2 + (d.x || 0) / 100 * .4 + .0; } };
}
function encoder(G, sc) {
  box(G, .12, .1, .1, M.gri, 0, .05, 0, .008); sc.eticheta(G.children.at(-1), "Motor de c.c. cu reductor"); cyl(G, .003, .003, .1, M.inox, .0, .1, .06, 12).rotation.x = Math.PI / 2; G.children.at(-1).position.set(0, .1, .05);
  const rot = new THREE.Group(); rot.position.set(0, .1, .1); G.add(rot);
  const T = tex(1024, 1024), x = T.x; x.fillStyle = "#101214"; x.fillRect(0, 0, 1024, 1024); x.strokeStyle = "#e6e6e6"; x.fillStyle = "#e6e6e6"; for (let i = 0; i < 90; i++) { const a = i * 4 * Math.PI / 180; x.lineWidth = i % 9 ? 2 : 5; x.beginPath(); x.moveTo(512 + 480 * Math.cos(a), 512 + 480 * Math.sin(a)); x.lineTo(512 + (i % 9 ? 450 : 420) * Math.cos(a), 512 + (i % 9 ? 450 : 420) * Math.sin(a)); x.stroke(); if (i % 9 === 0) { x.font = "bold 36px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(i * 4), 512 + 385 * Math.cos(a), 512 + 385 * Math.sin(a)); } }
  x.strokeStyle = "#e6e6e6"; x.lineWidth = 6; x.beginPath(); for (let k = 0; k < 72; k++) { const a0 = k * 5 * Math.PI / 180; x.moveTo(512 + 150 * Math.cos(a0), 512 + 150 * Math.sin(a0)); x.lineTo(512 + 340 * Math.cos(a0), 512 + 340 * Math.sin(a0)); } x.stroke(); T.t.needsUpdate = true;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .004, 64), [M.negru, new THREE.MeshStandardMaterial({ map: T.t, roughness: .4 }), M.negru]); disc.rotation.x = Math.PI / 2; disc.castShadow = true; rot.add(disc); sc.eticheta(disc, "Discul encoderului (fante) cu scală în grade");
  box(rot, .004, .06, .002, M.rosu, 0, .03, .004).castShadow = true;
  box(G, .03, .05, .03, M.negru, 0, .165, .1, .004); sc.eticheta(G.children.at(-1), "Furcă optică (canalele A și B defazate cu 90°)"); box(G, .006, .01, .006, M.verde, 0, .19, .1);
  return { fire: [V(0, .2, .1)], upd(d) { rot.rotation.z = -(d.a || 0) * Math.PI / 180; } };
}
function bara(G, sc) {
  box(G, .08, .1, .08, M.gri, -.2, .05, 0, .004); sc.eticheta(G.children.at(-1), "Menghină / încastrare"); const sup = new THREE.Group(); sup.position.set(-.16, .1, 0); G.add(sup);
  const b = box(sup, .36, .004, .03, M.alu, .18, 0, 0, .001); sc.eticheta(b, "Bară de oțel/aluminiu încastrată (grindă în consolă)"); box(sup, .03, .0006, .016, M.portocaliu, .06, .0033, 0); sc.eticheta(sup.children.at(-1), "Tensometru 350 Ω lipit pe bară");
  const mase = new THREE.Group(); G.add(mase); cyl(mase, .0025, .0025, .12, M.inox, 0, -.06, 0, 8); for (let i = 0; i < 5; i++) cyl(mase, .04, .04, .014, mat({ color: 0x23272b, roughness: .5, metalness: .6 }), 0, -.13 - i * .0145, 0, 40); const gh = cyl(mase, .008, .008, .01, M.inox, 0, -.02, 0, 12);
  return { fire: [V(-.1, .12, .0)], upd(d) { const m = d.m || 0, th = Math.atan(m * .012); sup.rotation.z = -th; const tip = V(Math.cos(th) * .36, -Math.sin(th) * .36, 0); mase.position.set(-.16 + tip.x, .1 + tip.y, 0); mase.children.forEach((c, i) => { if (i >= 2) c.visible = i - 2 < Math.round(m); }); } };
}
function proximitate(G, sc) {
  const rail = box(G, .5, .02, .06, M.alu, .02, .01, 0, .002); const T = tex(1500, 80), x = T.x; x.fillStyle = "#f4f2e6"; x.fillRect(0, 0, 1500, 80); x.fillStyle = "#111"; x.font = "bold 28px system-ui"; x.textAlign = "center"; for (let i = 0; i <= 14; i++) { x.fillRect(40 + i * 95, 0, 4, 40); x.fillText(String(i), 42 + i * 95, 70); } T.t.needsUpdate = true; box(G, .45, .0005, .016, mat({ map: T.t, roughness: .6 }), .01, .0205, .021);
  box(G, .02, .1, .02, M.gri, -.2, .07, -.02); const sens = cyl(G, .009, .009, .08, M.alama, -.17, .105, -.0, 24); sens.rotation.z = Math.PI / 2; sens.position.set(-.17, .105, -.02);
  const body = sens; sc.eticheta(sens, "Senzor de proximitate M18 (S<sub>n</sub> = 8 mm)".replace(/<[^>]*>/g, "")); const led = cyl(G, .003, .003, .003, new THREE.MeshBasicMaterial({ color: 0x331100 }), -.19, .115, -.02, 12); led.position.y = .1155;
  cyl(G, .0025, .0025, .12, M.negru, -.25, .105, -.02, 8).rotation.z = Math.PI / 2;
  const pl = box(G, .004, .06, .06, M.otel, -.12, .105, -.02); sc.eticheta(pl, "Ținta (placă 50 × 50 mm)");
  return { fire: [V(-.25, .105, -.02)], upd(d) { pl.position.x = -.17 + .004 / 2 + .0095 + (d.d || 0) * .0285 / 1; pl.material = { ot: M.otel, inox: mat({ color: 0xd0d4d8, roughness: .2, metalness: 1 }), al: mat({ color: 0xdadde0, roughness: .3, metalness: .95 }), cu: mat({ color: 0xb87333, roughness: .35, metalness: 1 }), pl: mat({ color: 0xf2f2ee, roughness: .5 }) }[d.mat] || M.otel; led.material.color.set(d.on ? 0xff8a00 : 0x331100); sens.material = d.tip === "cap" ? M.albastru : M.alama; } };
}
function ultrasonic(G, sc) {
  box(G, .8, .01, .08, M.lemn, .0, .005, 0, .002); const T = tex(1600, 60), x = T.x; x.fillStyle = "#f4f2e6"; x.fillRect(0, 0, 1600, 60); x.fillStyle = "#111"; x.font = "bold 26px system-ui"; x.textAlign = "center"; for (let i = 0; i <= 40; i++) { x.fillRect(20 + i * 38.5, 0, 3, i % 5 ? 20 : 34); if (i % 10 === 0) x.fillText(String(i / 10) + " m", 21 + i * 38.5, 56); } T.t.needsUpdate = true; box(G, .76, .0005, .016, mat({ map: T.t }), .0, .0104, .03);
  const m = new THREE.Group(); m.position.set(-.36, .03, 0); G.add(m); box(m, .0455, .02, .002, M.pcbA, 0, .02, .0), sc.eticheta(m.children.at(-1), "Modul HC-SR04 (emițător + receptor 40 kHz)"); [-.0115, .0115].forEach(xx => { const c = cyl(m, .008, .008, .012, M.alu, xx, .02, .007, 24); c.rotation.x = Math.PI / 2; }); box(m, .018, .01, .012, M.negru, 0, .02, -.007); box(m, .0455, .02, .01, M.pcbA, 0, .02, -.002).visible = false;
  const tinta = new THREE.Group(); G.add(tinta); const pl = box(tinta, .004, .1, .12, M.alb, 0, .06, 0); box(tinta, .03, .04, .06, M.gri, 0, .02, 0); sc.eticheta(pl, "Ținta reflectantă");
  const lung = box(G, .001, .001, .001, new THREE.MeshBasicMaterial({ color: 0xffcf4d, transparent: true, opacity: .5 }), 0, .05, 0);
  return { fire: [V(-.4, .05, 0)], upd(d) { const x = -.34 + (d.d || .1) / 4 * .7; tinta.position.x = x; pl.material = d.suprafata === "moale" ? mat({ color: 0x8a6d56, roughness: 1 }) : M.alb; lung.scale.set(Math.max(1, (x + .34) * 1000), 1, 1); lung.position.x = (x - .34) / 2 - .0; lung.position.x = (-.34 + x) / 2; lung.scale.y = 60; lung.scale.z = 60; lung.visible = !!d.ecou; } };
}
function inclinare(G, sc) {
  box(G, .24, .02, .14, M.gri, 0, .01, 0, .004); box(G, .02, .1, .02, M.alu, 0, .07, -.04); const pl = new THREE.Group(); pl.position.set(0, .12, 0); G.add(pl); box(pl, .2, .006, .1, M.lemn, 0, 0, 0, .001); sc.eticheta(pl.children[0], "Platformă înclinabilă");
  const imu = box(pl, .0205, .0016, .0155, M.pcbA, .03, .0045, 0, .001); sc.eticheta(imu, "Modul IMU MPU-6050 (acc. ±2 g, giro)"); box(pl, .005, .0012, .005, M.negru, .03, .0063, 0); box(pl, .025, .0022, .0025, M.negru, .03, .004, -.007);
  const T = tex(512, 512), x = T.x; x.fillStyle = "#fafafa"; x.fillRect(0, 0, 512, 512); x.fillStyle = "#111"; x.strokeStyle = "#111"; x.font = "bold 28px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"; for (let a = -90; a <= 90; a += 5) { const r = a * Math.PI / 180, l = a % 30 ? 16 : 34; x.lineWidth = a % 30 ? 2 : 4; x.beginPath(); x.moveTo(256 + 230 * Math.sin(r), 256 - 230 * Math.cos(r)); x.lineTo(256 + (230 - l) * Math.sin(r), 256 - (230 - l) * Math.cos(r)); x.stroke(); if (a % 30 === 0) x.fillText(String(a), 256 + 175 * Math.sin(r), 256 - 175 * Math.cos(r)); } T.t.needsUpdate = true;
  const rap = new THREE.Mesh(new THREE.CircleGeometry(.07, 48, 0, Math.PI * 2), new THREE.MeshBasicMaterial({ map: T.t, transparent: true })); rap.position.set(0, .12, .06); G.add(rap); sc.eticheta(rap, "Raportor (scara unghiului θ)");
  const ac = box(pl, .0015, .0015, .075, M.rosu, 0, 0, .06); ac.rotation.set(0, 0, 0); ac.geometry.translate(0, 0, 0);
  return { fire: [V(.03, .13, .0)], upd(d) { pl.rotation.z = -((d.a || 0) * Math.PI / 180); } };
}
const DUT = { baiePt: (G, sc) => baie(G, sc, "pt100"), baieNtc: (G, sc) => baie(G, sc, "ntc"), baieDs: (G, sc) => baie(G, sc, "ds"), pot, encoder, bara, proximitate, ultrasonic, inclinare };

/* ---------------------------------------------------------------- stand complet */
export function creeazaStand(gazda, cfg) {
  const kz = { ultrasonic: 1.7, proximitate: 1.25, bara: 1.15, baiePompa: 1.75, pot: 1.15 }[cfg.dut] || 1, mx = cfg.dut === "baiePompa" ? -.62 : -.65;
  cfg = Object.assign({}, cfg, { vederi: Object.assign({ "Montaj": [[mx, .5 * kz + .05, .95 * kz], [mx, .1, 0]] }, cfg.vederi || {}) });
  const sc = scena(gazda, cfg), scene = sc.scene;
  const DUTG = new THREE.Group(); DUTG.position.set(-.65, 0, .0); scene.add(DUTG);
  let dut = null, extra = null;
  if (cfg.dut === "calib") { dut = calibrator(DUTG, sc, V(0, 0, .05), cfg.titluSursa || "Sursă reglabilă", "V"); }
  else if (cfg.dut === "pompa") { const p = pompa(DUTG, sc, V(-.05, 0, 0), cfg.cuTrad !== false); dut = { upd: d => p.upd(d), fire: [p.out || V(.15, .08, 0)] }; if (cfg.psu) extra = sursa(sc, DUTG, V(.1, 0, .22), "Sursă 24 V c.c.", "V"); }
  else if (cfg.dut === "calibPompa") { const p = pompa(DUTG, sc, V(-.3, 0, 0), false); }
  else if (cfg.dut === "baiePompa") { const b = baie(DUTG, sc, "pt100"); b.fire.length = 0; const p = pompa(DUTG, sc, V(.45, 0, 0), true); DUTG.position.x = -.85; dut = { upd: d => { b.upd(d); p.upd(d); }, fire: [V(.15, .33, 0).add(DUTG.position), p.out.clone().add(DUTG.position)] }; if (cfg.psu) extra = sursa(sc, DUTG, V(.25, 0, .25), "Sursă 24 V c.c.", "V"); }
  else if (cfg.dut === "sursaI") { dut = calibrator(DUTG, sc, V(0, 0, .05), "Calibrator de buclă 4–20 mA", "mA"); }
  else if (DUT[cfg.dut]) { const d = DUT[cfg.dut](DUTG, sc); dut = d; dut.fire = (d.fire || []).map(v => v.clone().add(DUTG.position)); }
  if (cfg.dut === "calib" || cfg.dut === "sursaI") dut.fire = [V(.0, .02, .12).add(DUTG.position)];
  if (cfg.dut === "pompa") dut.fire = [dut.fire[0].clone().add(DUTG.position)];
  const bb = placaTest(sc, V(-.12, 0, .17)), ard = arduino(sc, V(-.12, 0, .02)), mod = ads(sc, V(-.1, .0095, .17));
  const inter = cfg.interfata ? interfata(sc, V(-.34, 0, .09)) : null;
  const dmm = multimetru(sc, V(.2, .03, .19)), calc = calculator(sc, V(1.15, 0, -.2)), scop = cfg.scop ? osciloscop(sc, V(.55, 0, -.14)) : null;
  // cablaj Arduino – ADS1115 (I²C + alimentare)
  [["SCL", "SCL", 0xf9a825], ["SDA", "SDA", 0x43a047], ["V5", "VDD", 0xe53935], ["GND", "GND", 0x222222]].forEach(([a, b, c]) => fir(scene, ard.A[a], mod.pin[b], c, .0009, .028));
  // USB către PC
  scene.add(tub([ard.A.usb, ard.A.usb.clone().add(V(-.08, -.01, -.02)), V(-.0, .003, -.18), V(.6, .003, -.3), V(1.0, .003, -.28), calc.usb], .0022, M.negru, 60));
  // conexiuni semnal: traductor → placa de test / interfață → ADS1115
  const srcs = (dut && dut.fire) || [];
  const anc = inter ? inter.in : V(-.18, .012, .17);
  srcs.forEach((p, i) => { const col = [0xe53935, 0x1e88e5, 0xf9a825, 0x43a047][i % 4]; scene.add(tub([p, p.clone().add(V(.02, .035, .05)), V(p.x + .07, .004, p.z + .16), V((p.x + anc.x) / 2, .004, .22 + i * .02), anc.clone().add(V(-.01 + i * .004, .0, .02))], .0018, mat({ color: col, roughness: .6 }), 40)); });
  if (inter) fir(scene, inter.out, mod.pin.A0, 0x1e88e5, .0009, .03); else fir(scene, V(-.18, .011, .17), mod.pin.A0, 0x1e88e5, .0009, .03);
  fir(scene, ard.A.A0, V(-.12, .012, .195), 0x8e24aa, .0009, .03);
  if (extra) { }
  if (scop) { scop.BNC.forEach((b, i) => { scene.add(tub([b, b.clone().add(V(0, -.005, .06)), V(.25, .004, .3 - i * .03), V(-.14 + i * .02, .012, .185)], .0023, M.negru, 50)); }); }
  const dp = [V(-.145, .012, .185), V(-.1, .012, .185)];
  dmm.conecteaza(...(cfg.dmmPuncte || dp));
  const stare = { p: null }; let ultTimp = 0;
  return { sc, seteaza(s) { if (!s) return; if (dut && dut.upd) dut.upd(s.dut || {}, s); if (dut && dut.jack) { } if (extra) extra.upd("24.0", "V"); ard.upd(s.ard); dmm.upd(s.dmm); if (scop) scop.upd(s.scop); calc.upd(s.pc || {}); } };
}
