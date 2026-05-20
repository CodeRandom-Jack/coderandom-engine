# CodeRandom Engine Whitepaper

Version: `0.1.0-mvp`

CodeRandom Engine is a lightweight Phaser-first game launcher, editor, and export prototype for web-first indie games. The current alpha focuses on a cleaner core loop: open a launcher-style home screen, choose between Play and Edit, launch a Phaser game preview, edit a scene clearly, and keep everything web-first and lightweight.

## Product Vision

CodeRandom Engine should feel like a small standalone engine launcher/editor, while keeping the runtime simple and web-native. Phaser is the exclusive game runtime for the first version because it gives the project a proven canvas/WebGL game foundation with Vite-friendly development.

The long-term direction is not to clone Unity or s&box. The goal is to give small web game projects a branded engine shell, a predictable manifest format, a launcher library, and a path toward hosted services on `engine.coderandom.com`.

## Launcher-First Direction

The launcher is the front door:

- Home opens as a two-panel shell with large `Play` and `Edit` entry points.
- Play Mode lists installed games and launches local previews.
- Editor Mode presents a focused alpha scene editor: scene settings, object list, preview, inspector, and JSON panel.
- The launcher is a Vite web app with a compact engine-shell UI.
- A future installed launcher can wrap this UI in .NET WPF + WebView2, Electron, or Avalonia.

## Alpha UX Refinement

### Home Screen Flow

The launcher now starts as a simple two-panel home screen:

- Left panel: `Play`
- Right panel: `Edit`

This makes the first decision obvious and keeps the default view from feeling like a prototype dashboard.

### Play Library Flow

Play Mode behaves like a small local game library:

- Show installed games
- Focus the bundled `Hello World` project
- Display manifest metadata
- Launch or restart the local game preview
- Report status clearly: `Ready`, `Launching`, `Running`, `Error`, and `Game dev server not detected`

If the local Hello World dev server is not running, the launcher explains that the user should start it with `npm run dev:hello`.

### Editor Flow

Editor Mode is intentionally not a full visual engine editor yet. It is a usable alpha shell for scene editing:

- Top bar for back navigation, validation state, save/load/reset, and preview handoff
- Left panel for scene settings and object list
- Center preview area for live scene feedback
- Right panel for selected object inspection
- Bottom collapsible `Scene JSON` panel with validation feedback

The editor can select, edit, duplicate, delete, and nudge scene objects. Scene state persists in browser storage.

## Play Mode

Play Mode behaves like a small local game library. It reads a registry, shows installed games, displays manifest details, embeds a local preview URL, and shows mock leaderboard scores.

The MVP includes one game: `Hello World`.

## Editor Mode

Editor Mode is now an alpha scene editor shell, not just a dashboard. It exposes scene settings, object inspection, JSON editing, preview handoff, and local persistence.

Full asset pipelines, script inspectors, and rich tooling remain intentionally out of scope.

## Phaser Runtime

The `@coderandom-engine/runtime` package provides:

- Engine identity and version
- Manifest type definitions
- Manifest validation
- Phaser config helper
- Game creation helper
- Basic logger
- Lifecycle event helper
- Normalized alpha scene schema support

Games remain normal Phaser/Vite projects. The engine wraps conventions around them rather than replacing Phaser.

## Hosted APIs

The `@coderandom-engine/sdk` package prepares the future hosted API shape. The MVP uses local/mock storage only.

Planned hosted services:

- Leaderboards
- Achievements
- Cloud saves
- Player profiles
- Stats
- Game config
- Custom game APIs

Future API base URL: `https://engine.coderandom.com/api`.

## Export Targets

MVP web export target:

- `games/hello-world/dist/`

Future targets:

- Hosted web game on `engine.coderandom.com`
- Standalone desktop build
- `.crgame` package

## Future Platform

`apps/web` is a placeholder for `engine.coderandom.com`, including future sections for launcher downloads, games, docs, API docs, and leaderboard services.

## Not Included Yet

- Full visual scene editor with rich gizmos or asset tooling
- Multiplayer
- Marketplace
- Payments
- Accounts
- Real backend auth
- Plugin store
- Modding platform
- Mobile export
- Steam integration
- Custom renderer or physics engine
- Real deployment pipeline

## Alpha Constraints

- Backward compatibility with earlier scene or manifest experiments is not required during alpha.
- The engine remains Phaser-first.
- The launcher remains web-first and lightweight.
- Mock services stay local until the core workflow feels solid.
