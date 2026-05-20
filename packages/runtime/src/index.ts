import Phaser from "phaser";

export const engineInfo = {
  name: "CodeRandom Engine",
  version: "0.1.0-mvp",
  description: "A Phaser-powered game launcher, editor, and export prototype for web-first indie games."
} as const;

export type EngineFeatureFlags = {
  leaderboards: boolean;
  cloudSaves: boolean;
  achievements: boolean;
  stats: boolean;
};

export type GameManifest = {
  id: string;
  title: string;
  slug: string;
  description: string;
  author: string;
  version: string;
  engineVersion: string;
  width: number;
  height: number;
  entry: string;
  targets: string[];
  features: EngineFeatureFlags;
};

export type ManifestValidationResult = {
  ok: boolean;
  errors: string[];
};

export type CodeRandomGameOptions = {
  title: string;
  width: number;
  height: number;
  scenes: Phaser.Types.Scenes.SceneType[];
  parent?: string;
  backgroundColor?: string;
  pixelArt?: boolean;
};

export type LifecycleEvent = "boot" | "ready" | "score" | "submit-score" | "shutdown";

export function createLogger(scope: string): Pick<Console, "info" | "warn" | "error"> {
  const prefix = `[${engineInfo.name}:${scope}]`;
  return {
    info: (...args) => console.info(prefix, ...args),
    warn: (...args) => console.warn(prefix, ...args),
    error: (...args) => console.error(prefix, ...args)
  };
}

export function buildPhaserConfig(options: CodeRandomGameOptions): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent: options.parent ?? "game",
    width: options.width,
    height: options.height,
    backgroundColor: options.backgroundColor ?? "#071019",
    pixelArt: options.pixelArt ?? false,
    physics: {
      default: "arcade",
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false
      }
    },
    scene: options.scenes,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  };
}

export function createCodeRandomGame(options: CodeRandomGameOptions): Phaser.Game {
  const logger = createLogger(options.title);
  logger.info("Creating Phaser game", engineInfo.version);
  return new Phaser.Game(buildPhaserConfig(options));
}

export function createLifecycleBus() {
  const target = new EventTarget();

  return {
    emit(event: LifecycleEvent, detail?: unknown) {
      target.dispatchEvent(new CustomEvent(event, { detail }));
    },
    on(event: LifecycleEvent, handler: (detail: unknown) => void) {
      const listener = (incoming: Event) => handler((incoming as CustomEvent).detail);
      target.addEventListener(event, listener);
      return () => target.removeEventListener(event, listener);
    }
  };
}

export function validateManifest(manifest: Partial<GameManifest>): ManifestValidationResult {
  const errors: string[] = [];

  if (!manifest.title?.trim()) {
    errors.push("Manifest is missing title.");
  }

  if (!manifest.slug?.trim()) {
    errors.push("Manifest is missing slug.");
  }

  if (!manifest.entry?.trim()) {
    errors.push("Manifest is missing entry.");
  }

  if (!Number.isFinite(manifest.width) || Number(manifest.width) <= 0) {
    errors.push("Manifest width must be a positive number.");
  }

  if (!Number.isFinite(manifest.height) || Number(manifest.height) <= 0) {
    errors.push("Manifest height must be a positive number.");
  }

  if (!Array.isArray(manifest.targets) || manifest.targets.length === 0) {
    errors.push("Manifest targets must include at least one target.");
  }

  if (!manifest.features || typeof manifest.features !== "object") {
    errors.push("Manifest features must be an object of boolean values.");
  } else {
    for (const [feature, enabled] of Object.entries(manifest.features)) {
      if (typeof enabled !== "boolean") {
        errors.push(`Manifest feature '${feature}' must be true or false.`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors
  };
}
