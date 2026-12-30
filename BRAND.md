# АСТРО-МАРТ / AstroMN brand style

Taken from the АСТРО-МАРТ shop poster, set as an **observatory logbook**. The website (AstroMN) and printed material share one look:
a deep night sky, clean white type and one warm amber accent. Design tokens live at the top of
`public/style.css`; use the token names and avoid raw hex values.

## Names
- **АСТРО-МАРТ** is the shop and the company. It appears in the © line, on print and on social media.
- **Logo** (supplied by the shop): a white bear carrying the Big Dipper in deep purple (Ursa Major),
  then the wordmark "АСТРО-" (white) + "МАРТ" (lavender `--logo-lavender` #b9a9f9) and the tagline
  "Монголын тэнгэрээс орчлон ертөнц рүү" (`--logo-lavender-soft`). The bear is `public/assets/logo-bear.svg`
  (traced from the supplied PNG); the wordmark is live text in Golos Text 700. The browser-tab icon
  is the bear on navy (`public/assets/logo-mark.svg`). Lavender belongs to the logo only; amber stays the
  site accent. The site address and page titles still say AstroMN.
- **Headline:** "Одоор хоббигоо эхэл, орчлонг тань!" Only the key word ("хоббигоо") is amber.
- **Slogan:** "Оддыг ажиглая, мэдлэгээ хуваалцъя!" in amber italic, between thin amber rules (footer).

## Color
| Token | Value | Use |
|---|---|---|
| `--bg` | `#060a17` | Page background (night sky) |
| `--bg-deep` | `#03060e` | Header, footer band, inputs |
| `--panel` / `--panel-2` | `#0b1328` / `#111c37` | Cards and panels / hover |
| `--line` / `--line-strong` | `#1d2945` / `#34425f` | Card borders / input and button borders |
| `--white` | `#f5f7fc` | Headings, main text |
| `--text-soft` | `#cfd6e6` | Intro text, navigation |
| `--muted` | `#a7b2c8` | Secondary text (4.5:1 or more on all panels) |
| `--accent` | `#f5a524` | Amber: primary button, prices, key word, icons, slogan |
| `--accent-hi` | `#ffbb47` | Amber hover |
| `--accent-ink` | `#1a1203` | Text on amber |
| `--accent-soft` / `--accent-line` | amber 10% / `#7a5416` | Selected states, hover borders, rules |

Use amber sparingly: one key word per headline, one primary button per area, plus prices and
icons. Red stays reserved for "live" and delete actions. The Bortle colors are a data scale,
not brand colors.

## Type
Two open-licensed (OFL) fonts, self-hosted in `public/assets/fonts/` (Latin + Cyrillic subsets), so the
site makes no requests to outside font services.
- **Montserrat** (`--font-display`, weights 600–800): wordmark, hero headline, section titles
  and prices. Wide geometric capitals, close to the poster's "АСТРО-МАРТ" letters. It also has the
  tögrög sign ₮.
- **Golos Text** (`--font-body`, 400–700): everything else. It was designed for Cyrillic, so the
  Mongolian Ө/Ү read naturally. It has no ₮ glyph, which is why prices use Montserrat.
- **Hero headline:** Montserrat 700, uppercase, `clamp(26px, 3.6vw, 48px)`.
- **Section titles:** Montserrat 600, uppercase.
- **Tagline:** 9.5–13px, uppercase, letter spacing `.42em` (`--tracking-tagline`).
- **IBM Plex Mono** (`--font-mono`, 500): logbook readings only: section numbers, coordinates,
  time, Moon phase, dates, locations and Bortle tags. Never for body text.
- **Body:** 16px / 1.55. Card titles and buttons use normal case, weight 700.
- Any new font must include Ө, ө, Ү, ү (U+04E8/9, U+04AE/F). Unbounded, Jost and Dela Gothic
  One were tested and lack them.

## Identity: the observatory logbook
- **Sections are logbook entries:** a full-width hairline rule, then a catalogue number in amber
  mono ("01", "02" …) before the uppercase title.
- **Tonight's sky readout** under the hero: Ulaanbaatar coordinates (47°55′ N · 106°55′ E), local
  time, Moon illumination and phase, and days to the next dark (new-Moon) sky. These are
  calculated in the browser from the mean lunar month, are accurate to about a day, and are
  shown with "≈". Never put made-up figures here.
- **The gallery leads:** the newest piece spans two columns. Captions read like observation
  notes: title, author, then location · Bortle in mono.

## Motion
- Homepage background: the admin's hero videos, always starting with the one marked "plays first". It does not change between visits.
- Behind the page: a sparse star field that twinkles and turns once every 90 minutes. Paused when the tab is hidden.
- The free-photo slideshow starts on a random photo.
- "Reduce motion": no video (still space photo), still stars.
- **New Year season (15 Dec – 15 Jan, automatic; gone from 16 Jan):** the logo bear wears a Santa hat
  (`public/assets/logo-bear-hat.svg`), sparse snowflakes fall over the page and settle in a growing layer on
  top of the footer. With "reduce motion" no snow falls but the layer is shown. Test outside the
  season with `?season=newyear`; turn it off with `?season=off`.

## Navigation
- **Views, not one long page.** The homepage is split into tabs: Галерей (default, with the hero),
  Дэлгүүр, Ажиглалт (tips + challenges; the "Одот тэнгэр" sky map opens from its heading),
  Бодлого (this week's problem + archive), Тоглоом (the game) and Мэдээ (news + live stream).
  A section joins a tab with `data-view="<tab>"`; app.js does the rest. Section numbers restart
  at 01 in each tab. Six tabs is the most the phone tab bar holds at 390px.
- **Header:** sticky. On desktop its menu is the tab bar, the current tab underlined in amber.
  On phones the menu is a bottom tab bar (text only, amber rule on top of the current tab) and
  the header keeps only the logo.
- **Side columns** (news, live stream, free photo) stay beside every tab on wide screens; below
  1280px they belong to tabs and the Мэдээ tab appears.
- Section links (`#videos`, `#challenges`, `#problem=<id>`) still work and open the right tab.

## Shapes and components
- **Radius:** square. `--radius: 0` for cards and panels, `--radius-sm: 2px` for controls. The
  only round shape is the Bortle color dot, because its color carries data.
- **Side columns:** no boxes, just a 2px amber tab rule on top.
- **Cards:** shop items keep a 1px `--line` box; the border turns amber (`--accent-line`) on
  hover. Gallery items have no box at all: image, then caption.
- **Buttons:** the primary button is amber with `--accent-ink` text; outline buttons are dark with
  a `--line-strong` border.
- **Hero:** left-aligned. Headline, one sentence and one primary action. No eyebrow above it.
- **Lists of text** (observing tips, observing challenges) use an editorial list with rules
  (label in mono | title + summary | action), not a grid of identical cards. Problems keep their
  card grid, because each card carries two actions (solve, discuss).
- **Telescope popup:** photo and thumbnails beside the price (amber, Montserrat), at most three key
  figures (optical design, aperture, focal length) and one primary "Захиалах" (left out when the
  stock badge says sold out). The full spec sheet follows as a ruled table (mono key | value) under
  a sticky heading with the A−/A+ reading-size control. Ordering and comments fold open with a mono +/−.
  "захиалгаар" in a product name shows as an outlined mono tag, never as part of the name.
- **Observing-tip diagrams:** line drawings in `--line` strokes with at most two amber elements (the
  thing to look at, and one reading). The list shows them without labels.
- **Links** look like links at rest (underline in `--accent-line`), not only on hover.
- **Icons:** none beside a label that already says the same thing. A line icon may stand in for
  missing imagery (the shop's telescope placeholder). Never emoji.
- **Footer:** a dark band with amber small-caps labels (address, phone, social media) and the slogan.

## Voice
Short, warm and direct, in Mongolian. Say what happens ("Захиалга бүртгэх"), not marketing
filler. Never invent numbers, reviews or claims. Product and service promises such as warranty
or delivery appear only when the shop actually offers them.

## Don't
- Purple, indigo or violet gradients, glowing blobs, or "BETA" badges. Gradients appear only as
  the dark overlay that keeps hero text readable.
- Inter, Roboto, Arial or system-ui as the brand voice.
- A centered eyebrow + headline + two buttons hero, or 3-column icon-title-text card grids.
- A border and a shadow on the same element (pick one or neither; this site uses borders).
- Invented metrics, testimonials, fake logos, or fake browser or phone frames.
- Redundant icons next to labels, and anything that scrolls sideways.
- More than one accent color, or amber body text.
- Emoji or unicode symbols as icons or logo marks.
- Illustrations or sample images presented as members' astrophotography.
