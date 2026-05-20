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

export type CodeRandomSceneObjectType = "rectangle" | "circle" | "text";

export type CodeRandomSceneObject = {
  id: string;
  name: string;
  type: CodeRandomSceneObjectType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  rotation?: number;
  fill?: string;
  text?: string;
  fontSize?: number;
  alpha?: number;
};

export type CodeRandomSceneData = {
  schemaVersion: 1;
  name: string;
  width: number;
  height: number;
  backgroundColor: string;
  objects: CodeRandomSceneObject[];
};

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

export function createDefaultSceneData(width = 1280, height = 720): CodeRandomSceneData {
  return {
    schemaVersion: 1,
    name: "Untitled Scene",
    width,
    height,
    backgroundColor: "#071019",
    objects: []
  };
}

export function normalizeSceneData(scene: Partial<CodeRandomSceneData> | null | undefined): CodeRandomSceneData {
  const fallback = createDefaultSceneData();
  const incomingObjects = Array.isArray(scene?.objects) ? scene.objects : [];

  return {
    schemaVersion: 1,
    name: typeof scene?.name === "string" && scene.name.trim() ? scene.name : fallback.name,
    width: toPositiveNumber(scene?.width, fallback.width),
    height: toPositiveNumber(scene?.height, fallback.height),
    backgroundColor: normalizeColor(scene?.backgroundColor, fallback.backgroundColor),
    objects: incomingObjects.map((object, index) => normalizeSceneObject(object, index))
  };
}

export function renderCodeRandomScene(
  phaserScene: Phaser.Scene,
  sceneData: CodeRandomSceneData,
  options: { includeNames?: boolean } = {}
): Phaser.GameObjects.GameObject[] {
  const graphics = phaserScene.add.graphics();
  graphics.fillStyle(colorToNumber(sceneData.backgroundColor), 1);
  graphics.fillRect(0, 0, sceneData.width, sceneData.height);

  const rendered: Phaser.GameObjects.GameObject[] = [graphics];

  for (const object of sceneData.objects) {
    const gameObject = renderSceneObject(phaserScene, object);
    rendered.push(gameObject);

    if (options.includeNames) {
      rendered.push(
        phaserScene.add.text(object.x + 10, object.y + 10, object.name, {
          color: "#c6d8e6",
          fontFamily: "Bahnschrift, Segoe UI, sans-serif",
          fontSize: "13px"
        })
      );
    }
  }

  return rendered;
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

function renderSceneObject(phaserScene: Phaser.Scene, object: CodeRandomSceneObject): Phaser.GameObjects.GameObject {
  const alpha = clamp(object.alpha ?? 1, 0, 1);
  const rotation = Phaser.Math.DegToRad(object.rotation ?? 0);

  if (object.type === "circle") {
    const circle = phaserScene.add.circle(object.x, object.y, object.radius ?? 32, colorToNumber(object.fill ?? "#77ffd8"), alpha);
    circle.setRotation(rotation);
    return circle;
  }

  if (object.type === "text") {
    const text = phaserScene.add.text(object.x, object.y, object.text ?? object.name, {
      color: object.fill ?? "#e8f4ff",
      fontFamily: "Bahnschrift, Segoe UI, sans-serif",
      fontSize: `${object.fontSize ?? 32}px`,
      fontStyle: "700"
    });
    text.setAlpha(alpha);
    text.setRotation(rotation);
    return text;
  }

  const rectangle = phaserScene.add.rectangle(
    object.x,
    object.y,
    object.width ?? 96,
    object.height ?? 64,
    colorToNumber(object.fill ?? "#77ffd8"),
    alpha
  );
  rectangle.setRotation(rotation);
  return rectangle;
}

function normalizeSceneObject(object: Partial<CodeRandomSceneObject>, index: number): CodeRandomSceneObject {
  const type = object.type === "circle" || object.type === "text" ? object.type : "rectangle";
  const id = typeof object.id === "string" && object.id.trim() ? object.id : `object-${index + 1}`;

  return {
    id,
    name: typeof object.name === "string" && object.name.trim() ? object.name : `Object ${index + 1}`,
    type,
    x: toFiniteNumber(object.x, 120 + index * 40),
    y: toFiniteNumber(object.y, 120 + index * 40),
    width: toPositiveNumber(object.width, type === "rectangle" ? 120 : 96),
    height: toPositiveNumber(object.height, type === "rectangle" ? 72 : 64),
    radius: toPositiveNumber(object.radius, 36),
    rotation: toFiniteNumber(object.rotation, 0),
    fill: normalizeColor(object.fill, type === "text" ? "#e8f4ff" : "#77ffd8"),
    text: typeof object.text === "string" ? object.text : "Text",
    fontSize: toPositiveNumber(object.fontSize, 32),
    alpha: clamp(toFiniteNumber(object.alpha, 1), 0, 1)
  };
}

function normalizeColor(value: unknown, fallback: string): string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function colorToNumber(value: string): number {
  return Number.parseInt(value.replace("#", ""), 16);
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function toPositiveNumber(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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
