/* Piece page: 3D turntable, photo, finishes, sizes, quote, "try it in your room", more pieces. */
import { createViewer } from './scene3d.js';
import { P, $, $$, byId, has3D, fin, size, setSize, photo, art, swatches, setFinish, addFx, pieceUrl, plannerUrl, BUILD_NOTES } from './common.js';

const q = new URLSearchParams(location.search);
const sid = byId[q.get('id')] ? q.get('id') : P[0].id;
const p = byId[sid];
if (q.has('f') && p.finishes[+q.get('f')]) setFinish(sid, +q.get('f'));
document.title = `${p.name} · ${p.type} · KS Group Factory`;
$('#crumb').innerHTML = `<a href="collection.html">Collection</a><span>/</span><a href="collection.html?cat=${encodeURIComponent(p.cat)}">${p.cat}</a><span>/</span><b>${p.name}</b>`;

let sQty = 1, viewer = null;
if (has3D) {
  try { const host = document.createElement('div'); host.className = 'gl'; $('#sBig').appendChild(host); viewer = createViewer(host); } catch (err) { console.warn(err); viewer = null; }
}
function renderStudio(anim) {
  const f = fin[p.id], z = size[p.id];
  const big = $('#sBig');
  $('#sPhoto').innerHTML = photo(p, false);
  if (viewer) viewer.show(p.id, f, p.sizes[z][1]);
  else big.classList.add('photo-on');
  if (anim && !viewer) { big.classList.remove('swap'); void big.offsetWidth; big.classList.add('swap'); }
  const on = big.classList.contains('photo-on');
  $('#sWays').innerHTML = `<button type="button" data-photo aria-pressed="${on}" aria-label="Photo" title="Photo">${photo(p)}<span>Photo</span></button>`
    + (viewer ? p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${!on && i === f}" aria-label="${x[0]} in 3D" title="${x[0]}">${art(p, i, false)}<span>${x[0]}</span></button>`).join('') : '');
  $('#sInfo').innerHTML = `
    <span class="type">${p.type} &middot; ${p.cat}</span>
    <h1 class="blurin">${p.name}</h1>
    <p class="desc">${p.desc}</p>
    <div class="opt"><h3>Finish: ${p.finishes[f][0]}</h3>${swatches(p)}</div>
    ${p.sizes.length > 1 ? `<div class="opt"><h3>Size</h3><div class="sizes" role="group" aria-label="Size">${p.sizes.map((s, i) => `<button type="button" data-s="${i}" aria-pressed="${i === z}">${s[0]}</button>`).join('')}</div></div>` : ''}
    <div class="buy">
      <div class="qty" aria-label="Quantity"><button type="button" data-q="-1" aria-label="Fewer">&minus;</button><output>${sQty}</output><button type="button" data-q="1" aria-label="More">+</button></div>
      <button class="pill add" type="button" data-add><span>Add to quote</span></button>
    </div>
    <a class="try-room" href="${plannerUrl(p.id, f, z)}"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10 12 4l9 6v10H3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8 20v-6h8v6" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></span><span><b>Try it in your room</b><small>Place it in a 3D room with your own sizes, floor and walls</small></span><span aria-hidden="true">&#8594;</span></a>
    <dl class="specs">
      <div><dt>Size</dt><dd>${p.sizes[z][0]}${p.sizes.length > 1 ? ` · also ${p.sizes.filter((x, i) => i !== z).map((x) => x[0]).join(', ')}` : ''} · custom sizes on request</dd></div>
      <div><dt>Materials</dt><dd>${p.mat}</dd></div>
      <div><dt>Details</dt><dd>${(BUILD_NOTES[p.id] || []).map(([t, d]) => `${t}: ${d.toLowerCase()}`).join(' · ')}</dd></div>
      <div><dt>Made in</dt><dd>Prizren, Kosovo &middot; made to order</dd></div>
      <div><dt>Price</dt><dd>On request. Trade and project pricing available.</dd></div>
    </dl>`;
}
const studioClick = (e) => {
  if (e.target.closest('[data-photo]')) { $('#sBig').classList.add('photo-on'); renderStudio(); return; }
  if (viewer && e.target.closest('#sWays [data-f]')) $('#sBig').classList.remove('photo-on');
  const f = e.target.closest('[data-f]');
  if (f) { setFinish(p.id, +f.dataset.f); renderStudio(true); return; }
  const s = e.target.closest('[data-s]');
  if (s) { setSize(p.id, +s.dataset.s); if (viewer) viewer.setSize(p.sizes[size[p.id]][1]); renderStudio(true); return; }
  const qb = e.target.closest('[data-q]');
  if (qb) { sQty = Math.max(1, Math.min(99, sQty + +qb.dataset.q)); $('#sInfo output').textContent = sQty; return; }
  const add = e.target.closest('[data-add]'); if (add) addFx(add, p.id, fin[p.id], size[p.id], sQty);
};
$('#sInfo').onclick = studioClick;
$('#sWays').onclick = studioClick;
renderStudio(true);

/* ---------- more pieces: same category first ---------- */
const more = [...P.filter((x) => x.cat === p.cat && x !== p), ...P.filter((x) => x.cat !== p.cat)];
const rail = $('#rail');
rail.innerHTML = more.map((x, i) => `<a class="card" href="${pieceUrl(x.id)}" data-cursor="View" style="--sw:${i % 2 ? -1 : 1}"><i class="hook" aria-hidden="true"></i><div class="ph">${photo(x)}</div><b>${x.name}</b><span>${x.type}</span></a>`).join('');
$('#railPrev').onclick = () => rail.scrollBy({ left: -rail.clientWidth * 0.8, behavior: 'smooth' });
$('#railNext').onclick = () => rail.scrollBy({ left: rail.clientWidth * 0.8, behavior: 'smooth' });

// previous / next piece
const i = P.indexOf(p), prev = P[(i - 1 + P.length) % P.length], next = P[(i + 1) % P.length];
$('#pNav').innerHTML = `<a href="${pieceUrl(prev.id)}" rel="prev"><span>&#8592; Previous</span><b>${prev.name}</b></a><a href="${pieceUrl(next.id)}" rel="next"><span>Next &#8594;</span><b>${next.name}</b></a>`;
