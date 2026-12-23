# Phase 0 — Discovery report

**Workspace:** `C:\Users\anton\OneDrive\Documents\Dwell East` (inside OneDrive).

## Starting state
- The only existing file was `Dwell East.pdf` (master blueprint). It was preserved and moved to `documentation/reference/Dwell East Master Blueprint v2.pdf`.
- The folder was not a git repository. `git init -b main` was run and the remote set to `https://github.com/antonyarunga8-hub/Dwell-East-.git` (empty remote). **Nothing has been committed or pushed.**

## Tooling found
| Tool | Status |
|---|---|
| Node.js | 26.15 (the project targets ≥22; CI uses 22) |
| pnpm | 10.34 |
| Git | 2.56 |
| Java | 17 (the Firebase emulator needs 21) |
| Firebase CLI | not installed (used via `npx firebase-tools` when needed) |
| EAS CLI / Expo account | not installed / unknown |
| Android SDK / emulator | not installed |
| Xcode | not available (Windows) |
| GitHub CLI | not installed |
| Browsers | Microsoft Edge (used for e2e) |

## Credentials and accounts
None were found or provided: Firebase, Daraja, WhatsApp/Meta, email provider, hosting, domain, Apple Developer, Google Play, Expo. Nothing was created.

## Risks noted
- **OneDrive sync:** `node_modules` and build output inside OneDrive slow installs a lot (the first install took about 47 minutes) and can lock files. Move the repo outside OneDrive (for example `C:\dev\dwell-east`), or exclude `node_modules`/`.next` from sync. Verified 2026-12-23: OneDrive also turns some `node_modules` files into reparse points that Metro skips, so `expo export` fails here with "Unable to resolve module firebase/auth" but succeeds in a copy outside OneDrive.
- Network throughput to the npm registry was low (warnings under 50 KiB/s).
