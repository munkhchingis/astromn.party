# АСТРО-МАРТ / AstroMN brand style

Taken from the АСТРО-МАРТ shop poster, set as an **observatory logbook**, with the soft rounded
shapes of the site's newer parts (game panel, admin, stock label, music box). The website (AstroMN)
and printed material share one look: a deep night sky, clean white type and warm amber as the
shop's accent. On the website each tab has its own highlight color (see Color). Design tokens
live at the top of `public/style.css`; use the token names and avoid raw hex values.

## Names
- **АСТРО-МАРТ** is the shop and the company. It appears in the © line, on print and on social media.
- **Logo** (supplied by the shop): a white bear carrying the Big Dipper in deep purple (Ursa Major),
  then the wordmark "АСТРО-" (white) + "МАРТ" (lavender `--logo-lavender` #b9a9f9) and the tagline
  "Монголын тэнгэрээс орчлон ертөнц рүү" (`--logo-lavender-soft`). The bear is `public/assets/logo-bear.svg`
  (traced from the supplied PNG); the wordmark is live text in Golos Text 700. The browser-tab icon
  is the bear on navy (`public/assets/logo-mark.svg`). Lavender is the logo's color and also the
  Галерей tab's highlight; amber is the shop's. The site address and page titles still say AstroMN.
- **Headline:** "Одоор хоббигоо эхэл, орчлонг тань!" Only the key word ("хоббигоо") is in the accent
  color (lavender on the site, where the hero sits in Галерей; amber on print).
- **Slogan:** "Оддыг ажиглая, мэдлэгээ хуваалцъя!" in accent italic, between thin accent rules (footer).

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
| `--accent` | `#f5a524` | Accent: primary button, prices, key word, icons, slogan (amber by default) |
| `--accent-hi` | `#ffbb47` | Accent hover, accent text on dark |
| `--accent-ink` | `#1a1203` | Text on the accent |
| `--accent-soft` / `--accent-line` | accent 15% / `#7a5416` | Selected states, tags, hover borders, rules |
| `--amber` / `--amber-hi` / `--amber-soft` | `#f5a524` / `#ffbb47` / 12% | "Waiting" states on every tab (answer not released yet) |

**One highlight per tab.** app.js puts the open tab on `<html data-tab="…">` and style.css swaps the
`--accent` family, so the tab marker, buttons, tags, panel titles, header rule and footer all
take that tab's color and tell the visitor where they are. The colors come from main's palette:

| Tab | Highlight | From |
|---|---|---|
| Галерей | `#b9a9f9` lavender | the logo |
| Дэлгүүр | `#f5a524` amber | the brand accent; prices stay amber |
| Ажиглалт | `#6cc4ff` sky blue | the admin charts |
| Бодлого | `#6fe3c6` mint | the game and the stock label |
| Тоглоом | `#ff9a76` coral | the game's sunset sky |
| Мэдээ | `#f59ab5` pink | the admin charts |

Within a tab, use its highlight sparingly: one key word per headline, one primary button per area,
plus prices and icons. Red stays reserved for "live" and delete actions. The Bortle colors and
the stock label's colors (available, sold out) are data, not highlights.

## Type
Two open-licensed (OFL) fonts, self-hosted in `public/assets/fonts/` (Latin + Cyrillic subsets), so the
site makes no requests to outside font services.
- **Montserrat** (`--font-display`, weights 600–800): wordmark, hero headline, section titles
  and prices. Wide geometric capitals, close to the poster's "АСТРО-МАРТ" letters. It also has the
  tögrög sign ₮.
- **Golos Text** (`--font-body`, 400–700): everything else. It was designed for Cyrillic, so the
  Mongolian Ө/Ү read naturally. It has no ₮ glyph, which is why prices use Montserrat.
- **Capitals belong to the poster:** only the wordmark, the tagline and the hero headline are
  uppercase. Everything else, including section titles, panel titles, labels, spec keys, captions
  and footer labels, is sentence case. No tracked all-caps labels. The one exception is the red
  "ШУУД" live marker.
- **Hero headline:** Montserrat 700, uppercase, `clamp(26px, 3.6vw, 48px)`.
- **Section titles:** Montserrat 700, sentence case, `clamp(22px, 2.6vw, 30px)`. Side-panel titles
  16px in the tab's color.
- **Tagline:** 9.5–13px, uppercase, letter spacing `.42em` (`--tracking-tagline`).
- **IBM Plex Mono** (`--font-mono`, 500): instrument readings only, meaning the hero's coordinates and clock
  (and readings inside tip diagrams). Dates, times in lists, gallery captions and spec keys use
  Golos Text with tabular figures; Mongolian words are never set in mono.
- **Body:** 16px / 1.55. Card titles and buttons use normal case, weight 700.
- Any new font must include Ө, ө, Ү, ү (U+04E8/9, U+04AE/F). Unbounded, Jost and Dela Gothic
  One were tested and lack them.

## Identity: the observatory logbook
- **Sections** start under a full-width hairline rule. No "01 / 02" numbers: the sections are not
  a sequence.
- **Tonight's sky readout** under the hero: Ulaanbaatar coordinates (47°55′ N · 106°55′ E), local
  time, Moon illumination and phase, and days to the next dark (new-Moon) sky. These are
  calculated in the browser from the mean lunar month, are accurate to about a day, and are
  shown with "≈". Never put made-up figures here.
- **Tonight's Moon is the signature.** Beside the phase sits a 48px disc drawn from the same
  calculation (`moonPath` in app.js): lit on the right while waxing and on the left while waning, as
  seen from Mongolia. It is the one decorative flourish on the page; don't add others next to it.
  The readout is two rows of two, and one row of four once the hero's text column is 760px wide
  (a container query, because the New Year music box can narrow it at any screen size).
- **The gallery leads:** the newest piece spans two columns. Captions read like observation
  notes: title, author, then location · Bortle.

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
  Бодлого (every problem, open to solve any time; the newest are tagged "Шинэ" and come first),
  Тоглоом (the game) and Мэдээ (news + live stream).
  A section joins a tab with `data-view="<tab>"`; app.js does the rest. Six tabs is the most the
  phone tab bar holds at 390px.
- **Header:** sticky, with a bottom rule in the tab's color. On desktop its menu is the tab bar;
  the current tab sits on a soft pill in its color. On phones the menu is a bottom tab bar (text
  only, the same pill) and the header keeps only the logo.
- **Side columns** (news, live stream, free photo) stay beside every tab on wide screens; below
  1280px they belong to tabs and the Мэдээ tab appears.
- **Short screens** (phones held sideways, under 500px tall): the header scrolls away instead of
  staying on top.
- Section links (`#videos`, `#challenges`, `#problem=<id>`) still work and open the right tab.

## Shapes and components
- **Radius:** rounded, as in main's newer parts. `--radius: 16px` for cards, panels and popups,
  `--radius-sm: 10px` for buttons, inputs, photos inside a popup and diagrams, `--radius-pill` for tags.
- **Tags** (level, instrument, "захиалгаар", "Шинэ", answer state) are soft pills like the stock
  label: the tab color at 15% behind `--accent-hi` text, Golos Text 650, normal case. "Шинэ" is the
  one solid pill.
- **Side columns:** rounded `--panel` boxes with a `--line` border; the title in the tab's color.
- **Cards:** shop items keep a 1px `--line` box; the border turns to `--accent-line` on hover.
  Gallery items have no box at all: rounded image, then caption.
- **Buttons:** the primary button is the tab's color with `--accent-ink` text; outline buttons are
  dark with a `--line-strong` border.
- **Hero:** left-aligned. Headline, one sentence and one primary action. No eyebrow above it.
- **Lists of text** (observing tips, observing challenges) use an editorial list with rules
  (muted label | title + summary | action), not a grid of identical cards. Problems keep their
  card grid, because each card carries two actions (solve, discuss).
- **Telescope popup:** photo and thumbnails beside the price (amber, Montserrat), at most three key
  figures (optical design, aperture, focal length) and one primary "Захиалах" (left out when the
  stock badge says sold out). The full spec sheet follows as a ruled table (muted key | value) under
  a sticky heading with the A−/A+ reading-size control. Ordering and comments fold open with a mono +/−.
  "захиалгаар" in a product name shows as a pill tag, never as part of the name. The popup stays
  in the middle of the screen wherever the page is scrolled.
- **Observing-tip diagrams:** line drawings in `--line` strokes with at most two accent elements (the
  thing to look at, and one reading). The list shows them without labels.
- **Links** look like links at rest (underline in `--accent-line`), not only on hover.
- **Icons:** none beside a label that already says the same thing. A line icon may stand in for
  missing imagery (the shop's telescope placeholder). Never emoji.
- **Footer:** a dark band with short sentence-case labels in the tab's color (address, phone, social media) and the slogan.
- **The game panel** (Тоглоом) is its own little world: its purple gradient, round step buttons and
  bright controls stay as they are.

## Voice
Short, warm and direct, in Mongolian. Say what happens ("Захиалга бүртгэх"), not marketing
filler. Never invent numbers, reviews or claims. Product and service promises such as warranty
or delivery appear only when the shop actually offers them.

## Don't
- Purple, indigo or violet gradients, glowing blobs, or "BETA" badges. Gradients appear only as
  the dark overlay that keeps hero text readable, and inside the game panel.
- Inter, Roboto, Arial or system-ui as the brand voice.
- A centered eyebrow + headline + two buttons hero, or 3-column icon-title-text card grids.
- A border and a shadow on the same element (pick one or neither; this site uses borders).
- Invented metrics, testimonials, fake logos, or fake browser or phone frames.
- Redundant icons next to labels, and anything that scrolls sideways.
- More than one highlight color within a tab (besides amber "waiting" and data colors), or
  highlight-colored body text.
- Emoji or unicode symbols as icons or logo marks.
- Numbered markers ("01", "02") on anything that is not a real sequence of steps, tracked
  all-caps labels above headings, or mono type on ordinary dates and Mongolian words.
- Illustrations or sample images presented as members' astrophotography.
