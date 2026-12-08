/* KS Group — opening splash, every time someone enters the site (typing the address, a link from
   Instagram or Google, a bookmark, or a reload). Moving between our own pages doesn't replay it.
   Timed frame by frame on the reference recording (60 fps), about 1.3 s in all:
     0–33 ms      plain green, brightening
     33–280 ms    logo appears as a tilted blob at 62 %, spins round like a coin (blank back side), grows
     100–280 ms   the whole collage explodes out of the middle and overshoots
     280–400 ms   everything settles, the logo becomes its rounded square
     400–830 ms   hold
     870–1020 ms  the collage is pulled back into the middle (speeding up), the logo drops to half size
     990–1310 ms  the green fades and the page shows through; the header logo fades in
     1100–1300 ms the middle logo fades out
   Runs at the very top of <body> so nothing flashes before it. A click, tap or key skips to the end.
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
  setTimeout(function () { releasePage(); }, 6000); // never hold the page back for long
  html.classList.add('splash-on');
  var el = document.createElement('div');
  el.className = 'splash'; el.setAttribute('role', 'presentation');
  el.innerHTML = '<div class="sp-bg"></div><div class="sp-zoom"><div class="sp-items"></div></div><div class="sp-logo"><div class="sp-tile"></div><div class="sp-mark">' + MARK + '</div></div>';
  document.body.appendChild(el);
  var bg = el.querySelector('.sp-bg'), zoom = el.querySelector('.sp-zoom'), box = el.querySelector('.sp-items'), logo = el.querySelector('.sp-logo'), mark = el.querySelector('.sp-mark');

  // a collage that fills the whole screen: a jittered grid of furniture around the logo,
  // edge pieces pushed partly off-screen, small doodles and tags in the gaps
  var W = innerWidth, H = innerHeight, wide = W > H;
  var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(7);
  var cols = wide ? 5 : 3, rows = wide ? 3 : 5, cw = W / cols, ch = H / rows, cell = Math.min(cw, ch);
  var items = [];
  function put(node, x, y, size, rot) {
    if (size) node.style.width = size + 'px';
    node.style.left = (W / 2 + x) + 'px'; node.style.top = (H / 2 + y) + 'px';
    node.style.transform = 'translate(-50%,-50%) rotate(' + rot + 'deg)';
    box.appendChild(node);
    items.push({ el: node, x: x, y: y, rot: rot });
  }
  for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
    if (r === (rows - 1) / 2 && c === (cols - 1) / 2) continue; // the logo's cell
    var x = (c + 0.5) * cw - W / 2, y = (r + 0.5) * ch - H / 2;
    var push = c === 0 || c === cols - 1 || r === 0 || r === rows - 1 ? 1.12 : 1;
    var im = new Image(); im.src = 'images/cut/' + CUTS[items.length % CUTS.length] + '.webp'; im.alt = ''; im.className = 'sp-cut'; im.decoding = 'async';
    put(im, x * push + (rnd() - 0.5) * cw * 0.25, y * push + (rnd() - 0.5) * ch * 0.25, cell * (0.98 + rnd() * 0.34), (rnd() - 0.5) * 34);
  }
  DOODLES.concat(DOODLES).forEach(function (d, k) {
    var s = document.createElement('div'); s.className = 'sp-doodle';
    s.innerHTML = '<svg viewBox="0 0 24 24">' + d + '</svg>';
    var a = (k / (DOODLES.length * 2)) * Math.PI * 2 + rnd() * 0.4, rr = 0.55 + rnd() * 0.5;
    put(s, Math.cos(a) * W * 0.3 * rr, Math.sin(a) * H * 0.3 * rr, Math.max(22, cell * 0.12), (rnd() - 0.5) * 50);
  });
  TAGS.forEach(function (t, k) {
    var s = document.createElement('div'); s.className = 'sp-tag'; s.textContent = t;
    put(s, (k ? 0.08 : -0.36) * W, (k ? 0.22 : 0.16) * H, 0, (k ? 1 : -1) * 10);
  });

  // everything runs on one clock; the screen stays plain green until the pictures are ready (max 0.9 s)
  var navLogo = document.querySelector('.nav .logo svg');
  var imgs = [].slice.call(box.querySelectorAll('img'));
  var ready = Promise.race([
    Promise.all(imgs.map(function (im) { return im.decode ? im.decode().catch(function () {}) : Promise.resolve(); })),
    new Promise(function (r) { setTimeout(r, 900); }),
  ]);
  zoom.style.opacity = 0; logo.style.opacity = 0;
  var anims = [], ended = false;
  function play(node, frames, opts) { opts.fill = opts.fill || 'both'; var a = node.animate(frames, opts); anims.push(a); return a; }
  var L = 'translate(-50%,-50%) perspective(700px) ';
  ready.then(function () {
    if (ended) return;
    zoom.style.opacity = ''; logo.style.opacity = '';
    // background: a touch darker at first, brightening (0–50 ms); then fades to show the page (920–1250 ms)
    play(bg, [{ filter: 'brightness(.9)' }, { filter: 'brightness(1)' }], { duration: 50, easing: 'linear' });
    play(bg, [{ opacity: 1 }, { opacity: .55, offset: .35 }, { opacity: 0 }], { duration: 320, delay: 990, easing: 'ease-in-out', fill: 'forwards' });

    // logo: tilted blob, coin spin, grow with a small overshoot, settle into its rounded square
    // (times from the video: still facing us until ~80 ms, edge-on ~117 ms, back ~150–200 ms, front again ~250 ms)
    play(logo, [
      { transform: L + 'rotateY(0deg) rotate(-18deg) scale(.62)', borderRadius: '46% 54% 42% 58% / 60% 44% 56% 40%', opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.001 },
      { transform: L + 'rotateY(18deg) rotate(-16deg) scale(.63)', offset: 50 / 367 },
      { transform: L + 'rotateY(50deg) rotate(-13deg) scale(.65)', offset: 84 / 367 },
      { transform: L + 'rotateY(92deg) rotate(-9deg) scale(.68)', offset: 117 / 367 },
      { transform: L + 'rotateY(150deg) rotate(-6deg) scale(.75)', borderRadius: '50% 50% 44% 56% / 58% 46% 54% 42%', offset: 150 / 367 },
      { transform: L + 'rotateY(225deg) rotate(-3deg) scale(.86)', offset: 184 / 367 },
      { transform: L + 'rotateY(295deg) rotate(0deg) scale(.98)', borderRadius: '44% 50% 46% 50% / 50% 46% 50% 46%', offset: 217 / 367 },
      { transform: L + 'rotateY(345deg) rotate(1deg) scale(1.07)', offset: 250 / 367 },
      { transform: L + 'rotateY(360deg) rotate(0deg) scale(1.1)', borderRadius: '38% 40% 36% 40%', offset: 284 / 367 },
      { transform: L + 'rotateY(360deg) rotate(0deg) scale(.98)', borderRadius: '32%', offset: 330 / 367 },
      { transform: L + 'rotateY(360deg) rotate(0deg) scale(1)', borderRadius: '30%', opacity: 1, offset: 1 },
    ], { duration: 370, delay: 30, easing: 'linear' });
    // the mark is on the front only, so it vanishes while the back faces us, and squashes as it lands
    play(mark, [
      { transform: 'scale(1)', offset: 0 },
      { transform: 'scale(1.2,.78)', offset: 0.55 },
      { transform: 'scale(.94,1.06)', offset: 0.8 },
      { transform: 'scale(1)', offset: 1 },
    ], { duration: 250, delay: 180, easing: 'ease-out' });

    // collage: appears tiny at 100 ms, grows steadily to full size by ~233 ms, overshoots at ~283 ms, settles by 400 ms
    play(box, [
      { transform: 'scale(.12) rotate(-16deg)', opacity: 0, offset: 0 },
      { opacity: 1, offset: 0.01 },
      { transform: 'scale(.3) rotate(-12deg)', offset: 17 / 300 },
      { transform: 'scale(.5) rotate(-8deg)', offset: 33 / 300 },
      { transform: 'scale(.66) rotate(-5deg)', offset: 50 / 300 },
      { transform: 'scale(.8) rotate(-3deg)', offset: 67 / 300 },
      { transform: 'scale(.93) rotate(-1deg)', offset: 100 / 300 },
      { transform: 'scale(1) rotate(0deg)', offset: 133 / 300 },
      { transform: 'scale(1.04) rotate(.4deg)', offset: 183 / 300 },
      { transform: 'scale(1.02) rotate(0deg)', offset: 233 / 300 },
      { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 1 },
    ], { duration: 300, delay: 100, easing: 'linear' });
    // each piece spins into its own angle as it lands
    items.forEach(function (it, k) {
      var spin = (k % 2 ? 1 : -1) * (20 + (k * 7) % 25);
      play(it.el, [
        { transform: 'translate(-50%,-50%) rotate(' + (it.rot + spin) + 'deg) scale(.7)' },
        { transform: 'translate(-50%,-50%) rotate(' + (it.rot - spin * 0.1) + 'deg) scale(1.04)', offset: 0.6 },
        { transform: 'translate(-50%,-50%) rotate(' + it.rot + 'deg) scale(1)' },
      ], { duration: 300, delay: 100, easing: 'cubic-bezier(.3,.5,.4,1)' });
    });
    // hold: an almost still camera creep
    play(zoom, [{ transform: 'scale(1)' }, { transform: 'scale(1.012)' }], { duration: 430, delay: 400, easing: 'linear', fill: 'forwards' });

    // pull back in: the collage shrinks into the middle from ~870 ms, speeding up, and is gone by ~1020 ms
    play(box, [
      { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0 },
      { transform: 'scale(.95) rotate(1deg)', offset: 30 / 150 },
      { transform: 'scale(.9) rotate(2deg)', offset: 47 / 150 },
      { transform: 'scale(.75) rotate(4deg)', offset: 80 / 150 },
      { transform: 'scale(.65) rotate(6deg)', offset: 97 / 150 },
      { transform: 'scale(.5) rotate(8deg)', offset: 113 / 150 },
      { transform: 'scale(.3) rotate(11deg)', opacity: 1, offset: 130 / 150 },
      { transform: 'scale(.1) rotate(14deg)', opacity: 0, offset: 1 },
    ], { duration: 150, delay: 870, easing: 'linear', fill: 'forwards' });
    // the logo drops to half size quickly, then fades out once the page is showing
    play(logo, [
      { transform: L + 'rotateY(360deg) scale(1)', borderRadius: '30%' },
      { transform: L + 'rotateY(360deg) scale(.75)', borderRadius: '30%', offset: 0.33 },
      { transform: L + 'rotateY(360deg) scale(.55)', borderRadius: '30%' },
    ], { duration: 60, delay: 840, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' });
    play(logo, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, delay: 1100, easing: 'linear', fill: 'forwards' });
    // the header logo fades in where it lives
    if (navLogo) play(navLogo, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 950, easing: 'linear' });

    // the page starts its own work once the colour has gone; the splash is removed at 1.3 s
    setTimeout(finish, 1330);
  });
  function finish() {
    if (ended) return; ended = true;
    releasePage();
    el.remove();
    anims.forEach(function (a) { if (a.effect && a.effect.target === navLogo) a.cancel(); });
    html.classList.remove('splash-on');
  }
  // a click, tap or key jumps to the end
  el.addEventListener('pointerdown', finish);
  addEventListener('keydown', function k(e) { if (e.key !== 'Tab') finish(); removeEventListener('keydown', k); });
})();
