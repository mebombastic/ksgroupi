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
  stone: () => canvasTex((g, s) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(120,100,70,${0.03 + rnd() * 0.06})`;
      g.fillRect(0, rnd() * s, s, 0.5 + rnd() * 3);
    }
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,70,40,${0.08 + rnd() * 0.12})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 4, 1 + rnd()); }
  }, 512),
  print: () => canvasTex((g, s) => {
    g.fillStyle = '#efe9da'; g.fillRect(0, 0, s, s);
    const cols = ['#1f4d9a', '#2b7fa8', '#38a3a5', '#1d6f8c', '#6fc0c7', '#173d7a'];
    for (let i = 0; i < 70; i++) {
      const x = rnd() * s, y = rnd() * s, l = 30 + rnd() * 50, a = rnd() * Math.PI * 2;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = cols[(rnd() * cols.length) | 0];
      g.beginPath(); g.ellipse(0, 0, l, l * 0.32, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0);
      for (let k = -l + 8; k < l; k += 9) { g.moveTo(k, 0); g.lineTo(k + 6, -l * 0.26); g.moveTo(k, 0); g.lineTo(k + 6, l * 0.26); }
      g.stroke(); g.restore();
    }
  }, 512, 1),
  hound: () => canvasTex((g, s) => {
    const rows = ['11110001', '11110010', '11110100', '11111000', '00011111', '00101111', '01001111', '10001111'], c = s / 32;
    g.fillStyle = '#ece6da'; g.fillRect(0, 0, s, s); g.fillStyle = '#56687a';
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) rows.forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') g.fillRect((tx * 8 + x) * c, (ty * 8 + y) * c, c + 0.5, c + 0.5); }));
  }, 256, 3),
};
const texCache = {};
const tex = (k) => (texCache[k] ||= TEX[k]());

/* ---------- materials: main (a), frame (b), optional third (c); tex = which one takes a finish texture ---------- */
const KIND = {
  classic: { a: 'solid', b: 'metal' }, solo: { a: 'solid', b: 'metal' }, cono: { a: 'stone', b: 'stone' },
  arco: { a: 'leather', b: 'metal' }, perla: { a: 'wood', b: 'wood' }, aurum: { a: 'metal', b: 'metal' },
  roca: { a: 'stone', b: 'stone' }, plisse: { a: 'wood', b: 'wood' },
  tropik: { a: 'fabric', b: 'wood', c: 'fabric', tex: 'a' }, nordi: { a: 'fabric', b: 'wood', c: 'fabric', tex: 'c' },
};
function makeMat(kind) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, transparent: true });
  if (kind === 'wood') { m.map = tex('grain'); m.roughness = 0.55; }
  if (kind === 'stone') { m.map = tex('stone'); m.roughness = 0.7; }
  if (kind === 'fabric') { m.roughness = 0.95; }
  if (kind === 'leather') { m.roughness = 0.42; }
  if (kind === 'solid') { m.roughness = 0.32; }
  m.userData.kind = kind;
  return m;
}
function paint(m, hex) {
  m.color.set(hex);
  if (m.userData.kind === 'metal') {
    const hsl = {}; new THREE.Color(hex).getHSL(hsl);
    const chrome = hsl.l > 0.5 && hsl.s < 0.15, gold = hsl.s > 0.25 && hsl.l > 0.3;
    m.metalness = chrome || gold ? 1 : 0.45;
    m.roughness = chrome ? 0.14 : gold ? 0.3 : 0.42;
  }
}
export function applyFinish(id, mats, f) {
  const x = byId[id].finishes[f], k = KIND[id];
  paint(mats.a, x[1]); paint(mats.b, x[2]); if (mats.c) paint(mats.c, x[3] || x[1]);
  if (k.tex) { const m = mats[k.tex], want = x[4] ? tex(x[4]) : null; if (m.map !== want) { m.map = want; m.needsUpdate = true; } }
}
const WOOD = new THREE.MeshStandardMaterial({ color: '#8a5a35', map: null, roughness: 0.5 });
const BRASS = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: 0.3 });
const GROOVE = new THREE.MeshStandardMaterial({ color: '#000', transparent: true, opacity: 0.12 });

/* ---------- geometry helpers ---------- */
const cyl = (rt, rb, h, seg = 32) => new THREE.CylinderGeometry(rt, rb, h, seg);
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o;
}
function rod(a, b, r, mat, r2 = r * 0.8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = mesh(cyl(r, r2, d.length(), 16), mat);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}
// A flat shape drawn from above, extruded upward from y. Shape y points to the back (-z).
function extrudeUp(shape, h, mat, y = 0, bevel = 0.01) {
  const o = mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 40 }), mat);
  o.rotation.x = -Math.PI / 2; o.position.y = y; return o;
}
function roundRect(w, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + d - r);
  s.quadraticCurveTo(x + w, y + d, x + w - r, y + d); s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
function arcBand(R, r, a0, a1) {
  const d = Math.PI / 180, s = new THREE.Shape();
  s.moveTo(Math.cos(a0 * d) * R, Math.sin(a0 * d) * R); s.absarc(0, 0, R, a0 * d, a1 * d, false);
  s.lineTo(Math.cos(a1 * d) * r, Math.sin(a1 * d) * r); s.absarc(0, 0, r, a1 * d, a0 * d, true); return s;
}
const quad = [[-1, 1], [1, 1], [-1, -1], [1, -1]];

/* ---------- the pieces, modelled on the KS Group photos (metres, floor at y=0, front faces +z) ---------- */
const BUILD = {
  classic(a, b, g) {
    g.add(mesh(cyl(0.4, 0.4, 0.03, 72), a, 0, 0.745));
    g.add(mesh(cyl(0.13, 0.13, 0.02, 32), b, 0, 0.72));
    const prof = [[0, 0.07], [0.075, 0.07], [0.075, 0.095], [0.055, 0.11], [0.05, 0.14], [0.065, 0.2], [0.078, 0.27], [0.075, 0.33], [0.06, 0.39], [0.045, 0.45], [0.036, 0.52], [0.034, 0.58], [0.052, 0.6], [0.052, 0.625], [0.036, 0.64], [0.032, 0.69], [0.045, 0.71], [0, 0.71]];
    g.add(mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 40), b));
    const s = new THREE.Shape();
    s.moveTo(0, 0.11); s.quadraticCurveTo(0.14, 0.1, 0.27, 0.05); s.lineTo(0.33, 0.05); s.quadraticCurveTo(0.35, 0.025, 0.33, 0);
    s.lineTo(0.26, 0); s.quadraticCurveTo(0.14, 0.035, 0, 0.04); s.lineTo(0, 0.11);
    const lg = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 20 });
    lg.translate(0, 0, -0.0275);
    for (let k = 0; k < 4; k++) { const leg = mesh(lg, b); leg.rotation.y = -(Math.PI / 4 + k * Math.PI / 2); g.add(leg); }
    return [[0.2, 0.77, 0.2, 'Top', 'Lacquered, easy to wipe'], [0.07, 0.3, 0.03, 'Column', 'Turned, solid profile'], [0.24, 0.06, 0.24, 'Base', 'Four cast legs, steady on any floor']];
  },
  solo(a, b, g) {
    g.add(mesh(cyl(0.42, 0.415, 0.022, 72), a, 0, 0.74));
    g.add(mesh(cyl(0.042, 0.042, 0.7, 32), b, 0, 0.38));
    g.add(mesh(cyl(0.25, 0.255, 0.022, 64), b, 0, 0.011));
    return [[0.2, 0.76, 0.2, 'Top', 'Thin compact top'], [0.04, 0.4, 0.03, 'Column', 'Steel, one straight line'], [0.17, 0.03, 0.17, 'Base', 'Flat disc, no legs in the way']];
  },
  cono(a, b, g) {
    g.add(extrudeUp(roundRect(0.55, 0.55, 0.05), 0.03, a, 0.53, 0.006));
    g.add(mesh(cyl(0.165, 0.235, 0.53, 48), b, 0, 0.265));
    for (let k = 0; k < 14; k++) { const t = (k / 14) * Math.PI * 2; g.add(rod([Math.cos(t) * 0.237, 0.004, Math.sin(t) * 0.237], [Math.cos(t) * 0.167, 0.526, Math.sin(t) * 0.167], 0.0035, GROOVE, 0.0035)); }
    return [[0.15, 0.57, 0.15, 'Top', 'Square, softened corners'], [0, 0.25, 0.21, 'Base', 'Grooved, tapered cone']];
  },
  arco(a, b, g) {
    g.add(mesh(rbox(0.44, 0.07, 0.42, 0.03), a, 0, 0.66));
    [-1, 1].forEach((x) => {
      g.add(rod([x * 0.2, 0, 0.21], [x * 0.19, 0.86, 0.18], 0.012, b, 0.015));
      g.add(rod([x * 0.2, 0, -0.22], [x * 0.18, 0.96, -0.17], 0.012, b, 0.015));
      g.add(rod([x * 0.2, 0.26, 0.205], [x * 0.2, 0.26, -0.215], 0.008, b, 0.008));
      g.add(rod([x * 0.19, 0.885, 0.25], [x * 0.19, 0.885, -0.13], 0.022, WOOD, 0.022));
      g.add(mesh(new THREE.SphereGeometry(0.022, 16, 12), WOOD, x * 0.19, 0.885, 0.25));
      g.add(mesh(cyl(0.017, 0.017, 0.03, 16), BRASS, x * 0.19, 0.85, 0.18));
    });
    g.add(rod([-0.2, 0.26, 0.205], [0.2, 0.26, 0.205], 0.008, b, 0.008));
    g.add(extrudeUp(arcBand(0.27, 0.23, 18, 162), 0.17, a, 0.91, 0.02));
    g.add(extrudeUp(arcBand(0.262, 0.252, 15, 165), 0.01, BRASS, 0.885, 0));
    return [[0.1, 0.7, 0.12, 'Seat', 'Padded, wipe-clean'], [0, 1.0, -0.24, 'Back', 'Curved, wraps around you'], [0.19, 0.91, 0.2, 'Armrests', 'Solid wood, brass joints'], [0.2, 0.26, 0.1, 'Footrest', 'Steel bar on the tall version']];
  },
  perla(a, b, g) {
    g.add(mesh(cyl(0.45, 0.45, 0.035, 72), a, 0, 0.74));
    [0.27, 0.37, 0.47, 0.57, 0.665].forEach((y) => { const s = mesh(new THREE.SphereGeometry(0.075, 32, 20), b, 0, y); s.scale.y = 0.92; g.add(s); });
    g.add(mesh(new THREE.SphereGeometry(0.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), b));
    g.add(mesh(cyl(0.2, 0.2, 0.006, 48), b, 0, 0.003));
    return [[0.2, 0.765, 0.2, 'Top', 'Solid wood, round'], [0.07, 0.47, 0.03, 'Column', 'Turned wooden spheres'], [0.14, 0.1, 0.14, 'Base', 'Solid dome']];
  },
  aurum(a, b, g) {
    g.add(mesh(cyl(0.4, 0.4, 0.014, 72), a, 0, 0.742));
    g.add(mesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), a, 0, 0.697));
    [[-0.02, 0.015], [0.02, 0.015], [0, -0.02]].forEach(([x, z]) => g.add(mesh(cyl(0.011, 0.011, 0.58, 16), b, x, 0.37, z)));
    g.add(mesh(new THREE.BoxGeometry(0.075, 0.07, 0.075), a, 0, 0.057));
    g.add(mesh(rbox(0.46, 0.022, 0.46, 0.008), b, 0, 0.011));
    return [[0.2, 0.76, 0.2, 'Top', 'Brushed gold finish'], [0.03, 0.4, 0.03, 'Column', 'Three slim black rods'], [0.18, 0.03, 0.18, 'Base', 'Square black metal plate']];
  },
  roca(a, b, g) {
    g.add(extrudeUp(roundRect(1.1, 0.6, 0.09), 0.035, a, 0.36, 0.006));
    g.add(extrudeUp(roundRect(0.74, 0.34, 0.169), 0.36, b, 0, 0.004));
    return [[0.35, 0.4, 0.15, 'Top', 'Soft-cornered stone top'], [0.2, 0.2, 0.17, 'Base', 'Rounded, pill-shaped block']];
  },
  plisse(a, b, g) {
    g.add(mesh(cyl(0.42, 0.42, 0.03, 72), a, 0, 0.745));
    const h = 0.73, geo = cyl(0.11, 0.22, h, 48), p = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const r = Math.hypot(v.x, v.z); if (r < 1e-4) continue;
      const t = (v.y + h / 2) / h, ang = Math.atan2(v.z, v.x);
      const ph = ((ang / (Math.PI * 2)) * 24 + 100) % 1, tri = Math.abs(ph * 2 - 1);
      const k = (1 - (0.2 - 0.1 * t) * tri) * (1 + 0.14 * Math.max(0, 0.22 - t) / 0.22);
      p.setXYZ(i, v.x * k, v.y, v.z * k);
    }
    geo.computeVertexNormals();
    b.flatShading = true;
    g.add(mesh(geo, b, 0, h / 2));
    return [[0.2, 0.77, 0.2, 'Top', 'Solid oak, round'], [0.12, 0.35, 0.1, 'Base', 'Pleated, flares at the floor']];
  },
  tropik(a, b, g, c) {
    g.add(mesh(rbox(0.46, 0.08, 0.44, 0.035), c, 0, 0.47));
    g.add(extrudeUp(arcBand(0.25, 0.21, -8, 188), 0.24, a, 0.53, 0.02));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, z]) => {
      const top = new THREE.Vector3(x * 0.17, 0.44, z * 0.15), bot = new THREE.Vector3(x * 0.22, 0, z * 0.22), mid = top.clone().lerp(bot, 0.84);
      g.add(rod(top.toArray(), mid.toArray(), 0.021, b, 0.016)); g.add(rod(mid.toArray(), bot.toArray(), 0.016, BRASS, 0.014));
    });
    return [[0.1, 0.65, -0.2, 'Back', 'Printed fabric, open shape'], [0.05, 0.52, 0.12, 'Seat', 'Upholstered, firm'], [0.2, 0.04, 0.2, 'Legs', 'Beech with brass caps']];
  },
  nordi(a, b, g, c) {
    [-1, 1].forEach((x) => {
      g.add(rod([x * 0.25, 0, 0.23], [x * 0.24, 0.64, 0.2], 0.02, b, 0.018));
      g.add(rod([x * 0.24, 0, -0.25], [x * 0.22, 0.86, -0.2], 0.02, b, 0.018));
      g.add(mesh(rbox(0.06, 0.03, 0.58, 0.012), b, x * 0.25, 0.655, -0.01));
      g.add(mesh(rbox(0.03, 0.05, 0.44, 0.01), b, x * 0.235, 0.39, -0.01));
      g.add(mesh(rbox(0.024, 0.03, 0.44, 0.01), b, x * 0.245, 0.17, -0.01));
    });
    g.add(mesh(rbox(0.5, 0.05, 0.04, 0.01), b, 0, 0.39, 0.2));
    g.add(mesh(rbox(0.46, 0.05, 0.03, 0.01), b, 0, 0.39, -0.22));
    g.add(mesh(rbox(0.5, 0.07, 0.46, 0.03), a, 0, 0.45, 0));
    const back = mesh(rbox(0.46, 0.2, 0.045, 0.02), c, 0, 0.76, -0.205); back.rotation.x = -0.08; g.add(back);
    return [[0.1, 0.8, -0.18, 'Back', 'Patterned fabric'], [0.1, 0.49, 0.1, 'Seat', 'Blue-grey textile'], [0.25, 0.67, 0.2, 'Frame', 'Solid wood, walnut colour']];
  },
};

// Builds a piece, scaled to a common size, standing on y=0. Returns { root, inner, mats, spots }.
export function buildPiece(id, size = 1.25) {
  const k = KIND[id], a = makeMat(k.a), b = makeMat(k.b), c = k.c ? makeMat(k.c) : null;
  const inner = new THREE.Group();
  const raw = BUILD[id](a, b, inner, c);
  const box = new THREE.Box3().setFromObject(inner), dim = box.getSize(new THREE.Vector3());
  const s = size / Math.max(dim.x, dim.y * 1.05, dim.z * 1.2);
  const ctr = box.getCenter(new THREE.Vector3());
  const hc = (dim.y * s) / 2, R = box.getBoundingSphere(new THREE.Sphere()).radius * s;
  inner.position.set(-ctr.x * s, -box.min.y * s - hc, -ctr.z * s);
  inner.scale.setScalar(s);
  const pivot = new THREE.Group(); pivot.position.y = hc; pivot.add(inner);
  const root = new THREE.Group(); root.add(pivot);
  const spots = raw.map(([x, y, z, t, d]) => ({ p: new THREE.Vector3(x, y, z), t, d }));
  return { root, pivot, inner, hc, R, mats: { a, b, c }, spots };
}

/* ---------- finishes shared across every 3D view ---------- */
const live = []; // {id, mats}
export function setFinish3D(id, f) { live.forEach((o) => { if (o.id === id) applyFinish(id, o.mats, f); }); }
function track(id, mats, f) { live.push({ id, mats }); applyFinish(id, mats, f); }
const setOpacity = (mats, o) => { [mats.a, mats.b, mats.c].forEach((m) => { if (m) { m.opacity = o; m.depthWrite = o > 0.6; } }); };

/* ---------- free orbit: turn a piece in every direction ---------- */
// Sideways drags spin it around the vertical, up/down drags tip it over the screen's horizontal axis,
// so any angle is reachable, upside down included. It floats up while tilted so it never sinks into the floor.
const AX_Y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _pinv = new THREE.Quaternion();
function makeOrbit(yaw = 0) {
  const home = new THREE.Quaternion().setFromAxisAngle(AX_Y, yaw);
  return { q: home.clone(), home, vx: 0, vy: 0, zoom: 1, zt: 1, resetting: false };
}
function orbitTurn(o, dx, dy, camera, parentQ) {
  _v.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _q.setFromAxisAngle(AX_Y, dx); _q2.setFromAxisAngle(_v, dy); _q.premultiply(_q2);
  if (parentQ) { _pinv.copy(parentQ).invert(); _q.premultiply(_pinv).multiply(parentQ); }
  o.q.premultiply(_q).normalize();
}
function orbitStep(o, dragging, camera, parentQ) {
  if (!dragging && (Math.abs(o.vx) + Math.abs(o.vy) > 1e-4)) { orbitTurn(o, o.vx, o.vy, camera, parentQ); o.vx *= 0.93; o.vy *= 0.93; }
  if (o.resetting) { o.q.slerp(o.home, 0.12); o.zt = 1; if (o.q.angleTo(o.home) < 0.01) { o.q.copy(o.home); o.resetting = false; } }
  o.zoom += (o.zt - o.zoom) * 0.15;
  return Math.abs(o.vx) + Math.abs(o.vy) > 0.01 || o.resetting;
}
function orbitApply(o, pc) {
  pc.pivot.quaternion.copy(o.q);
  const up = _v.set(0, 1, 0).applyQuaternion(o.q).y;
  pc.pivot.position.y = pc.hc + Math.min(1, 1 - up) * (pc.R - pc.hc);
}
// Pointer, pinch, ctrl-wheel and keyboard input for an orbit, plus the on-screen buttons.
function orbitInput(el, host, getOrbit, camera, getParentQ, isOn, hint) {
  const pts = new Map(); let pinch0 = 0, z0 = 1, last = null;
  el.tabIndex = 0;
  el.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); last = [e.clientX, e.clientY]; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = getOrbit()?.zt || 1; } });
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !isOn()) return;
    const o = getOrbit(); if (!o) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()]; o.zt = Math.min(2.2, Math.max(0.6, z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0)); return; }
    const dx = (e.clientX - last[0]) * 0.009, dy = (e.clientY - last[1]) * 0.009; last = [e.clientX, e.clientY];
    o.resetting = false; o.vx = dx; o.vy = dy; orbitTurn(o, dx, dy, camera, getParentQ());
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size === 1) last = [...pts.values()][0]; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { if (!e.ctrlKey || !isOn()) return; e.preventDefault(); const o = getOrbit(); if (o) o.zt = Math.min(2.2, Math.max(0.6, o.zt * Math.exp(-e.deltaY * 0.01))); }, { passive: false });
  el.addEventListener('keydown', (e) => {
    if (!isOn()) return; const o = getOrbit(); if (!o) return;
    const m = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
    if (m) { o.resetting = false; o.vx = m[0] * 0.25; o.vy = m[1] * 0.25; e.preventDefault(); e.stopPropagation(); }
    if (e.key === '+' || e.key === '=') o.zt = Math.min(2.2, o.zt * 1.2);
    if (e.key === '-') o.zt = Math.max(0.6, o.zt / 1.2);
    if (e.key === '0') o.resetting = true;
  });
  const ui = document.createElement('div'); ui.className = 'orbit-ui';
  ui.innerHTML = `<span class="orbit-hint">${hint}</span><button type="button" data-z="-1" aria-label="Zoom out">&minus;</button><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-flip aria-label="Flip upside down">&#8645;</button><button type="button" data-reset aria-label="Reset view">Reset</button>`;
  ui.addEventListener('click', (e) => {
    const o = getOrbit(); if (!o) return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.z) o.zt = Math.min(2.2, Math.max(0.6, o.zt * (b.dataset.z === '1' ? 1.25 : 0.8)));
    if (b.dataset.flip !== undefined) { o.resetting = false; o.vy = Math.PI * 0.07; }
    if (b.dataset.reset !== undefined) o.resetting = true;
  });
  host.appendChild(ui);
  return ui;
}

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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.09, depthWrite: false }));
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
    return { ...b, id: p.id, orb: makeOrbit(0), shadow: true, x: 0, z: 0, s: 1, o: 1, tx: 0, tz: 0, ts: 1, to: 1, spin: -0.5, off: 0 };
  });
  const N = items.length;
  let cur = 0, focus = false, camZ = 0, frozen = 0;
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
    Object.assign(camT, focus ? { y: 0.95, z: camZ * 0.66, ly: 0.6 } : { y: 1.05, z: camZ, ly: 0.55 });
  }
  function select(i) { items[cur].orb.resetting = true; cur = (i + N) % N; targets(); }
  function setFocus(f) {
    focus = f; frozen = items[cur].spin; if (!f) items[cur].orb.resetting = true;
    el.style.touchAction = f ? 'none' : 'pan-y'; ui.classList.toggle('on', f);
    targets(); onFocus && onFocus(f);
  }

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
    if (down) { down.moved ||= Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6; return; }
    const i = pick(e); if (i !== hoverI) { hoverI = i; onHover && onHover(i, i === cur); }
  });
  el.addEventListener('pointerleave', () => { hoverI = -1; onHover && onHover(-1); });
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); });
  const ui = orbitInput(el, host, () => (focus ? items[cur].orb : null), camera, () => items[cur].root.quaternion, () => focus, 'Drag any way to turn it');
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
      const want = isCur ? (focus ? frozen : -0.35 + (reduce ? 0 : t * 0.35)) : -0.55 + Math.sin(t * 0.6 + i) * 0.12;
      if (isCur && !focus) it.spin = want; else it.spin += (want - it.spin) * k;
      it.root.position.set(it.x, 0, it.z); it.root.scale.setScalar(it.s); it.root.rotation.y = it.spin;
      if (orbitStep(it.orb, !!down && isCur && focus, camera, it.root.quaternion)) moving = true;
      orbitApply(it.orb, it);
      it.root.visible = it.o > 0.01;
      setOpacity(it.mats, Math.max(0, Math.min(1, it.o)));
      const sh = it.o > 0.5; if (sh !== it.shadow) { it.shadow = sh; it.meshes.forEach((m) => { m.castShadow = sh; }); }
    });
    const zf = focus ? items[cur].orb.zoom : 1;
    cam.y += (camT.y - cam.y) * k; cam.z += (camT.z / zf - cam.z) * k; cam.ly += (camT.ly - cam.ly) * k;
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
  let cur = null, spin = null, scale = 1, sTarget = 1, key = '', idle = 0;
  const orb = makeOrbit(-0.5);
  function show(id, f, sz) {
    if (cur) scene.remove(cur.root);
    if (!cache[id]) { cache[id] = buildPiece(id, 1.35); track(id, cache[id].mats, f); }
    cur = cache[id]; scene.add(cur.root);
    setFinish3D(id, f); sTarget = sz;
    if (key !== id + f) spinNow();
    key = id + f;
  }
  function spinNow() { if (!reduce) spin = { t0: performance.now(), done: 0 }; }
  function setSize(sz) { sTarget = sz; }
  const el = st.renderer.domElement;
  let down = 0;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { down++; el.setPointerCapture(e.pointerId); spin = null; idle = performance.now(); });
  el.addEventListener('pointerup', () => { down = Math.max(0, down - 1); idle = performance.now(); });
  el.addEventListener('pointercancel', () => { down = Math.max(0, down - 1); });
  orbitInput(el, host, () => orb, camera, () => null, () => true, 'Drag any way to turn it').classList.add('on');
  host.addEventListener('click', (e) => { if (e.target.closest('.orbit-ui')) idle = performance.now(); });
  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    if (!st.isVisible() || !cur) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    let moving = false;
    if (spin) {
      const p = Math.min(1, (performance.now() - spin.t0) / 1100), a = ease(p) * Math.PI * 2;
      orbitTurn(orb, a - spin.done, 0, camera); spin.done = a; moving = p < 0.92;
      if (p >= 1) spin = null;
    } else if (!down && !reduce && performance.now() - idle > 3500 && !orb.resetting) orbitTurn(orb, dt * 0.25, 0, camera);
    if (orbitStep(orb, down > 0, camera)) moving = true;
    orbitApply(orb, cur);
    scale += (sTarget - scale) * 0.12;
    cur.root.scale.setScalar(scale);
    const [W, H] = st.size(), z = (4 * Math.max(1, 1.15 / (W / H))) / orb.zoom;
    camera.position.set(0, 1.25, z); camera.lookAt(0, 0.58, 0);
    st.draw(moving);
  }
  loop();
  return { show, setSize, spin: spinNow, reset() { orb.resetting = true; } };
}

/* ---------- still renders (transparent PNG) of a piece in a finish, used for thumbnails ---------- */
let snapR = null;
const snapCache = {};
function snapStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(480, 480, false); renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#d9d6cf', 0.6));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6); sun.position.set(2.5, 5, 3.5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: 0.12 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30); camera.position.set(1.25, 1.35, 3.5); camera.lookAt(0, 0.55, 0);
  return { renderer, scene, camera, pieces: {} };
}
export function snapshot(id, f) {
  const key = id + ':' + f;
  if (snapCache[key]) return Promise.resolve(snapCache[key]);
  return new Promise((res) => {
    const run = () => {
      snapR ||= snapStage();
      const S = snapR;
      if (!S.pieces[id]) S.pieces[id] = buildPiece(id);
      const pc = S.pieces[id];
      applyFinish(id, pc.mats, f); setOpacity(pc.mats, 1); pc.root.rotation.y = -0.45;
      S.scene.add(pc.root); S.renderer.render(S.scene, S.camera); S.scene.remove(pc.root);
      res(snapCache[key] = S.renderer.domElement.toDataURL('image/png'));
    };
    if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 250 }); else setTimeout(run, 30);
  });
}
