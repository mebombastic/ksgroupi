/* KS Group — shared by every page: products, pictures, finishes, quote drawer, toast, cursor, nav, forms. */
import { supported, setFinish3D, snapshot } from './scene3d.js';

export const { pieces: P } = window.KS;
export const N = P.length;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const byId = Object.fromEntries(P.map((p) => [p.id, p]));
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
export const has3D = supported();
document.documentElement.classList.add('js');
if (has3D) document.documentElement.classList.add('three');

const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage off */ } };

/* ---------- chosen finish and size follow the visitor from page to page ---------- */
export const fin = {}, size = {};
const keptFin = load('ks-fin', {}), keptSize = load('ks-size', {});
P.forEach((p) => {
  fin[p.id] = p.finishes[keptFin[p.id]] ? keptFin[p.id] : 0;
  const d = p.sizes.findIndex((s) => s[1] === 1);
  size[p.id] = p.sizes[keptSize[p.id]] ? keptSize[p.id] : d;
});
export function setSize(id, s) { size[id] = s; save('ks-size', size); }

// Notes shown in "In this piece" (kept in sync with the 3D hotspots).
export const BUILD_NOTES = {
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

/* ---------- pictures: real photos, or cut-out renders of the 3D model in any finish ---------- */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const snaps = {};
export function want(id, f) {
  const k = `${id}:${f}`;
  if (snaps[k] || !has3D) return;
  snaps[k] = 'pending';
  snapshot(id, f).then((url) => {
    snaps[k] = url;
    $$(`img.cut[data-pid="${id}"][data-f="${f}"]`).forEach((im) => { im.src = url; im.classList.remove('wait'); });
  });
}
export const photo = (p, lazy = true) => `<img class="photo" src="${p.photo}" alt="${p.name}, ${p.type}"${lazy ? ' loading="lazy"' : ''}>`;
export function art(p, f = fin[p.id], sync = true) {
  if (!has3D) return photo(p);
  want(p.id, f);
  const url = snaps[`${p.id}:${f}`], ok = url && url !== 'pending';
  return `<img class="cut${ok ? '' : ' wait'}" ${sync ? 'data-sync' : ''} data-pid="${p.id}" data-f="${f}" src="${ok ? url : BLANK}" alt="${p.name}, ${p.type}">`;
}
export const swatches = (p, cur = fin[p.id]) => `<div class="sw" role="group" aria-label="Finish">${p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${i === cur}" aria-label="${x[0]}" title="${x[0]}"><span style="background:linear-gradient(135deg,${x[1]} 55%,${x[2]} 55%)"></span></button>`).join('')}</div>`;

export function setFinish(id, f) {
  fin[id] = f; save('ks-fin', fin);
  if (!has3D) return;
  setFinish3D(id, f); want(id, f);
  const url = snaps[`${id}:${f}`], ok = url && url !== 'pending';
  $$(`img.cut[data-sync][data-pid="${id}"]`).forEach((im) => { im.dataset.f = f; if (ok) { im.src = url; im.classList.remove('wait'); } });
}

/* ---------- moving between pages ---------- */
export const pieceUrl = (id) => `piece.html?id=${encodeURIComponent(id)}`;
export const plannerUrl = (id, f = fin[id], s = size[id]) => `planner.html?add=${encodeURIComponent(id)}&f=${f}&s=${s}`;
export function goTo(url) { location.href = url; }

/* ---------- toast ---------- */
const toastEl = $('#toast');
let toastT;
export function toast(msg, ms = 2400) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
}

/* ---------- "View" cursor that follows the pointer ---------- */
const cursor = $('#cursor');
let cx = -100, cy = -100, tx = -100, ty = -100, cursorLock = null;
export function cursorShow(label) {
  if (!fine || !cursor) return;
  if (label) { cursor.querySelector('span').textContent = label; cursor.classList.add('on'); } else cursor.classList.remove('on');
}
export function cursorOwner(sel) { cursorLock = sel; }
if (fine && cursor) {
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  (function follow() {
    cx += (tx - cx) * 0.2; cy += (ty - cy) * 0.2;
    cursor.style.transform = `translate(${cx}px,${cy}px)`;
    requestAnimationFrame(follow);
  })();
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest('[data-cursor]');
    if (t) cursorShow(t.dataset.cursor); else if (!cursorLock || !e.target.closest(cursorLock)) cursorShow('');
  });
}

/* ---------- quote drawer ---------- */
export let quote = load('ks-quote', []).filter((q) => byId[q.id] && byId[q.id].finishes[q.f] && byId[q.id].sizes[q.s]);
const drawer = $('#drawer'), scrim = $('#scrim');
const line = (q) => { const p = byId[q.id]; return `${p.name} ${p.type.toLowerCase()}, ${p.finishes[q.f][0]}${p.sizes.length > 1 ? `, ${p.sizes[q.s][0]}` : ''} × ${q.n}`; };
function renderQuote() {
  $('#qCount').textContent = quote.reduce((a, q) => a + q.n, 0);
  $('#qList').innerHTML = quote.length ? quote.map((q, i) => {
    const p = byId[q.id];
    return `<div class="q-row"><a class="ph" href="${pieceUrl(p.id)}">${art(p, q.f, false)}</a><div><b>${p.name}</b><span>${p.finishes[q.f][0]}${p.sizes.length > 1 ? ` · ${p.sizes[q.s][0]}` : ''}</span></div>
      <div class="qty"><button type="button" data-i="${i}" data-d="-1" aria-label="Fewer ${p.name}">&minus;</button><output>${q.n}</output><button type="button" data-i="${i}" data-d="1" aria-label="More ${p.name}">+</button></div>
      <button class="q-del" type="button" data-del="${i}">Remove</button></div>`;
  }).join('') : '<p class="d-empty">Nothing here yet. Add pieces from the <a href="collection.html">collection</a> or the <a href="planner.html">room planner</a> and we will price them for you.</p>';
}
export function addQuote(id, f, s, n, quiet) {
  const hit = quote.find((q) => q.id === id && q.f === f && q.s === s);
  if (hit) hit.n = Math.min(99, hit.n + n); else quote.push({ id, f, s, n });
  save('ks-quote', quote); renderQuote();
  if (quiet) return;
  const c = $('#qCount'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
}
// Button shows a spinner, turns into "Added", and the piece flies to the Quote button.
export function addFx(btn, id, f, s, n) {
  if (btn.classList.contains('busy')) return;
  const label = btn.querySelector('span'), was = label.textContent;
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
    setTimeout(() => { btn.classList.remove('done'); label.textContent = was; }, 1600);
  }, reduce ? 0 : 650);
}
let lastFocus = null;
export function openDrawer() { lastFocus = document.activeElement; scrim.hidden = false; drawer.classList.add('open'); drawer.setAttribute('aria-hidden', 'false'); $('#quoteClose').focus(); }
function closeDrawer() { drawer.classList.remove('open'); drawer.setAttribute('aria-hidden', 'true'); scrim.hidden = true; if (lastFocus) lastFocus.focus(); }
export const drawerOpen = () => drawer.classList.contains('open');
$('#quoteOpen').onclick = openDrawer;
$('#quoteClose').onclick = closeDrawer;
scrim.onclick = closeDrawer;
$('#qList').onclick = (e) => {
  const d = e.target.closest('[data-d]'), del = e.target.closest('[data-del]');
  if (d) { const q = quote[+d.dataset.i]; q.n = Math.max(1, Math.min(99, q.n + +d.dataset.d)); }
  if (del) quote.splice(+del.dataset.del, 1);
  if (d || del) { save('ks-quote', quote); renderQuote(); }
};
const escHandlers = [];
export const onEscape = (fn) => escHandlers.push(fn);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (drawerOpen()) { closeDrawer(); return; }
  if ($('.menu-open')) { toggleMenu(false); return; }
  escHandlers.forEach((fn) => fn(e));
});

export function sendMail(form, msgEl, subject, body) {
  const bad = [...form.querySelectorAll('[required]')].find((x) => !x.value.trim());
  if (bad) { msgEl.textContent = 'Please add your name and a way to reach you.'; bad.focus(); return; }
  location.href = `mailto:info@ksgroupi.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  msgEl.innerHTML = 'Your email app should open with this ready to send. If it doesn\'t, email info@ksgroupi.com or call +383 49 502 020. <button type="button">Copy text</button>';
  msgEl.querySelector('button').onclick = () => navigator.clipboard.writeText(body).then(() => toast('Copied'), () => toast('Copy not available here'));
}
$('#quoteForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!quote.length) { $('#quoteMsg').textContent = 'Add at least one piece first.'; return; }
  sendMail(e.target, $('#quoteMsg'), 'Quote request',
    `Hello KS Group,\n\nI'd like a price for:\n${quote.map((q) => `- ${line(q)}`).join('\n')}\n\nName: ${$('#qName').value}\nContact: ${$('#qContact').value}\nNotes: ${$('#qNote').value}`);
});
const contact = $('#contactForm');
if (contact) contact.addEventListener('submit', (e) => {
  e.preventDefault();
  sendMail(e.target, $('#contactMsg'), 'Website enquiry', `Name: ${$('#cName').value}\nContact: ${$('#cPhone').value}\n\n${$('#cMsg').value}`);
});

/* ---------- nav: active page, phone menu ---------- */
const nav = $('#nav');
const here = location.pathname.split('/').pop() || 'index.html';
$$('.links a, .menu a').forEach((a) => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });
function toggleMenu(open) {
  const m = $('#menu'), b = $('#menuBtn'); if (!m) return;
  open = open ?? !document.body.classList.contains('menu-open');
  document.body.classList.toggle('menu-open', open);
  b.setAttribute('aria-expanded', open); m.setAttribute('aria-hidden', !open);
}
const mb = $('#menuBtn'); if (mb) mb.onclick = () => toggleMenu();
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
const yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();

/* ---------- reveal on scroll ---------- */
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
export function reveal(root = document) { $$('.reveal:not(.in)', root).forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; rio.observe(el); }); }
reveal();

renderQuote();
