# Clawford

<img src="img/clawford-180.png" alt="Clawford, a banjo-playing ferret" width="120" align="right">

Clawford is a client-side web app that generates note-to-string/fret reference
diagrams for fretted instruments. It answers the question:

> "Where can I play this written note on my instrument in its current tuning?"

It renders a translation between standard music notation and instrument
positions (string + fret), for a chosen key/scale or chord, and supports
both a notation view and a fretboard view.

## Practice in BanjoTabs

Choose **Practice in BanjoTabs** beside the Notation, Fretboard or Play along
heading. Check the BanjoTabs web address and select **Open Practice 3D**.
The new tab opens stopped. Press Play to hear it or close Practice 3D to
edit the score. **Download .btab** works offline, with a different browser
or when the link is too long. Open that file in BanjoTabs and choose Practice 3D.

For local testing, serve Clawford from `/clawford/` and place the built
BanjoTabs HTML at `/banjotabs/banjotabs.html` on the same server. This is
the default sibling path. You can enter another trusted HTTP(S) destination
in the dialog. The address is remembered on launch if browser storage is
available. Use a BanjoTabs build with [practice links](https://github.com/xhargh/BanjoTabs/issues/38).

- Notation exports the displayed positions in note order. Fretboard exports
  the chosen chord fingering or the scale positions in ascending pitch order.
  Both use the metronome tempo. Scales use quarter notes with rests to fill
  the final bar. A chord is a single brushed bar.
- Play along exports one pass through the selected progression using the
  current tempo, meter, step grid, string targets, right-hand pattern and
  brush order. Silent steps and absent targets stay silent. Compound meters
  use a dotted-quarter beat. Use BanjoTabs for looping and count-in.
- BanjoTabs supplies its own sounds, dynamics and sustain. Clawford's
  individual velocity accents are not encoded. Bass has no corresponding
  BanjoTabs instrument profile.

### Link contract

Use `#v=1&mode=practice-3d&tab=<payload>` with editable btab 1.0 text
encoded as UTF-8 and unpadded Base64URL. This is independent of Clawford's
settings query. The exercise stays in the fragment. Clawford does not upload
it. Anyone with the link and scripts on the destination page can read it.
Links of 10 KiB or more use the download instead. BanjoTabs rejects payloads
over 256 KiB decoded. Both projects keep the same five exercises in
`tests/fixtures/clawford.json`. Check exported bytes here and playback in
BanjoTabs whenever those fixtures change.

## Background

Clawford started as a learning project. I wanted to deepen my understanding
of music theory while also gaining more experience with AI-assisted
development and human-in-the-loop (HITL) workflows.

The fact that it might become a useful tool for me — and, hopefully, for
someone else too — is a welcome bonus. If I had had the time and knowledge to
build it entirely by hand, I might have done so, but realistically it probably
would never have been built at all.

⚠ **Untested**: this tool has not been verified against real instruments.
Double-check every note before relying on it.

## Features

- Multiple instruments: 5-string banjo, 4-string banjo, guitar, bass guitar,
  mandolin, ukulele.
- Multiple tunings per instrument.
- Key/scale selection, or chord root/quality selection.
- Notation view and fretboard view, with vertical or horizontal orientation.
- Metronome with ticks-per-minute tempo, editable additive patterns, normal/accent/silent ticks, tap tempo, and visual beat indication.
- Ear training with Find, Follow, Classic Simon, and Rolling Simon exercises driven by synthesized notes and microphone pitch detection.
- Print-friendly output (separate print stylesheet).
- Runs entirely in the browser — no server or build step required.
- Installable as a PWA with offline support (see [PWA support](#pwa-support)).

## Getting started

This is a static site with no build process. To run it locally, serve the
project directory with any static file server, for example:

```bash
npx serve .
```

Then open the printed URL in your browser.

Alternatively, open `index.html` directly in a browser (some browsers may
restrict ES module loading over the `file://` protocol, so a local server is
recommended).

## Project structure

```
index.html                 Entry point / page markup
manifest.webmanifest        PWA manifest (name, icons, display mode)
sw.js                       Service worker: caches the app shell for offline use
favicon.ico                 Legacy multi-res favicon fallback
img/                        Project mascot (banjo-playing ferret), various sizes
css/
  app.css                   Application styles
  print.css                 Print-specific styles
js/
  app.js                    App bootstrap / UI wiring
  chords.js                 Chord definitions and logic
  chord-shapes.js           Shared normalized voicing lookup
  chord-shape-data.js       Offline generated normalized voicing data
  chord-shape-validator.js  Musical and structural shape validation
  fretboard-renderer.js     Renders the fretboard view
  notation-renderer.js      Renders the standard-notation view
  instruments.js            Supported instrument definitions
  tunings.js                Built-in tunings per instrument
  mapping.js                Note <-> string/fret mapping logic
  pitch.js                  Pitch parsing/formatting utilities
  scales.js                 Scale definitions and logic
  metronome.js              Metronome timing and audio
  metronome-renderer.js     Metronome beat display
  ear-training.js           Ear-training state machine and pitch gate
  ear-training-renderer.js  Ear-training status display
  state.js                  Application state management
  storage.js                Persisted user settings
tests/                      Unit tests (node:test)
scripts/import-chord-shapes.mjs  Offline upstream data importer
third-party/                Upstream license and attribution notices
deploy.sh                   Deploys the static site over SSH/rsync
SPEC.md                     Full project specification
```

## Testing

Tests are written using Node's built-in test runner:

```bash
npm test
npm run test:browser
```

Chord shapes are imported from local checkouts of `tombatossals/chords-db`
(MIT, guitar and ukulele) and the published `ShakaLei/open-source-orchestrator`
shape output (CC0, mandolin and 5-string banjo). The importer emits the
committed `js/chord-shape-data.js`; runtime code has no network dependency.

## Deployment

`deploy.sh` synchronizes `index.html`, `css/`, and `js/` to a remote host via
`rsync`, transferring only changed files:

```bash
./deploy.sh [remote-host] [remote-path]
```

Defaults to host `fsdata` and path `~/www/clawford`.

## PWA support

Clawford ships as an installable Progressive Web App:

- `manifest.webmanifest` declares the name, icons, and standalone display mode.
- `sw.js` is a service worker that caches the app shell (HTML/CSS/JS/icons) on
  first load, so the app keeps working offline and on flaky connections.
  It's registered from `index.html`.

Requirements to actually get the install prompt / offline behavior:

- **HTTPS** (or `localhost`) — service workers refuse to register over plain
  HTTP on any other host. `npx serve .` and `localhost` are fine for testing;
  the production `deploy.sh` target must be served over HTTPS.
- Everything the service worker caches is listed explicitly in `sw.js`'s
  `APP_SHELL` array. If you add a new CSS/JS/image file that the app needs at
  load time, add it to that list too, otherwise it won't be available offline.
- Cache invalidation is automatic on deploy: `deploy.sh` hashes the contents
  of the shipped files and stamps that hash into `sw.js`'s `CACHE_VERSION`
  before uploading, so any change to a shipped file (CSS, JS, icon, etc.)
  gives returning clients a fresh cache name and they pick up the update.
  `sw.js` in this repo carries a `clawford-dev` placeholder that's only used
  when serving locally (`npx serve`, opening `index.html` directly) — it's
  never the value actually deployed.

## Documentation

See [SPEC.md](SPEC.md) for the full design specification, including musical
assumptions, position-selection rules, and UI requirements.

## License

The source code and documentation are licensed under the [MIT License](LICENSE).

The Clawford name, logo, and branding are not licensed as trademarks.
