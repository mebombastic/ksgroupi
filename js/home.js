/* Home: hero line-up, floating 3D stream, projects. */
import { createHero } from './scene3d.js';
import { P, N, $, $$, byId, reduce, has3D, fin, size, art, swatches, setFinish, addFx, cursorShow, cursorOwner, onEscape, BUILD_NOTES, pieceUrl, plannerUrl, goTo, reveal } from './common.js';

/* ---------- hero line-up ---------- */
const stage = $('#stage');
let cur = 0, hero3d = null, focused = false;
const items = [];
cursorOwner('#stage');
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
  let x0 = null, moved = false;
  stage.addEventListener('click', (e) => {
    const it = e.target.closest('.item'); if (!it || moved) return;
    touch(); const i = +it.dataset.i; if (i === cur) goTo(pieceUrl(P[i].id)); else go(i);
  });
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
      <div class="acts"><button class="pill add" type="button" data-add><span>Add to quote</span></button><a class="pill ghost" href="${pieceUrl(p.id)}">Customise</a></div>
      <a class="text-link try" href="${plannerUrl(p.id)}">Try it in your room &#8594;</a>`
    : `
      <span class="type">${p.type}</span>
      <h2>${p.name}</h2>
      <span class="price">Made to order &middot; price on request</span>
      ${swatches(p)}
      <span class="sw-name">${p.finishes[fin[p.id]][0]}</span>
      <div class="acts"><button class="pill add" type="button" data-add><span>Add to quote</span></button>${hero3d ? '<button class="pill ghost" type="button" data-look>Look closer</button>' : `<a class="pill ghost" href="${pieceUrl(p.id)}">View details</a>`}</div>
      <a class="text-link try" href="${plannerUrl(p.id)}">Try it in your room &#8594;</a>`;
  pick.classList.remove('swap'); void pick.offsetWidth; pick.classList.add('swap');
  $$('#dots button').forEach((b, i) => b.setAttribute('aria-selected', i === cur));
  $$('#heroThumbs button').forEach((b, i) => b.setAttribute('aria-current', i === cur));
  const h = $('#heroTitle');
  const t = focused ? p.name : 'Try the room.';
  if (h.textContent !== t) { h.classList.remove('blurin'); void h.offsetWidth; h.textContent = t; h.classList.add('blurin'); }
}

function go(i) {
  cur = (i + N) % N;
  if (hero3d) { if (focused) hero3d.setFocus(false); hero3d.select(cur); } else layoutSvg();
  renderPick();
}
function setFocus(f) { if (hero3d) hero3d.setFocus(f); else if (f) goTo(pieceUrl(P[cur].id)); }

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
  if (sw) { touch(); setFinish(p.id, +sw.dataset.f); renderPick(); }
  const add = e.target.closest('[data-add]'); if (add) addFx(add, p.id, fin[p.id], size[p.id], 1);
  if (e.target.closest('[data-look]')) { touch(); setFocus(true); }
};
onEscape(() => { if (focused) setFocus(false); });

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
  $('#stView').href = pieceUrl(p.id);
  $('#stCount').textContent = `${sCur + 1} / ${N}`;
  stream.classList.remove('moving'); void stream.offsetWidth; stream.classList.add('moving');
}
function streamGo(i) { sCur = (i + N) % N; layoutStream(); }
let sHold = 0;
track.onclick = (e) => { const b = e.target.closest('.st'); if (!b) return; sHold = Date.now(); const i = +b.dataset.i; if (i === sCur) goTo(pieceUrl(P[i].id)); else streamGo(i); };
$('#stPrev').onclick = () => { sHold = Date.now(); streamGo(sCur - 1); };
$('#stNext').onclick = () => { sHold = Date.now(); streamGo(sCur + 1); };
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
reveal();

const ro = new ResizeObserver(() => { if (!hero3d) layoutSvg(); layoutStream(); });
ro.observe(stage); ro.observe(stream);
go(0);
