# KS Group Factory website

Static website for KS Group Factory (furniture, Prizren). No build step: open `index.html` or host the folder anywhere (GitHub Pages, Netlify, cPanel).

## Files
- `index.html`: page sections (hero line-up, collection, piece details, floating pieces, projects, showroom/contact, quote drawer)
- `css/style.css`: all styling
- `js/pieces.js`: the product list (names, descriptions, sizes, finishes) and the drawings
- `js/app.js`: animations, quote list, forms

## Adding real product photos
1. Put cut-out photos (PNG with transparent background, square, ~1200px) in `images/`.
2. In `js/pieces.js`, add `img: 'images/orbit.png'` to that piece.
The site uses the photo everywhere instead of the drawing. Finish swatches still appear, but only recolour drawings, so add one photo per finish if needed.

## Quote and contact forms
Both open the visitor's email app addressed to info@ksgroupi.com with everything filled in. To receive form submissions without email apps, connect a form service (e.g. Formspree) in `sendMail()` in `js/app.js`.

## To confirm with the client
- Product names, sizes, materials and finishes are placeholders.
- Project names come from Instagram highlights ("Adler Roll" was cut off there).
- Opening hours, WhatsApp and an Albanian version can be added.
