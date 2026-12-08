/* KS Group — furniture pieces.
   Each piece is drawn as an SVG on a 400×400 studio floor (floor line at y=372).
   Colours come from CSS variables: --a (main material) and --b (legs / frame / metal),
   so a finish change recolours the drawing live.
   To use real product photos later, add `img: "images/orbit.png"` to a piece
   (a cut-out PNG on a transparent background works best) — app.js will use it. */
window.KS = (() => {
  const sh = (cx, rx) =>
    `<ellipse cx="${cx}" cy="373" rx="${rx}" ry="9" fill="#000" opacity=".07"/>` +
    `<ellipse cx="${cx}" cy="372" rx="${rx * 0.72}" ry="5.5" fill="#000" opacity=".1"/>`;
  const dk = (o) => `fill="#000" opacity="${o}"`;
  const lt = (o) => `fill="#fff" opacity="${o}"`;

  const draw = {
    orbit: () => `${sh(200, 150)}
      <path d="M200 344 L128 354 L127 358 L200 350Z M200 344 L272 354 L273 358 L200 350Z" fill="var(--b)"/>
      <path d="M200 344 L128 354 L127 358 L200 350Z M200 344 L272 354 L273 358 L200 350Z" ${dk(.3)}/>
      <rect x="193" y="168" width="14" height="180" fill="var(--b)"/>
      <rect x="200" y="168" width="7" height="180" ${dk(.25)}/><rect x="194" y="168" width="2" height="180" ${lt(.18)}/>
      <path d="M200 346 L74 366 L76 371 L200 353Z M200 346 L326 366 L324 371 L200 353Z" fill="var(--b)"/>
      <rect x="185" y="338" width="30" height="11" rx="3" fill="var(--b)"/><rect x="200" y="338" width="15" height="11" rx="3" ${dk(.2)}/>
      <ellipse cx="200" cy="161" rx="150" ry="30" fill="var(--a)"/><ellipse cx="200" cy="161" rx="150" ry="30" ${dk(.38)}/>
      <ellipse cx="200" cy="150" rx="150" ry="30" fill="var(--a)"/>
      <ellipse cx="172" cy="143" rx="92" ry="13" ${lt(.09)}/>
      <path d="M80 152 C130 140 170 160 230 146 S300 150 320 146" stroke="#000" stroke-opacity=".06" fill="none" stroke-width="2"/>`,

    pillar: () => `${sh(200, 90)}
      <ellipse cx="200" cy="362" rx="72" ry="12" fill="var(--b)"/><ellipse cx="200" cy="362" rx="72" ry="12" ${dk(.35)}/>
      <ellipse cx="200" cy="356" rx="72" ry="12" fill="var(--b)"/><ellipse cx="186" cy="354" rx="40" ry="5" ${lt(.25)}/>
      <rect x="189" y="176" width="22" height="182" fill="var(--b)"/>
      <rect x="191" y="176" width="4" height="182" ${lt(.5)}/><rect x="203" y="176" width="8" height="182" ${dk(.25)}/>
      <ellipse cx="200" cy="177" rx="116" ry="22" fill="var(--a)"/><ellipse cx="200" cy="177" rx="116" ry="22" ${dk(.35)}/>
      <ellipse cx="200" cy="169" rx="116" ry="22" fill="var(--a)"/><ellipse cx="178" cy="163" rx="70" ry="9" ${lt(.1)}/>`,

    mesa: () => `${sh(200, 158)}
      <rect x="134" y="298" width="132" height="68" fill="var(--b)"/><ellipse cx="200" cy="366" rx="66" ry="9" fill="var(--b)"/>
      <rect x="134" y="298" width="132" height="68" fill="url(#kf)"/>
      <rect x="200" y="298" width="66" height="68" ${dk(.14)}/><ellipse cx="233" cy="366" rx="33" ry="7" ${dk(.14)}/>
      <ellipse cx="200" cy="296" rx="156" ry="28" fill="var(--a)"/><ellipse cx="200" cy="296" rx="156" ry="28" ${dk(.26)}/>
      <ellipse cx="200" cy="285" rx="156" ry="28" fill="var(--a)"/>
      <path d="M78 290 C130 272 170 300 236 280 C268 271 300 282 330 276 M150 302 C190 292 236 306 292 294" stroke="#000" stroke-opacity=".09" fill="none" stroke-width="1.6"/>
      <ellipse cx="170" cy="278" rx="100" ry="12" ${lt(.12)}/>`,

    cloud: () => {
      const fab = [
        `<path d="M62 336 C50 206 92 118 200 118 C308 118 350 206 338 336Z"/>`,
        `<rect x="104" y="246" width="192" height="66" rx="30"/>`,
        `<rect x="54" y="216" width="72" height="128" rx="36"/>`,
        `<rect x="274" y="216" width="72" height="128" rx="36"/>`,
      ];
      return `${sh(200, 152)}
      <rect x="90" y="334" width="220" height="24" rx="8" fill="var(--b)"/><rect x="90" y="347" width="220" height="11" rx="5" ${dk(.25)}/>
      <g fill="var(--a)">${fab[0]}</g>
      <path d="M106 264 C106 190 148 156 200 156 C252 156 294 190 294 264Z" ${dk(.12)}/>
      <g fill="var(--a)">${fab.slice(1).join('')}</g>
      <rect x="274" y="216" width="72" height="128" rx="36" ${dk(.08)}/>
      <rect x="112" y="250" width="176" height="18" rx="9" ${lt(.2)}/>
      <path d="M96 190 C120 140 160 126 200 126 C240 126 280 140 304 190" stroke="#fff" stroke-opacity=".35" stroke-width="6" fill="none" stroke-linecap="round"/>
      <g fill="url(#kb)">${fab.join('')}</g>`;
    },

    nova: () => `${sh(200, 90)}
      <rect x="146" y="282" width="8" height="84" fill="var(--b)"/><rect x="246" y="282" width="8" height="84" fill="var(--b)"/>
      <rect x="146" y="282" width="8" height="84" ${dk(.3)}/><rect x="246" y="282" width="8" height="84" ${dk(.3)}/>
      <rect x="138" y="88" width="124" height="156" rx="34" fill="var(--a)"/>
      <rect x="138" y="170" width="124" height="74" rx="20" ${dk(.08)}/><rect x="150" y="98" width="100" height="16" rx="8" ${lt(.18)}/>
      <path d="M118 250 L282 250 Q291 250 289 262 L285 284 Q284 294 274 294 L126 294 Q116 294 115 284 L111 262 Q109 250 118 250Z" fill="var(--a)"/>
      <rect x="114" y="252" width="172" height="12" rx="6" ${lt(.18)}/><rect x="116" y="280" width="168" height="14" rx="7" ${dk(.14)}/>
      <path d="M127 292 L141 292 L137 370 L131 370Z M259 292 L273 292 L269 370 L263 370Z" fill="var(--b)"/>
      <path d="M134 292 L141 292 L137 370 L134 370Z M266 292 L273 292 L269 370 L266 370Z" ${dk(.25)}/>`,

    rondo: () => `${sh(200, 100)}
      <g stroke="var(--b)" stroke-width="7" stroke-linecap="round"><path d="M176 150 L154 366 M224 150 L246 366"/></g>
      <g stroke="#000" stroke-opacity=".3" stroke-width="7" stroke-linecap="round"><path d="M176 150 L154 366 M224 150 L246 366"/></g>
      <ellipse cx="200" cy="292" rx="64" ry="12" fill="none" stroke="var(--b)" stroke-width="5"/>
      <g stroke="var(--b)" stroke-width="8" stroke-linecap="round"><path d="M160 150 L120 368 M240 150 L280 368"/></g>
      <path d="M244 160 L282 368" stroke="#000" stroke-opacity=".2" stroke-width="3"/>
      <ellipse cx="200" cy="146" rx="80" ry="19" fill="var(--a)"/><ellipse cx="200" cy="146" rx="80" ry="19" ${dk(.3)}/>
      <rect x="120" y="118" width="160" height="28" fill="var(--a)"/><rect x="200" y="118" width="80" height="28" ${dk(.1)}/>
      <ellipse cx="200" cy="118" rx="80" ry="19" fill="var(--a)"/><ellipse cx="184" cy="114" rx="48" ry="8" ${lt(.16)}/>`,

    lumi: () => `${sh(200, 178)}
      <rect x="58" y="338" width="10" height="32" rx="3" fill="var(--b)"/><rect x="332" y="338" width="10" height="32" rx="3" fill="var(--b)"/>
      <rect x="40" y="158" width="320" height="136" rx="36" fill="var(--a)"/><rect x="40" y="158" width="320" height="136" rx="36" ${dk(.1)}/>
      ${[88, 164, 240].map((x) => `<rect x="${x}" y="176" width="72" height="92" rx="24" fill="var(--a)"/><rect x="${x + 8}" y="182" width="56" height="12" rx="6" ${lt(.2)}/>`).join('')}
      <rect x="52" y="292" width="296" height="52" rx="16" fill="var(--a)"/><rect x="52" y="292" width="296" height="52" rx="16" ${dk(.14)}/>
      <rect x="70" y="258" width="260" height="50" rx="18" fill="var(--a)"/><rect x="76" y="262" width="248" height="12" rx="6" ${lt(.2)}/>
      <path d="M157 262 V306 M243 262 V306" stroke="#000" stroke-opacity=".12" stroke-width="2"/>
      <rect x="30" y="214" width="64" height="134" rx="30" fill="var(--a)"/><rect x="306" y="214" width="64" height="134" rx="30" fill="var(--a)"/>
      <rect x="306" y="214" width="64" height="134" rx="30" ${dk(.1)}/><rect x="40" y="222" width="20" height="60" rx="10" ${lt(.15)}/>`,

    arc: () => `${sh(132, 62)}<ellipse cx="316" cy="372" rx="70" ry="7" fill="#f3d98a" opacity=".25"/>
      <path d="M130 352 L130 300 C128 150 180 58 268 62 C302 64 316 80 318 104" fill="none" stroke="var(--b)" stroke-width="6" stroke-linecap="round"/>
      <path d="M133 352 L133 300 C131 160 180 66 262 66" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>
      <ellipse cx="130" cy="362" rx="50" ry="11" fill="var(--b)"/><ellipse cx="130" cy="362" rx="50" ry="11" ${dk(.35)}/>
      <ellipse cx="130" cy="356" rx="50" ry="11" fill="var(--b)"/><ellipse cx="118" cy="354" rx="26" ry="4" ${lt(.25)}/>
      <ellipse cx="318" cy="160" rx="60" ry="44" fill="#ffe9a8" opacity=".35"/>
      <path d="M272 150 C272 116 292 100 318 100 C344 100 364 116 364 150Z" fill="var(--a)"/>
      <path d="M318 100 C344 100 364 116 364 150 L318 150Z" ${dk(.18)}/><path d="M284 130 C288 116 298 108 310 106" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>
      <ellipse cx="318" cy="150" rx="46" ry="8" fill="#fff4cf"/><ellipse cx="318" cy="151" rx="14" ry="4" fill="#fff"/>`,

    slab: () => `${sh(200, 168)}
      <path d="M68 318 H80 L77 370 H71Z M320 318 H332 L329 370 H323Z" fill="var(--b)"/>
      <rect x="44" y="168" width="312" height="152" rx="6" fill="var(--a)"/>
      <rect x="56" y="184" width="288" height="122" fill="url(#kf)"/>
      <path d="M152 184 V306 M248 184 V306" stroke="#000" stroke-opacity=".3" stroke-width="2"/>
      <rect x="44" y="306" width="312" height="14" rx="4" ${dk(.15)}/>
      <rect x="38" y="158" width="324" height="14" rx="4" fill="var(--a)"/><rect x="38" y="158" width="324" height="5" rx="2" ${lt(.22)}/>
      <rect x="38" y="170" width="324" height="4" ${dk(.15)}/>
      <rect x="140" y="232" width="6" height="30" rx="3" fill="var(--b)"/><rect x="254" y="232" width="6" height="30" rx="3" fill="var(--b)"/>`,
  };

  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    <pattern id="kb" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="#fff" opacity=".16"/><circle cx="5.5" cy="5.2" r="1.3" fill="#000" opacity=".05"/></pattern>
    <pattern id="kf" width="14" height="10" patternUnits="userSpaceOnUse"><rect width="2" height="10" fill="#000" opacity=".16"/><rect x="2" width="3" height="10" fill="#fff" opacity=".12"/></pattern>
  </defs></svg>`;

  const pieces = [
    { id: 'orbit', name: 'Orbit', type: 'Round dining table', cat: 'Tables',
      desc: 'A round pedestal table for kitchens, cafés and meeting rooms. One column, a low cross base and plenty of room for knees.',
      dims: 'Ø 90 × H 75 cm', mat: 'Oak veneer top, powder-coated steel base',
      sizes: [['Ø 80', .92], ['Ø 90', 1], ['Ø 120', 1.1]],
      finishes: [['Black oak', '#2b2725', '#1b1b1b'], ['Natural oak', '#bf9466', '#1b1b1b'], ['Walnut', '#6e4b33', '#1b1b1b'], ['Chalk', '#ecebe6', '#c9c9c6']] },
    { id: 'cloud', name: 'Cloud', type: 'Bouclé armchair', cat: 'Seating',
      desc: 'A soft, rounded tub chair wrapped in bouclé. Deep seat, low arms, and a solid wood plinth.',
      dims: 'W 86 × D 78 × H 74 cm', mat: 'Bouclé fabric, foam over hardwood frame, oak plinth',
      sizes: [['Single', 1], ['Wide', 1.08]],
      finishes: [['Snow', '#efebe3', '#6e4b33'], ['Sand', '#d9c8ad', '#3a2f28'], ['Moss', '#7d8a6b', '#2b2725'], ['Charcoal', '#4b4846', '#1b1b1b']] },
    { id: 'pillar', name: 'Pillar', type: 'Bistro table', cat: 'Tables',
      desc: 'A café-height table on a polished column and weighted round base. Made for terraces, bars and small kitchens.',
      dims: 'Ø 70 × H 75 cm', mat: 'Compact laminate top, chrome-plated steel',
      sizes: [['Ø 60', .9], ['Ø 70', 1], ['Ø 80', 1.08]],
      finishes: [['Black / chrome', '#222121', '#a6abb0'], ['Marble / chrome', '#e9e6e0', '#a6abb0'], ['Oak / black', '#bf9466', '#1f1f1f']] },
    { id: 'nova', name: 'Nova', type: 'Dining chair', cat: 'Seating',
      desc: 'An upholstered dining chair with a rounded back. Light enough to move, made to last in restaurants and homes.',
      dims: 'W 48 × D 54 × H 84 cm', mat: 'Upholstered seat and back, solid beech legs',
      sizes: [['Standard', 1]],
      finishes: [['Linen', '#b9a68e', '#2b2725'], ['Olive', '#6f7552', '#2b2725'], ['Ink', '#2f3a4a', '#1b1b1b'], ['Blush', '#d8b4a6', '#bf9466']] },
    { id: 'lumi', name: 'Lumi', type: 'Three-seat sofa', cat: 'Seating',
      desc: 'A deep three-seater with loose back cushions and rounded arms, sized for living rooms and hotel lobbies.',
      dims: 'W 220 × D 95 × H 78 cm', mat: 'Woven fabric, feather-wrap cushions, steel legs',
      sizes: [['Two-seat', .9], ['Three-seat', 1]],
      finishes: [['Stone', '#cfc6b8', '#2b2725'], ['Sage', '#8f9a85', '#2b2725'], ['Slate', '#5b6168', '#1b1b1b'], ['Clay', '#b98d73', '#3a2f28']] },
    { id: 'mesa', name: 'Mesa', type: 'Coffee table', cat: 'Tables',
      desc: 'A low round table with a stone-look top on a fluted drum. The centre piece for a lounge or reception.',
      dims: 'Ø 100 × H 38 cm', mat: 'Sintered stone top, fluted oak base',
      sizes: [['Ø 80', .9], ['Ø 100', 1]],
      finishes: [['White stone', '#ebe7e0', '#c4a582'], ['Travertine', '#d8c3a5', '#b38f68'], ['Nero', '#34302e', '#2b2725']] },
    { id: 'rondo', name: 'Rondo', type: 'Bar stool', cat: 'Seating',
      desc: 'A counter stool with a padded round seat and a footrest ring, for kitchen islands and bars.',
      dims: 'Ø 42 × H 75 cm', mat: 'Leather-look seat, powder-coated steel frame',
      sizes: [['Counter 65', .94], ['Bar 75', 1]],
      finishes: [['Cognac', '#9a5b34', '#1f1f1f'], ['Black', '#2b2725', '#1f1f1f'], ['Cream', '#e5dccb', '#a58a5c']] },
    { id: 'slab', name: 'Slab', type: 'Fluted sideboard', cat: 'Storage',
      desc: 'A long sideboard with fluted doors and a slim top. Three cupboards with an adjustable shelf in each.',
      dims: 'W 180 × D 45 × H 78 cm', mat: 'Oak veneer, MDF fluting, steel legs',
      sizes: [['W 150', .92], ['W 180', 1]],
      finishes: [['Natural oak', '#c0966a', '#1f1f1f'], ['Walnut', '#6e4b33', '#1f1f1f'], ['Black', '#2b2827', '#1f1f1f'], ['Chalk', '#e9e7e1', '#b59a6a']] },
    { id: 'arc', name: 'Arc', type: 'Floor lamp', cat: 'Lighting',
      desc: 'An arched floor lamp that reaches over a sofa or table from a heavy round base. Takes a standard E27 bulb.',
      dims: 'H 190 × reach 120 cm', mat: 'Steel arc, spun-metal shade, marble-look base',
      sizes: [['Standard', 1]],
      finishes: [['Black', '#1f1f1f', '#1f1f1f'], ['Brass', '#b59a5a', '#9b8148'], ['White', '#ecebe6', '#2b2725']] },
  ].map((p) => ({ ...p, draw: draw[p.id] }));

  return { pieces, defs };
})();
