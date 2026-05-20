# CodeRandom Engine MVP Notes

Version: `0.1.0-mvp`

## What Currently Works

- Vite launcher app at `apps/launcher`.
- Alpha home screen with dedicated `Play` and `Edit` entry panels.
- Local registry data for the installed `Hello World` game.
- Manifest details display for `games/hello-world/game.crmanifest.json`.
- Launcher preview iframe for the Hello World dev server with clear status states.
- Scene editor shell with scene settings, object list, preview, inspector, and collapsible JSON panel.
- Local scene persistence through `localStorage` with save, load, reset, and export actions.
- Phaser/Vite sample game with Boot and Main scenes.
- Keyboard/pointer controls, score counter, and local mock leaderboard submission.
- Shared runtime package with engine info, manifest types, validation, logger, lifecycle events, and Phaser config helper.
- Shared SDK package with mock leaderboards, stats, achievements, and saves.
- Placeholder `apps/web` platform page for `engine.coderandom.com`.

## What Is Mocked

- Leaderboards use localStorage in the browser or memory outside browser contexts.
- The game library still ships with one bundled game card: `Hello World`.
- The launcher still depends on a separate local Hello World dev server at `http://127.0.0.1:5174`.
- Preview persistence is local only. There is no filesystem project browser yet.
- Desktop export is documented only.

## Alpha UX Refinement

### New Home Screen Flow

- The launcher now opens to a two-panel home screen instead of dropping straight into a crowded tool view.
- The left panel routes into `Play`, which behaves like a small game library.
- The right panel routes into `Edit`, which opens the alpha scene editor shell.
- Both tool views include a clear `Back to Home` action.

### Play Library Flow

- `Play` shows a focused library page for local games.
- The `Hello World` card includes title, description, author, version, engine version, targets, and feature flags.
- The player panel reports `Ready`, `Launching`, `Running`, `Error`, and `Game dev server not detected`.
- If the local game preview is unavailable, the launcher tells the user to run `npm run dev:hello`.
- The mock leaderboard remains local and intentionally presented as `Mock Leaderboard` on board `main`.

### Editor Flow

- `Edit` now behaves like a clean alpha scene editor rather than a broad dashboard.
- Left panel: scene settings, object list, and add-object actions.
- Center panel: live preview area for the current scene.
- Right panel: inspector for the selected object.
- Bottom panel: collapsible `Scene JSON` editor with validation feedback.
- Objects can be selected, duplicated, nudged, deleted, and edited through the inspector.

### What Is Real

- Scene data is editable in-app and stored in local browser storage.
- The preview uses the current scene JSON.
- Scene validation runs inside the launcher and avoids crashing on invalid JSON.
- Hello World still launches through Phaser and accepts the current scene through the preview URL.

### What Is Mocked

- Leaderboards remain local mock data.
- The launcher does not manage multiple real projects yet.
- There is no backend sync, account system, marketplace, or plugin flow.

### Not Supported Yet

- Backward compatibility with earlier scene JSON is not guaranteed during alpha.
- Filesystem scene management, asset browsers, and scripting tools are intentionally out of scope.
- Native desktop shell actions are still not implemented.

## How To Run

Install dependencies:

```bash
npm install
```

Run the launcher:

```bash
npm run dev:launcher
```

Run the sample game preview server:

```bash
npm run dev:hello
```

Open the launcher at `http://127.0.0.1:5173`, start from the home screen, and choose `Play` or `Edit`. The Hello World preview expects the game at `http://127.0.0.1:5174`.

## How To Build

Build the Hello World web export:

```bash
npm run build:hello
```

Output:

```txt
games/hello-world/dist/
```

Build the launcher:

```bash
npm run build:launcher
```

Run all type and build checks:

```bash
npm run check
```

## Controls

- Arrow keys / WASD: move object
- Space: add score
- Pointer click: add score
- L: submit score to mock leaderboard
- R: reset score

## Known Limitations

- The launcher is a desktop-style web app, not a native installed app yet.
- The launcher cannot spawn local build or folder commands from the browser.
- Scene editing is still JSON-backed and intentionally lightweight.
- The game iframe requires `npm run dev:hello` to be running.
- The web platform app is a placeholder.
- Backward compatibility is not required during alpha. Scene and launcher structures may keep changing.

## Next Recommended Task

Add scene import support plus a second bundled sample project so the library and editor start exercising multi-project flows instead of a single happy path.
