# KS Group Factory website

Static website for KS Group Factory (furniture, Prizren). No build step. Host the folder anywhere (GitHub Pages, Netlify, cPanel); to test locally run `python3 -m http.server` in this folder, because the 3D code is a JavaScript module and won't load from a double-clicked file (GitHub Pages, Netlify, cPanel).

## Pages
- `index.html`: home: 3D line-up, floating pieces, room planner teaser, projects
- `collection.html`: every piece in a grid with category filters (`?cat=Tables`)
- `piece.html?id=arco`: one piece: 3D turntable you can turn any way, photo, finishes, sizes, quote, "Try it in your room"
- `planner.html`: room planner: set room size, floor and walls, place pieces at real size, drag, turn, restyle, undo, share link, save picture, send the room as a quote. `planner.html?add=arco&f=0&s=1` adds a piece.
- `contact.html`: showroom and message form

## Files
- `css/style.css`: all styling
- `js/pieces.js`: the product list (names, descriptions, sizes, finishes, real height `h` in metres for the planner)
- `js/scene3d.js`: 3D furniture models (Three.js), hero line-up, piece viewer, thumbnails
- `js/planner3d.js`: the 3D room for the planner (floors, walls, dragging, camera)
- `js/common.js`: shared by every page: quote drawer, finishes, nav, forms, cursor
- `js/home.js`, `js/collection.js`, `js/piece.js`, `js/planner.js`: one per page
- `js/splash.js`: the opening animation (once per visit; add `?nosplash` to a URL to skip it). Its furniture pictures are in `images/cut/`.
- `js/vendor/`: Three.js r160 (MIT licence), bundled so the site has no outside dependencies
- The header, footer and quote drawer are repeated in each HTML page: change them in all five.

Phones and old browsers without WebGL automatically get the flat illustrated version.

## Products and photos
Products live in `js/pieces.js`: name, description, sizes, finishes and `photo` (in `images/`, cropped from the Instagram posts).
Each product also has a 3D model in `js/scene3d.js` (`BUILD`), modelled on its photo. Thumbnails and cut-outs are rendered from those models in the visitor's browser.
To add a product: add it to `pieces.js`, add a model function with the same id to `BUILD` and `KIND` in `scene3d.js`, add its notes to `BUILD_NOTES` in `common.js`, and give it a real height `h` in `pieces.js`.

## Quote and contact forms
Both open the visitor's email app addressed to info@ksgroupi.com with everything filled in. To receive form submissions without email apps, connect a form service (e.g. Formspree) in `sendMail()` in `js/common.js`.

## To confirm with the client
- Product names (Classic, Solo, Cono, …) are working names; sizes and the extra finishes beyond the photographed one are placeholders.
- Project names come from Instagram highlights ("Adler Roll" was cut off there).
- Opening hours, WhatsApp and an Albanian version can be added.
