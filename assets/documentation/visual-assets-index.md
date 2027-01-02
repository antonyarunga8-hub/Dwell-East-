# Visual assets

Every approved image in the repository. Nothing here is a mock-up or a generated picture of the app.

## Brand
[Guidelines](../brand/brand-guidelines.md): which file to use, colours, typefaces, spacing.

| Asset | Files |
|---|---|
| Logo for light backgrounds | [SVG](../brand/dwell-east-logo.svg), [PNG](../brand/dwell-east-logo.png), [JPEG](../brand/dwell-east-logo.jpg), [named copy](../brand/dwell-east-logo-light.svg) |
| Logo for dark backgrounds | [SVG](../brand/dwell-east-logo-dark.svg) |
| Symbol | [SVG](../brand/dwell-east-icon.svg), [PNG](../brand/dwell-east-icon.png), [favicon](../brand/dwell-east-favicon.ico) |
| Overview | [JPEG](../brand/dwell-east-brand-preview.jpg) |

## The same artwork inside the apps
| Where | File |
|---|---|
| Logo shapes (the source) | [`packages/design-tokens/src/brand.ts`](../../packages/design-tokens/src/brand.ts) |
| Browser tab, iPhone bookmark, sharing picture | [favicon](../../apps/web/src/app/favicon.ico), [icon](../../apps/web/src/app/icon.png), [Apple icon](../../apps/web/src/app/apple-icon.png), [sharing picture](../../apps/web/src/app/opengraph-image.png) |
| Website added to a home screen | [`apps/web/public/icons`](../../apps/web/public/icons) |
| Phone app icon and opening screen | [icon](../../apps/mobile/assets/icon.png), [Android icon](../../apps/mobile/assets/adaptive-icon.png), [opening screen](../../apps/mobile/assets/splash.png) |

`node apps/web/scripts/brand-assets.mjs --preview` rewrites all of these from the source.

## Screenshots
[Full list](../screenshots/README.md) with date, platform and limits.

| Folder | Shows |
|---|---|
| [public](../screenshots/public) | Website for visitors |
| [user](../screenshots/user) | Customer accounts and sign-in |
| [agent](../screenshots/agent) | Agent workspace |
| [admin](../screenshots/admin) | Administration, sourcing and marketing |
| [mobile](../screenshots/mobile) | Phone apps, on a simulator and an emulator |

Older pictures, from before the logo: [platform snapshots](../../documentation/platform-snapshots/README.md).
