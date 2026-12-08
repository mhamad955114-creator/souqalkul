# Project Architecture Rules

- Keep stored category, country, city, metadata keys, and option values language-neutral in behavior; localize only their displayed labels so existing listings and filters remain compatible.
- Admin-created packages live in `custom_plans`, map to a built-in base tier for badge and priority, and store `custom_plan_key` on listings so each package can apply its own two-color glow.
- Listing keyword search uses the normalized `listings.search_text` column maintained by a database trigger so Arabic spelling variants, descriptions, locations, categories, and metadata remain searchable efficiently.
- Listing publisher/contact, details/description, and location use one dedicated three-tab presentation module with display-only localization to avoid duplicate content and preserve stored listing data.
- Store localized home headline overrides in the existing public listing settings and share a query between the hero and admin editor, so saved changes appear without altering translation defaults or unrelated content.
- Keep the listing video upload limit in one shared constant that both the client-side validation and every localized warning/label read, so the enforced size and the advertised size can never drift apart.
- When a root crash's message shows React hooks resolving on a null or undefined instance (a stale pre-bundled React), recover automatically once per session by purging caches and reloading with a cache-busted URL; other root errors keep showing the manual retry card so genuine bugs are never hidden behind a reload loop.
- Android builds uploaded to Google Play must be signed with the project's own release keystore in every environment, including CI, and `versionCode`/`versionName` must increase before each new store upload so Play keeps accepting updates from the same key.
- Gate all Android artifact and release uploads on bundletool inspection of the generated AAB manifest against the explicitly expected release code and name; file names and Gradle source alone cannot prove the bundle version.
- Keep the Firebase token verifier's issuer and audience aligned with Android's Firebase project configuration; mismatches reject verified phone sessions.
- Auth forms and overlays use the visual viewport with internal scrolling, and Android explicitly uses adjustResize, so keyboards cannot clip fields outside the visible screen.
- Authentication uses its own location-detected phone country with manual override and shared international normalization, independent of the listing market selection.
- Listing image analysis (`moderate-image`) validates its suggested category, title, description, and metadata against active `category_definitions` on the server, and the client applies suggestions only to empty fields via `listingAutofill.ts`, so AI never overwrites user input or stores invalid option values.
- A plan image limit of `-1` means unlimited; compute remaining upload slots through the shared helper so unlimited plans are never blocked.
- Render listing story PNGs through the dedicated canvas helper using the current BrandContext logo and displayed price; prepare the blob before a sharing click and share native files from the cache directory to preserve mobile file permissions.
