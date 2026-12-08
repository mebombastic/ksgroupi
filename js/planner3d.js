/* KS Group — room planner 3D: a room you size and paint, furniture at real scale you place, turn and restyle. */
import * as THREE from './vendor/three.module.min.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { buildPiece, applyFinish } from './scene3d.js';

const { pieces } = window.KS;
const byId = Object.fromEntries(pieces.map((p) => [p.id, p]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WALL_H = 2.7, WALL_T = 0.12, SNAP = 0.05;

/* ---------- floors (1 texture tile = 2 m) ---------- */
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function floorTex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  draw(c.getContext('2d'), 1024);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const planks = (base, vary, dark) => floorTex((g, s) => {
  const rows = 10, h = s / rows; // 20 cm planks
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * s * 0.6;
    while (x < s) {
      const w = s * (0.35 + rnd() * 0.45), l = base[2] + (rnd() - 0.5) * vary;
      g.fillStyle = `hsl(${base[0] + (rnd() - 0.5) * 4},${base[1]}%,${l}%)`; g.fillRect(x, r * h, w, h);
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = `rgba(${dark},${0.04 + rnd() * 0.07})`; g.lineWidth = 0.6 + rnd() * 1.4;
        const y = r * h + rnd() * h; g.beginPath(); g.moveTo(x, y);
        for (let q = 0; q <= w; q += 30) g.lineTo(x + q, y + Math.sin(q / 50 + k) * 2.2);
        g.stroke();
      }
      g.fillStyle = `rgba(${dark},.35)`; g.fillRect(x, r * h, 2, h);
      x += w;
    }
    g.fillStyle = `rgba(${dark},.3)`; g.fillRect(0, r * h, s, 2);
  }
});
const FLOORS = {
  oak: { name: 'Light oak', swatch: '#d8b98e', tex: () => planks([31, 44, 56], 10, '90,60,30') },
  walnut: { name: 'Walnut', swatch: '#6f4a33', tex: () => planks([24, 34, 32], 7, '30,15,5') },
  tile: { name: 'Stone tile', swatch: '#dcd8d0', tex: () => floorTex((g, s) => {
    const n = 3, w = s / n; // 66 cm tiles
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = `hsl(40,${8 + rnd() * 4}%,${83 + rnd() * 4}%)`; g.fillRect(x * w, y * w, w, w);
      for (let k = 0; k < 220; k++) { g.fillStyle = `rgba(120,105,80,${0.04 + rnd() * 0.06})`; g.fillRect(x * w + rnd() * w, y * w + rnd() * w, 2 + rnd() * 6, 1 + rnd() * 2); }
    }
    g.fillStyle = 'rgba(150,140,125,.8)';
    for (let k = 0; k <= n; k++) { g.fillRect(k * w - 2, 0, 4, s); g.fillRect(0, k * w - 2, s, 4); }
  }) },
  concrete: { name: 'Polished concrete', swatch: '#a9a7a2', tex: () => floorTex((g, s) => {
    g.fillStyle = '#b4b2ad'; g.fillRect(0, 0, s, s);
    for (let k = 0; k < 9000; k++) { const v = (rnd() * 60) | 0; g.fillStyle = `rgba(${90 + v},${88 + v},${84 + v},${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 5, 1 + rnd() * 5); }
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(80,78,74,${0.03 + rnd() * 0.04})`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 20 + rnd() * 120, 0, 7); g.fill(); }
  }) },
  terrazzo: { name: 'Terrazzo', swatch: '#ece6dc', tex: () => floorTex((g, s) => {
    g.fillStyle = '#efeae2'; g.fillRect(0, 0, s, s);
    const cols = ['#c9b9a3', '#8d8a84', '#d9a383', '#b8c1bd', '#3e3b38', '#e2d6c4'];
    for (let k = 0; k < 2600; k++) {
      g.fillStyle = cols[(rnd() * cols.length) | 0]; g.beginPath();
      const x = rnd() * s, y = rnd() * s, r = 1.5 + rnd() ** 3 * 12, sides = 4 + ((rnd() * 3) | 0);
      for (let q = 0; q < sides; q++) { const a = (q / sides) * 6.28 + rnd(); g.lineTo(x + Math.cos(a) * r * (0.6 + rnd() * 0.5), y + Math.sin(a) * r * (0.6 + rnd() * 0.5)); }
      g.fill();
    }
  }) },
};
const WALLS = { white: ['Warm white', '#f3f1ec'], greige: ['Greige', '#ddd5c8'], sage: ['Sage', '#b9c2ad'], clay: ['Clay', '#d4a88c'], blue: ['Dusty blue', '#aebccb'], ink: ['Charcoal', '#4b4a48'] };
export const ROOM_OPTIONS = { floors: Object.fromEntries(Object.entries(FLOORS).map(([k, v]) => [k, [v.name, v.swatch]])), walls: WALLS };

export function createPlanner(host, { onSelect, onChange, onHover }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor('#f4f3f0', 1);
  host.appendChild(renderer.domElement);
  const el = renderer.domElement; el.tabIndex = 0; el.style.touchAction = 'none';
  el.setAttribute('aria-label', 'Room planner. Drag pieces to move them, drag the empty floor to look around.');

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#cfc9bf', 0.55));
  const sun = new THREE.DirectionalLight('#fff6ea', 1.5);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 120);

  /* ---------- the room ---------- */
  const room = { w: 6, d: 5, floor: 'oak', wall: 'white' };
  const floorMat = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.06 }));
  outside.rotation.x = -Math.PI / 2; outside.position.y = -0.002; outside.receiveShadow = true; scene.add(outside);
  const wallMat = () => new THREE.MeshStandardMaterial({ roughness: 0.92, transparent: true });
  // walls: back (-z), front (+z), left (-x), right (+x); each with an outward normal
  const walls = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]].map(([nx, , nz]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wallMat());
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.6, transparent: true }));
    m.castShadow = false; m.receiveShadow = true; skirt.receiveShadow = true;
    m.userData = { n: new THREE.Vector3(nx, 0, nz), o: 1, skirt }; scene.add(m, skirt);
    return m;
  });
  const texCache = {};
  function applyRoom() {
    floor.scale.set(room.w, room.d, 1);
    const t = (texCache[room.floor] ||= FLOORS[room.floor].tex());
    t.repeat.set(room.w / 2, room.d / 2); floorMat.map = t; floorMat.needsUpdate = true;
    floorMat.roughness = room.floor === 'concrete' || room.floor === 'tile' ? 0.38 : 0.6;
    walls.forEach((m) => {
      const n = m.userData.n, along = n.x ? room.d + WALL_T * 2 : room.w + WALL_T * 2;
      const px = n.x * (room.w / 2 + WALL_T / 2), pz = n.z * (room.d / 2 + WALL_T / 2);
      m.scale.set(n.x ? WALL_T : along, WALL_H, n.x ? along : WALL_T); m.position.set(px, WALL_H / 2, pz);
      m.material.color.set(WALLS[room.wall][1]);
      const sk = m.userData.skirt;
      sk.scale.set(n.x ? 0.02 : along - WALL_T * 2, 0.08, n.x ? along - WALL_T * 2 : 0.02);
      sk.position.set(n.x * (room.w / 2 - 0.01), 0.04, n.z * (room.d / 2 - 0.01));
    });
    const R = Math.max(room.w, room.d);
    sun.position.set(room.w * 0.35, 6, room.d * 0.55); sun.target.position.set(0, 0, 0);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.5, far: 20 }); sun.shadow.camera.updateProjectionMatrix();
    items.forEach((it) => clampItem(it));
    fitCamera(); dirty = true;
  }

  /* ---------- furniture ---------- */
  const items = new Map(); // uid -> { d:{uid,id,f,s,x,z,r}, obj, pc, rad, cur:{x,z,r,y}, drop }
  let uidN = 1;
  const proto = {}; // id -> { h, rad } measured once
  function measure(id) {
    if (proto[id]) return proto[id];
    const pc = buildPiece(id, 1); const b = new THREE.Box3().setFromObject(pc.root), sz = b.getSize(new THREE.Vector3());
    return (proto[id] = { k: byId[id].h / sz.y, hx: sz.x, hz: sz.z });
  }
  function scaleOf(d) { const p = byId[d.id]; return measure(d.id).k * (p.sizes[d.s] ? p.sizes[d.s][1] : 1); }
  function footprint(d) { const m = measure(d.id), k = scaleOf(d); return { hx: (m.hx * k) / 2, hz: (m.hz * k) / 2 }; }
  function clampItem(it) {
    const { hx, hz } = footprint(it.d), c = Math.abs(Math.cos(it.d.r)), s = Math.abs(Math.sin(it.d.r));
    const ex = hx * c + hz * s, ez = hx * s + hz * c;
    it.d.x = Math.max(-room.w / 2 + ex, Math.min(room.w / 2 - ex, it.d.x));
    it.d.z = Math.max(-room.d / 2 + ez, Math.min(room.d / 2 - ez, it.d.z));
    if (room.w / 2 - ex < -room.w / 2 + ex) it.d.x = 0;
    if (room.d / 2 - ez < -room.d / 2 + ez) it.d.z = 0;
  }
  function makeObj(it) {
    const pc = buildPiece(it.d.id, 1);
    pc.root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.userData.uid = it.d.uid; } });
    applyFinish(it.d.id, pc.mats, it.d.f);
    pc.root.scale.setScalar(scaleOf(it.d));
    it.pc = pc; it.obj = pc.root; scene.add(pc.root);
  }
  function add(d, opts = {}) {
    const uid = d.uid || `p${uidN++}`;
    const it = { d: { uid, id: d.id, f: d.f || 0, s: d.s ?? 0, x: d.x || 0, z: d.z || 0, r: d.r || 0 } };
    if (!byId[it.d.id]) return null;
    if (!byId[it.d.id].sizes[it.d.s]) it.d.s = 0;
    makeObj(it); clampItem(it);
    it.cur = { x: it.d.x, z: it.d.z, r: it.d.r, y: opts.drop && !reduce ? 1.6 : 0 };
    it.vy = 0;
    items.set(uid, it); place(it); dirty = true;
    return uid;
  }
  function remove(uid) {
    const it = items.get(uid); if (!it) return;
    scene.remove(it.obj); it.obj.traverse((m) => { if (m.isMesh) m.geometry.dispose(); });
    [it.pc.mats.a, it.pc.mats.b, it.pc.mats.c].forEach((m) => m && m.dispose());
    items.delete(uid); if (sel === uid) select(null); dirty = true;
  }
  function update(uid, patch) {
    const it = items.get(uid); if (!it) return;
    const rebuild = patch.s !== undefined && patch.s !== it.d.s;
    Object.assign(it.d, patch);
    if (patch.f !== undefined) applyFinish(it.d.id, it.pc.mats, it.d.f);
    if (rebuild) it.obj.scale.setScalar(scaleOf(it.d));
    clampItem(it); if (uid === sel) ringFit(); dirty = true;
  }
  function place(it) {
    it.obj.position.set(it.cur.x, it.cur.y, it.cur.z);
    it.obj.rotation.y = it.cur.r;
  }
  function clear() { [...items.keys()].forEach(remove); }

  /* ---------- selection ring ---------- */
  const ringMat = new THREE.MeshBasicMaterial({ color: '#2f7a2b', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004; ring.visible = false; ring.renderOrder = 2; scene.add(ring);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: '#74c26c', transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.003; fill.visible = false; scene.add(fill);
  // direction notch shows which way the piece faces
  const notch = new THREE.Mesh(new THREE.CircleGeometry(0.06, 3), ringMat);
  notch.rotation.x = -Math.PI / 2; notch.position.y = 0.005; notch.visible = false; scene.add(notch);
  let sel = null, ringR = 0.5;
  function ringFit() { const it = items.get(sel); if (!it) return; const { hx, hz } = footprint(it.d); ringR = Math.hypot(hx, hz) + 0.06; }
  function select(uid) {
    sel = uid && items.has(uid) ? uid : null;
    ring.visible = fill.visible = notch.visible = !!sel;
    if (sel) ringFit();
    onSelect && onSelect(sel); dirty = true;
  }

  /* ---------- camera ---------- */
  const view = { az: 0.55, pol: 0.95, rad: 9, ty: 0.35, top: false };
  const goal = { ...view };
  function fitCamera(keepAngle) {
    const R = Math.hypot(room.w, room.d) / 2;
    const a = camera.aspect || 1, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (goal.top) {
      // looking straight down, the room's longer side is fitted to the screen after rotation
      const c = Math.abs(Math.cos(goal.az)), s = Math.abs(Math.sin(goal.az));
      const sw = room.w * c + room.d * s + 1.2, sd = room.w * s + room.d * c + 1.2;
      goal.rad = Math.max(sd / 2 / t, sw / 2 / (t * a)) + WALL_H;
      goal.pol = 0.0001; goal.ty = 0;
    } else {
      goal.rad = (R * 0.82) / Math.min(t, t * a) + 0.6; goal.ty = 0.35;
      if (!keepAngle) goal.pol = 0.95;
    }
    goal.rad = Math.min(goal.rad, 60); radMax = goal.rad * 1.6; radMin = 1.2;
  }
  let radMax = 20, radMin = 1.2;
  function setView(top) { goal.top = top; if (top) goal.az = Math.round(goal.az / (Math.PI / 2)) * (Math.PI / 2); fitCamera(); dirty = true; }
  function updCamera() {
    const k = reduce ? 1 : 0.16;
    for (const key of ['az', 'pol', 'rad', 'ty']) view[key] += (goal[key] - view[key]) * k;
    const sp = Math.sin(view.pol);
    camera.position.set(Math.sin(view.az) * sp * view.rad, Math.cos(view.pol) * view.rad + view.ty, Math.cos(view.az) * sp * view.rad);
    camera.up.set(0, 1, 0);
    if (view.pol < 0.02) camera.up.set(-Math.sin(view.az), 0, -Math.cos(view.az));
    camera.lookAt(0, view.ty, 0);
    return Math.abs(goal.az - view.az) + Math.abs(goal.pol - view.pol) + Math.abs(goal.rad - view.rad) > 0.002;
  }
  // walls between the camera and the room fade away (a doll's-house view)
  const _c = new THREE.Vector3();
  function updWalls() {
    let moving = false;
    walls.forEach((m) => {
      const n = m.userData.n;
      _c.copy(camera.position).sub(m.position);
      const facing = n.dot(_c) > 0 && !goal.top;
      const o = facing ? 0.0 : 1, cur = m.userData.o + (o - m.userData.o) * (reduce ? 1 : 0.2);
      m.userData.o = cur; if (Math.abs(o - cur) > 0.01) moving = true;
      m.material.opacity = cur; m.visible = cur > 0.02; m.material.depthWrite = cur > 0.9;
      m.userData.skirt.visible = m.visible; m.userData.skirt.material.opacity = cur;
      m.scale.y = goal.top ? 0.02 : WALL_H; m.position.y = goal.top ? 0.01 : WALL_H / 2;
    });
    return moving;
  }

  /* ---------- picking and dragging ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3();
  function setNdc(x, y) { const r = el.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
  function pick(x, y) {
    setNdc(x, y);
    const objs = [...items.values()].map((it) => it.obj);
    const h = ray.intersectObjects(objs, true)[0];
    if (h) return h.object.userData.uid;
    // ring of the selected piece is grabbable too (easier on small chairs)
    if (sel && ray.ray.intersectPlane(plane, hitP)) { const it = items.get(sel); if (Math.hypot(hitP.x - it.d.x, hitP.z - it.d.z) < ringR) return sel; }
    return null;
  }
  function floorAt(x, y) {
    setNdc(x, y);
    if (!ray.ray.intersectPlane(plane, hitP)) return null;
    return { x: hitP.x, z: hitP.z, inside: Math.abs(hitP.x) < room.w / 2 && Math.abs(hitP.z) < room.d / 2 };
  }
  const pts = new Map(); let mode = null, grab = null, moved = false, p0 = null, pinch0 = 0, rad0 = 0, last = null;
  el.addEventListener('pointerdown', (e) => {
    el.focus({ preventScroll: true });
    pts.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId);
    if (pts.size === 2) {
      if (mode === 'move' && grab) { const it = items.get(grab.uid); if (it) { it.d.x = grab.x0; it.d.z = grab.z0; } }
      const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); rad0 = goal.rad; mode = 'pinch'; return;
    }
    p0 = last = [e.clientX, e.clientY]; moved = false;
    const uid = pick(e.clientX, e.clientY);
    if (uid) {
      if (uid !== sel) select(uid);
      const it = items.get(uid), f = floorAt(e.clientX, e.clientY);
      grab = { uid, dx: f ? it.d.x - f.x : 0, dz: f ? it.d.z - f.z : 0, x0: it.d.x, z0: it.d.z };
      mode = 'move'; el.style.cursor = 'grabbing';
    } else mode = 'orbit';
  });
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { const u = pick(e.clientX, e.clientY); el.style.cursor = u ? 'grab' : 'default'; onHover && onHover(u); } return; }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (mode === 'pinch' && pts.size === 2) { const [a, b] = [...pts.values()]; goal.rad = Math.min(radMax, Math.max(radMin, rad0 * pinch0 / Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])))); dirty = true; return; }
    if (Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 4) moved = true;
    if (mode === 'move' && moved) {
      const it = items.get(grab.uid), f = floorAt(e.clientX, e.clientY); if (!it || !f) return;
      const snap = e.shiftKey ? 0.001 : SNAP;
      it.d.x = Math.round((f.x + grab.dx) / snap) * snap; it.d.z = Math.round((f.z + grab.dz) / snap) * snap;
      clampItem(it); dirty = true;
    } else if (mode === 'orbit' && moved) {
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      goal.az -= dx * 0.008;
      if (!goal.top) goal.pol = Math.min(1.45, Math.max(0.12, goal.pol - dy * 0.006));
      else fitCamera();
      dirty = true;
    }
    last = [e.clientX, e.clientY];
  });
  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) { if (mode === 'pinch') { mode = 'orbit'; last = p0 = [...pts.values()][0]; moved = true; } return; }
    if (mode === 'move' && moved) onChange && onChange('move');
    if (mode === 'orbit' && !moved) select(null);
    mode = null; grab = null; el.style.cursor = '';
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => { e.preventDefault(); goal.rad = Math.min(radMax, Math.max(radMin, goal.rad * Math.exp(e.deltaY * 0.0012))); dirty = true; }, { passive: false });

  /* ---------- size and loop ---------- */
  let dirty = true, W = 1, H = 1;
  function resize() {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); fitCamera(true); dirty = true;
  }
  new ResizeObserver(resize).observe(host); resize();
  const _q = new THREE.Vector3();
  function loop() {
    requestAnimationFrame(loop);
    if (document.hidden) return;
    let moving = updCamera();
    if (updWalls()) moving = true;
    items.forEach((it) => {
      const k = reduce ? 1 : mode === 'move' && grab && grab.uid === it.d.uid ? 0.45 : 0.2;
      let dr = it.d.r - it.cur.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      it.cur.x += (it.d.x - it.cur.x) * k; it.cur.z += (it.d.z - it.cur.z) * k; it.cur.r += dr * k;
      if (it.cur.y > 0 || it.vy) { it.vy -= 0.012; it.cur.y += it.vy; if (it.cur.y <= 0) { it.cur.y = 0; it.vy = Math.abs(it.vy) > 0.03 ? -it.vy * 0.25 : 0; } moving = true; }
      if (Math.abs(it.d.x - it.cur.x) + Math.abs(it.d.z - it.cur.z) + Math.abs(dr) > 0.0005) moving = true;
      place(it);
    });
    const it = items.get(sel);
    if (it) {
      const pulse = reduce ? 1 : 1 + Math.sin(performance.now() / 260) * 0.015;
      ring.position.x = fill.position.x = it.cur.x; ring.position.z = fill.position.z = it.cur.z;
      ring.scale.setScalar(ringR * pulse); fill.scale.setScalar(ringR);
      _q.set(Math.sin(it.cur.r), 0, Math.cos(it.cur.r)).multiplyScalar(ringR + 0.1);
      notch.position.set(it.cur.x + _q.x, 0.005, it.cur.z + _q.z); notch.rotation.z = it.cur.r - Math.PI / 2;
      moving = true;
    }
    if (!moving && !dirty) return;
    dirty = false;
    renderer.render(scene, camera);
  }
  applyRoom(); loop();

  /* ---------- public ---------- */
  const api = {
    add(id, f, s, at) {
      let x = 0, z = 0;
      if (at) ({ x, z } = at);
      else { // first free spot spiralling out from the middle
        const { hx, hz } = footprint({ id, s, r: 0 }), need = Math.hypot(hx, hz);
        outer: for (let ring = 0; ring < 14; ring++) for (let k = 0; k < Math.max(1, ring * 6); k++) {
          const a = (k / Math.max(1, ring * 6)) * Math.PI * 2, cx = Math.cos(a) * ring * 0.45, cz = Math.sin(a) * ring * 0.45;
          if (Math.abs(cx) > room.w / 2 - hx || Math.abs(cz) > room.d / 2 - hz) continue;
          const ok = [...items.values()].every((o) => { const fo = footprint(o.d); return Math.hypot(o.d.x - cx, o.d.z - cz) > need + Math.hypot(fo.hx, fo.hz) * 0.85; });
          if (ok) { x = cx; z = cz; break outer; }
        }
      }
      const uid = add({ id, f, s, x, z, r: 0 }, { drop: true });
      select(uid); return uid;
    },
    remove, update, select, clear,
    get: (uid) => items.get(uid) && { ...items.get(uid).d },
    selected: () => sel,
    list: () => [...items.values()].map((it) => ({ ...it.d })),
    room: () => ({ ...room }),
    setRoom(patch) { Object.assign(room, patch); applyRoom(); },
    load(state) {
      clear(); Object.assign(room, state.room || {}); applyRoom();
      (state.items || []).forEach((d) => add(d, { drop: false }));
      select(null);
    },
    rotate(uid, by) { const it = items.get(uid); if (!it) return; it.d.r += by; clampItem(it); dirty = true; },
    nudge(uid, dx, dz) { const it = items.get(uid); if (!it) return; it.d.x += dx; it.d.z += dz; clampItem(it); dirty = true; },
    view: setView,
    isTop: () => goal.top,
    turnView(by) { goal.az += by; if (goal.top) fitCamera(); dirty = true; },
    zoom(f) { goal.rad = Math.min(radMax, Math.max(radMin, goal.rad * f)); dirty = true; },
    resetView() { goal.az = 0.55; fitCamera(); dirty = true; },
    floorAt,
    // a clean picture of the room, without the selection ring
    image() { const v = ring.visible; ring.visible = fill.visible = notch.visible = false; renderer.render(scene, camera); const url = el.toDataURL('image/png'); ring.visible = fill.visible = notch.visible = v; dirty = true; return url; },
    screen(uid) { const it = items.get(uid); if (!it) return null; const p = byId[it.d.id]; _q.set(it.cur.x, p.h * (p.sizes[it.d.s] ? p.sizes[it.d.s][1] : 1) + 0.12 + it.cur.y, it.cur.z).project(camera); return { x: (_q.x + 1) / 2 * W, y: (1 - _q.y) / 2 * H, on: _q.z < 1 }; },
    canvas: el,
  };
  return api;
}
