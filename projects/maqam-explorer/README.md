# Maqam Explorer

A browser app for learning Arabic maqamat on the oud. It shows scales, ajnas, playable quarter tones, an oud fretboard, a drone, recorded examples, and a melody identifier that ranks likely maqamat for a recording.

It is a static site: plain HTML, CSS and JavaScript with no build step and no dependencies to install. It can be installed as a web app (it includes a manifest and a service worker).

## Features

- **Explorer:** pick a maqam and a tonic to see its scale, its ajnas, and its quarter-tone positions.
- **Fretboard:** an oud fretboard showing where each note sits.
- **Drone:** a cello drone for each pitch class, played from the bundled `Cello Drone *.mp3` files.
- **Examples:** curated oud recordings per maqam, played through the YouTube player with speed and seek controls.
- **Find the maqam (`listen.js`):** record from the microphone, load an audio file, or analyse a short passage. It tracks pitch, folds it into 24 quarter-tone classes, and ranks each maqam and tonic pair.
- **Note Finder (`notefinder.js`):** names every note in a recording, a live microphone, a shared browser tab, or a YouTube video, with cents offset and the Arabic note name. Sends the audio to Find the maqam.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page markup, styles, the maqam and ajnas data, and the main app logic. |
| `listen.js` | Find the maqam: recording, decoding, YIN pitch tracking, matching. |
| `notefinder.js` | Note Finder: McLeod pitch detection, note segmentation, live input, playback. |
| `examples.js` | Curated YouTube examples per maqam and the example player. |
| `sw.js` | Service worker: network-first app shell with an offline cache. |
| `manifest.json` | Web app manifest (name, icons, shortcuts). |
| `fonts/` | Self-hosted copies of the Google Fonts used by the page (Playfair Display, Scheherazade New, Source Sans 3), with `fonts.css` listing them. |
| `icon*.png`, `icon.svg` | App icons. |
| `Cello Drone *.mp3` | Drone recordings, one per pitch class. |
| `tests/harness.mjs` | Runs `index.html`'s script in Node with a DOM stand-in, for the tests. |
| `tests/listen.test.mjs` | Tests for the pitch tracker and matcher. |
| `tests/listen-extra.test.mjs` | Tests for tuning offset and the maqam data table. |
| `tests/notefinder.test.mjs` | Tests for the Note Finder's pitch, naming, cents, and segmentation. |
| `tests/app.test.mjs` | Tests for note spelling, scale positions, the explorer render, and the drone player. |

The scripts share globals defined in `index.html` (for example `MAQAMAT`, `noteName`, `ddMaqam`, `render`). Load order in `index.html` matters: `listen.js`, `examples.js`, then `notefinder.js`.

## Running it

Serve the folder over HTTP or HTTPS. Opening `index.html` directly from disk will not work for everything:

- The service worker and microphone/tab capture need a secure context (`https://` or `http://localhost`).
- YouTube playback is blocked on pages opened from `file://`.

For a quick local run from this folder:

```sh
python -m http.server 8000
```

Then open `http://localhost:8000/`.

The live copy is served from GitHub Pages at `https://nsvesq.github.io/pages/projects/maqam-explorer/`.

## Running the tests

The tests need Node.js 18 or later and no packages. They play no sound and open no browser: the page's script runs in a sandbox with a stand-in for the DOM, and the audio tests feed synthetic sine tones straight to the code.

```sh
node --test tests/
```

The tests read the maqam table, note-spelling code and drone file list from `index.html` and `notefinder.js`, so they test the app's real data. They check:

- **Pitch tracking:** a steady 440 Hz tone is found within 10 cents, and silence gives no pitch.
- **Find the maqam:** note names are right; a melody built from the Rast, Hijaz, or Saba scale ranks that maqam first; a melody 30 cents sharp is detected as that offset and still ranks Rast first; probabilities are sorted and sum to 1.
- **Data:** every maqam spans one octave, every name in `MOST_COMMON` exists, and the matcher returns one candidate per distinct interval pattern.
- **Note Finder:** a 440 Hz tone is named A4 at about 0 cents; a tone 15 cents sharp reads as about +15 cents; A4 then C5 come out in order; silence and very short blips give no notes; note times are ordered and inside the recording.
- **Explorer:** note spelling, scale positions, and the 7-degree scale from `buildScale`; every maqam on every root renders without throwing.
- **Drone:** each of the 12 drone files exists in this folder; playing starts the file for the chosen root and stopping ends it; changing the note switches the file; a root with no file says so.

Note the 12 drone MP3s are about 120 MB in total. The drone file test fails if they are missing from the folder.

## Browser notes

- Microphone and shared-tab audio work best in desktop Chrome. Tab audio needs "Also share tab audio" to be ticked when sharing.
- Recording is capped at 45 seconds. Uploaded audio files must be under 60 MB.
- Accidentals default to flats when the setting is "auto".

## Updating the cached app

The service worker caches the app shell. When you change any cached file, bump both version markers so browsers pick up the new code:

1. `CACHE` in `sw.js` (currently `maqam-explorer-v6`).
2. The `?v=6` query strings on the `<script>` tags in `index.html`.

Keep them in step. Also add any new file that must work offline to the `SHELL` list in `sw.js`. The fonts are listed in `FONT_FILES` in `sw.js`; if you change the font set, regenerate that list too.

## Known limitations

- The melody identifier gives suggestions, not a definitive answer. Maqamat that share the same notes (such as Rast and Bayati) are separated mainly by the tonic and where the melody rests.
- Pitch tracking runs in the browser on the main thread. Long recordings take a moment to analyse.
- The tests do not check how the page looks, real audio output, live microphone or tab capture, the YouTube player, the service worker, or touch behaviour. Those need a real browser and are still manual checks.
- Quarter-tone naming rounds to the nearest quarter tone, so a note about 30 cents sharp of A4 is labelled as a quarter-tone bin, not as A with +30 cents. The Note Finder test uses 15 cents for this reason.

## Attribution

Taqsim examples are linked from YouTube; the videos belong to their uploaders and are played through the official embedded player.
