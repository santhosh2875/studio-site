# Built by Santhosh — studio site

The owner's own showcase site. Static, no framework. Local address: http://localhost:5218 (`python tools/serve.py 5218 studio-site`).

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

## The look (v2), 18 Dec 2026

Every page uses the same look. One builder, `tools/studio/build.py`, writes all pages from `works.json`.

- Name on the site: **Santhosh**. WhatsApp number and email are in `works.json` (`site.whatsapp`, `site.email`).
- Type, as on the 25 Chalets site: Barlow Condensed (headlines, labels, buttons), Instrument Serif italic (one accent word per headline), Jost Light (text). Warm black `#0f0f0e`, cream `#f2eee7`, amber `#ffb547` (on cream `#b5650c`).
- Sections run the full width. They flip dark / light and the header follows (`data-tone`).
- Files: `assets/v2.css` (the look), `assets/site.js` (clips, planner, page change), `assets/home.js` (effects on every page plus the home sections), `assets/world.js` (globe and wall), `assets/views.js` (Showroom views), `assets/case.js` (live demo box).
- Seven services, in `MAKES` in build.py: Website Design, Website Development, E-commerce, Interactive & 3D, Brand Kits & Identity, Apps & SaaS, AI & Automation. The home list and the Services page both read from it.
- Screenshots are never cropped. `scene()` puts the desktop screenshot whole in a browser frame (`.bw`), the phone screenshot in a phone frame (`.ph`) and three more projects beside them.
- Home: globe, services (list + sticky stage), two moving rows of the work, compare slider, Nimbus floor picker, three rules, four steps, questions, footer globe.
- The globe is the top of the home page: `<section class="world" data-flow>` stays fixed behind the page. Enter, a click on the globe and every link marked `data-showroom` open the wall with the same zoom; Exit plays it backwards.
- Other pages: `/services/`, `/about/`, `/contact/`, `/free/` (covers in `assets/free/`, made from page 1 of each PDF), `/work/` (wall, feed, list) and one page per project.
- Every page ends the same way (`ending()` in build.py): the ask, the globe behind it, then the footer block (`fblock()`: contact, services, pages) sliding up over the globe. The footer has no solid background: `.fblock::before` dims and softly blurs the globe behind the words. On pages other than home the globe section has `data-foot-only` and `data-lazy`; `site.js` loads `world.js` late, so the page opens fast. On screens under 800px high or 900px wide the ending scrolls normally instead of pinning.
- Logo: the SK monogram from `brand/`. The header and footer use the inline copy `tools/studio/brand_inline.svg` (S and name take the text colour, K is amber); `assets/mark.svg` is the round tab icon and `assets/icon-180.png` the phone home-screen icon. Rebuild all of them with `tools/brand/make_logo.py`.
- Page change: a cream panel with the name comes down, then lifts off the new page (`.wipe`, in site.js).
- In `works.json`, `"hide": true` keeps a work off the whole site (Saltmarsh) and `"globe": false` keeps it off the globe and wall (Marea, Zariya). After changing these run `make_atlas.py`, then `build.py`.

## Home page sections (round 5)

- **Order and tone:** hero (dark), services (dark), showroom rows (light), compare (dark), try it (light), three rules (dark), steps and questions (light), ending (dark). Light is `--cream`.
- **Under the hero:** on home the first section starts a little below the first screen (`.home2 .hero-space`), so nothing covers the globe when the page opens. Its edge is a thin gold line (`.svc{--rim}`), not a light sheet.
- **Services:** seven cards in one grid (`CARD` and `DEMO` in build.py, `.sc` and `.dm-*` in v2.css). All cards are one dark tone with thin borders; gold is the only accent. Each card has a small demo made of CSS and real screenshots; they run only while the grid is on screen. On phones the grid has two columns: wide, two halves, wide, two halves, wide. Small phone cards show the demo and the name only.
- **Section edges:** every `.sheet` starts with a wide arc (`.sheet::before`, sizes `--arc` and `--arcR`). The last light section is cut with the same arc so the dark ending rises into it.
- **Compare and try-it:** text on one side, picture on the other. On phones compare is a tap switch and try-it has a strip of floor buttons.
- **Four steps:** on phones the steps are cards that stack (`position:sticky`, `--i` per card).
- **Not on the site:** no project counts, and no names of the tools we use. `check_site.py` fails the build if a tool name appears. About shows four promises (`PROMISES`) and a band of skills (`SKILLS`).
- **Globe sharpness:** cards are sampled a little sharper (`pick()` in world.js) and the picture sheets are saved at higher quality (`make_atlas.py`). Phones load the large sheet only when the Showroom is opened.

## Publishing

Live at https://builtbysanthosh.pages.dev (Cloudflare Pages project `builtbysanthosh`). From the project folder:

1. `python -I -X utf8 tools/studio/build.py` writes every page, plus `_headers`, `robots.txt` and `sitemap.xml`.
2. `python -I -X utf8 tools/studio/check_site.py` checks links, tags, alt text and names that must not be on the site, and prints page weights.
3. `python -I -X utf8 tools/studio/deploy_cloudflare.py` uploads the site (needs Wrangler, signed in). It leaves out `works.json`, this README, the JPEG copies of the globe pictures and the pictures of hidden works.

Speed notes: the globe pictures are WebP and carry the script's version (`?v=`), so bump `V` in build.py after `make_atlas.py`. Files under `/assets/` are cached for a week. On pages other than home the globe loads only when the ending is near. Clip covers load only when a clip is near the screen.
