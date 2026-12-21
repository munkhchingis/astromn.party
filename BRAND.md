# АСТРО-МАРТ / AstroMN brand style

Taken from the АСТРО-МАРТ shop poster. The website (AstroMN) and printed material share one look:
a deep night sky, clean white type and one warm amber accent. Design tokens live at the top of
`style.css`; use the token names and avoid raw hex values.

## Names
- **АСТРО-МАРТ** is the shop and the company. It appears in the © line, on print and on social media.
- **AstroMN** is the website. The logo is a lockup: the uppercase wordmark "ASTRO" (white) +
  "MN" (amber) in Montserrat, with the tagline "Ододтой ойрхон" underneath in small, widely
  spaced capitals. It appears in the header and the footer.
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
Two open-licensed (OFL) fonts, self-hosted in `assets/fonts/` (Latin + Cyrillic subsets), so the
site makes no requests to outside font services.
- **Montserrat** (`--font-display`, weights 600–800): wordmark, hero headline, section titles
  and prices. Wide geometric capitals, close to the poster's "АСТРО-МАРТ" letters. It also has the
  tögrög sign ₮.
- **Golos Text** (`--font-body`, 400–700): everything else. It was designed for Cyrillic, so the
  Mongolian Ө/Ү read naturally. It has no ₮ glyph, which is why prices use Montserrat.
- **Hero headline:** Montserrat 700, uppercase, `clamp(26px, 3.6vw, 48px)`.
- **Section titles:** Montserrat 600, uppercase.
- **Tagline:** 9.5–13px, uppercase, letter spacing `.42em` (`--tracking-tagline`).
- **Body:** 16px / 1.55. Card titles and buttons use normal case, weight 700.
- Any new font must include Ө, ө, Ү, ү (U+04E8/9, U+04AE/F). Unbounded, Jost and Dela Gothic
  One were tested and lack them.

## Shapes and components
- **Radius:** 12px (`--radius`) for cards, panels and the ad area; 9px for buttons.
- **Cards:** `--panel` with a 1px `--line` border; the border turns amber (`--accent-line`) on hover.
- **Buttons:** the primary button is amber with `--accent-ink` text; outline buttons are dark with
  a `--line-strong` border.
- **Hero:** left-aligned. Headline, one sentence and one primary action. No eyebrow above it.
- **Lists of text** (observing tips) use an editorial list with rules (title | summary | action),
  not a grid of identical cards.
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
