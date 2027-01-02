# Mobile builds (Expo SDK 58, Android and iOS)

The app is in `apps/mobile`. It is native (React Native with Expo Router) and uses the same `/api/v1` as the website.

**State on 2026-12-29:** the build pipeline is written but **has never run**. No iOS or Android build exists, and the app has never run on a phone or simulator. On this PC, the settings load, both JavaScript bundles build and the native Android project is created.

## Which build service
| | GitHub Actions | Expo EAS |
|---|---|---|
| Use it for | Simulator and emulator builds, and screenshots | Signed builds for phones, TestFlight and the stores |
| Cost | [Free on standard runners for a public repository](https://docs.github.com/en/billing/reference/actions-runner-pricing), which this is. In a private one, macOS is $0.062 a minute | [Free plan: 15 Android and 15 iOS builds a month](https://expo.dev/pricing), slow queue. Starter is $19 a month |
| Account | None needed beyond GitHub | An Expo account. Stores also need Apple and Google accounts |
| Signing keys | None. Nothing it makes can be put in a store | Kept encrypted by Expo, or supplied by you |
| Our code | Already there | Uploaded to Expo for each build |
| Upkeep | We maintain the workflow and its Xcode version | Expo maintains the machines |

**Recommendation: use both.** GitHub proves for free that the app builds and opens. EAS is added when the Apple and Google accounts exist. A Mac is not needed for either.

Expo SDK 58 needs [Xcode 26.4 or later](https://docs.expo.dev/versions/v58.0.0). GitHub's `macos-26` machine had [Xcode 26.6 as its default](https://github.com/actions/runner-images/blob/main/images/macos/macos-26-arm64-Readme.md) on 2026-12-29, and the workflow stops if it is older than 26.4.

## Test builds on GitHub
`.github/workflows/mobile.yml` starts only by hand: Actions, **Mobile builds**, Run workflow. It appears there once the file is on `main`.

1. Installs packages and stops if the lockfile is out of date.
2. Checks the app settings, the package versions, types and tests. There is no lint step because the project defines no lint rules.
3. Builds the iOS app for the simulator without signing, and an Android APK for the emulator.
4. Starts an empty copy of the website on the same machine, opens the app and photographs the five public tabs.
5. Keeps the build, its logs, the pictures and `build-info.json` for 30 days, also when a later step fails.

**Not proven until the first run:** that the native projects compile, that the app opens and reaches the website, and that Maestro saves its pictures where the script looks.

`build-info.json` holds the commit, run link, version, build number, Expo, React Native and Xcode versions, device and file checksums.

**These builds must not be given to anyone.** The iOS one runs only in a simulator. The Android one is signed with a public debug key and may use plain HTTP.

## Signed builds on EAS
| Profile | Makes | Goes to | Command (in `apps/mobile`) |
|---|---|---|---|
| `development` | App with developer tools | A developer's own phone | `eas build --profile development` |
| `simulator` | iOS simulator app | A Mac | `eas build -p ios --profile simulator` |
| `testing` | Android APK, or iOS for registered phones | A few testers | `eas build -p android --profile testing` |
| `preview` | Store-signed build | TestFlight and Google Play internal testing | `eas build --profile preview`, then `eas submit --profile preview` |
| `production` | Store-signed build | App Store and Google Play review | `eas build --profile production`, then `eas submit` |

EAS counts build numbers for `preview` and `production` by itself. The version people see (`0.1.0`) is changed by hand in `app.config.ts`.

## Before the first signed build (account owner)
1. Confirm the app identifier. `com.dwelleast.app` is a proposal and cannot change after release.
2. Create an Expo account and run `eas init` in `apps/mobile`. Put the project id in `EAS_PROJECT_ID`.
3. **Apple:** join the Apple Developer Program (yearly fee). Let EAS create the certificate and profile when it asks you to sign in. Add an APNs key for notifications.
4. **Google:** open a Play Console account (one-off fee). Let EAS create the upload key. Add FCM credentials for notifications.
5. Set the `EXPO_PUBLIC_*` values for each profile in EAS. The app needs the address of a staging server; there is none yet.
6. Never put a certificate, key, profile or password in the repository.

## Release procedure
1. CI is green on the commit. Run **Mobile builds** on it and look at the pictures.
2. Raise the version in `app.config.ts` and commit.
3. Build and submit `preview`. Testers use TestFlight or internal testing on real phones: sign in, search, enquire, book a viewing, open a notification and open a link.
4. Record the result in `documentation/platform-snapshots/ios/` or `android/`.
5. Build `production` from the same commit, submit it, and release in stages.
6. **If it goes wrong:** pause the staged release and ship a fixed build. A store build cannot be taken back from phones.

## Recording evidence
Copy pictures from the workflow into `platform-snapshots/ios/` or `android/` with a row in that folder's README: build number, commit, profile, Xcode and Expo versions, device, result, date and status. Say **simulator** or **emulator** when that is what it was. It is not proof for a real phone.

## On your own computer
```
pnpm install
pnpm dev:web      # website and API on :3000
pnpm dev:mobile   # then press a (Android) or i (iOS, Mac only)
```
Copy the `EXPO_PUBLIC_*` lines of `.env.example` to `apps/mobile/.env` first. The Android emulator reaches the PC at `http://10.0.2.2:3000`.

**If Metro stops with `EINVAL: readlink`:** some files in `node_modules` are marked by OneDrive. Delete `node_modules` and run `pnpm install`.

## Links into the app
- `dwelleast://property/<slug>` always works.
- Website links open the app when `EXPO_PUBLIC_SITE_URL` is set and the site serves `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association`. Both need the real signing identifiers and return 404 until then.

## Store listing: still needed
Screenshots with real homes, privacy policy address, Google's data-safety form, Apple's privacy labels, support address, and age rating. The app icon and opening screen use the official logo, exported by `apps/web/scripts/brand-assets.mjs`. They have not been seen on a phone yet.
