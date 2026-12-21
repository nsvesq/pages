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
| `icon*.png`, `icon.svg` | App icons. |
| `Cello Drone *.mp3` | Drone recordings, one per pitch class. |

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

## Browser notes

- Microphone and shared-tab audio work best in desktop Chrome. Tab audio needs "Also share tab audio" to be ticked when sharing.
- Recording is capped at 45 seconds. Uploaded audio files must be under 60 MB.
- Accidentals default to flats when the setting is "auto".

## Updating the cached app

The service worker caches the app shell. When you change any cached file, bump both version markers so browsers pick up the new code:

1. `CACHE` in `sw.js` (currently `maqam-explorer-v5`).
2. The `?v=5` query strings on the `<script>` tags in `index.html`.

Keep them in step. Also add any new file that must work offline to the `SHELL` list in `sw.js`.

## Known limitations

- The melody identifier gives suggestions, not a definitive answer. Maqamat that share the same notes (such as Rast and Bayati) are separated mainly by the tonic and where the melody rests.
- Pitch tracking runs in the browser on the main thread. Long recordings take a moment to analyse.
- There are no automated tests yet. `listen.js` exposes `window.MaqamListen` for manual testing in the browser console.

## Attribution

Taqsim examples are linked from YouTube; the videos belong to their uploaders and are played through the official embedded player.
