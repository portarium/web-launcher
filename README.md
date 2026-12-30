# Portarium Web Launcher

[Try Signal Run on GitHub Pages](https://portarium.github.io/web-launcher/)

Select or drop any file or folder and press **Play**. The demo only puts
paths and sizes into an in-memory manifest for the game. It never reads
file contents or uploads the selection. The browser stores game progress
in IndexedDB, independently of the files you pick.

Collect all four crystals in as few moves as possible. Use the arrow keys,
WASD or tap adjacent tiles. Exit and select any file to resume after a reload.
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

The demo uses [SDL2 and C++](demo/game/main.cpp) compiled to a modular
Emscripten runtime. Only the demo accepts arbitrary files. Real ports
should validate their game data before starting.

The [Portarium mark](https://github.com/portarium/.github/tree/main/assets)
and bundled fonts are served locally.
