/* KS Group — opening splash, every time someone enters the site (typing the address, a link from
   Instagram or Google, a bookmark, or a reload). Moving between our own pages doesn't replay it.
   Furniture bursts out of the logo onto KS green, floats, gets pulled back into the logo,
   then the green clears to white and the logo shrinks into its place in the header.
   Runs at the very top of <body> so nothing flashes before it. Click, tap or any key skips it.
   Add ?nosplash to a page address to open it without the animation. */
(function () {
  var html = document.documentElement;
  var nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  var internal = false;
  try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { /* no referrer */ }
  // clicking between our own pages, or going back/forward, continues the visit: no splash
  var within = (internal && nav.type !== 'reload') || nav.type === 'back_forward';
  if (within || /[?&]nosplash/.test(location.search) || !Element.prototype.animate) return;

  var CUTS = ['classic-0', 'tropik-0', 'cono-0', 'arco-0', 'perla-0', 'nordi-0', 'aurum-0', 'roca-0', 'plisse-0', 'solo-1', 'arco-2', 'perla-1'];
  var TAGS = ['Made in Prizren', 'Made to order'];
  var DOODLES = [
    '<path d="M12 21s-7-4.6-9.3-9C1 8.6 3 5 6.4 5c2.1 0 3.6 1.3 4.6 2.8C12 6.3 13.5 5 15.6 5 19 5 21 8.6 19.3 12 17 16.4 12 21 12 21Z" fill="none" stroke="#141414" stroke-width="1.8" stroke-linejoin="round"/>',
    '<path d="M12 2.5 14.6 9.4 21.5 12l-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6Z" fill="none" stroke="#141414" stroke-width="1.8" stroke-linejoin="round"/>',
    '<path d="M3 17 17 3l4 4L7 21H3v-4Z M6 14l2 2 M9 11l2 2 M12 8l2 2" fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15M5 19l7-7" fill="none" stroke="#141414" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    '<circle cx="12" cy="12" r="8" fill="none" stroke="#141414" stroke-width="1.8"/><path d="M8 12h8M12 8v8" stroke="#141414" stroke-width="1.8" stroke-linecap="round"/>',
    '<path d="M4 20 12 4l8 16Z" fill="none" stroke="#141414" stroke-width="1.8" stroke-linejoin="round"/>',
  ];
  var MARK = '<svg viewBox="0 0 64 40" aria-hidden="true"><path d="M2 38V4h7v18l9-8v8l9-8v8l9-8v8l9-8v8l9-8v24Z" fill="#74c26c"/></svg>';

  html.classList.add('splash-on');
  var el = document.createElement('div');
  el.className = 'splash'; el.setAttribute('role', 'presentation');
  el.innerHTML = '<div class="sp-bg"></div><div class="sp-items"></div><div class="sp-logo">' + MARK + '</div><button class="sp-skip" type="button">Skip</button>';
  document.body.appendChild(el);
  var bg = el.querySelector('.sp-bg'), box = el.querySelector('.sp-items'), logo = el.querySelector('.sp-logo');

  // place things on a ring around the logo: furniture on the outside, doodles and tags nearer the middle
  var W = innerWidth, H = innerHeight, S = Math.min(W, H), wide = W > H * 1.15;
  var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(42);
  var items = [];
  function put(node, angle, rx, ry, size, rot) {
    node.style.width = size + 'px';
    var x = Math.cos(angle) * rx, y = Math.sin(angle) * ry;
    node.style.left = (W / 2 + x - size / 2) + 'px'; node.style.top = (H / 2 + y - size / 2) + 'px';
    box.appendChild(node);
    items.push({ el: node, x: x, y: y, rot: rot });
  }
  var n = CUTS.length;
  CUTS.forEach(function (c, i) {
    var im = new Image(); im.src = 'images/cut/' + c + '.webp'; im.alt = ''; im.className = 'sp-cut'; im.decoding = 'async';
    var a = (i / n) * Math.PI * 2 - Math.PI / 2 + (rnd() - 0.5) * 0.35;
    var ring = i % 2 ? 0.8 : 1;
    put(im, a, (wide ? W * 0.36 : W * 0.4) * ring, (wide ? H * 0.36 : H * 0.36) * ring, S * (wide ? 0.2 : 0.26) * (0.8 + rnd() * 0.35), (rnd() - 0.5) * 30);
  });
  DOODLES.forEach(function (d, i) {
    var s = document.createElement('div'); s.className = 'sp-doodle';
    s.innerHTML = '<svg viewBox="0 0 24 24">' + d + '</svg>';
    var a = (i / DOODLES.length) * Math.PI * 2 + 0.3;
    put(s, a, S * (wide ? 0.27 : 0.25) * (wide ? 1.5 : 1), S * 0.22, S * 0.06, (rnd() - 0.5) * 40);
  });
  TAGS.forEach(function (t, i) {
    var s = document.createElement('div'); s.className = 'sp-tag'; s.textContent = t;
    put(s, i ? 2.45 : -0.55, S * (wide ? 0.34 : 0.22) * (wide ? 1.4 : 1), S * 0.25, 0, (i ? 1 : -1) * 8);
    s.style.width = 'auto';
  });

  var done = false, timers = [];
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  var spring = 'cubic-bezier(.34,1.56,.64,1)', out = 'cubic-bezier(.65,0,.2,1)', pull = 'cubic-bezier(.55,0,.8,.15)';

  // 1. the logo pops in, then the pieces burst out of it with a springy overshoot
  logo.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 520, easing: spring, fill: 'both' });
  // wait (briefly) for the cut-outs so they never pop in empty
  var imgs = [].slice.call(box.querySelectorAll('img'));
  var ready = Promise.race([
    Promise.all(imgs.map(function (im) { return im.decode ? im.decode().catch(function () {}) : Promise.resolve(); })),
    new Promise(function (r) { setTimeout(r, 900); }),
  ]);
  items.forEach(function (it) { it.el.style.opacity = 0; });
  ready.then(start);
  function start() {
  if (done) return;
  items.forEach(function (it) { it.el.style.opacity = ''; });
  items.forEach(function (it, i) {
    it.el.animate([
      { transform: 'translate(' + -it.x + 'px,' + -it.y + 'px) scale(.1) rotate(' + (it.rot - 90) + 'deg)', opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { transform: 'translate(0,0) scale(1) rotate(' + it.rot + 'deg)', opacity: 1 },
    ], { duration: 760, delay: 160 + i * 22, easing: spring, fill: 'both' });
  });
  // 2. a gentle float while it holds
  later(function () {
    items.forEach(function (it, i) {
      it.float = it.el.animate([
        { transform: 'translate(0,0) rotate(' + it.rot + 'deg)' },
        { transform: 'translate(' + ((i % 3) - 1) * 5 + 'px,' + (i % 2 ? -9 : 9) + 'px) rotate(' + (it.rot + (i % 2 ? 3 : -3)) + 'deg)' },
      ], { duration: 1400 + (i % 4) * 180, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out', composite: 'add' });
    });
    logo.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.05)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 900, easing: 'ease-in-out', iterations: 2, composite: 'replace' });
  }, 950);
  // 3. everything is pulled back into the logo, which squashes as it swallows them
  later(collapse, 2100);
  }
  function collapse() {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    items.forEach(function (it, i) {
      if (it.float) it.float.cancel();
      it.el.getAnimations().forEach(function (a) { a.finish(); });
      it.el.animate([
        { transform: 'translate(0,0) scale(1) rotate(' + it.rot + 'deg)', opacity: 1 },
        { transform: 'translate(' + -it.x + 'px,' + -it.y + 'px) scale(.05) rotate(' + (it.rot + 160) + 'deg)', opacity: 0.4 },
      ], { duration: 480, delay: (items.length - i) * 12, easing: pull, fill: 'both' });
    });
    logo.animate([
      { transform: 'translate(-50%,-50%) scale(1)' },
      { transform: 'translate(-50%,-50%) scale(1.14)', offset: 0.55 },
      { transform: 'translate(-50%,-50%) scale(.92)', offset: 0.8 },
      { transform: 'translate(-50%,-50%) scale(1)' },
    ], { duration: 700, easing: 'ease-in-out', fill: 'both' });
    later2(handoff, 640);
  }
  function later2(fn, ms) { setTimeout(fn, ms); }
  // 4. green clears to white and the logo flies into the header, where the real logo takes over
  function handoff() {
    var target = document.querySelector('.nav .logo svg');
    var lr = logo.getBoundingClientRect();
    bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: out, fill: 'both' });
    var fade = el.animate([{ backgroundColor: '#fff' }, { backgroundColor: 'rgba(255,255,255,0)' }], { duration: 420, delay: 380, easing: out, fill: 'both' });
    html.classList.add('splash-reveal');
    if (target) {
      var tr = target.getBoundingClientRect(), mark = logo.querySelector('svg').getBoundingClientRect();
      var s = tr.width / mark.width;
      var dx = tr.left + tr.width / 2 - (lr.left + lr.width / 2), dy = tr.top + tr.height / 2 - (lr.top + lr.height / 2);
      logo.animate([
        { transform: 'translate(-50%,-50%) scale(1)', backgroundColor: '#141414', borderRadius: '30%' },
        { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(' + s + ')', backgroundColor: 'rgba(20,20,20,0)', borderRadius: '30%' },
      ], { duration: 720, easing: out, fill: 'both' }).finished.then(finish);
    } else {
      logo.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' }], { duration: 400, fill: 'both' }).finished.then(finish);
    }
    fade.finished.then(function () { el.style.pointerEvents = 'none'; });
  }
  function finish() {
    el.remove();
    html.classList.remove('splash-on');
    setTimeout(function () { html.classList.remove('splash-reveal'); }, 1200);
  }
  function skip(e) { if (e && e.type === 'keydown' && e.key === 'Tab') return; collapse(); }
  el.addEventListener('pointerdown', skip);
  addEventListener('keydown', function k(e) { if (!done) skip(e); else removeEventListener('keydown', k); });
})();
