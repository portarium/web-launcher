# Portarium Web Launcher

[Try Signal Run on GitHub Pages](https://portarium.github.io/web-launcher/)

Select or drop any file or folder and press **Play**. The demo only puts
paths and sizes into an in-memory manifest for the game. The game never reads file contents. **Keep on device** explicitly copies
the files into browser storage. Nothing is uploaded. The browser stores game progress
in IndexedDB, independently of the files you pick.

Collect all four crystals in as few moves as possible. Use the arrow keys,
WASD or tap adjacent tiles. Select any file to resume after a reload, or keep an installation locally.
Restart clears the current run. Use the language button to switch between
English and Russian.

## Development

Use Node 24, npm, Make, Emscripten 7.0.5 and Google Chrome.

```sh
npm ci
npm run dev
```

For the production build and tests run the following commands.

```sh
npm test
npm run build
npm run e2e
```

The Pages workflow runs on main. It builds the SDL2 game, checks TypeScript,
runs Vitest and Playwright, and deploys only the static demo in `dist/`.
Set `SITE` to a deployed URL ending in a slash to test that site instead.

## Port integration

`src/` contains the launcher. The library build outputs `lib/launcher.js`
and `lib/launcher.css`. Serve these together with `public/portarium.svg`
and the font licenses in `public/licenses/`. Import `mount` from the ES
module and provide a root element and an [adapter](src/core/index.ts).

See [the demo adapter](demo/main.ts) for a complete example. Each game
owns its metadata, cover art, file validation, runtime and input handling.
Use a unique adapter ID for saves. The launcher passes the selected File
objects, paths, canvas, storage, language and abort signal to the adapter.
Release engine resources in stop and bind input handlers to the signal.

## Shared features

- **Settings** stores resolution, fit, stretch, original size, FPS, diagnostic
  logging and adapter-defined options per game. The FPS counter measures
  browser animation frames. Signal Run keeps its native 400 × 236 pixel grid
  and uses the resolution as a display bound.
- **Fit window** uses the whole browser viewport without a permanent toolbar.
  Move the pointer to the top edge, tap there or press Shift+Tab for controls.
  Smaller presets keep a thin frame with just the version below it. The selector filters by the current viewport
  in CSS pixels. Resizing never changes the running game's internal resolution.
- **Keep on device** streams files into OPFS with an IndexedDB fallback.
  The manifest is committed after the copy completes. Forgetting a local
  installation preserves the game’s settings and saves.
- **Saved games** accepts raw files and ZIP backups. Signal Run validates
  its own versioned JSON before replacing progress. Imports are limited to
  64 MiB of save data. Export backups before clearing browser storage.
- The Pages build caches the application and WASM for offline use. The
  install button appears when the browser offers installation. Updates wait
  for tabs using the previous version to close.
- **Download log** exports the current session log. Debug logging also
  prints messages to the developer console.

## Profiles for the six ports

All six ports bundle the launcher at build time. Each one publishes its own
site and can test a local launcher checkout with
`make web-dist LAUNCHER_DIR=/absolute/path/to/web-launcher` after `npm ci`
in that checkout. To update an existing site after a launcher change,
rebuild the port.

Use `...portProfile('1oom-web', language)` in an adapter to get installation
rules, options and the save codec. Supply metadata, artwork and the engine's
`start(session)` separately. The two Fallout ports use
`falloutAdapter(game, language, metadata, cover, PORT_BUILD)` with
`game` set to `fallout1` or `fallout2`.

| Profile | Installation and controls | Save exchange |
| --- | --- | --- |
| 1oom | ZIP or LBX, map zoom, skip intro | BIN with 1oomSAVE signature |
| Fallout 1 and 2 | DAT, data and sound, double pixels | SLOT01–10 with save.dat |
| Arcanum | Modules, capture, cheats, FPS | GSI, TFAF, TFAI and optional BMP |
| Heroes III | LOD, maps, music, isolation | Engine-managed persistence |
| Space Rangers | PKG, CFG, mods, language, renderer | SAV |

Each profile passes options to the adapter. The engine integration maps
settings to arguments, configuration files or environment variables. Use
`stageFiles` for MEMFS and `mountPersistent` for IDBFS. The latter returns
a serialized flush function for visibility changes and exit. For native
save exchange, restore the path-to-bytes map from `session.storage.load()`
and write the updated map with `session.storage.save()`.

Browser storage belongs to an origin, even when games have different URL
paths. The Fallout adapter copies the old SAVEGAME slots once into separate
`/persist/fallout1` and `/persist/fallout2` databases. The old slot names
contain no game ID, so previously shared slots can appear in both lists.
The original database is left intact. Export backups before changing hosts.
1oom keeps its `/moo` mount, Arcanum uses per-module save folders, Heroes III
uses VCMI persistence and Space Rangers keeps the WasmFS installation in OPFS.

The demo uses [SDL2 and C++](demo/game/main.cpp) compiled to a modular
Emscripten runtime. Only the demo accepts arbitrary files. Real ports
should validate their game data before starting.

The [Portarium mark](https://github.com/portarium/.github/tree/main/assets)
and bundled fonts are served locally.

## Packaging an Emscripten port

From the port checkout, run `node $LAUNCHER_DIR/tools/build-port.mjs out/build/web out/dist/web`
after installing the launcher's dependencies with `npm ci`. The input directory
defaults to `engine.mjs` and `engine.wasm`. For a custom engine bundle,
append the entry script and every required sidecar filename in order,
for example `vcmiclient.js vcmiclient.wasm vcmiclient.data`. Files are
copied together into a content-addressed directory. The output directory
is replaced. The tool checks `web/adapter.ts`, bundles
`web/index.html` with the shared source, and produces a standalone offline
site. `PORT_BUILD` contains the engine URL, version and repository URL.

An adapter can supply a canvas before initialization, enable automatic
local installation with `rememberOnImport`, and override the storage methods
to keep using native IDBFS saves. Each installation remains scoped to the
current browser origin.
