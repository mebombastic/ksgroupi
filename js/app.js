{
  const { pieces: P, defs } = window.KS;
  const N = P.length;
  const $ = (s, r = document) => r.querySelector(s);
  const byId = Object.fromEntries(P.map((p) => [p.id, p]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.body.insertAdjacentHTML('afterbegin', defs);

  /* ---------- shared state ---------- */
  const fin = {}; // chosen finish index per piece
  const size = {}; // chosen size index per piece
  P.forEach((p) => { fin[p.id] = 0; size[p.id] = p.sizes.findIndex((s) => s[1] === 1); });
  const store = {
    get() { try { return JSON.parse(localStorage.getItem('ks-quote')) || []; } catch (e) { return []; } },
    set(v) { try { localStorage.setItem('ks-quote', JSON.stringify(v)); } catch (e) { /* storage off */ } },
  };
  let quote = store.get().filter((q) => byId[q.id] && byId[q.id].finishes[q.f] && byId[q.id].sizes[q.s]);

  const vars = (p, f) => { const x = p.finishes[f]; return `--a:${x[1]};--b:${x[2]}`; };
  // Draws a piece. Uses a real photo when `img` is set in pieces.js.
  const art = (p, f = fin[p.id], sync = true) => p.img
    ? `<img src="${p.img}" alt="${p.name} ${p.type}" loading="lazy">`
    : `<svg viewBox="0 0 400 400" ${sync ? `data-pid="${p.id}"` : ''} style="${vars(p, f)}" role="img" aria-label="${p.name} ${p.type}">${p.draw()}</svg>`;

  // Changing a finish recolours every synced drawing of that piece on the page.
  function setFinish(id, f) {
    fin[id] = f;
    document.querySelectorAll(`svg[data-pid="${id}"]`).forEach((s) => s.setAttribute('style', vars(byId[id], f)));
  }

  const toastEl = $('#toast');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* ---------- hero line-up ---------- */
  const stage = $('#stage');
  let cur = 0;
  const items = P.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item';
    b.tabIndex = -1;
    b.dataset.i = i;
    b.setAttribute('aria-label', `${p.name}, ${p.type}`);
    b.innerHTML = art(p);
    stage.appendChild(b);
    return b;
  });
  $('#dots').innerHTML = P.map((p, i) => `<button type="button" role="tab" data-i="${i}" aria-label="${p.name}"></button>`).join('');
  $('#heroThumbs').innerHTML = P.map((p, i) => `<button type="button" data-i="${i}" aria-label="${p.name}, ${p.type}">${art(p)}</button>`).join('');

  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight;
    const s = Math.min(H * 0.9, W * (W < 600 ? 0.74 : 0.44));
    const sp = W < 600 ? W * 0.56 : Math.min(W * 0.24, s * 1.05);
    const POS = [0, 1, 1.8, 2.45, 3], SC = [1, 0.66, 0.52, 0.44, 0.4];
    items.forEach((el, i) => {
      let o = ((i - cur) % N + N) % N;
      if (o > N / 2) o -= N;
      const a = Math.min(Math.abs(o), 4);
      el.style.width = el.style.height = `${s}px`;
      el.style.marginLeft = `${-s / 2}px`;
      const jump = el._o !== undefined && Math.abs(o - el._o) > 2;
      if (jump) el.classList.add('jump');
      el.style.transform = `translateX(${Math.sign(o) * POS[a] * sp}px) scale(${SC[a]})`;
      el.style.zIndex = 10 - a;
      el.className = `item ${['now', 'mid', 'far', 'far', 'off'][a]}${jump ? ' jump' : ''}`;
      el._o = o;
      if (jump) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('jump')));
    });
  }

  function renderPick() {
    const p = P[cur];
    const pick = $('#heroPick');
    pick.innerHTML = `
      <span class="type">${p.type}</span>
      <h2>${p.name}</h2>
      <span class="price">Made to order &middot; price on request</span>
      <div class="sw" role="group" aria-label="Finish">${p.finishes.map((f, i) => `<button type="button" data-f="${i}" aria-pressed="${i === fin[p.id]}" aria-label="${f[0]}" title="${f[0]}"><span style="background:linear-gradient(135deg,${f[1]} 55%,${f[2]} 55%)"></span></button>`).join('')}</div>
      <span class="sw-name">${p.finishes[fin[p.id]][0]}</span>
      <div class="acts"><button class="pill" type="button" data-add>Add to quote</button><button class="pill ghost" type="button" data-view>View details</button></div>`;
    pick.classList.remove('swap'); void pick.offsetWidth; pick.classList.add('swap');
    document.querySelectorAll('#dots button').forEach((b, i) => b.setAttribute('aria-selected', i === cur));
    document.querySelectorAll('#heroThumbs button').forEach((b, i) => b.setAttribute('aria-current', i === cur));
  }

  function go(i) { cur = (i + N) % N; layout(); renderPick(); }

  // Autoplay, paused while the visitor is using the line-up.
  let hold = 0;
  const touch = () => { hold = Date.now(); };
  if (!reduce) setInterval(() => {
    if (document.hidden || Date.now() - hold < 9000 || $('.hero').matches(':hover') || $('.hero').contains(document.activeElement) && document.activeElement !== document.body) return;
    const r = stage.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    go(cur + 1);
  }, 4200);

  $('#prev').onclick = () => { touch(); go(cur - 1); };
  $('#next').onclick = () => { touch(); go(cur + 1); };
  $('#dots').onclick = (e) => { const b = e.target.closest('button'); if (b) { touch(); go(+b.dataset.i); } };
  $('#heroThumbs').onclick = (e) => { const b = e.target.closest('button'); if (b) { touch(); go(+b.dataset.i); } };
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { touch(); go(cur - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { touch(); go(cur + 1); e.preventDefault(); }
    if (e.key === 'Enter') openStudio(P[cur].id);
  });
  let x0 = null, moved = false;
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; moved = false; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { moved = true; touch(); go(cur + (dx < 0 ? 1 : -1)); }
  });
  stage.addEventListener('click', (e) => {
    if (moved) { moved = false; return; }
    const it = e.target.closest('.item');
    if (!it) return;
    touch();
    const i = +it.dataset.i;
    if (i === cur) openStudio(P[i].id); else go(i);
  });
  $('#heroPick').onclick = (e) => {
    const p = P[cur];
    const sw = e.target.closest('[data-f]');
    if (sw) { touch(); setFinish(p.id, +sw.dataset.f); renderPick(); if (sid === p.id) renderStudio(); }
    if (e.target.closest('[data-add]')) addQuote(p.id, fin[p.id], size[p.id], 1);
    if (e.target.closest('[data-view]')) openStudio(p.id);
  };

  /* ---------- collection rail ---------- */
  const cats = ['All', ...new Set(P.map((p) => p.cat))];
  let cat = 'All';
  const rail = $('#rail');
  $('#chips').innerHTML = cats.map((c) => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${c}</button>`).join('');
  rail.innerHTML = P.map((p) => `<button class="card" type="button" data-id="${p.id}" data-cat="${p.cat}"><div class="ph">${art(p)}</div><b>${p.name}</b><span>${p.type}</span></button>`).join('');
  $('#chips').onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    cat = b.dataset.c;
    document.querySelectorAll('#chips button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    rail.querySelectorAll('.card').forEach((c) => c.classList.toggle('hide', cat !== 'All' && c.dataset.cat !== cat));
    rail.scrollTo({ left: 0, behavior: reduce ? 'auto' : 'smooth' });
  };
  rail.onclick = (e) => { const c = e.target.closest('.card'); if (c) openStudio(c.dataset.id); };
  $('#railPrev').onclick = () => rail.scrollBy({ left: -rail.clientWidth * 0.8, behavior: 'smooth' });
  $('#railNext').onclick = () => rail.scrollBy({ left: rail.clientWidth * 0.8, behavior: 'smooth' });
  rail.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') rail.scrollBy({ left: 260, behavior: 'smooth' });
    if (e.key === 'ArrowLeft') rail.scrollBy({ left: -260, behavior: 'smooth' });
  });

  /* ---------- piece studio ---------- */
  let sid = P[0].id, sQty = 1;
  function renderStudio(anim) {
    const p = byId[sid], f = fin[p.id], z = size[p.id];
    const big = $('#sBig');
    big.innerHTML = art(p, f, false);
    const g = big.firstElementChild;
    g.style.transform = `scale(${p.sizes[z][1]})`;
    g.style.transformOrigin = '50% 93%';
    if (anim) { big.classList.remove('swap'); void big.offsetWidth; big.classList.add('swap'); }
    $('#sWays').innerHTML = p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${i === f}" aria-label="${x[0]}" title="${x[0]}">${art(p, i, false)}</button>`).join('');
    $('#sInfo').innerHTML = `
      <span class="type">${p.type} &middot; ${p.cat}</span>
      <h2>${p.name}</h2>
      <p class="desc">${p.desc}</p>
      <div class="opt"><h3>Finish: ${p.finishes[f][0]}</h3>
        <div class="sw" role="group" aria-label="Finish">${p.finishes.map((x, i) => `<button type="button" data-f="${i}" aria-pressed="${i === f}" aria-label="${x[0]}" title="${x[0]}"><span style="background:linear-gradient(135deg,${x[1]} 55%,${x[2]} 55%)"></span></button>`).join('')}</div></div>
      ${p.sizes.length > 1 ? `<div class="opt"><h3>Size</h3><div class="sizes" role="group" aria-label="Size">${p.sizes.map((s, i) => `<button type="button" data-s="${i}" aria-pressed="${i === z}">${s[0]}</button>`).join('')}</div></div>` : ''}
      <div class="buy">
        <div class="qty" aria-label="Quantity"><button type="button" data-q="-1" aria-label="Fewer">&minus;</button><output>${sQty}</output><button type="button" data-q="1" aria-label="More">+</button></div>
        <button class="pill" type="button" data-add>Add to quote</button>
      </div>
      <dl class="specs">
        <div><dt>Size</dt><dd>${p.dims}</dd></div>
        <div><dt>Materials</dt><dd>${p.mat}</dd></div>
        <div><dt>Made in</dt><dd>Prizren, Kosovo &middot; made to order</dd></div>
        <div><dt>Price</dt><dd>On request. Trade and project pricing available.</dd></div>
      </dl>`;
  }
  function openStudio(id) {
    if (sid !== id) sQty = 1;
    sid = id;
    renderStudio(true);
    $('#studio').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }
  const studioClick = (e) => {
    const p = byId[sid];
    const f = e.target.closest('[data-f]');
    if (f) { setFinish(p.id, +f.dataset.f); renderStudio(true); if (P[cur].id === p.id) renderPick(); return; }
    const s = e.target.closest('[data-s]');
    if (s) { size[p.id] = +s.dataset.s; renderStudio(); return; }
    const q = e.target.closest('[data-q]');
    if (q) { sQty = Math.max(1, Math.min(99, sQty + +q.dataset.q)); $('#sInfo output').textContent = sQty; return; }
    if (e.target.closest('[data-add]')) addQuote(p.id, fin[p.id], size[p.id], sQty);
  };
  $('#sInfo').onclick = studioClick;
  $('#sWays').onclick = studioClick;

  /* ---------- floating pieces ---------- */
  const cloud = $('#cloud');
  const SPOTS = { orbit: [18, 26, .9, 18, -8], rondo: [44, 16, .62, 10, 12], cloud: [70, 22, 1, 26, 6], arc: [91, 30, .72, 14, -9],
    nova: [36, 56, .8, 22, -12], mesa: [12, 74, .82, 16, 7], lumi: [64, 66, 1.08, 30, -4], pillar: [89, 74, .72, 12, 10], slab: [40, 88, .86, 20, 5] };
  cloud.innerHTML = P.map((p, i) => {
    const [x, y, k, d, r] = SPOTS[p.id] || [50, 50, .8, 15, 0];
    return `<button class="fl" type="button" data-id="${p.id}" data-k="${k}" aria-label="${p.name}, ${p.type}" style="left:${x}%;top:${y}%;--d:${d};--r:${r}deg"><span class="bob" style="--t:${2.6 + (i % 4) * 0.5}s;--dl:${-i * 0.7}s">${art(p)}</span></button>`;
  }).join('') + '<div class="fl-card" id="flCard" aria-live="polite"></div>';
  const fls = [...cloud.querySelectorAll('.fl')];
  let focused = null;
  function sizeCloud() {
    const W = cloud.clientWidth, H = cloud.clientHeight, base = Math.min(W, H) * (W < 600 ? 0.4 : 0.34);
    fls.forEach((el) => el.style.setProperty('--w', `${base * +el.dataset.k}px`));
    if (focused) focusFl(focused);
  }
  function focusFl(el) {
    focused = el;
    const W = cloud.clientWidth, H = cloud.clientHeight;
    const cx = parseFloat(el.style.left) / 100 * W, cy = parseFloat(el.style.top) / 100 * H;
    const tx = W < 600 ? W * 0.5 : W * 0.62, ty = W < 600 ? H * 0.36 : H * 0.46;
    const s = Math.min(W, H) * (W < 600 ? 0.75 : 0.72) / el.offsetWidth;
    fls.forEach((f) => { f.classList.toggle('on', f === el); if (f !== el) f.style.removeProperty('transform'); });
    el.style.transform = `translate(${tx - cx}px,${ty - cy}px) scale(${s})`;
    cloud.classList.add('focus');
    const p = byId[el.dataset.id];
    $('#flCard').innerHTML = `<span class="type" style="color:var(--mute);font-size:14px">${p.type}</span><h3 style="font-size:28px">${p.name}</h3>
      <div class="acts"><button class="pill" type="button" data-view>View details</button><button class="pill ghost" type="button" data-close>Close</button></div>`;
  }
  function unfocus() {
    if (!focused) return;
    focused.style.removeProperty('transform');
    focused = null;
    cloud.classList.remove('focus');
    fls.forEach((f) => f.classList.remove('on'));
  }
  cloud.addEventListener('click', (e) => {
    const fl = e.target.closest('.fl');
    if (e.target.closest('[data-view]') && focused) { const id = focused.dataset.id; unfocus(); openStudio(id); return; }
    if (e.target.closest('[data-close]')) { unfocus(); return; }
    if (fl) { if (fl === focused) unfocus(); else focusFl(fl); return; }
    if (!e.target.closest('.fl-card')) unfocus();
  });
  if (!reduce && matchMedia('(hover:hover)').matches) {
    cloud.addEventListener('pointermove', (e) => {
      const r = cloud.getBoundingClientRect();
      cloud.style.setProperty('--mx', (((e.clientX - r.left) / r.width) - 0.5) * -2);
      cloud.style.setProperty('--my', (((e.clientY - r.top) / r.height) - 0.5) * -2);
    });
  }

  /* ---------- projects ---------- */
  const PROJ = [
    ['Lartesia', 'Interior fit-out', ['lumi', 'arc'], '#efe9df'],
    ['Suharek', 'Interior fit-out', ['orbit', 'nova'], '#e3e9de'],
    ['Pharmacy', 'Commercial interior', ['slab', 'rondo'], '#e4ebee'],
    ['Biblioteka', 'Library interior', ['mesa', 'cloud'], '#efe5da'],
    ['ALT', 'Interior fit-out', ['pillar', 'nova'], '#ecebe6'],
    ['Hotel', 'Hospitality', ['cloud', 'mesa'], '#e8e2ea'],
    ['Adler Roll', 'Interior fit-out', ['nova', 'pillar'], '#e1e7e1'],
  ];
  $('#proj').innerHTML = PROJ.map(([n, k, ids, c]) => `<article class="tile" style="--c:${c}"><div class="pair">${ids.map((id) => art(byId[id])).join('')}</div><div><b>${n}</b><span>${k}</span></div></article>`).join('');

  /* ---------- quote drawer ---------- */
  const drawer = $('#drawer'), scrim = $('#scrim');
  const line = (q) => { const p = byId[q.id]; return `${p.name} ${p.type.toLowerCase()}, ${p.finishes[q.f][0]}${p.sizes.length > 1 ? `, ${p.sizes[q.s][0]}` : ''} × ${q.n}`; };
  function renderQuote() {
    const n = quote.reduce((a, q) => a + q.n, 0);
    const c = $('#qCount');
    c.textContent = n;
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
    store.set(quote);
    renderQuote();
    const c = $('#qCount');
    c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
    toast(`${byId[id].name} added to your quote`);
  }
  let lastFocus = null;
  function openDrawer() {
    lastFocus = document.activeElement;
    scrim.hidden = false;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    $('#quoteClose').focus();
  }
  function closeDrawer() {
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.hidden = true;
    if (lastFocus) lastFocus.focus();
  }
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
    if (drawer.classList.contains('open')) closeDrawer(); else unfocus();
  });

  // Forms open the visitor's email app with everything filled in.
  function sendMail(form, msgEl, subject, body) {
    const req = [...form.querySelectorAll('[required]')];
    const bad = req.find((x) => !x.value.trim());
    if (bad) { msgEl.textContent = 'Please add your name and a way to reach you.'; bad.focus(); return; }
    location.href = `mailto:info@ksgroupi.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    msgEl.innerHTML = 'Your email app should open with this ready to send. If it doesn\'t, email info@ksgroupi.com or call +383 49 502 020. <button type="button">Copy text</button>';
    msgEl.querySelector('button').onclick = () => navigator.clipboard.writeText(body).then(() => toast('Copied'), () => toast('Copy not available here'));
  }
  $('#contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    sendMail(f, $('#contactMsg'), 'Website enquiry', `Name: ${$('#cName').value}\nContact: ${$('#cPhone').value}\n\n${$('#cMsg').value}`);
  });
  $('#quoteForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!quote.length) { $('#quoteMsg').textContent = 'Add at least one piece first.'; return; }
    sendMail(e.target, $('#quoteMsg'), 'Quote request',
      `Hello KS Group,\n\nI'd like a price for:\n${quote.map((q) => `- ${line(q)}`).join('\n')}\n\nName: ${$('#qName').value}\nContact: ${$('#qContact').value}\nNotes: ${$('#qNote').value}`);
  });

  /* ---------- boot ---------- */
  const nav = $('#nav');
  addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
  $('#year').textContent = new Date().getFullYear();
  const ro = new ResizeObserver(() => { layout(); sizeCloud(); });
  ro.observe(stage);
  ro.observe(cloud);
  go(0);
  renderStudio();
  renderQuote();
}
