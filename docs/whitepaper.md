# CodeRandom Engine Whitepaper

Version: `0.1.0-mvp`

CodeRandom Engine is a lightweight Phaser-first game launcher, editor, and export prototype for web-first indie games. The MVP focuses on proving the loop: open a launcher-style interface, switch between Play Mode and Editor Mode, launch a Phaser game, inspect project metadata, validate the manifest, and build a web export.

## Product Vision

CodeRandom Engine should feel like a small standalone engine launcher/editor, while keeping the runtime simple and web-native. Phaser is the exclusive game runtime for the first version because it gives the project a proven canvas/WebGL game foundation with Vite-friendly development.

The long-term direction is not to clone Unity or s&box. The goal is to give small web game projects a branded engine shell, a predictable manifest format, a launcher library, and a path toward hosted services on `engine.coderandom.com`.

## Launcher-First Direction

The launcher is the front door:

- Play Mode lists installed games and launches local previews.
- Editor Mode presents project metadata, manifest validation, preview/build actions, export placeholders, and mock publish controls.
- The MVP launcher is a Vite web app with a desktop-style UI.
- A future installed launcher can wrap this UI in .NET WPF + WebView2, Electron, or Avalonia.

## Play Mode

Play Mode behaves like a small local game library. It reads a registry, shows installed games, displays manifest details, embeds a local preview URL, and shows mock leaderboard scores.

The MVP includes one game: `Hello World`.

## Editor Mode

Editor Mode is a dashboard, not a full visual scene editor. It exposes project metadata and safe actions:

- Preview
- Build Web
- Validate Manifest
- Open Project Folder placeholder
- Mock Publish

Full scene editing, asset pipelines, and script inspectors are intentionally out of scope.

## Phaser Runtime

The `@coderandom-engine/runtime` package provides:

- Engine identity and version
- Manifest type definitions
- Manifest validation
- Phaser config helper
- Game creation helper
- Basic logger
- Lifecycle event helper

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

- Full visual scene editor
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
