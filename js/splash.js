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

  // the page's own code (3D models, thumbnails) waits for this, so the animation gets the whole processor
  var releasePage;
  window.ksSplash = new Promise(function (r) { releasePage = r; });
  setTimeout(function () { releasePage(); }, 7000); // never hold the page back for long
  html.classList.add('splash-on');
  var el = document.createElement('div');
  el.className = 'splash'; el.setAttribute('role', 'presentation');
  el.innerHTML = '<div class="sp-white"></div><div class="sp-bg"></div><div class="sp-zoom"><div class="sp-items"></div></div><div class="sp-logo"><div class="sp-tile"></div><div class="sp-mark">' + MARK + '</div></div><button class="sp-skip" type="button">Skip</button>';
  document.body.appendChild(el);
  var bg = el.querySelector('.sp-bg'), white = el.querySelector('.sp-white'), tile = el.querySelector('.sp-tile'), zoom = el.querySelector('.sp-zoom'), box = el.querySelector('.sp-items'), logo = el.querySelector('.sp-logo'), mark = el.querySelector('.sp-mark');

  // a collage that fills the whole screen: a jittered grid of furniture around the logo,
  // edge pieces pushed partly off-screen, small doodles and tags in the gaps
  var W = innerWidth, H = innerHeight, wide = W > H;
  var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(7);
  var cols = wide ? 5 : 3, rows = wide ? 3 : 5, cw = W / cols, ch = H / rows, cell = Math.min(cw, ch);
  var items = [];
  function put(node, x, y, size, rot, kind) {
    if (size) node.style.width = size + 'px';
    node.style.left = (W / 2 + x) + 'px'; node.style.top = (H / 2 + y) + 'px';
    box.appendChild(node);
    items.push({ el: node, x: x, y: y, rot: rot, kind: kind });
  }
  var slots = [];
  for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
    if (r === (rows - 1) / 2 && c === (cols - 1) / 2) continue; // the logo's cell
    var x = (c + 0.5) * cw - W / 2, y = (r + 0.5) * ch - H / 2;
    var edge = c === 0 || c === cols - 1 || r === 0 || r === rows - 1;
    var push = edge ? 1.12 : 1;
    slots.push([x * push + (rnd() - 0.5) * cw * 0.25, y * push + (rnd() - 0.5) * ch * 0.25]);
  }
  slots.forEach(function (sl, k) {
    var name = CUTS[k % CUTS.length];
    var im = new Image(); im.src = 'images/cut/' + name + '.webp'; im.alt = ''; im.className = 'sp-cut'; im.decoding = 'async';
    put(im, sl[0], sl[1], cell * (0.78 + rnd() * 0.32), (rnd() - 0.5) * 34, 'cut');
  });
  // doodles and tags sit between the furniture, closer to the logo
  DOODLES.concat(DOODLES).forEach(function (d, k) {
    var s = document.createElement('div'); s.className = 'sp-doodle';
    s.innerHTML = '<svg viewBox="0 0 24 24">' + d + '</svg>';
    var a = (k / (DOODLES.length * 2)) * Math.PI * 2 + rnd() * 0.4, rr = 0.55 + rnd() * 0.5;
    put(s, Math.cos(a) * W * 0.3 * rr, Math.sin(a) * H * 0.3 * rr, Math.max(22, cell * 0.12), (rnd() - 0.5) * 50, 'doodle');
  });
  TAGS.forEach(function (t, k) {
    var s = document.createElement('div'); s.className = 'sp-tag'; s.textContent = t;
    put(s, (k ? 0.08 : -0.36) * W, (k ? 0.22 : 0.16) * H, 0, (k ? 1 : -1) * 10, 'tag');
  });

  var done = false, timers = [];
  var later = function (fn, ms) { timers.push(setTimeout(fn, ms)); };
  var out = 'cubic-bezier(.65,0,.2,1)', pull = 'cubic-bezier(.55,0,.8,.15)';
  var T = 'translate(-50%,-50%) ';

  // wait (briefly) for the cut-outs so they never pop in empty; the screen is plain green meanwhile
  var imgs = [].slice.call(box.querySelectorAll('img'));
  var ready = Promise.race([
    Promise.all(imgs.map(function (im) { return im.decode ? im.decode().catch(function () {}) : Promise.resolve(); })),
    new Promise(function (r) { setTimeout(r, 900); }),
  ]);
  zoom.style.opacity = 0;
  var t0 = performance.now();
  start();
  function start() {
    // 1. the logo appears as a small tilted blob and wobbles like jelly into its rounded square
    logo.animate([
      { transform: T + 'scale(.5) rotate(-26deg)', borderRadius: '48% 52% 44% 56% / 58% 42% 58% 42%', offset: 0 },
      { transform: T + 'scale(.6) rotate(-30deg)', borderRadius: '50% 50% 42% 58% / 62% 40% 60% 38%', offset: 0.12 },
      { transform: T + 'scale(1.16,.88) rotate(9deg)', borderRadius: '44% 56% 50% 50% / 46% 54% 46% 54%', offset: 0.38 },
      { transform: T + 'scale(.92,1.08) rotate(-4deg)', borderRadius: '36% 40% 34% 38%', offset: 0.6 },
      { transform: T + 'scale(1.04,.97) rotate(1.5deg)', borderRadius: '31%', offset: 0.8 },
      { transform: T + 'scale(1) rotate(0deg)', borderRadius: '30%', offset: 1 },
    ], { duration: 820, easing: 'ease-out', fill: 'both' });
    mark.animate([
      { transform: 'scale(.6,.9) rotate(-8deg)', opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { transform: 'scale(1.12,.86)', offset: 0.5 },
      { transform: 'scale(.95,1.05)', offset: 0.72 },
      { transform: 'none', opacity: 1 },
    ], { duration: 760, delay: 60, easing: 'ease-out', fill: 'both' });
    ready.then(explode);
  }
  function explode() {
    if (done) return;
    var wait = Math.max(0, 110 - (performance.now() - t0));
    zoom.style.opacity = '';
    // 2. a beat later the whole collage explodes out of the middle in one move, overshoots and settles,
    //    each piece spinning into its own angle as it lands
    box.animate([
      { transform: 'scale(.1) rotate(-10deg)', opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.06 },
      { transform: 'scale(1.07) rotate(1deg)', offset: 0.5 },
      { transform: 'scale(.985) rotate(-.3deg)', offset: 0.72 },
      { transform: 'scale(1.004)', offset: 0.88 },
      { transform: 'scale(1)', offset: 1 },
    ], { duration: 720, delay: wait, easing: 'cubic-bezier(.22,.9,.32,1)', fill: 'both' });
    items.forEach(function (it, k) {
      var spin = (k % 2 ? 1 : -1) * (25 + rnd() * 30);
      it.el.animate([
        { transform: T + 'scale(.55) rotate(' + (it.rot + spin) + 'deg)' },
        { transform: T + 'scale(1.06) rotate(' + (it.rot - spin * 0.12) + 'deg)', offset: 0.6 },
        { transform: T + 'scale(1) rotate(' + it.rot + 'deg)' },
      ], { duration: 760, delay: wait + (k % 5) * 12, easing: 'cubic-bezier(.22,.9,.32,1)', fill: 'both' });
    });
    // 3. while it holds, the camera keeps creeping in and every piece drifts a little
    later(function () {
      zoom.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }], { duration: 2200, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' });
      items.forEach(function (it, k) {
        it.float = it.el.animate([
          { transform: 'translate(0,0) rotate(0deg)' },
          { transform: 'translate(' + ((k % 3) - 1) * 4 + 'px,' + (k % 2 ? -7 : 7) + 'px) rotate(' + (k % 2 ? 2.5 : -2.5) + 'deg)' },
        ], { duration: 1300 + (k % 4) * 170, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out', composite: 'add' });
      });
    }, 900);
    // 4. then everything is pulled back into the logo
    later(collapse, 2300);
  }
  function collapse() {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    items.forEach(function (it, i) {
      if (it.float) it.float.cancel();
      it.el.getAnimations().forEach(function (a) { a.finish(); });
      it.el.animate([
        { transform: T + 'scale(1) rotate(' + it.rot + 'deg)', opacity: 1 },
        { transform: 'translate(calc(-50% + ' + -it.x + 'px),calc(-50% + ' + -it.y + 'px)) scale(.05) rotate(' + (it.rot + 160) + 'deg)', opacity: 0 },
      ], { duration: 480, delay: (items.length - i) * 8, easing: pull, fill: 'both' });
    });
    logo.animate([
      { transform: 'translate(-50%,-50%) scale(1)', borderRadius: '30%' },
      { transform: 'translate(-50%,-50%) scale(1.14,1.08)', borderRadius: '38%', offset: 0.55 },
      { transform: 'translate(-50%,-50%) scale(.92)', offset: 0.8 },
      { transform: 'translate(-50%,-50%) scale(1)' },
    ], { duration: 700, easing: 'ease-in-out', fill: 'both' });
    later2(handoff, 640);
  }
  function later2(fn, ms) { setTimeout(fn, ms); }
  // 4. green clears to white and the logo flies into the header, where the real logo takes over
  function handoff() {
    var target = document.querySelector('.nav .logo svg');
    // drop the finished jelly/squash animations (they animate border-radius, which can't run off the main
    // thread); the flight below then only moves and fades, so it stays smooth while the page loads
    [logo, mark].forEach(function (n) { n.getAnimations().forEach(function (a) { a.cancel(); }); });
    var lr = logo.getBoundingClientRect();
    bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: out, fill: 'both' });
    var fade = white.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, delay: 380, easing: out, fill: 'both' });
    tile.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, delay: 80, easing: out, fill: 'both' });
    [zoom, el.querySelector('.sp-skip')].forEach(function (n) { n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }); });
    html.classList.add('splash-reveal');
    if (target) {
      var tr = target.getBoundingClientRect(), mr = logo.querySelector('svg').getBoundingClientRect();
      var s = tr.width / mr.width;
      var dx = tr.left + tr.width / 2 - (lr.left + lr.width / 2), dy = tr.top + tr.height / 2 - (lr.top + lr.height / 2);
      logo.animate([
        { transform: 'translate(-50%,-50%) scale(1)' },
        { transform: 'translate(calc(-50% + ' + dx + 'px),calc(-50% + ' + dy + 'px)) scale(' + s + ')' },
      ], { duration: 720, easing: out, fill: 'both' }).finished.then(finish);
    } else {
      logo.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.6)' }], { duration: 400, fill: 'both' }).finished.then(finish);
    }
    fade.finished.then(function () { el.style.pointerEvents = 'none'; });
    // let the page start building once the hand-off animations are running
    setTimeout(function () { releasePage(); }, 650);
  }
  function finish() {
    releasePage();
    el.remove();
    html.classList.remove('splash-on');
    setTimeout(function () { html.classList.remove('splash-reveal'); }, 1200);
  }
  function skip(e) { if (e && e.type === 'keydown' && e.key === 'Tab') return; collapse(); }
  el.addEventListener('pointerdown', skip);
  addEventListener('keydown', function k(e) { if (!done) skip(e); else removeEventListener('keydown', k); });
})();
