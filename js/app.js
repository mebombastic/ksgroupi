import { supported, createHero, createViewer, setFinish3D, snapshot } from './scene3d.js';

const { pieces: P } = window.KS;
const N = P.length;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const byId = Object.fromEntries(P.map((p) => [p.id, p]));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
const has3D = supported();
document.documentElement.classList.add('js');
if (has3D) document.documentElement.classList.add('three');

/* ---------- shared state ---------- */
const fin = {}, size = {};
P.forEach((p) => { fin[p.id] = 0; size[p.id] = p.sizes.findIndex((s) => s[1] === 1); });
const store = {
  get() { try { return JSON.parse(localStorage.getItem('ks-quote')) || []; } catch (e) { return []; } },
  set(v) { try { localStorage.setItem('ks-quote', JSON.stringify(v)); } catch (e) { /* storage off */ } },
};
let quote = store.get().filter((q) => byId[q.id] && byId[q.id].finishes[q.f] && byId[q.id].sizes[q.s]);

// Pictures: real photos, or cut-out renders of the 3D model in any finish (the photo is used without 3D).
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const snaps = {};
function want(id, f) {
  const k = `${id}:${f}`;
  if (snaps[k] || !has3D) return;
  snaps[k] = 'pending';
  snapshot(id, f).then((url) => {
    snaps[k] = url;
    $$(`img.cut[data-pid="${id}"][data-f="${f}"]`).forEach((im) => { im.src = url; im.classList.remove('wait'); });
  });
}
const photo = (p) => `<img class="photo" src="${p.photo}" alt="${p.name}, ${p.type}" loading="lazy">`;
function art(p, f = fin[p.id], sync = true) {
  if (!has3D) return photo(p);
  want(p.id, f);
  const url = snaps[`${p.id}:${f}`], ok = url && url !== 'pending';
  return `<img class="cut${ok ? '' : ' wait'}" ${sync ? 'data-sync' : ''} data-pid="${p.id}" data-f="${f}" src="${ok ? url : BLANK}" alt="${p.name}, ${p.type}">`;
}
const swatches = (p) => `<div class="sw" role="group" aria-label="Finish">${p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${i === fin[p.id]}" aria-label="${x[0]}" title="${x[0]}"><span style="background:linear-gradient(135deg,${x[1]} 55%,${x[2]} 55%)"></span></button>`).join('')}</div>`;

function setFinish(id, f) {
  fin[id] = f;
  if (!has3D) return;
  setFinish3D(id, f); want(id, f);
  const url = snaps[`${id}:${f}`], ok = url && url !== 'pending';
  $$(`img.cut[data-sync][data-pid="${id}"]`).forEach((im) => { im.dataset.f = f; if (ok) { im.src = url; im.classList.remove('wait'); } });
}

const toastEl = $('#toast');
let toastT;
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

/* ---------- "View" cursor that follows the pointer ---------- */
const cursor = $('#cursor');
let cx = -100, cy = -100, tx = -100, ty = -100;
function cursorShow(label) {
  if (!fine) return;
  if (label) { cursor.querySelector('span').textContent = label; cursor.classList.add('on'); } else cursor.classList.remove('on');
}
if (fine) {
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function follow() {
    cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
    cursor.style.transform = `translate(${cx}px,${cy}px)`;
    requestAnimationFrame(follow);
  })();
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor]');
    if (t) cursorShow(t.dataset.cursor); else if (!e.target.closest('#stage')) cursorShow('');
  });
}

/* ---------- hero line-up ---------- */
const stage = $('#stage');
let cur = 0, hero3d = null, focused = false;
const items = [];
if (has3D) {
  const host = document.createElement('div'); host.className = 'gl'; stage.appendChild(host);
  try {
    hero3d = createHero(host, {
      onHover: (i, isCur) => { if (!focused) cursorShow(i < 0 ? '' : isCur ? 'View' : 'Select'); else cursorShow(i < 0 ? '' : 'Drag'); },
      onPick: (i, how) => { touch(); if (how === 'open') setFocus(true); else go(i); },
      onFocus: (f) => { focused = f; $('.hero').classList.toggle('focused', f); renderPick(); },
    });
  } catch (err) { console.warn('3D unavailable', err); hero3d = null; host.remove(); document.documentElement.classList.remove('three'); }
}
if (!hero3d) {
  P.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'item'; b.tabIndex = -1; b.dataset.i = i; b.dataset.cursor = 'View';
    b.setAttribute('aria-label', `${p.name}, ${p.type}`); b.innerHTML = art(p);
    stage.appendChild(b); items.push(b);
  });
  stage.addEventListener('click', (e) => {
    const it = e.target.closest('.item'); if (!it || moved) return;
    touch(); const i = +it.dataset.i; if (i === cur) openStudio(P[i].id); else go(i);
  });
  let x0 = null, moved = false;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = false; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { moved = true; touch(); go(cur + (dx < 0 ? 1 : -1)); setTimeout(() => { moved = false; }, 0); }
  });
}
$('#dots').innerHTML = P.map((p, i) => `<button type="button" role="tab" data-i="${i}" aria-label="${p.name}"></button>`).join('');
$('#heroThumbs').innerHTML = P.map((p, i) => `<button type="button" data-i="${i}" aria-label="${p.name}, ${p.type}">${art(p)}</button>`).join('');

function layoutSvg() {
  const W = stage.clientWidth, H = stage.clientHeight;
  const s = Math.min(H * 0.9, W * (W < 600 ? 0.74 : 0.44));
  const sp = W < 600 ? W * 0.56 : Math.min(W * 0.24, s * 1.05);
  const POS = [0, 1, 1.8, 2.45, 3], SC = [1, 0.66, 0.52, 0.44, 0.4];
  items.forEach((el, i) => {
    let o = ((i - cur) % N + N) % N; if (o > N / 2) o -= N;
    const a = Math.min(Math.abs(o), 4);
    el.style.width = el.style.height = `${s}px`; el.style.marginLeft = `${-s / 2}px`;
    const jump = el._o !== undefined && Math.abs(o - el._o) > 2;
    el.style.transform = `translateX(${Math.sign(o) * POS[a] * sp}px) scale(${SC[a]})`;
    el.style.zIndex = 10 - a;
    el.className = `item ${['now', 'mid', 'far', 'far', 'off'][a]}${jump ? ' jump' : ''}`;
    el._o = o;
    if (jump) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('jump')));
  });
}

function renderPick() {
  const p = P[cur], pick = $('#heroPick');
  const spots = BUILD_NOTES[p.id] || [];
  pick.innerHTML = focused ? `
      <span class="type">In this piece</span>
      <h2>${p.name}</h2>
      <ul class="parts">${spots.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul>
      ${swatches(p)}
      <span class="sw-name">${p.finishes[fin[p.id]][0]}</span>
      <div class="acts"><button class="pill add" type="button" data-add><span>Add to quote</span></button><button class="pill ghost" type="button" data-view>Customise</button></div>`
    : `
      <span class="type">${p.type}</span>
      <h2>${p.name}</h2>
      <span class="price">Made to order &middot; price on request</span>
      ${swatches(p)}
      <span class="sw-name">${p.finishes[fin[p.id]][0]}</span>
      <div class="acts"><button class="pill add" type="button" data-add><span>Add to quote</span></button><button class="pill ghost" type="button" data-look>${hero3d ? 'Look closer' : 'View details'}</button></div>`;
  pick.classList.remove('swap'); void pick.offsetWidth; pick.classList.add('swap');
  $$('#dots button').forEach((b, i) => b.setAttribute('aria-selected', i === cur));
  $$('#heroThumbs button').forEach((b, i) => b.setAttribute('aria-current', i === cur));
  const h = $('#heroTitle');
  const want = focused ? p.name : 'Try the room.';
  if (h.textContent !== want) { h.classList.remove('blurin'); void h.offsetWidth; h.textContent = want; h.classList.add('blurin'); }
}
// Notes shown in "In this piece" (kept in sync with the 3D hotspots).
const BUILD_NOTES = {
  classic: [['Top', 'Lacquered, easy to wipe'], ['Column', 'Turned, solid profile'], ['Base', 'Four cast legs, steady on any floor']],
  solo: [['Top', 'Thin compact top'], ['Column', 'Steel, one straight line'], ['Base', 'Flat disc, no legs in the way']],
  cono: [['Top', 'Square, softened corners'], ['Base', 'Grooved, tapered cone']],
  arco: [['Seat', 'Padded, wipe-clean'], ['Back', 'Curved, wraps around you'], ['Armrests', 'Solid wood, brass joints'], ['Footrest', 'Steel bar on the tall version']],
  perla: [['Top', 'Solid wood, round'], ['Column', 'Turned wooden spheres'], ['Base', 'Solid dome']],
  aurum: [['Top', 'Brushed gold finish'], ['Column', 'Three slim black rods'], ['Base', 'Square black metal plate']],
  roca: [['Top', 'Soft-cornered stone top'], ['Base', 'Rounded, pill-shaped block']],
  plisse: [['Top', 'Solid oak, round'], ['Base', 'Pleated, flares at the floor']],
  tropik: [['Back', 'Printed fabric, open shape'], ['Seat', 'Upholstered, firm'], ['Legs', 'Beech with brass caps']],
  nordi: [['Back', 'Patterned fabric'], ['Seat', 'Blue-grey textile'], ['Frame', 'Solid wood, walnut colour']],
};

function go(i) {
  cur = (i + N) % N;
  if (hero3d) { if (focused) hero3d.setFocus(false); hero3d.select(cur); } else layoutSvg();
  renderPick();
}
function setFocus(f) { if (hero3d) hero3d.setFocus(f); else if (f) openStudio(P[cur].id); }

let hold = 0;
const touch = () => { hold = Date.now(); };
if (!reduce) setInterval(() => {
  if (document.hidden || focused || Date.now() - hold < 9000 || $('.hero').matches(':hover')) return;
  const r = stage.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  go(cur + 1);
}, 4500);

$('#prev').onclick = () => { touch(); go(cur - 1); };
$('#next').onclick = () => { touch(); go(cur + 1); };
$('#dots').onclick = (e) => { const b = e.target.closest('button'); if (b) { touch(); go(+b.dataset.i); } };
$('#heroThumbs').onclick = (e) => { const b = e.target.closest('button'); if (b) { touch(); go(+b.dataset.i); } };
$('#focusClose').onclick = () => setFocus(false);
stage.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') { touch(); go(cur - 1); e.preventDefault(); }
  if (e.key === 'ArrowRight') { touch(); go(cur + 1); e.preventDefault(); }
  if (e.key === 'Enter') setFocus(true);
});
$('#heroPick').onclick = (e) => {
  const p = P[cur];
  const sw = e.target.closest('[data-f]');
  if (sw) { touch(); setFinish(p.id, +sw.dataset.f); renderPick(); if (sid === p.id) renderStudio(true); }
  const add = e.target.closest('[data-add]'); if (add) addFx(add, p.id, fin[p.id], size[p.id], 1);
  if (e.target.closest('[data-look]')) { touch(); setFocus(true); }
  if (e.target.closest('[data-view]')) openStudio(p.id);
};

/* ---------- collection rail: pieces hang from a rail, swing on hover, fly forward on click ---------- */
const cats = ['All', ...new Set(P.map((p) => p.cat))];
let cat = 'All';
const rail = $('#rail');
$('#chips').innerHTML = cats.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${c}</button>`).join('');
rail.innerHTML = P.map((p, i) => `<button class="card" type="button" data-id="${p.id}" data-cat="${p.cat}" data-cursor="View" style="--sw:${i % 2 ? -1 : 1}"><i class="hook" aria-hidden="true"></i><div class="ph">${photo(p)}</div><b>${p.name}</b><span>${p.type}</span></button>`).join('');
$('#chips').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  cat = b.dataset.c;
  $$('#chips button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  $$('.card', rail).forEach((c, i) => {
    const hide = cat !== 'All' && c.dataset.cat !== cat;
    c.classList.toggle('hide', hide);
    if (!hide && !reduce) { c.classList.remove('drop'); void c.offsetWidth; c.style.animationDelay = `${i * 40}ms`; c.classList.add('drop'); }
  });
  rail.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' });
};
rail.onclick = (e) => {
  const c = e.target.closest('.card'); if (!c) return;
  if (reduce) { openStudio(c.dataset.id); return; }
  const r = c.querySelector('.ph').getBoundingClientRect();
  const fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = c.querySelector('.ph').innerHTML;
  Object.assign(fly.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(fly);
  rail.classList.add('dim'); c.classList.add('lifted');
  const s = Math.min(innerWidth * 0.6, innerHeight * 0.7) / r.width;
  const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
  fly.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: 650, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' })
    .finished.then(() => {
      openStudio(c.dataset.id, true);
      return fly.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 250, fill: 'forwards' }).finished;
    })
    .then(() => { fly.remove(); rail.classList.remove('dim'); c.classList.remove('lifted'); });
};
$('#railPrev').onclick = () => rail.scrollBy({ left: -rail.clientWidth * 0.8, behavior: 'smooth' });
$('#railNext').onclick = () => rail.scrollBy({ left: rail.clientWidth * 0.8, behavior: 'smooth' });

/* ---------- piece studio: 3D turntable that spins on every finish change ---------- */
let sid = P[0].id, sQty = 1, viewer = null;
if (has3D) {
  try { const host = document.createElement('div'); host.className = 'gl'; $('#sBig').appendChild(host); viewer = createViewer(host); } catch (err) { console.warn(err); viewer = null; }
}
function renderStudio(anim) {
  const p = byId[sid], f = fin[p.id], z = size[p.id];
  const big = $('#sBig');
  $('#sPhoto').innerHTML = photo(p);
  if (viewer) viewer.show(p.id, f, p.sizes[z][1]);
  else big.classList.add('photo-on');
  if (anim && !viewer) { big.classList.remove('swap'); void big.offsetWidth; big.classList.add('swap'); }
  const on = big.classList.contains('photo-on');
  $('#sWays').innerHTML = `<button type="button" data-photo aria-pressed="${on}" aria-label="Photo" title="Photo">${photo(p)}<span>Photo</span></button>`
    + (viewer ? p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${!on && i === f}" aria-label="${x[0]} in 3D" title="${x[0]}">${art(p, i, false)}<span>${x[0]}</span></button>`).join('') : '');
  $('#sInfo').innerHTML = `
    <span class="type">${p.type} &middot; ${p.cat}</span>
    <h2 class="blurin">${p.name}</h2>
    <p class="desc">${p.desc}</p>
    <div class="opt"><h3>Finish: ${p.finishes[f][0]}</h3>${swatches(p)}</div>
    ${p.sizes.length > 1 ? `<div class="opt"><h3>Size</h3><div class="sizes" role="group" aria-label="Size">${p.sizes.map((s, i) => `<button type="button" data-s="${i}" aria-pressed="${i === z}">${s[0]}</button>`).join('')}</div></div>` : ''}
    <div class="buy">
      <div class="qty" aria-label="Quantity"><button type="button" data-q="-1" aria-label="Fewer">&minus;</button><output>${sQty}</output><button type="button" data-q="1" aria-label="More">+</button></div>
      <button class="pill add" type="button" data-add><span>Add to quote</span></button>
    </div>
    <dl class="specs">
      <div><dt>Size</dt><dd>${p.sizes[z][0]}${p.sizes.length > 1 ? ` · also ${p.sizes.filter((x, i) => i !== z).map((x) => x[0]).join(", ")}` : ""} · custom sizes on request</dd></div>
      <div><dt>Materials</dt><dd>${p.mat}</dd></div>
      <div><dt>Made in</dt><dd>Prizren, Kosovo &middot; made to order</dd></div>
      <div><dt>Price</dt><dd>On request. Trade and project pricing available.</dd></div>
    </dl>`;
}
function openStudio(id, instant) {
  if (sid !== id) sQty = 1;
  if (viewer) $('#sBig').classList.remove('photo-on');
  sid = id; renderStudio();
  $('#studio').scrollIntoView({ behavior: reduce || instant ? 'auto' : 'smooth' });
}
const studioClick = (e) => {
  const p = byId[sid];
  if (e.target.closest('[data-photo]')) { $('#sBig').classList.add('photo-on'); renderStudio(); return; }
  if (viewer && e.target.closest('#sWays [data-f]')) $('#sBig').classList.remove('photo-on');
  const f = e.target.closest('[data-f]');
  if (f) { setFinish(p.id, +f.dataset.f); renderStudio(true); if (P[cur].id === p.id) renderPick(); return; }
  const s = e.target.closest('[data-s]');
  if (s) { size[p.id] = +s.dataset.s; if (viewer) viewer.setSize(p.sizes[size[p.id]][1]); renderStudio(true); return; }
  const q = e.target.closest('[data-q]');
  if (q) { sQty = Math.max(1, Math.min(99, sQty + +q.dataset.q)); $('#sInfo output').textContent = sQty; return; }
  const add = e.target.closest('[data-add]'); if (add) addFx(add, p.id, fin[p.id], size[p.id], sQty);
};
$('#sInfo').onclick = studioClick;
$('#sWays').onclick = studioClick;

/* ---------- 3D stream: pieces float along a diagonal into the distance ---------- */
const stream = $('#stream'), track = $('#track');
let sCur = 0;
track.innerHTML = P.map((p, i) => `<button class="st" type="button" data-i="${i}" data-cursor="View" aria-label="${p.name}, ${p.type}">
  <span class="ghost g2" aria-hidden="true">${art(p)}</span><span class="ghost g1" aria-hidden="true">${art(p)}</span><span class="main">${art(p)}</span></button>`).join('');
const sts = $$('.st', track);
function layoutStream() {
  const W = stream.clientWidth, H = track.clientHeight, narrow = W < 700;
  sts.forEach((el, i) => {
    let k = ((i - sCur) % N + N) % N; if (k > N - 2) k -= N; // one piece exits toward the viewer
    const x = narrow ? k * W * 0.2 : k * W * 0.13, y = -k * H * (narrow ? 0.12 : 0.15), z = -k * 280;
    const o = k < 0 ? 0 : k > 5 ? 0 : 1 - k * 0.12;
    const rz = [-6, 4, -8, 6, -4, 8, -5, 3, -7][i % 9];
    const tr = `translate3d(${x}px,${y}px,${z}px) rotateY(${-18 + k * 3}deg) rotateZ(${k === 0 ? 0 : rz}deg) scale(${k < 0 ? 1.4 : 1})`;
    const jump = el._k !== undefined && Math.abs(k - el._k) > 2;
    el.classList.toggle('jump', jump);
    el.querySelectorAll('span').forEach((s) => { s.style.transform = tr; s.style.opacity = s.classList.contains('main') ? o : ''; });
    el.style.zIndex = 20 - k; el.style.pointerEvents = o > 0.1 ? '' : 'none';
    el.classList.toggle('front', k === 0);
    el._k = k;
    if (jump) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('jump')));
  });
  const p = P[sCur], t = $('#stName');
  t.classList.remove('blurin'); void t.offsetWidth; t.classList.add('blurin');
  t.textContent = p.name; $('#stType').textContent = p.type;
  $('#stCount').textContent = `${sCur + 1} / ${N}`;
  stream.classList.remove('moving'); void stream.offsetWidth; stream.classList.add('moving');
}
function streamGo(i) { sCur = (i + N) % N; layoutStream(); }
let sHold = 0;
track.onclick = (e) => { const b = e.target.closest('.st'); if (!b) return; sHold = Date.now(); const i = +b.dataset.i; if (i === sCur) openStudio(P[i].id); else streamGo(i); };
$('#stPrev').onclick = () => { sHold = Date.now(); streamGo(sCur - 1); };
$('#stNext').onclick = () => { sHold = Date.now(); streamGo(sCur + 1); };
$('#stView').onclick = () => openStudio(P[sCur].id);
let sx0 = null;
track.addEventListener('pointerdown', (e) => { sx0 = e.clientX; });
track.addEventListener('pointerup', (e) => { if (sx0 === null) return; const dx = e.clientX - sx0; sx0 = null; if (Math.abs(dx) > 40) { sHold = Date.now(); streamGo(sCur + (dx < 0 ? 1 : -1)); } });
if (!reduce) setInterval(() => {
  if (document.hidden || Date.now() - sHold < 8000 || stream.matches(':hover')) return;
  const r = stream.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
  streamGo(sCur + 1);
}, 3200);

/* ---------- projects ---------- */
const PROJ = [
  ['Lartesia', 'Interior fit-out', ['nordi', 'perla'], '#efe9df'],
  ['Suharek', 'Interior fit-out', ['classic', 'arco'], '#e3e9de'],
  ['Pharmacy', 'Commercial interior', ['roca', 'cono'], '#e4ebee'],
  ['Biblioteka', 'Library interior', ['plisse', 'nordi'], '#efe5da'],
  ['ALT', 'Interior fit-out', ['aurum', 'arco'], '#ecebe6'],
  ['Hotel', 'Hospitality', ['tropik', 'solo'], '#e8e2ea'],
  ['Adler Roll', 'Interior fit-out', ['solo', 'tropik'], '#e1e7e1'],
];
$('#proj').innerHTML = PROJ.map(([n, k, ids, c]) => `<article class="tile reveal" style="--c:${c}"><div class="pair">${ids.map((id) => art(byId[id])).join('')}</div><div><b>${n}</b><span>${k}</span></div></article>`).join('');

/* ---------- quote drawer ---------- */
const drawer = $('#drawer'), scrim = $('#scrim');
const line = (q) => { const p = byId[q.id]; return `${p.name} ${p.type.toLowerCase()}, ${p.finishes[q.f][0]}${p.sizes.length > 1 ? `, ${p.sizes[q.s][0]}` : ''} × ${q.n}`; };
function renderQuote() {
  $('#qCount').textContent = quote.reduce((a, q) => a + q.n, 0);
  $('#qList').innerHTML = quote.length ? quote.map((q, i) => {
    const p = byId[q.id];
    return `<div class="q-row"><div class="ph">${art(p, q.f, false)}</div><div><b>${p.name}</b><span>${p.finishes[q.f][0]}${p.sizes.length > 1 ? ` · ${p.sizes[q.s][0]}` : ''}</span></div>
      <div class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="Fewer ${p.name}">&minus;</button><output>${q.n}</output><button type="button" data-i="${i}" data-d="1" aria-label="More ${p.name}">+</button></div>
      <button class="q-del" type="button" data-del="${i}">Remove</button></div>`;
  }).join('') : '<p class="d-empty">Nothing here yet. Add pieces from the collection and we will price them for you.</p>';
}
function addQuote(id, f, s, n) {
  const hit = quote.find((q) => q.id === id && q.f === f && q.s === s);
  if (hit) hit.n = Math.min(99, hit.n + n); else quote.push({ id, f, s, n });
  store.set(quote); renderQuote();
  const c = $('#qCount'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
}
// Button shows a spinner, turns into "Added", and the piece flies to the Quote button.
function addFx(btn, id, f, s, n) {
  if (btn.classList.contains('busy')) return;
  const label = btn.querySelector('span');
  btn.classList.add('busy');
  setTimeout(() => {
    addQuote(id, f, s, n);
    btn.classList.remove('busy'); btn.classList.add('done'); label.textContent = 'Added';
    toast(`${byId[id].name} added to your quote`);
    if (!reduce) {
      const a = btn.getBoundingClientRect(), b = $('#quoteOpen').getBoundingClientRect();
      const fly = document.createElement('div'); fly.className = 'fly small'; fly.innerHTML = art(byId[id], f, false);
      Object.assign(fly.style, { left: `${a.left + a.width / 2 - 50}px`, top: `${a.top - 60}px`, width: '100px', height: '100px' });
      document.body.appendChild(fly);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top - 10);
      fly.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 120}px) scale(.8)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${dx}px,${dy}px) scale(.15)`, opacity: 0.2 },
      ], { duration: 800, easing: 'cubic-bezier(.5,0,.3,1)' }).finished.then(() => fly.remove());
    }
    setTimeout(() => { btn.classList.remove('done'); label.textContent = 'Add to quote'; }, 1600);
  }, reduce ? 0 : 650);
}
let lastFocus = null;
function openDrawer() { lastFocus = document.activeElement; scrim.hidden = false; drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); $('#quoteClose').focus(); }
function closeDrawer() { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); scrim.hidden = true; if (lastFocus) lastFocus.focus(); }
$('#quoteOpen').onclick = openDrawer;
$('#quoteClose').onclick = closeDrawer;
scrim.onclick = closeDrawer;
$('#qList').onclick = (e) => {
  const d = e.target.closest('[data-d]'), del = e.target.closest('[data-del]');
  if (d) { const q = quote[+d.dataset.i]; q.n = Math.max(1, Math.min(99, q.n + +d.dataset.d)); }
  if (del) quote.splice(+del.dataset.del, 1);
  if (d || del) { store.set(quote); renderQuote(); }
};
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (drawer.classList.contains('open')) closeDrawer(); else if (focused) setFocus(false);
});

function sendMail(form, msgEl, subject, body) {
  const bad = [...form.querySelectorAll('[required]')].find((x) => !x.value.trim());
  if (bad) { msgEl.textContent = 'Please add your name and a way to reach you.'; bad.focus(); return; }
  location.href = `mailto:info@ksgroupi.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  msgEl.innerHTML = 'Your email app should open with this ready to send. If it doesn\'t, email info@ksgroupi.com or call +383 49 502 020. <button type="button">Copy text</button>';
  msgEl.querySelector('button').onclick = () => navigator.clipboard.writeText(body).then(() => toast('Copied'), () => toast('Copy not available here'));
}
$('#contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  sendMail(e.target, $('#contactMsg'), 'Website enquiry', `Name: ${$('#cName').value}\nContact: ${$('#cPhone').value}\n\n${$('#cMsg').value}`);
});
$('#quoteForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!quote.length) { $('#quoteMsg').textContent = 'Add at least one piece first.'; return; }
  sendMail(e.target, $('#quoteMsg'), 'Quote request',
    `Hello KS Group,\n\nI'd like a price for:\n${quote.map((q) => `- ${line(q)}`).join('\n')}\n\nName: ${$('#qName').value}\nContact: ${$('#qContact').value}\nNotes: ${$('#qNote').value}`);
});

/* ---------- reveal on scroll ---------- */
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; rio.observe(el); });

/* ---------- boot ---------- */
const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
$('#year').textContent = new Date().getFullYear();
const ro = new ResizeObserver(() => { if (!hero3d) layoutSvg(); layoutStream(); });
ro.observe(stage); ro.observe(stream);
go(0);
renderStudio(true);
renderQuote();
