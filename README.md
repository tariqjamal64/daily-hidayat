# Daily Hidayat — ڈیلی ہدایت

One authentic **Quranic ayah** and one **Sahih hadith** every day — Arabic text with harakat, Urdu translation, full references, audio recitation, bookmarks, search, sharing and an optional daily reminder. A Progressive Web App that installs on **Windows 10/11 (Chrome/Edge)**, **Android** and **iPhone/iPad** and keeps working **offline**.

No ads, no accounts, no analytics. Everything you create (bookmarks, settings) stays on your device.

```
npm start            # http://localhost:8080  — open in Edge/Chrome and click "Install"
```

---

## 1. What you get

| Requirement | Where / how |
|---|---|
| PWA, installable, responsive, offline | `public/manifest.webmanifest`, `public/sw.js`, responsive CSS (`public/css/app.css`) |
| Daily ayah: Arabic, Urdu, surah (Arabic + Urdu), numbers, reference, audio (play / pause / replay) | `views.js` `ayahCard`, `audio.js` |
| Two selectable Urdu translations (Kanz-ul-Iman, Fateh Muhammad Jalandhari) | Settings → Translation |
| Daily Sahih hadith: Arabic, Urdu, collection, number, book/chapter, narrator, grade, source | `views.js` `hadithCard` |
| Stable daily selection by the **device's local date**, no repeats, sequential / shuffle / random | `engine.js` |
| Browse previous days; upcoming days only if already scheduled (today + 7) | footer ‹ Previous / Next › |
| Bookmarks, search (surah, ayah, Urdu keywords, collection + number, narrator, chapter), share text + PNG card, copy | `views.js`, `search.js`, `share.js` |
| Settings: translation, Arabic/Urdu size, reminder time, light/dark/auto, reciter, selection preferences, Hijri adjustment | `views.js` `settingsPage` |
| Reminder (default 06:30, changeable) | `notify.js`, `sw.js`, optional `server/` — see §6 |
| Backup / restore, content-database download | Settings → Backup & data |
| Verified local database + verification tooling | `public/data/*.json`, `scripts/` |
| Editorial reflection, labelled as such | `reflections.json`, `views.js` `reflectionCard` |

Technology: plain modern JavaScript (ES modules), no framework and no build step to run — chosen deliberately: nothing to break, installs and works offline from any static host, easy to audit. Storage: IndexedDB. Fonts (bundled, OFL): **Amiri Quran** (Quran), **Noto Naskh Arabic** (hadith Arabic), **Noto Nastaliq Urdu** (Urdu).

## 2. Install (users)

**Windows 10 / 11** — open the app's address in **Microsoft Edge** or **Google Chrome** → click the install icon at the right end of the address bar (or Edge: ⋯ → *Apps → Install this site as an app*; Chrome: ⋮ → *Cast, save and share → Install page as app*). It gets its own window, a Start-menu entry and can be pinned to the taskbar. Open it once while online so the database is stored; after that it works with no internet. Allow notifications in Windows (*Settings → System → Notifications*) if you want the reminder.

**Android (Chrome)** — open the address → ⋮ → **Install app** / *Add to Home screen* → open it from the new icon → *Settings → Daily reminder* → allow notifications.

**iPhone / iPad (iOS 16.4+, Safari)** — open the address in **Safari** → **Share** → **Add to Home Screen** → launch from the new icon (not from Safari). Notifications on iOS work only from the installed icon and only via Web Push (see §6).

> The very first visit needs internet (the app, fonts and ≈ 14 MB database are saved on the device). Recitation audio is saved for the ayahs you have played (Settings → "Save played recitations for offline").

## 3. Run it / deploy it

A PWA must be served over **HTTPS** (or `localhost`). The `public/` folder *is* the whole site — any static host works.

| Option | Steps |
|---|---|
| **This computer only** | `npm start` → open `http://localhost:8080` in Edge/Chrome → Install. (Node 18+; the server has no dependencies.) |
| **Netlify** (easiest, free) | Drag the **`public`** folder onto https://app.netlify.com/drop — or connect the repo (`netlify.toml` is included). |
| **GitHub Pages** | Push to GitHub (branch `main`) → *Settings → Pages → Source: GitHub Actions*. `.github/workflows/pages.yml` verifies the data, stamps the service worker and deploys `public/`. |
| **Cloudflare Pages / Vercel / any host** | Publish directory `public`, no build command (optionally `node scripts/stamp.mjs`). `public/_headers` is included for Netlify/Cloudflare. |

The app uses relative URLs and hash routing, so it also works from a sub-path (e.g. `https://user.github.io/daily-hidayat/`) with no server rewrites.

**After changing any file in `public/`, run `npm run build`** (`scripts/stamp.mjs`) so the service worker gets a new cache version and installed copies update. Installed apps pick up updates on the next launch ("A new version is ready — reload").

## 4. Architecture

```
public/                      ← the deployable site (static)
  index.html  manifest.webmanifest  sw.js  config.json
  css/app.css                design system (emerald / ivory / gold, light + dark, RTL typography)
  js/
    app.js        router, shell, events, install prompt, service-worker registration
    views.js      cards, dashboard, bookmarks, search, settings, sources, install help
    engine.js     daily selection (deterministic seed + stored history + 7-day schedule)
    data.js       loads the local database, lookups, content-update sync
    db.js         IndexedDB wrapper (kv, bookmarks, days) with in-memory fallback
    settings.js   defaults, reciters, translations
    search.js     offline search      audio.js  recitation + device TTS
    share.js      text + canvas PNG card      notify.js  reminders (+ optional push)
    backup.js     export / restore            util.js    dates (local), Hijri, helpers
  data/           quran.json  hadith.json  reflections.json  meta.json (version + SHA-256)
  fonts/  icons/
scripts/
  build-data.mjs   downloads sources → builds + filters the database
  verify-data.mjs  independent integrity checks (69 000+ assertions)
  stamp.mjs  make-icons.mjs  serve.mjs
server/             optional Web-Push server (≈100 lines)
tests/              Playwright (Chromium) end-to-end + feature tests
```

**Offline & sync.** `sw.js` pre-caches the app shell and the database on install; data is served cache-first, the shell stale-while-revalidate, navigations from the cached `index.html`. On start-up and whenever the device comes back online, `data.js` fetches `data/meta.json` (no-store) and re-downloads any file whose SHA-256 changed. User data is local-only (there is no account or server), so "synchronisation" means app/content updates; use Backup to move bookmarks between devices.

**Daily selection (`engine.js`).** The "day" is the device's *local* calendar date (`YYYY-MM-DD`, computed with local getters; day arithmetic is done in UTC so DST can't shift it). *Shuffle* (default) uses a seeded Fisher–Yates permutation of the whole pool per cycle ⇒ **no repeats until every item has been shown** (tested over 800 consecutive days); *Sequential* continues ayah by ayah / hadith by hadith from a chosen surah; *Random* is a seeded pick per date. The first time a date is shown, the result is written to IndexedDB, so re-opening the app — or changing preferences — never changes today's content (preferences apply from tomorrow; "Re-pick today" is an explicit button). Today + 7 days are scheduled in advance; "Next" only moves into scheduled days.

**Storage & privacy.** IndexedDB on the device; `navigator.storage.persist()` is requested. The only network calls are: the first download of the app/database, the content-update check, and recitation audio from the AlQuran.cloud CDN when you press Play.

## 5. Data sources and verification

### Quran
* **Arabic (Uthmani with full harakat):** Tanzil text via the AlQuran.cloud API (`quran-uthmani`).
* **Urdu:** `ur.kanzuliman` (Kanz-ul-Iman, Imam Ahmed Raza Khan) and `ur.jalandhry` (Fateh Muhammad Jalandhari), shown **unmodified**, never AI-generated or paraphrased.
* **Checks (`npm run verify`):** 114 surahs / **6,236 ayahs**; per-surah ayah counts against an independently written Hafs table; contiguous numbering; every ayah has Arabic and both translations; the consonant skeleton of **every ayah matches a second, independently packaged copy** (`quran-json`); anchor ayahs (1:1, 2:1, 2:255, 112:1, 114:6).
* **Data corrections (two, documented in `scripts/build-data.mjs`):** (1) the API prefixes ayah 1 of every surah (except 1 and 9) with the Bismillah — it was stripped because it is not part of those ayahs; (2) in **12:39 and 12:41** the API spells "صاحبي" with a stray extra letter (`صَىٰحِبَىِ`); the second source and the Madinah mushaf read `صَٰحِبَيِ`, and only that word was replaced. The build fails if either patch stops applying.
* Audio: ayah-by-ayah from `cdn.islamic.network` (the URLs/bit-rates per reciter were taken from the AlQuran.cloud API response). Reciters: Alafasy, Husary, Minshawi, Abdul Basit, As-Sudais, Ash-Shuraim, Al-Muaiqly, Al-Hudhaify, Al-Ajamy.

### Hadith
* **Sources:** Sahih al-Bukhari and Sahih Muslim — Arabic and Urdu from `fawazahmed0/hadith-api` (Unlicense). The dataset does not name the Urdu translators, so none is claimed.
* **Authenticity wording.** Every entry is from the two Sahihs, whose contents the scholars of the Ummah accepted as authentic. The grade shown is therefore the **collection's grading ("Sahih")** and is labelled that way in the UI; the dataset contains **no independent per-hadith grading** (its `grades` fields are empty), so none is invented or displayed. Hadith from other collections are **not** included.
* **What is in the database (5,581 narrations: 3,177 Bukhari + 2,404 Muslim).** Out of 7,589 + 7,563 raw entries, a narration is kept only if **all** of these hold: Arabic and Urdu both present; not a bare cross-reference ("same chain as above"); has the Prophet ﷺ's words/actions; length suitable for a daily card; and a **Companion narrator that is identified twice independently** — in the Arabic isnad (name immediately before "رضى الله عنه", or before the first mention of the Prophet ﷺ) *and* in the Urdu translation (name before "رضی اللہ عنہ") — with the two agreeing, against a whitelist of 34 well-known Companions. Companion-from-Companion chains and anything ambiguous are skipped. *Excluded ≠ rejected:* thousands of authentic narrations are simply not in this subset because the narrator could not be machine-verified; the rule is "if it can't be verified, don't show it".
* **Numbering.** Bukhari: Fath al-Bari / Abd al-Baqi numbers. Muslim: Abd al-Baqi numbers (letters, e.g. `2078a`, are sub-narrations). "Book N, in-book hadith M" is the dataset's own reference. Book/chapter titles: English from the dataset, Urdu titles hand-written for this app (titles only).
* **Urdu correction:** the source text of Muslim 74b (and any narration with the same pattern) has "نے کا:" where "نے کہا:" ("said:") is meant; "کا" directly before a colon is repaired to "کہا" at build time (`tidyUrdu` in `scripts/build-data.mjs`).
* **Arabic style:** Settings → *Arabic style* offers Madani (Amiri Quran, default), Scheherazade New, and **Indo-Pak** — an authentic Indo-Pak mushaf font could not be bundled here, so you load your own font file (stored only on the device) or install one such as Al Qalam Quran Majeed / PDMS Saleem QuranFont / Noorehuda (check each font's licence).
* **Text clean-up:** invisible directional marks removed, paired straight quotes converted to « », whitespace collapsed. Nothing else in the Arabic or Urdu was touched.
* **Hadith audio:** there is no reliable recitation source for the hadith. Where the device has an Urdu text-to-speech voice, a clearly labelled "Listen" button reads the Urdu translation; otherwise no audio button is shown.

### Daily reflection
Short Urdu prompts written for this app, selected by the hadith's chapter theme (18 themes) and a rotating Quran-reading prompt. They are shown under a visible **"Editorial reflection · ادارتی غور و فکر"** label with a disclaimer, are never presented as Quran or Hadith and never attributed to the Prophet ﷺ. They are intentionally generic: writing per-verse commentary would require scholarship this app does not claim.

Licences and attributions: [`NOTICE.md`](NOTICE.md) and *Settings → Sources & licences* inside the app.

### Rebuilding the database
```
npm install
npm run data:refresh      # re-download sources, rebuild public/data/*
npm run verify            # must print "0 failures"
npm run build             # stamp the service worker
```

## 6. Notifications — what is and isn't possible

A web app **cannot** be woken by the browser at an exact clock time on its own. The app therefore layers three mechanisms:

1. **While the app / installed window is open** — an in-page timer shows the reminder at the chosen minute (default **06:30**), once per day.
2. **Installed Chrome/Edge (Windows, Android)** — registers *Periodic Background Sync*; the service worker shows the reminder when the browser wakes it (roughly daily, chosen by the browser — *not* to-the-minute). Tested by dispatching the event in Chromium; real-world timing depends on the browser's engagement heuristics.
3. **Guaranteed time (and the only option on iPhone)** — run the optional push server in [`server/`](server/push-server.mjs): `cd server && npm install && npx web-push generate-vapid-keys`, start it with the keys (`VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT`, `ALLOW_ORIGIN`), host it with HTTPS, then put its URL and the public key into `public/config.json` (`{"pushServerUrl": "...", "vapidPublicKey": "..."}`). Settings then shows **Reliable push → Enable**. The server stores only the push subscription, HH:MM and time-zone. *This server could not be exercised against a real browser push service in the build environment (no outbound access to push endpoints); its HTTP API and validation were tested locally.*

Notification text: "آج کی قرآنی آیت اور صحیح حدیث تیار ہیں · Today's Quranic verse and Sahih Hadith are available."

## 7. Testing — what was actually run

`npm test` (needs a Chromium; set `CHROMIUM=/path/to/chrome` for `playwright-core`). Results of the final run in this build environment (Linux, headless Chromium 1243):

* **Database:** `verify-data` — 69,000+ checks, 0 failures (incl. second-source Arabic cross-check of all 6,236 ayahs and SHA-256 integrity).
* **Rendering:** Arabic shaping/harakat/ayah-end markers and Urdu Nastaliq verified visually in screenshots (desktop 1280 px, Pixel 7 and iPhone 13 emulation, dark mode); both scripts compute to `direction: rtl`, correct bundled fonts loaded, Quran text larger than Urdu, Urdu directly below Arabic, no horizontal overflow on phones.
* **Dates / stability:** same UTC instant → three different local dates in Karachi / Los Angeles / Auckland with matching content; midnight roll-over while open; re-opening and changing preferences never alters today; 800 consecutive days without a repeat.
* **Offline:** after first load, reload with the network disabled shows identical content, "Offline" badge, working search.
* **Features:** translation switch, bookmarks (ayah + hadith), 6 search types, previous/today/next, unscheduled future date refused, PNG card generation (ayah and hadith), backup export, audio play/pause/replay (CDN mocked with a silent WAV), notification text + preferences + service-worker periodic-sync path.

**Not tested — please do this yourself on real devices:** installing and running on real Windows 10/11, Android and iPhone hardware (only Chromium desktop and phone *emulation* were used; **Safari/WebKit was not available**); real recitation streaming (the audio CDN host is not reachable from the build sandbox — URLs were taken from the API but not played); real WhatsApp sharing (the PNG is produced and the Web Share API is used where the device supports files, otherwise the file downloads); push delivery (§6); `sunnah.com` links were deliberately *not* added because they could not be verified.

## 8. Known limitations (stated plainly)

* The hadith database is a **verified subset** (5,581 of ~15,150 raw entries), not the complete Bukhari and Muslim. Extending it means verifying narrators for the rest.
* Hadith "grade" is the collection-level Sahih; there is no per-hadith secondary grading.
* Urdu hadith translators are not named by the dataset.
* Exact-time reminders need the push server (§6). On iPhone, reminders need the app installed to the Home Screen.
* Topic search covers surah names, narrators, collection/chapter names and Urdu/Arabic text; there is no curated topic index.
* Hijri dates use the Umm al-Qura calendar (browser `Intl`); use *Settings → Hijri date adjustment* to match local moon-sighting.
* Reflections are generic by theme, not verse-specific.

## 9. Licence

Source code: MIT (`LICENSE`). Quran, translations, hadith texts, audio and fonts keep their own terms — see `NOTICE.md`.


## Masnoon duas

The **Duas** page (header button, `#/duas`) lists 20 duas from Sahih al-Bukhari / Sahih Muslim plus 11 Qur'anic duas (14 ayahs), grouped by occasion.
Nothing is typed from memory: `scripts/build-duas.mjs` cuts each Arabic dua out of the verified `hadith.json` text between two anchors
(and fails the build if an anchor is missing); Qur'anic duas are ayahs from `quran.json` with the selected Kanz-ul-Iman / Jalandhari translation.
The Urdu shown for a hadith dua is the dataset's translation of the whole source hadith. Occasion headings are editorial labels.
`npm run verify` checks that every dua is a verbatim slice of its source. To add a dua, add a row to `HD` or `QD` in `build-duas.mjs` and run `node scripts/build-duas.mjs`.
Only duas whose hadith is in the verified database can be listed (e.g. the travel and entering-mosque duas are not, because their hadith did not pass the narrator check).

### Extended duas (Tirmidhi, Abu Dawud, Nasa'i, Ibn Majah and more)

`scripts/build-duas-extra.mjs` extends the list using `scripts/dua-probes.json` — unvowelled search keys derived from the duas listed at alim.org and
lifewithallah.com (those sites are only a guide to *which* duas to look up; their wording and translations are not copied). Each key is located in the
hadith-api Arabic text of Bukhari, Muslim, Tirmidhi, Abu Dawud, Nasa'i and Ibn Majah (`raw/ara-*.json`), the Arabic is cut verbatim from the match, the Urdu is
the dataset's translation of that hadith, and grades are those recorded in the dataset (by the scholar named — not the app's own). Rebuild with:

```bash
node scripts/build-data.mjs      # downloads raw/ (add the four Sunan editions: ara-/urd- tirmidhi, abudawud, nasai, ibnmajah from the same hadith-api CDN)
node scripts/build-duas.mjs && node scripts/build-duas-extra.mjs
```
Probes with no confident match (about 170) are dropped; very short ones such as "Bismillah" are skipped because they match too many narrations.
