# Built by Santhosh — studio site

The owner's own showcase site. Static, no framework. Local address: http://localhost:5218 (`python tools/serve.py 5218 studio-site`, or the "studio-site" entry in `.claude/launch.json`).

## How it works
Motion copies the reference playground's own numbers:
- **Home = the Showroom only.** Intro: the globe rises from below (1.6 s), cards pop in at random (1.3 s), it whirls and slows, leans back; the title rises with it.
- **Enter** (button, scroll down, swipe up, Space/Enter/↓): 2 s zoom; the globe grows, flattens and the spin glides on to the home spot of the wall.
- **Wall**: drag 1:1 with a throw (slows ×0.94 a frame), smoothed wheel, arrow keys step one card, slow drift when idle, and the wall **bends into a curve when moved fast** and springs back.
- Cards in the reference style: dark card, 10 px corners, picture inset 7 px with 6 px corners, serif title and a small line; mostly narrow columns with a wide one now and then. Hover zooms the picture 4 %.
- Click a card = quick look. Filters rebuild the wall with one type (cards fade and grow in from the middle). **Exit** (ours) plays the zoom backwards to the globe.
- **Page change**: a light panel comes down from the top with a slanted edge (0.9 s), the next page rises up under the same edge (`assets/site.js`).
- /work/ opens straight on the wall (plus Feed and List). `/work/#ondine` centres that work.
- Engine: `assets/world.js` (WebGL2, one card sheet). No WebGL2: a simple grid of pictures.

## Rebuild
1. Screenshots: `python tools/serve_all.py 5170` then `python -I -X utf8 tools/studio/capture.py` (→ `tools/studio/shots/`).
2. Pictures and clips: `python -I -X utf8 tools/studio/make_assets.py`.
3. Card sheet for the globe/wall: `python -I -X utf8 tools/studio/make_atlas.py` (→ `assets/world/atlas.jpg`, `atlas-s.jpg`, `cards.json`).
4. Pages: `python -I -X utf8 tools/studio/build.py` (all text lives in `works.json` and `build.py`). Bump `V` in build.py after changing CSS/JS.

## Owner to-dos
- WhatsApp number (`works.json` → `site.whatsapp`; empty = buttons go to Instagram DM).
- Prices on Services, the About wording, the domain.
- GitHub Pages for works with no live link yet (only with the owner's yes).
- Publishing this site online (only with the owner's yes).

