/* Collection page: every piece in a grid with category filters. */
import { P, $, $$, reduce, fin, size, photo, art, addFx, pieceUrl, plannerUrl, goTo, reveal } from './common.js';

const cats = ['All', ...new Set(P.map((p) => p.cat))];
const grid = $('#grid');
let cat = new URLSearchParams(location.search).get('cat');
if (!cats.includes(cat)) cat = 'All';

$('#chips').innerHTML = cats.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${c}<small>${c === 'All' ? P.length : P.filter((p) => p.cat === c).length}</small></button>`).join('');
grid.innerHTML = P.map((p, i) => `
  <article class="g-card reveal" data-cat="${p.cat}" style="--i:${i}">
    <a class="g-ph" href="${pieceUrl(p.id)}" data-cursor="View" aria-label="${p.name}, ${p.type}">
      ${photo(p)}<span class="g-cut" aria-hidden="true">${art(p)}</span>
    </a>
    <div class="g-txt">
      <div><b>${p.name}</b><span>${p.type}</span></div>
      <span class="g-dots" aria-label="${p.finishes.length} finishes">${p.finishes.map((x) => `<i style="background:linear-gradient(135deg,${x[1]} 55%,${x[2]} 55%)"></i>`).join('')}</span>
    </div>
    <div class="g-acts">
      <button class="pill small add" type="button" data-add="${p.id}"><span>Add to quote</span></button>
      <a class="text-link" href="${plannerUrl(p.id)}">Try in room</a>
    </div>
  </article>`).join('');
reveal(grid);

function filter(anim) {
  $$('#chips button').forEach((x) => x.setAttribute('aria-pressed', x.dataset.c === cat));
  let k = 0;
  $$('.g-card', grid).forEach((c) => {
    const hide = cat !== 'All' && c.dataset.cat !== cat;
    c.hidden = hide;
    if (!hide && anim && !reduce) { c.classList.remove('drop'); void c.offsetWidth; c.style.animationDelay = `${k++ * 50}ms`; c.classList.add('drop'); }
  });
  $('#gCount').textContent = `${$$('.g-card:not([hidden])', grid).length} pieces`;
  const u = new URL(location.href); if (cat === 'All') u.searchParams.delete('cat'); else u.searchParams.set('cat', cat);
  history.replaceState(null, '', u);
}
$('#chips').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.c; filter(true); };
filter(false);

grid.onclick = (e) => {
  const add = e.target.closest('[data-add]');
  if (add) { const id = add.dataset.add; addFx(add, id, fin[id], size[id], 1); return; }
  const a = e.target.closest('.g-ph');
  if (!a || reduce || e.metaKey || e.ctrlKey || e.shiftKey) return;
  // the picture lifts off the grid and grows to the middle, then the piece page opens
  e.preventDefault();
  const r = a.getBoundingClientRect();
  const fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = a.querySelector('img.photo').outerHTML;
  Object.assign(fly.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(fly);
  grid.classList.add('dim'); a.closest('.g-card').classList.add('lifted');
  const s = Math.min(innerWidth * 0.5, innerHeight * 0.7) / r.width;
  const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
  fly.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: 520, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' })
    .finished.then(() => goTo(a.href));
};
// coming back with the browser's back button: undo the fly-out
addEventListener('pageshow', () => { $$('.fly').forEach((f) => f.remove()); grid.classList.remove('dim'); $$('.lifted').forEach((c) => c.classList.remove('lifted')); });
