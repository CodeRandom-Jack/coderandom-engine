# CodeRandom Engine MVP Notes

Version: `0.1.0-mvp`

## What Currently Works

- Vite launcher app at `apps/launcher`.
- Play Mode and Editor Mode switcher.
- Local registry data for the installed `Hello World` game.
- Manifest details display for `games/hello-world/game.crmanifest.json`.
- Launcher preview iframe for the Hello World dev server.
- Editor manifest form with validation feedback.
- Phaser/Vite sample game with Boot and Main scenes.
- Keyboard/pointer controls, score counter, and local mock leaderboard submission.
- Shared runtime package with engine info, manifest types, validation, logger, lifecycle events, and Phaser config helper.
- Shared SDK package with mock leaderboards, stats, achievements, and saves.
- Placeholder `apps/web` platform page for `engine.coderandom.com`.

## What Is Mocked

- `Build Web` in the launcher does not run shell commands from the browser. It shows the intended command: `npm run build:hello`.
- `Open Game Folder` and `Open Project Folder` are placeholders until a desktop wrapper can call native APIs.
- `Mock Publish` does not contact a network service.
- Leaderboards use localStorage in the browser or memory outside browser contexts.
- Desktop export is documented only.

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

Open the launcher at `http://127.0.0.1:5173`, switch to Play Mode, and click `Launch Game`. The iframe expects the game at `http://127.0.0.1:5174`.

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
- The manifest editor edits in UI state only; it does not write back to disk.
- The game iframe requires `npm run dev:hello` to be running.
- The web platform app is a placeholder.

## Next Recommended Task

Add a thin desktop wrapper proof-of-concept with .NET WPF + WebView2 or Electron so `Preview`, `Build Web`, and `Open Project Folder` can call trusted local commands.
