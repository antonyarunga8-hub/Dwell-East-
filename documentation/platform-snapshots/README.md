# Platform snapshots

Real pages, rendered in a browser and saved as JPEG. Nothing here is a mock-up, an edited picture or a generated image. The full list, with the build and date, is in [evidence/index.md](evidence/index.md).

The platform has no real listings, customers or campaigns yet, so these pictures show its genuine **empty states**. No example data was added to make them look busier.

| Folder | Contents |
|---|---|
| `web/` | One folder per area, at desktop width |
| `responsive/` | The same six pages at 1440, 768 and 390 px |
| `accessibility/` | Keyboard focus, form errors, dark colours and 200% zoom |
| `workflows/` | Steps that can be shown without inventing records |
| `android/`, `ios/` | **Empty.** Each has a note saying what is needed |

## What is missing, and why
| Missing | Reason | What would allow it |
|---|---|---|
| Android and iOS apps | This PC has no Android SDK, emulator or connected phone, and iOS needs a Mac. Neither app has ever run on a device | See `android/README.md` and `ios/README.md` |
| Property details, gallery, similar homes | They need a real, authorised listing. Only labelled test listings exist | The first approved listing |
| Filled CRM, viewing, payment, campaign and results screens | They would need invented people, homes or figures | Real use on staging or production |
| CMS editor and published pages | Would need invented content | The first real page |
| Sign-in and sign-up | The local build shows a developer sign-in picker that real users never see | A Firebase staging project |
| Admin dashboard, user list and audit log | They count or list the test accounts, which are not real users | Staging with real staff accounts |
| Staging and production | Nothing is deployed | Hosting and Firebase |

The workflows that these pictures cannot show are covered by automated browser tests, using labelled test data that is never saved here. See `../TEST_RESULTS.md`.

## Taking them again
Build the test version, start it with an empty in-memory store, then:

```
E2E_CHANNEL=msedge node apps/web/scripts/snapshots.mjs http://localhost:3100
node apps/web/scripts/snapshot-index.mjs
```

The script refuses to run against any other environment, or against a server that holds test listings.
