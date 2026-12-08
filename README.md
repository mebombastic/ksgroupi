# KS Group Factory website

Static website for KS Group Factory (furniture, Prizren). No build step. Host the folder anywhere (GitHub Pages, Netlify, cPanel); to test locally run `python3 -m http.server` in this folder, because the 3D code is a JavaScript module and won't load from a double-clicked file (GitHub Pages, Netlify, cPanel).

## Files
- `index.html`: page sections (hero line-up, collection, piece details, floating pieces, projects, showroom/contact, quote drawer)
- `css/style.css`: all styling
- `js/pieces.js`: the product list (names, descriptions, sizes, finishes) and the drawings
- `js/scene3d.js`: real-time 3D furniture (Three.js): the hero line-up with motion trails, the "Look closer" zoom with info dots, and the turntable viewer
- `js/app.js`: page behaviour: line-up, rail, 3D stream, quote list, forms, cursor
- `js/vendor/`: Three.js r160 (MIT licence), bundled so the site has no outside dependencies

Phones and old browsers without WebGL automatically get the flat illustrated version.

## Products and photos
Products live in `js/pieces.js`: name, description, sizes, finishes and `photo` (in `images/`, cropped from the Instagram posts).
Each product also has a 3D model in `js/scene3d.js` (`BUILD`), modelled on its photo. Thumbnails and cut-outs are rendered from those models in the visitor's browser.
To add a product: add it to `pieces.js`, add a model function with the same id to `BUILD` and `KIND` in `scene3d.js`, and add its notes to `BUILD_NOTES` in `app.js`.

## Quote and contact forms
Both open the visitor's email app addressed to info@ksgroupi.com with everything filled in. To receive form submissions without email apps, connect a form service (e.g. Formspree) in `sendMail()` in `js/app.js`.

## To confirm with the client
- Product names (Classic, Solo, Cono, …) are working names; sizes and the extra finishes beyond the photographed one are placeholders.
- Project names come from Instagram highlights ("Adler Roll" was cut off there).
- Opening hours, WhatsApp and an Albanian version can be added.
