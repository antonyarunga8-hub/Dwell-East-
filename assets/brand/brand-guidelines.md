# Dwell East brand guidelines

![Dwell East brand overview](dwell-east-brand-preview.jpg)

## The idea
The symbol is a **D** made of two parts. On the left is a building with a sloping roof. On the right, an arc opens to the **east** around a rising sun. The name is set in letters drawn for Dwell East, not in a typeface.

## Which file to use
| File | Use it for |
|---|---|
| [dwell-east-logo.svg](dwell-east-logo.svg) | The master logo. First choice on light backgrounds |
| [dwell-east-logo-light.svg](dwell-east-logo-light.svg) | The same logo, named for **light** backgrounds |
| [dwell-east-logo-dark.svg](dwell-east-logo-dark.svg) | **Dark** backgrounds: ivory letters |
| [dwell-east-logo.png](dwell-east-logo.png) | Transparent, 2100 px wide, where SVG is not accepted |
| [dwell-east-logo.jpg](dwell-east-logo.jpg) | On ivory with clear space, for documents and forms that only take JPEG |
| [dwell-east-icon.svg](dwell-east-icon.svg), [dwell-east-icon.png](dwell-east-icon.png) | The symbol alone: profile pictures and app lists |
| [dwell-east-favicon.ico](dwell-east-favicon.ico) | Browser tabs: 16, 32 and 48 px |

## Space and size
- Keep clear space on every side of at least **one quarter of the symbol's height**.
- Smallest full logo: **24 px** high on screen, 8 mm in print. Below that, use the symbol alone.
- Smallest symbol: **16 px**. Small icons use a version where the symbol fills more of the square.

## Colours
| Name | Hex | Use |
|---|---|---|
| Green | `#164E45` | Logo on light, main buttons, app icon |
| Deep green | `#103A35` | Footer and banners |
| Sunrise | `#F2A65A` | The sun and one highlight per screen. Never for text on white or ivory |
| Mint | `#C7E9D4` | Soft backgrounds and selected items |
| Ivory | `#F8F7F2` | Page background, logo on dark |
| Ink | `#202D2A` | Text |

Dark mode has its own lighter shades. All of them are in [`packages/design-tokens`](../../packages/design-tokens/src/index.ts).

## Backgrounds
- White, ivory, mint or another pale plain colour: green logo.
- Green, deep green or another dark plain colour: ivory logo.
- Photographs: put the logo on a plain green or ivory panel, not straight onto the picture.

## Typefaces
- **Manrope** for headings, weight 700 or 800.
- **Inter** for everything else, weight 400 to 600.

Both are open fonts from Google Fonts. Do not type the logo's name in either of them: use the logo file.

## In writing
Write **Dwell East**, two words, each with one capital. Capitals throughout are only for the logo. `dwell-east` is for file and package names.

## Do not
- Stretch, tilt, outline or add a shadow or gradient.
- Change the colours, or colour the sun anything but Sunrise.
- Move the parts, or rebuild the name in another typeface.
- Place the green logo on a dark background, or the ivory one on a light background.

## Changing or exporting the logo
The shapes live in one place, [`packages/design-tokens/src/brand.ts`](../../packages/design-tokens/src/brand.ts). The website draws them directly. This command rewrites every file here, the website icons and the phone app icons:

```
node apps/web/scripts/brand-assets.mjs --preview
```

The design is original, but nobody has searched trademark registers. Do that before registering it or printing at scale.
