/* Room planner page: build a room, place KS pieces at real size, restyle them, share it, send it as a quote. */
import { createPlanner, ROOM_OPTIONS } from './planner3d.js';
import { P, $, $$, byId, has3D, fin, size, art, addQuote, openDrawer, toast, pieceUrl, onEscape, drawerOpen } from './common.js';

const PI = Math.PI;
const PRESETS = {
  dining: { name: 'Dining room', room: { w: 5, d: 4.5, floor: 'oak', wall: 'greige' }, items: [
    ['plisse', 0, 0, 0, 0, 1], ['tropik', 0, 0, -0.66, 0], ['tropik', 0, 0, 0.66, PI], ['tropik', 0, -0.66, 0, PI / 2], ['tropik', 0, 0.66, 0, -PI / 2],
    ['nordi', 0, -1.85, 1.55, 2.4], ['cono', 0, -1.95, 0.85, 0], ['nordi', 0, 1.85, 1.55, -2.4]] },
  cafe: { name: 'Café', room: { w: 7, d: 5, floor: 'tile', wall: 'white' }, items: [
    ['classic', 0, -2, -1.1, 0], ['arco', 0, -2, -1.75, 0, 0], ['arco', 0, -2, -0.45, PI, 0],
    ['classic', 0, 0, -1.1, 0], ['arco', 0, 0, -1.75, 0, 0], ['arco', 0, 0, -0.45, PI, 0],
    ['solo', 0, -2, 1.2, 0], ['tropik', 1, -2, 0.55, 0], ['tropik', 1, -2, 1.85, PI],
    ['solo', 0, 0, 1.2, 0], ['tropik', 1, 0, 0.55, 0], ['tropik', 1, 0, 1.85, PI],
    ['aurum', 0, 2.3, 0, 0], ['arco', 0, 2.3, -0.65, 0, 1], ['arco', 0, 2.3, 0.65, PI, 1], ['arco', 0, 1.65, 0, PI / 2, 1]] },
  lounge: { name: 'Lounge', room: { w: 5, d: 4, floor: 'walnut', wall: 'sage' }, items: [
    ['roca', 0, 0, 0.2, 0], ['nordi', 0, -1.05, 0.2, PI / 2], ['nordi', 0, 1.05, 0.2, -PI / 2], ['cono', 0, -1.05, -0.55, 0],
    ['perla', 1, 1.5, -1.2, 0, 0], ['tropik', 2, 1.5, -0.55, PI]] },
};
const fromPreset = (k) => ({ room: { ...PRESETS[k].room }, items: PRESETS[k].items.map(([id, f, x, z, r, s]) => ({ id, f, x, z, r, s: s ?? size[id] })) });

if (!has3D) {
  $('#plan').innerHTML = `<div class="pl-no3d"><h1>The room planner needs 3D graphics</h1><p>Your browser or device has WebGL turned off, so the planner can't run here. Try a recent Chrome, Safari, Edge or Firefox, or <a href="collection.html">browse the collection</a> instead.</p></div>`;
  throw new Error('no WebGL');
}

/* ---------- state: saved in this browser, or opened from a shared link ---------- */
const enc = (s) => btoa(unescape(encodeURIComponent(JSON.stringify(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = (t) => JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))));
const compact = (st) => ({ room: st.room, items: st.items.map((d) => [d.id, d.f, +d.x.toFixed(3), +d.z.toFixed(3), +d.r.toFixed(3), d.s]) });
const expand = (c) => ({ room: c.room, items: (c.items || []).map((a) => Array.isArray(a) ? { id: a[0], f: a[1], x: a[2], z: a[3], r: a[4], s: a[5] } : a).filter((d) => byId[d.id]) });
function loadSaved() { try { const v = JSON.parse(localStorage.getItem('ks-room')); return v && v.room ? expand(v) : null; } catch (e) { return null; } }
function save() { try { localStorage.setItem('ks-room', JSON.stringify(compact(state()))); } catch (e) { /* storage off */ } }

/* ---------- 3D ---------- */
const host = $('#plHost');
let pl;
try {
  pl = createPlanner(host, { onSelect: renderSel, onChange: () => commit(), onHover: () => {} });
} catch (err) {
  console.warn(err);
  $('#plan').innerHTML = '<div class="pl-no3d"><h1>The room planner could not start</h1><p>3D graphics failed to load on this device. <a href="collection.html">Browse the collection</a> instead.</p></div>';
  throw err;
}
const state = () => ({ room: pl.room(), items: pl.list() });

/* ---------- undo / redo ---------- */
let past = [], future = [], now = '';
function commit(quiet) {
  const s = JSON.stringify(compact(state()));
  if (s === now) { refresh(); return; }
  if (now) past.push(now); if (past.length > 60) past.shift();
  future = []; now = s; save(); refresh(quiet);
}
function restore(s) {
  const sel = pl.selected(); now = s; pl.load(expand(JSON.parse(s)));
  if (sel && pl.get(sel)) pl.select(sel);
  save(); refresh();
}
function undo() { if (!past.length) return; future.push(now); restore(past.pop()); toast('Undone'); }
function redo() { if (!future.length) return; past.push(now); restore(future.pop()); toast('Redone'); }

/* ---------- catalogue ---------- */
const cats = ['All', ...new Set(P.map((p) => p.cat))];
let cat = 'All';
$('#plChips').innerHTML = cats.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${c}</button>`).join('');
$('#plCat').innerHTML = P.map((p) => `<button class="pl-tile" type="button" data-id="${p.id}" data-cat="${p.cat}" title="Add ${p.name}">
  <span class="ph">${art(p)}</span><b>${p.name}</b><small>${p.type}</small><i class="plus" aria-hidden="true">+</i></button>`).join('');
$('#plChips').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c;
  $$('#plChips button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $$('.pl-tile').forEach((t) => { t.hidden = cat !== 'All' && t.dataset.cat !== cat; });
};
function addPiece(id, at) {
  const uid = pl.add(id, fin[id], size[id], at);
  commit(); toast(`${byId[id].name} added. Drag it where you want it`);
  if (matchMedia('(max-width:860px)').matches) $('#plHost').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  return uid;
}
// click a tile to add it; with a mouse you can also drag it straight onto the floor
let dragT = null;
$('#plCat').addEventListener('pointerdown', (e) => {
  const t = e.target.closest('.pl-tile'); if (!t || e.button) return;
  dragT = { t, x: e.clientX, y: e.clientY, ghost: null, touch: e.pointerType === 'touch' };
});
addEventListener('pointermove', (e) => {
  if (!dragT || dragT.touch) return;
  if (!dragT.ghost && Math.hypot(e.clientX - dragT.x, e.clientY - dragT.y) > 8) {
    const g = document.createElement('div'); g.className = 'pl-ghost'; g.innerHTML = dragT.t.querySelector('.ph').innerHTML;
    document.body.appendChild(g); dragT.ghost = g; document.body.classList.add('pl-dragging');
  }
  if (dragT.ghost) {
    dragT.ghost.style.transform = `translate(${e.clientX - 60}px,${e.clientY - 60}px)`;
    const f = overCanvas(e) && pl.floorAt(e.clientX, e.clientY);
    dragT.ghost.classList.toggle('ok', !!(f && f.inside));
  }
});
const overCanvas = (e) => { const r = host.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; };
addEventListener('pointerup', (e) => {
  if (!dragT) return;
  const { t, ghost } = dragT; dragT = null;
  if (!ghost) { if (e.target.closest('.pl-tile') === t) addPiece(t.dataset.id); return; }
  ghost.remove(); document.body.classList.remove('pl-dragging');
  const f = overCanvas(e) && pl.floorAt(e.clientX, e.clientY);
  if (f && f.inside) addPiece(t.dataset.id, f);
});
$('#plCat').addEventListener('click', (e) => { if (e.detail === 0) { const t = e.target.closest('.pl-tile'); if (t) addPiece(t.dataset.id); } });

/* ---------- room settings ---------- */
const sw = (k, [name, c], on) => `<button type="button" data-k="${k}" aria-pressed="${on}" title="${name}" aria-label="${name}"><span style="background:${c}"></span></button>`;
function renderRoom() {
  const r = pl.room();
  $('#rW').value = r.w; $('#rD').value = r.d;
  $('#rWo').textContent = `${r.w.toFixed(1)} m`; $('#rDo').textContent = `${r.d.toFixed(1)} m`;
  $('#rFloor').innerHTML = Object.entries(ROOM_OPTIONS.floors).map(([k, v]) => sw(k, v, k === r.floor)).join('');
  $('#rWall').innerHTML = Object.entries(ROOM_OPTIONS.walls).map(([k, v]) => sw(k, v, k === r.wall)).join('');
  $('#rFloorName').textContent = ROOM_OPTIONS.floors[r.floor][0]; $('#rWallName').textContent = ROOM_OPTIONS.walls[r.wall][0];
  $('#plDims').innerHTML = `<b>${r.w.toFixed(1)} &times; ${r.d.toFixed(1)} m</b><span>${(r.w * r.d).toFixed(1)} m&sup2;</span>`;
}
['rW', 'rD'].forEach((id) => {
  $(`#${id}`).addEventListener('input', (e) => { pl.setRoom({ [id === 'rW' ? 'w' : 'd']: +e.target.value }); renderRoom(); });
  $(`#${id}`).addEventListener('change', () => commit(true));
});
$('#rFloor').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { pl.setRoom({ floor: b.dataset.k }); renderRoom(); commit(true); } };
$('#rWall').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { pl.setRoom({ wall: b.dataset.k }); renderRoom(); commit(true); } };
$('#plPresets').innerHTML = Object.entries(PRESETS).map(([k, v]) => `<button type="button" class="pl-preset" data-p="${k}"><b>${v.name}</b><small>${v.room.w} &times; ${v.room.d} m &middot; ${v.items.length} pieces</small></button>`).join('')
  + '<button type="button" class="pl-preset" data-p="empty"><b>Empty room</b><small>Start from scratch</small></button>';
function usePreset(k) {
  pl.load(k === 'empty' ? { room: pl.room(), items: [] } : fromPreset(k));
  commit(); renderRoom(); toast(k === 'empty' ? 'Room cleared' : `${PRESETS[k].name} loaded`);
}
$('#plPresets').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; if (pl.list().length > 2 && !confirm('Replace the pieces in your room? You can undo this.')) return; usePreset(b.dataset.p); };

/* ---------- tabs (sidebar) ---------- */
$('#plTabs').onclick = (e) => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  $$('#plTabs [data-tab]').forEach((x) => x.setAttribute('aria-selected', x === b));
  $$('.pl-pane').forEach((p) => { p.hidden = p.id !== b.dataset.tab; });
};

/* ---------- what's in the room ---------- */
function groups() {
  const g = {};
  pl.list().forEach((d) => { const k = `${d.id}|${d.f}|${d.s}`; (g[k] ||= { ...d, n: 0, uids: [] }).n++; g[k].uids.push(d.uid); });
  return Object.values(g);
}
function refresh() {
  const gs = groups(), total = pl.list().length;
  $('#plTotal').textContent = total;
  $('#plList').innerHTML = gs.length ? gs.map((g) => {
    const p = byId[g.id];
    return `<div class="pl-row"><button type="button" class="ph" data-sel="${g.uids[0]}" aria-label="Select ${p.name}">${art(p, g.f, false)}</button>
      <div><b>${g.n} &times; ${p.name}</b><span>${p.finishes[g.f][0]}${p.sizes.length > 1 ? ` &middot; ${p.sizes[g.s][0]}` : ''}</span></div></div>`;
  }).join('') : '<p class="pl-empty-txt">No pieces yet. Add some from the Pieces tab.</p>';
  $('#plQuote').disabled = !total;
  $('#plQuote span').textContent = total ? `Add ${total} piece${total > 1 ? 's' : ''} to quote` : 'Add pieces to quote';
  $('#plEmpty').hidden = !!total;
  $('#undo').disabled = !past.length; $('#redo').disabled = !future.length;
  renderSel(pl.selected());
}
$('#plList').onclick = (e) => { const b = e.target.closest('[data-sel]'); if (b) pl.select(b.dataset.sel); };
$('#plQuote').onclick = (e) => {
  const gs = groups(); if (!gs.length) return;
  gs.forEach((g) => addQuote(g.id, g.f, g.s, g.n, true)); addQuote(gs[0].id, gs[0].f, gs[0].s, 0);
  const b = e.currentTarget; b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1400);
  toast(`${pl.list().length} pieces added to your quote`); setTimeout(openDrawer, 500);
};

/* ---------- the selected piece ---------- */
const bar = $('#plSel'), tag = $('#plTag');
function renderSel(uid) {
  const d = uid && pl.get(uid);
  bar.classList.toggle('on', !!d); tag.classList.toggle('on', !!d);
  if (!d) { bar.setAttribute('aria-hidden', 'true'); return; }
  bar.setAttribute('aria-hidden', 'false');
  const p = byId[d.id];
  tag.textContent = p.name;
  bar.innerHTML = `
    <div class="ps-name"><b>${p.name}</b><span>${p.finishes[d.f][0]}</span></div>
    <div class="sw" role="group" aria-label="Finish">${p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${i === d.f}" aria-label="${x[0]}" title="${x[0]}"><span style="background:linear-gradient(135deg,${x[1]} 55%,${x[2]} 55%)"></span></button>`).join('')}</div>
    ${p.sizes.length > 1 ? `<div class="ps-sizes" role="group" aria-label="Size">${p.sizes.map((s, i) => `<button type="button" data-s="${i}" aria-pressed="${i === d.s}">${s[0]}</button>`).join('')}</div>` : ''}
    <div class="ps-acts">
      <button type="button" data-rot="-1" aria-label="Turn left" title="Turn left (Shift+R)"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
      <button type="button" data-rot="1" aria-label="Turn right" title="Turn right (R)"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v4.5h-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button>
      <button type="button" data-dup aria-label="Duplicate" title="Duplicate (Ctrl+D)"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 4H6a2 2 0 0 0-2 2v10" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button>
      <button type="button" data-del aria-label="Remove" title="Remove (Delete)"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>
      <a href="${pieceUrl(p.id)}" aria-label="About ${p.name}" title="About this piece">i</a>
    </div>`;
}
bar.onclick = (e) => {
  const uid = pl.selected(); if (!uid) return;
  const d = pl.get(uid);
  const f = e.target.closest('[data-f]'); if (f) { pl.update(uid, { f: +f.dataset.f }); commit(); return; }
  const s = e.target.closest('[data-s]'); if (s) { pl.update(uid, { s: +s.dataset.s }); commit(); return; }
  const r = e.target.closest('[data-rot]'); if (r) { pl.rotate(uid, (+r.dataset.rot * PI) / 4); commit(); return; }
  if (e.target.closest('[data-dup]')) { duplicate(uid, d); return; }
  if (e.target.closest('[data-del]')) { pl.remove(uid); commit(); toast(`${byId[d.id].name} removed`); }
};
function duplicate(uid, d = pl.get(uid)) {
  const n = pl.add(d.id, d.f, d.s, { x: d.x + 0.6, z: d.z + 0.3 }); pl.update(n, { r: d.r }); commit();
}
// name tag that floats above the selected piece
(function follow() {
  requestAnimationFrame(follow);
  const uid = pl.selected(); if (!uid) return;
  const s = pl.screen(uid); if (!s) return;
  tag.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`;
  tag.style.opacity = s.on ? 1 : 0;
})();

/* ---------- view controls ---------- */
$('#plViewCtl').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.v) { pl.view(b.dataset.v === 'top'); $$('#plViewCtl [data-v]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
  if (b.dataset.turn) pl.turnView((+b.dataset.turn * PI) / 4);
  if (b.dataset.z) pl.zoom(b.dataset.z === '1' ? 0.8 : 1.25);
  if (b.id === 'undo') undo();
  if (b.id === 'redo') redo();
};
$('#plEmpty').onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) usePreset(b.dataset.p); };

/* ---------- share, picture, clear ---------- */
$('#plShare').onclick = async () => {
  const url = `${location.origin}${location.pathname}#r=${enc(compact(state()))}`;
  try {
    if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ title: 'My room · KS Group', url }); return; }
    await navigator.clipboard.writeText(url); toast('Link copied. Anyone with it sees this room');
  } catch (err) { prompt('Copy this link to share your room:', url); }
};
$('#plPic').onclick = () => {
  const a = document.createElement('a'); a.href = pl.image(); a.download = 'my-room-ks-group.png'; a.click();
  toast('Picture saved');
};
$('#plClear').onclick = () => { if (!pl.list().length) return; if (!confirm('Remove every piece from the room? You can undo this.')) return; pl.load({ room: pl.room(), items: [] }); commit(); toast('Room cleared'); };

/* ---------- keyboard ---------- */
addEventListener('keydown', (e) => {
  if (drawerOpen() || e.target.closest('input,textarea,select')) return;
  const mod = e.ctrlKey || e.metaKey, uid = pl.selected();
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (!uid) return;
  const step = e.shiftKey ? 0.01 : 0.05;
  const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
  if (mv && (e.target === pl.canvas || e.target === document.body)) { e.preventDefault(); pl.nudge(uid, mv[0], mv[1]); clearTimeout(nudgeT); nudgeT = setTimeout(() => commit(true), 400); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const d = pl.get(uid); pl.remove(uid); commit(); toast(`${byId[d.id].name} removed`); }
  if (e.key.toLowerCase() === 'r' && !mod) { pl.rotate(uid, (e.shiftKey ? -1 : 1) * PI / 4); commit(true); }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(uid); }
});
let nudgeT;
onEscape(() => pl.select(null));

/* ---------- start: shared link, else this browser's room, else an example ---------- */
let start = null, note = '';
const m = location.hash.match(/#r=([\w-]+)/);
if (m) { try { start = expand(dec(m[1])); note = 'Opened a shared room. Changes save in this browser only'; } catch (e) { note = 'That room link looks broken, so here is your own room'; } history.replaceState(null, '', location.pathname + location.search); }
if (!start) start = loadSaved();
if (!start) { start = fromPreset('dining'); note = 'This is an example room. Change it, or clear it and start your own'; }
pl.load(start);
renderRoom();
commit(true);
past = [];
const q = new URLSearchParams(location.search);
if (byId[q.get('add')]) {
  const id = q.get('add'), f = +q.get('f'), s = +q.get('s');
  const uid = pl.add(id, byId[id].finishes[f] ? f : fin[id], byId[id].sizes[s] ? s : size[id]);
  commit(); note = `${byId[id].name} added to your room. Drag it into place`;
  history.replaceState(null, '', location.pathname);
  pl.select(uid);
}
refresh();
if (note) setTimeout(() => toast(note, 4500), 600);
