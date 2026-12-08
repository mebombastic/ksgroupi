/* KS Group — real-time 3D furniture (Three.js).
   Builds each piece from geometry, renders the hero line-up and the piece viewer,
   and draws motion "ghost trails" while things move, like the reference video. */
import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const { pieces } = window.KS;
const byId = Object.fromEntries(pieces.map((p) => [p.id, p]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function supported() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

/* ---------- procedural textures ---------- */
function canvasTex(draw, size = 256, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TEX = {
  grain: () => canvasTex((g, s) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(0,0,0,${0.03 + rnd() * 0.07})`; g.lineWidth = 0.5 + rnd() * 2;
      const y = rnd() * s; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / 30 + i) * 3);
      g.stroke();
    }
  }),
  boucle: () => canvasTex((g, s) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2200; i++) {
      const v = 200 + rnd() * 55 | 0; g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath(); g.arc(rnd() * s, rnd() * s, 1.5 + rnd() * 2.5, 0, 7); g.fill();
    }
  }, 256, 3),
  marble: () => canvasTex((g, s) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(60,60,60,${0.05 + rnd() * 0.12})`; g.lineWidth = 0.6 + rnd() * 1.6;
      g.beginPath(); let x = rnd() * s, y = 0; g.moveTo(x, y);
      while (y < s) { x += (rnd() - 0.5) * 30; y += 12 + rnd() * 18; g.lineTo(x, y); }
      g.stroke();
    }
  }, 512),
};
const texCache = {};
const tex = (k) => (texCache[k] ||= TEX[k]());

/* ---------- materials: each piece has a main (a) and a frame (b) material ---------- */
const KIND = {
  orbit: ['wood', 'metal'], pillar: ['solid', 'metal'], mesa: ['stone', 'wood'], cloud: ['boucle', 'wood'],
  nova: ['fabric', 'wood'], rondo: ['leather', 'metal'], lumi: ['fabric', 'metal'], slab: ['wood', 'metal'], arc: ['shade', 'metal'],
};
function makeMat(kind) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, transparent: true });
  if (kind === 'wood') { m.map = tex('grain'); m.roughness = 0.55; }
  if (kind === 'stone') { m.map = tex('marble'); m.roughness = 0.25; }
  if (kind === 'boucle') { m.map = tex('boucle'); m.bumpMap = tex('boucle'); m.bumpScale = 3; m.roughness = 1; }
  if (kind === 'fabric') { m.roughness = 0.95; }
  if (kind === 'leather') { m.roughness = 0.45; }
  if (kind === 'solid') { m.roughness = 0.35; }
  if (kind === 'shade') { m.roughness = 0.4; m.metalness = 0.3; m.side = THREE.DoubleSide; }
  m.userData.kind = kind;
  return m;
}
function paint(m, hex) {
  m.color.set(hex);
  if (m.userData.kind === 'metal') {
    const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl);
    const chrome = hsl.l > 0.5 && hsl.s < 0.15, brass = hsl.s > 0.25 && hsl.l > 0.35;
    m.metalness = chrome || brass ? 1 : 0.45;
    m.roughness = chrome ? 0.14 : brass ? 0.28 : 0.42;
  }
}

/* ---------- geometry helpers ---------- */
const cyl = (rt, rb, h, seg = 32) => new THREE.CylinderGeometry(rt, rb, h, seg);
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
function rod(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = mesh(cyl(r, r * 0.8, d.length(), 16), mat);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}

/* ---------- the pieces (metres, floor at y=0, front faces +z) ---------- */
const BUILD = {
  orbit(a, b, g) {
    g.add(mesh(cyl(0.45, 0.45, 0.035, 72), a, 0, 0.735));
    g.add(mesh(cyl(0.028, 0.028, 0.7, 24), b, 0, 0.37));
    g.add(mesh(cyl(0.055, 0.055, 0.04, 24), b, 0, 0.03));
    for (let k = 0; k < 4; k++) {
      const ang = k * Math.PI / 2 + Math.PI / 4, leg = mesh(new THREE.BoxGeometry(0.34, 0.022, 0.045), b);
      leg.position.set(Math.cos(ang) * 0.17, 0.012, Math.sin(ang) * 0.17); leg.rotation.y = -ang; g.add(leg);
    }
    return [[0.15, 0.76, 0.25, 'Top', 'Oak veneer, oiled'], [0.03, 0.4, 0.03, 'Column', 'Powder-coated steel'], [0.24, 0.03, 0.24, 'Base', 'Low cross base with felt feet']];
  },
  pillar(a, b, g) {
    g.add(mesh(cyl(0.35, 0.35, 0.03, 72), a, 0, 0.735));
    g.add(mesh(cyl(0.035, 0.035, 0.7, 32), b, 0, 0.37));
    g.add(mesh(cyl(0.215, 0.23, 0.025, 64), b, 0, 0.013));
    return [[0.1, 0.755, 0.2, 'Top', 'Compact laminate, stain-proof'], [0.035, 0.4, 0.03, 'Column', 'Chrome-plated steel'], [0.15, 0.03, 0.15, 'Base', 'Weighted, won\'t tip']];
  },
  mesa(a, b, g) {
    g.add(mesh(cyl(0.5, 0.5, 0.04, 96), a, 0, 0.36));
    g.add(mesh(cyl(0.235, 0.235, 0.34, 48), b, 0, 0.17));
    for (let k = 0; k < 30; k++) { const ang = (k / 30) * Math.PI * 2; g.add(mesh(cyl(0.018, 0.018, 0.34, 8), b, Math.cos(ang) * 0.24, 0.17, Math.sin(ang) * 0.24)); }
    return [[0.2, 0.385, 0.2, 'Top', 'Sintered stone, heat-proof'], [0.0, 0.2, 0.25, 'Base', 'Fluted solid oak drum']];
  },
  cloud(a, b, g) {
    const s = new THREE.Shape(), R = 0.44, r = 0.31, d = Math.PI / 180, s0 = -40 * d, s1 = 220 * d;
    s.moveTo(Math.cos(s0) * R, Math.sin(s0) * R); s.absarc(0, 0, R, s0, s1, false);
    s.lineTo(Math.cos(s1) * r, Math.sin(s1) * r); s.absarc(0, 0, r, s1, s0, true);
    const shell = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 8, curveSegments: 56 }), a);
    shell.rotation.x = -Math.PI / 2; shell.position.y = 0.24; g.add(shell);
    const c = new THREE.Shape(); c.absarc(0, 0, 0.29, 0, Math.PI * 2);
    const seat = mesh(new THREE.ExtrudeGeometry(c, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 8, curveSegments: 48 }), a);
    seat.rotation.x = -Math.PI / 2; seat.position.set(0, 0.3, 0.02); g.add(seat);
    g.add(mesh(cyl(0.4, 0.4, 0.12, 64), b, 0, 0.1));
    return [[0, 0.5, 0.15, 'Seat', 'Deep foam cushion'], [-0.4, 0.55, 0, 'Shell', 'Bouclé over hardwood'], [0.3, 0.1, 0.3, 'Plinth', 'Solid oak']];
  },
  nova(a, b, g) {
    g.add(mesh(rbox(0.46, 0.08, 0.46, 0.035), a, 0, 0.48));
    const back = mesh(rbox(0.44, 0.4, 0.075, 0.035), a, 0, 0.86, -0.21); back.rotation.x = -0.12; g.add(back);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => g.add(rod([x * 0.19, 0.45, z * 0.19], [x * 0.2, 0, z * 0.2 + (z < 0 ? -0.03 : 0.01)], 0.018, b)));
    [-1, 1].forEach((x) => g.add(rod([x * 0.15, 0.5, -0.2], [x * 0.15, 0.7, -0.225], 0.012, b)));
    return [[0, 0.53, 0.12, 'Seat', 'Upholstered, removable cover'], [0.1, 0.9, -0.17, 'Back', 'Curved for support'], [0.2, 0.15, 0.2, 'Legs', 'Solid beech']];
  },
  rondo(a, b, g) {
    g.add(mesh(cyl(0.2, 0.185, 0.07, 64), a, 0, 0.75));
    const cap = mesh(new THREE.TorusGeometry(0.17, 0.035, 16, 64), a, 0, 0.785); cap.rotation.x = Math.PI / 2; g.add(cap);
    g.add(mesh(cyl(0.17, 0.17, 0.02, 64), a, 0, 0.8));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => g.add(rod([x * 0.12, 0.72, z * 0.12], [x * 0.2, 0, z * 0.2], 0.013, b)));
    const ring = mesh(new THREE.TorusGeometry(0.245, 0.01, 12, 64), b, 0, 0.27); ring.rotation.x = Math.PI / 2; g.add(ring);
    return [[0.08, 0.81, 0.1, 'Seat', 'Padded, wipe-clean'], [0.17, 0.27, 0.17, 'Footrest', 'Steel ring']];
  },
  lumi(a, b, g) {
    g.add(mesh(rbox(2.0, 0.2, 0.9, 0.07), a, 0, 0.22));
    [-0.64, 0, 0.64].forEach((x) => {
      g.add(mesh(rbox(0.62, 0.16, 0.72, 0.07), a, x, 0.4, 0.06));
      const bc = mesh(rbox(0.62, 0.44, 0.2, 0.09), a, x, 0.66, -0.27); bc.rotation.x = -0.16; g.add(bc);
    });
    g.add(mesh(rbox(2.0, 0.5, 0.16, 0.07), a, 0, 0.55, -0.38));
    [-1, 1].forEach((x) => g.add(mesh(rbox(0.2, 0.52, 0.9, 0.09), a, x * 1.0, 0.38, 0)));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => g.add(mesh(cyl(0.02, 0.015, 0.12, 12), b, x * 0.92, 0.06, z * 0.36)));
    return [[0, 0.5, 0.3, 'Cushions', 'Feather-wrapped foam'], [1.0, 0.65, 0.2, 'Arms', 'Rounded, soft'], [0.92, 0.06, 0.36, 'Legs', 'Steel']];
  },
  slab(a, b, g) {
    g.add(mesh(rbox(1.8, 0.62, 0.45, 0.015), a, 0, 0.49));
    g.add(mesh(new THREE.BoxGeometry(1.84, 0.03, 0.48), a, 0, 0.815));
    const n = 54, flute = new THREE.InstancedMesh(cyl(0.014, 0.014, 0.56, 8), a, n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m.setPosition(-0.86 + (i / (n - 1)) * 1.72, 0.49, 0.226); flute.setMatrixAt(i, m); }
    flute.castShadow = true; g.add(flute);
    const gap = new THREE.MeshStandardMaterial({ color: '#111' });
    [-0.3, 0.3].forEach((x) => g.add(mesh(new THREE.BoxGeometry(0.008, 0.58, 0.02), gap, x, 0.49, 0.24)));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => g.add(mesh(cyl(0.015, 0.011, 0.18, 12), b, x * 0.82, 0.09, z * 0.17)));
    return [[0.5, 0.83, 0.1, 'Top', 'Oak veneer'], [-0.6, 0.5, 0.24, 'Doors', 'Fluted, push-to-open'], [0.82, 0.09, 0.17, 'Legs', 'Steel']];
  },
  arc(a, b, g) {
    g.add(mesh(cyl(0.2, 0.2, 0.05, 64), b, 0, 0.025));
    const curve = new THREE.CatmullRomCurve3([[0, 0.05, 0], [0, 0.9, 0], [0.08, 1.55, 0], [0.45, 1.95, 0], [0.9, 1.9, 0], [1.1, 1.76, 0]].map((p) => new THREE.Vector3(...p)));
    g.add(mesh(new THREE.TubeGeometry(curve, 80, 0.015, 10), b));
    g.add(mesh(new THREE.SphereGeometry(0.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), a, 1.1, 1.57, 0));
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff4cf' }));
    bulb.position.set(1.1, 1.58, 0); g.add(bulb);
    return [[1.1, 1.75, 0, 'Shade', 'Spun metal'], [0.25, 1.85, 0, 'Arc', 'Reaches 120 cm'], [0.15, 0.05, 0.12, 'Base', 'Heavy, marble-look']];
  },
};

// Builds a piece, scaled to a common size, standing on y=0. Returns { root, mats, spots }.
function buildPiece(id, size = 1.25) {
  const a = makeMat(KIND[id][0]), b = makeMat(KIND[id][1]);
  const inner = new THREE.Group();
  const raw = BUILD[id](a, b, inner);
  const box = new THREE.Box3().setFromObject(inner), dim = box.getSize(new THREE.Vector3());
  const s = size / Math.max(dim.x, dim.y * 1.05, dim.z * 1.2);
  const ctr = box.getCenter(new THREE.Vector3());
  inner.position.set(-ctr.x * s, -box.min.y * s, -ctr.z * s);
  inner.scale.setScalar(s);
  const root = new THREE.Group(); root.add(inner);
  const spots = raw.map(([x, y, z, t, d]) => ({ p: new THREE.Vector3(x, y, z), t, d }));
  return { root, inner, mats: { a, b }, spots };
}

/* ---------- finishes shared across every 3D view ---------- */
const live = []; // {id, mats}
export function setFinish3D(id, f) {
  const x = byId[id].finishes[f];
  live.forEach((o) => { if (o.id === id) { paint(o.mats.a, x[1]); paint(o.mats.b, x[2]); } });
}
function track(id, mats, f) { live.push({ id, mats }); const x = byId[id].finishes[f]; paint(mats.a, x[1]); paint(mats.b, x[2]); }
const setOpacity = (mats, o) => { mats.a.opacity = o; mats.b.opacity = o; mats.a.depthWrite = mats.b.depthWrite = o > 0.6; };

/* ---------- renderer with ghost trails ---------- */
function makeStage(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false; renderer.setClearColor('#ffffff', 1);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#d9d6cf', 0.6));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(2.5, 5, 3.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 4, bottom: -3, near: 1, far: 15 });
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.09 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  // ghost-trail layer: instead of clearing, paint white over the last frame at partial strength
  const fadeMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1, depthTest: false, toneMapped: false });
  const fadeScene = new THREE.Scene(); fadeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat));
  const fadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let trail = 0, visible = true, W = 1, H = 1;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(host);
  function resize() {
    W = host.clientWidth; H = host.clientHeight;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    renderer.clear();
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  function draw(moving) {
    trail += ((moving && !reduce ? 1 : 0) - trail) * 0.2;
    fadeMat.opacity = 1 - trail * 0.72;
    renderer.clearDepth();
    renderer.render(fadeScene, fadeCam);
    renderer.render(scene, camera);
  }
  return { renderer, scene, camera, draw, size: () => [W, H], isVisible: () => visible && !document.hidden };
}

/* ---------- hero: line-up on the studio floor ---------- */
export function createHero(host, { onHover, onPick, onFocus }) {
  const st = makeStage(host), { scene, camera } = st;
  const items = pieces.map((p, i) => {
    const b = buildPiece(p.id); track(p.id, b.mats, 0);
    b.root.userData.i = i; scene.add(b.root);
    b.meshes = []; b.root.traverse((m) => { if (m.isMesh) b.meshes.push(m); });
    return { ...b, id: p.id, shadow: true, x: 0, z: 0, s: 1, o: 1, tx: 0, tz: 0, ts: 1, to: 1, spin: -0.5, off: 0 };
  });
  const N = items.length;
  let cur = 0, focus = false, drag = 0, dragV = 0, camZ = 0;
  const camT = { y: 1.05, z: 5, ly: 0.55 }, cam = { ...camT };
  const POS = [0, 1.45, 2.55, 3.45, 4.2], DEP = [0, 0.9, 1.9, 2.8, 3.6], SC = [1.18, 0.86, 0.8, 0.76, 0.72], OP = [1, 0.9, 0.42, 0.16, 0];
  function targets() {
    const [W, H] = st.size(), narrow = W / H < 1.1;
    const k = narrow ? 0.72 : 1;
    items.forEach((it, i) => {
      let o = ((i - cur) % N + N) % N; if (o > N / 2) o -= N;
      const a = Math.min(Math.abs(o), 4);
      if (Math.abs(o - it.off) > 2) { it.x = Math.sign(o) * POS[4] * 1.2; it.z = -DEP[4]; it.o = 0; }
      it.off = o;
      it.tx = Math.sign(o) * POS[a] * k * (narrow ? 1.15 : 1); it.tz = -DEP[a]; it.ts = SC[a];
      it.to = focus ? (a === 0 ? 1 : 0) : OP[a];
    });
    camZ = narrow ? 5.3 * (1.1 / (W / H)) ** 0.9 : 5;
    Object.assign(camT, focus ? { y: 0.95, z: camZ * 0.62, ly: 0.6 } : { y: 1.05, z: camZ, ly: 0.55 });
  }
  function select(i) { cur = (i + N) % N; drag = 0; targets(); }
  function setFocus(f) { focus = f; drag = 0; targets(); onFocus && onFocus(f); }

  // pointer: hover, click, drag-to-rotate in focus
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let hoverI = -1, down = null;
  const el = st.renderer.domElement;
  function pick(e) {
    const r = el.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects(items.filter((it) => it.o > 0.1).map((it) => it.root), true);
    if (!hits.length) return -1;
    let o = hits[0].object; while (o && o.userData.i === undefined) o = o.parent;
    return o ? o.userData.i : -1;
  }
  el.addEventListener('pointermove', (e) => {
    if (down) { const dx = e.clientX - down.x; down.moved ||= Math.abs(dx) > 6; if (focus) { dragV = (e.clientX - down.lx) * 0.01; drag += dragV; } down.lx = e.clientX; return; }
    const i = pick(e); if (i !== hoverI) { hoverI = i; onHover && onHover(i, i === cur); }
  });
  el.addEventListener('pointerleave', () => { hoverI = -1; onHover && onHover(-1); });
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, lx: e.clientX, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointerup', (e) => {
    const d = down; down = null; if (!d) return;
    const dx = e.clientX - d.x;
    if (!focus && Math.abs(dx) > 40) { onPick && onPick(cur + (dx < 0 ? 1 : -1), 'swipe'); return; }
    if (d.moved) return;
    const i = pick(e);
    if (i < 0) { if (focus) setFocus(false); return; }
    onPick && onPick(i, i === cur ? 'open' : 'select');
  });

  // hotspots projected from 3D
  const spotLayer = document.createElement('div'); spotLayer.className = 'spots'; host.appendChild(spotLayer);
  let spotFor = -1;
  function buildSpots() {
    const it = items[cur];
    spotLayer.innerHTML = it.spots.map((s, k) => `<button type="button" class="spot" data-k="${k}" aria-label="${s.t}: ${s.d}"><i></i><span><b>${s.t}</b>${s.d}</span></button>`).join('');
    spotFor = cur;
  }
  const v = new THREE.Vector3();
  function placeSpots() {
    const show = focus && items[cur].o > 0.9;
    spotLayer.classList.toggle('on', show);
    if (!show) return;
    if (spotFor !== cur) buildSpots();
    const [W, H] = st.size(), it = items[cur];
    it.inner.updateWorldMatrix(true, false);
    [...spotLayer.children].forEach((b, k) => {
      v.copy(it.spots[k].p).applyMatrix4(it.inner.matrixWorld).project(camera);
      b.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px,${(-v.y * 0.5 + 0.5) * H}px)`;
    });
  }

  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    if (!st.isVisible()) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, k = 1 - Math.pow(0.0025, dt);
    let moving = false;
    items.forEach((it, i) => {
      const dx = it.tx - it.x;
      if (Math.abs(dx) > 0.02 || Math.abs(it.tz - it.z) > 0.02) moving = true;
      it.x += dx * k; it.z += (it.tz - it.z) * k; it.s += (it.ts - it.s) * k; it.o += (it.to - it.o) * k;
      const isCur = i === cur;
      const want = isCur ? (focus ? drag : -0.35 + (reduce ? 0 : t * 0.35)) : -0.55 + Math.sin(t * 0.6 + i) * 0.12;
      if (isCur && !focus) it.spin = want; else it.spin += (want - it.spin) * k;
      it.root.position.set(it.x, 0, it.z); it.root.scale.setScalar(it.s); it.root.rotation.y = it.spin;
      it.root.visible = it.o > 0.01;
      setOpacity(it.mats, Math.max(0, Math.min(1, it.o)));
      const sh = it.o > 0.5; if (sh !== it.shadow) { it.shadow = sh; it.meshes.forEach((m) => { m.castShadow = sh; }); }
    });
    if (focus && !down) { dragV *= 0.92; drag += dragV; if (Math.abs(dragV) > 0.002) moving = true; }
    cam.y += (camT.y - cam.y) * k; cam.z += (camT.z - cam.z) * k; cam.ly += (camT.ly - cam.ly) * k;
    camera.position.set(0, cam.y, cam.z); camera.lookAt(0, cam.ly, -0.2);
    st.draw(moving);
    placeSpots();
  }
  targets(); loop();
  addEventListener('resize', targets);
  return { select, setFocus, get focus() { return focus; } };
}

/* ---------- piece viewer: turntable with drag + finish spin ---------- */
export function createViewer(host) {
  const st = makeStage(host), { scene, camera } = st;
  const cache = {};
  let cur = null, rot = -0.5, vel = 0, spin = null, scale = 1, sTarget = 1, down = null, key = '';
  function show(id, f, sz) {
    if (cur) scene.remove(cur.root);
    if (!cache[id]) { cache[id] = buildPiece(id, 1.35); track(id, cache[id].mats, f); }
    cur = cache[id]; scene.add(cur.root);
    setFinish3D(id, f); sTarget = sz;
    if (key !== id + f) spinNow();
    key = id + f;
  }
  function spinNow() { if (!reduce) spin = { t0: performance.now(), from: rot }; }
  function setSize(sz) { sTarget = sz; }
  const el = st.renderer.domElement;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX }; el.setPointerCapture(e.pointerId); spin = null; });
  el.addEventListener('pointermove', (e) => { if (!down) return; vel = (e.clientX - down.x) * 0.012; rot += vel; down.x = e.clientX; });
  el.addEventListener('pointerup', () => { down = null; });
  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    if (!st.isVisible() || !cur) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    let moving = false;
    if (spin) {
      const p = Math.min(1, (performance.now() - spin.t0) / 1100);
      rot = spin.from + ease(p) * Math.PI * 2; moving = p < 0.92;
      if (p >= 1) { spin = null; rot -= Math.PI * 2; }
    } else if (!down) {
      vel *= 0.94; rot += vel + (reduce ? 0 : dt * 0.25);
      if (Math.abs(vel) > 0.03) moving = true;
    }
    scale += (sTarget - scale) * 0.12;
    cur.root.rotation.y = rot; cur.root.scale.setScalar(scale);
    const [W, H] = st.size(), z = 4 * Math.max(1, 1.15 / (W / H));
    camera.position.set(0, 1.25, z); camera.lookAt(0, 0.58, 0);
    st.draw(moving);
  }
  loop();
  return { show, setSize, spin: spinNow };
}
