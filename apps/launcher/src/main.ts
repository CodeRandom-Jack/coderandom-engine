import Phaser from "phaser";
import {
  engineInfo,
  normalizeSceneData,
  renderCodeRandomScene,
  type CodeRandomSceneData,
  type CodeRandomSceneObject,
  type CodeRandomSceneObjectType,
  type GameManifest
} from "@coderandom-engine/runtime";
import { createEngineSdk } from "@coderandom-engine/sdk";
import registry from "./data/registry.json";
import helloManifest from "../../../games/hello-world/game.crmanifest.json";
import bundledHelloScene from "../../../games/hello-world/src/scene/default-scene.json";
import "./styles.css";

type Mode = "play" | "editor";
type LaunchState = "library" | "running";

type RegistryEntry = {
  manifestPath: string;
  installPath: string;
  status: "installed" | "missing";
  lastPlayedAt: string | null;
};

type EditableSceneField = keyof Pick<CodeRandomSceneData, "name" | "width" | "height" | "backgroundColor">;
type EditableObjectField = keyof Pick<
  CodeRandomSceneObject,
  "name" | "x" | "y" | "width" | "height" | "radius" | "rotation" | "fill" | "text" | "fontSize" | "alpha"
>;

const sceneStorageKey = "coderandom-engine-editor-scene";
const sdk = createEngineSdk({ storageKey: "coderandom-engine-launcher" });
const manifests: GameManifest[] = [helloManifest as GameManifest];
const entries = registry as RegistryEntry[];

let editorGame: Phaser.Game | null = null;

const state = {
  mode: "play" as Mode,
  launchState: "library" as LaunchState,
  selectedGameId: "hello-world",
  selectedObjectId: "title",
  statusMessage: "Launcher ready. Start the Hello World dev server, then launch from Play Mode.",
  editorMessage: "Scene editor ready.",
  scene: loadInitialScene(),
  jsonDraft: ""
};

state.jsonDraft = stringifyScene(state.scene);

function loadInitialScene(): CodeRandomSceneData {
  const savedScene = localStorage.getItem(sceneStorageKey);

  if (savedScene) {
    try {
      return normalizeSceneData(JSON.parse(savedScene) as Partial<CodeRandomSceneData>);
    } catch {
      localStorage.removeItem(sceneStorageKey);
    }
  }

  return normalizeSceneData(bundledHelloScene as Partial<CodeRandomSceneData>);
}

function getSelectedManifest(): GameManifest {
  return manifests.find((manifest) => manifest.id === state.selectedGameId) ?? manifests[0];
}

function getSelectedObject(): CodeRandomSceneObject | undefined {
  return state.scene.objects.find((object) => object.id === state.selectedObjectId);
}

function appTemplate(): string {
  const selected = getSelectedManifest();
  const leaderboard = sdk.leaderboards.getTopScores(selected.id, "main");

  return `
    <main class="shell">
      <aside class="sidebar">
        <div>
          <p class="eyebrow">Phaser-first launcher</p>
          <h1>CodeRandom Engine</h1>
          <span class="version">Version ${engineInfo.version}</span>
        </div>
        <nav class="mode-switch" aria-label="Engine mode">
          <button class="${state.mode === "play" ? "active" : ""}" data-action="mode" data-mode="play">Play</button>
          <button class="${state.mode === "editor" ? "active" : ""}" data-action="mode" data-mode="editor">Editor</button>
        </nav>
        <section class="status-panel" aria-label="Engine status">
          ${statusRow("Installed games", entries.length.toString())}
          ${statusRow("Local projects", manifests.length.toString())}
          ${statusRow("Scene objects", state.scene.objects.length.toString())}
          ${statusRow("Runtime", engineInfo.version)}
        </section>
        <p class="small-note">Editor v1 edits lightweight scene JSON and previews it through Phaser.</p>
      </aside>
      <section class="workspace">
        ${state.mode === "play" ? playModeTemplate(selected, leaderboard) : editorModeTemplate()}
      </section>
    </main>
  `;
}

function statusRow(label: string, value: string): string {
  return `<div class="status-row"><span>${label}</span><strong>${value}</strong></div>`;
}

function playModeTemplate(manifest: GameManifest, leaderboard: ReturnType<typeof sdk.leaderboards.getTopScores>): string {
  const sceneParam = encodeSceneForUrl(state.scene);
  const player = state.launchState === "running"
    ? `
      <div class="player-frame">
        <iframe title="Hello World game preview" src="http://127.0.0.1:5174/?scene=${sceneParam}"></iframe>
      </div>
    `
    : `
      <div class="preview-empty">
        <h3>Game preview dock</h3>
        <p>Run <code>npm run dev:hello</code>, then launch the game here. The iframe receives the current editor scene JSON.</p>
      </div>
    `;

  return `
    <header class="workspace-header">
      <div>
        <p class="eyebrow">Play Mode</p>
        <h2>Library and game preview</h2>
      </div>
      <span class="status-chip">${escapeHtml(state.statusMessage)}</span>
    </header>
    <div class="play-grid">
      <section>
        <article class="game-card selected">
          <div>
            <p class="eyebrow">Installed game</p>
            <h2>${escapeHtml(manifest.title)}</h2>
            <p>${escapeHtml(manifest.description)}</p>
          </div>
          <dl class="meta-grid">
            ${meta("Author", manifest.author)}
            ${meta("Version", manifest.version)}
            ${meta("Engine", manifest.engineVersion)}
            ${meta("Targets", manifest.targets.join(", "))}
          </dl>
          <div class="pill-row">
            ${Object.entries(manifest.features).map(([feature, enabled]) => `<span class="pill ${enabled ? "on" : ""}">${feature}: ${enabled ? "on" : "off"}</span>`).join("")}
          </div>
          <div class="button-row">
            <button class="primary" data-action="launch">Launch Game</button>
            <button data-action="mode" data-mode="editor">Edit Scene</button>
          </div>
        </article>
      </section>
      <section class="panel">
        <div class="panel-head">
          <h3>Player</h3>
          <div class="button-row compact">
            <button data-action="back-library">Back to Library</button>
            <button data-action="restart">Restart Game</button>
          </div>
        </div>
        ${player}
      </section>
      <section class="panel leaderboard">
        <h3>Mock leaderboard</h3>
        <ol>${leaderboard.map((score) => `<li><span>${escapeHtml(score.playerName)}</span><strong>${score.score}</strong></li>`).join("") || "<li><span>No scores yet</span><strong>0</strong></li>"}</ol>
      </section>
    </div>
  `;
}

function editorModeTemplate(): string {
  const selectedObject = getSelectedObject();
  const sceneIssues = validateScene(state.scene);

  return `
    <header class="workspace-header">
      <div>
        <p class="eyebrow">Editor Mode</p>
        <h2>Scene editor</h2>
      </div>
      <span class="status-chip">${escapeHtml(state.editorMessage)}</span>
    </header>
    <div class="editor-grid">
      <section class="panel project-list">
        <div class="panel-head compact-head">
          <h3>Hierarchy</h3>
          <span class="${sceneIssues.length === 0 ? "valid" : "invalid"}">${sceneIssues.length === 0 ? "Valid" : `${sceneIssues.length} issue(s)`}</span>
        </div>
        <div class="scene-fields">
          ${sceneField("name", "Scene", state.scene.name)}
          ${sceneField("width", "Width", String(state.scene.width), "number")}
          ${sceneField("height", "Height", String(state.scene.height), "number")}
          ${sceneField("backgroundColor", "Background", state.scene.backgroundColor, "color")}
        </div>
        <div class="button-grid">
          <button data-action="add-object" data-type="rectangle">Rectangle</button>
          <button data-action="add-object" data-type="circle">Circle</button>
          <button data-action="add-object" data-type="text">Text</button>
        </div>
        <div class="object-list">
          ${state.scene.objects.map((object) => `
            <button class="project-button ${object.id === state.selectedObjectId ? "active" : ""}" data-action="select-object" data-id="${object.id}">
              <strong>${escapeHtml(object.name)}</strong>
              <span>${object.type} at ${Math.round(object.x)}, ${Math.round(object.y)}</span>
            </button>
          `).join("")}
        </div>
      </section>
      <section class="panel canvas-panel">
        <div class="panel-head compact-head">
          <h3>Phaser Preview</h3>
          <div class="button-row compact">
            <button data-action="nudge" data-x="-8" data-y="0" aria-label="Move selected left">Left</button>
            <button data-action="nudge" data-x="8" data-y="0" aria-label="Move selected right">Right</button>
            <button data-action="nudge" data-x="0" data-y="-8" aria-label="Move selected up">Up</button>
            <button data-action="nudge" data-x="0" data-y="8" aria-label="Move selected down">Down</button>
          </div>
        </div>
        <div id="editor-preview" class="editor-preview" aria-label="Interactive Phaser scene preview"></div>
      </section>
      <section class="panel inspector-panel">
        <div class="panel-head compact-head">
          <h3>Inspector</h3>
          ${selectedObject ? `<button data-action="delete-object">Delete</button>` : ""}
        </div>
        ${selectedObject ? inspectorTemplate(selectedObject) : `<p class="muted">Select an object in the hierarchy or preview.</p>`}
      </section>
      <section class="panel json-panel">
        <div class="panel-head compact-head">
          <h3>Scene JSON</h3>
          <div class="button-row compact">
            <button data-action="save-scene">Save</button>
            <button data-action="load-scene">Load</button>
            <button data-action="reset-scene">Reset</button>
            <button data-action="preview-game">Preview Game</button>
          </div>
        </div>
        <textarea id="scene-json" aria-label="Scene JSON">${escapeHtml(state.jsonDraft)}</textarea>
        <ul class="validation-list">
          ${sceneIssues.map((issue) => `<li>${escapeHtml(issue)}</li>`).join("") || "<li>Scene JSON passes v1 validation.</li>"}
        </ul>
      </section>
    </div>
  `;
}

function inspectorTemplate(object: CodeRandomSceneObject): string {
  const sizeFields = object.type === "circle"
    ? objectField("radius", "Radius", String(object.radius ?? 36), "number")
    : objectField("width", "Width", String(object.width ?? 96), "number") + objectField("height", "Height", String(object.height ?? 64), "number");
  const textFields = object.type === "text"
    ? objectField("text", "Text", object.text ?? "") + objectField("fontSize", "Font Size", String(object.fontSize ?? 32), "number")
    : "";

  return `
    <form id="inspector-form" class="inspector-form">
      ${objectField("name", "Name", object.name)}
      <label><span>Type</span><input value="${object.type}" disabled /></label>
      ${objectField("x", "X", String(Math.round(object.x)), "number")}
      ${objectField("y", "Y", String(Math.round(object.y)), "number")}
      ${sizeFields}
      ${objectField("rotation", "Rotation", String(object.rotation ?? 0), "number")}
      ${objectField("fill", "Fill", object.fill ?? "#77ffd8", "color")}
      ${objectField("alpha", "Alpha", String(object.alpha ?? 1), "number", "0.05")}
      ${textFields}
    </form>
  `;
}

function meta(label: string, value: string): string {
  return `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function sceneField(name: EditableSceneField, label: string, value: string, type = "text"): string {
  return `<label><span>${label}</span><input name="${name}" type="${type}" value="${escapeAttr(value)}" data-scene-field /></label>`;
}

function objectField(name: EditableObjectField, label: string, value: string, type = "text", step = "1"): string {
  const stepAttr = type === "number" ? ` step="${step}"` : "";
  return `<label><span>${label}</span><input name="${name}" type="${type}" value="${escapeAttr(value)}"${stepAttr} data-object-field /></label>`;
}

function bindEvents(): void {
  document.querySelectorAll<HTMLElement>("[data-action]").forEach((element) => {
    element.addEventListener("click", () => handleAction(element.dataset.action ?? "", element));
  });

  document.querySelectorAll<HTMLInputElement>("[data-scene-field]").forEach((input) => {
    input.addEventListener("input", () => updateSceneField(input));
  });

  document.querySelectorAll<HTMLInputElement>("[data-object-field]").forEach((input) => {
    input.addEventListener("input", () => updateObjectField(input));
  });

  document.querySelector<HTMLTextAreaElement>("#scene-json")?.addEventListener("input", (event) => {
    state.jsonDraft = (event.currentTarget as HTMLTextAreaElement).value;
  });
}

function handleAction(action: string, element: HTMLElement): void {
  if (action === "mode") {
    state.mode = element.dataset.mode as Mode;
  }

  if (action === "launch" || action === "preview-game") {
    state.mode = "play";
    state.launchState = "running";
    state.statusMessage = `Launching Hello World with "${state.scene.name}" at http://127.0.0.1:5174.`;
  }

  if (action === "restart") {
    state.launchState = "library";
    render();
    window.setTimeout(() => {
      state.launchState = "running";
      state.statusMessage = "Restarted game preview iframe with the current scene.";
      render();
    }, 60);
    return;
  }

  if (action === "back-library") {
    state.launchState = "library";
    state.statusMessage = "Returned to the library.";
  }

  if (action === "add-object") {
    addObject((element.dataset.type ?? "rectangle") as CodeRandomSceneObjectType);
  }

  if (action === "select-object") {
    state.selectedObjectId = element.dataset.id ?? state.selectedObjectId;
  }

  if (action === "delete-object") {
    deleteSelectedObject();
  }

  if (action === "nudge") {
    nudgeSelectedObject(Number(element.dataset.x), Number(element.dataset.y));
  }

  if (action === "save-scene") {
    saveScene();
  }

  if (action === "load-scene") {
    loadSceneFromDraft();
  }

  if (action === "reset-scene") {
    state.scene = normalizeSceneData(bundledHelloScene as Partial<CodeRandomSceneData>);
    state.selectedObjectId = state.scene.objects[0]?.id ?? "";
    state.jsonDraft = stringifyScene(state.scene);
    state.editorMessage = "Scene reset to the bundled Hello World JSON.";
  }

  render();
}

function updateSceneField(input: HTMLInputElement): void {
  const key = input.name as EditableSceneField;
  const value = input.type === "number" ? Number(input.value) : input.value;
  state.scene = normalizeSceneData({ ...state.scene, [key]: value });
  state.jsonDraft = stringifyScene(state.scene);
  state.editorMessage = "Scene settings updated.";
  refreshEditorPreview();
}

function updateObjectField(input: HTMLInputElement): void {
  const selectedObject = getSelectedObject();
  if (!selectedObject) {
    return;
  }

  const key = input.name as EditableObjectField;
  const value = input.type === "number" ? Number(input.value) : input.value;
  updateObject(selectedObject.id, { [key]: value });
  state.editorMessage = "Object properties updated.";
  refreshEditorPreview();
}

function addObject(type: CodeRandomSceneObjectType): void {
  const count = state.scene.objects.length + 1;
  const object = normalizeSceneData({
    ...state.scene,
    objects: [
      ...state.scene.objects,
      {
        id: `${type}-${Date.now()}`,
        name: `${capitalize(type)} ${count}`,
        type,
        x: 220 + count * 24,
        y: 180 + count * 24,
        width: 128,
        height: 72,
        radius: 42,
        fill: type === "text" ? "#e8f4ff" : "#77ffd8",
        text: "New Text",
        fontSize: 32,
        alpha: 1,
        rotation: 0
      }
    ]
  }).objects.at(-1);

  if (!object) {
    return;
  }

  state.scene.objects.push(object);
  state.selectedObjectId = object.id;
  state.jsonDraft = stringifyScene(state.scene);
  state.editorMessage = `Created ${object.name}.`;
}

function deleteSelectedObject(): void {
  state.scene.objects = state.scene.objects.filter((object) => object.id !== state.selectedObjectId);
  state.selectedObjectId = state.scene.objects[0]?.id ?? "";
  state.jsonDraft = stringifyScene(state.scene);
  state.editorMessage = "Deleted selected object.";
}

function nudgeSelectedObject(deltaX: number, deltaY: number): void {
  const selectedObject = getSelectedObject();
  if (!selectedObject) {
    return;
  }

  updateObject(selectedObject.id, {
    x: selectedObject.x + (Number.isFinite(deltaX) ? deltaX : 0),
    y: selectedObject.y + (Number.isFinite(deltaY) ? deltaY : 0)
  });
  state.editorMessage = `Moved ${selectedObject.name}.`;
}

function updateObject(id: string, patch: Partial<CodeRandomSceneObject>): void {
  state.scene = normalizeSceneData({
    ...state.scene,
    objects: state.scene.objects.map((object) => (object.id === id ? { ...object, ...patch } : object))
  });
  state.jsonDraft = stringifyScene(state.scene);
}

function saveScene(): void {
  localStorage.setItem(sceneStorageKey, stringifyScene(state.scene));
  downloadJson(`${state.scene.name.toLowerCase().replaceAll(" ", "-")}.crscene.json`, state.scene);
  state.editorMessage = "Scene saved to browser storage and downloaded as JSON.";
}

function loadSceneFromDraft(): void {
  try {
    state.scene = normalizeSceneData(JSON.parse(state.jsonDraft) as Partial<CodeRandomSceneData>);
    state.selectedObjectId = state.scene.objects[0]?.id ?? "";
    state.jsonDraft = stringifyScene(state.scene);
    state.editorMessage = "Loaded scene JSON into the editor.";
  } catch {
    state.editorMessage = "Scene JSON could not be parsed.";
  }
}

function validateScene(scene: CodeRandomSceneData): string[] {
  const errors: string[] = [];

  if (!scene.name.trim()) errors.push("Scene needs a name.");
  if (scene.width <= 0 || scene.height <= 0) errors.push("Scene size must be positive.");
  if (scene.objects.length === 0) errors.push("Scene needs at least one object.");

  return errors;
}

function mountEditorPreview(): void {
  const parent = document.querySelector<HTMLDivElement>("#editor-preview");
  if (!parent) {
    return;
  }

  editorGame?.destroy(true);
  editorGame = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: state.scene.width,
    height: state.scene.height,
    backgroundColor: state.scene.backgroundColor,
    scene: [createEditorPreviewScene()],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  });
}

function createEditorPreviewScene(): typeof Phaser.Scene {
  const sceneData = normalizeSceneData(state.scene);
  const selectedObjectId = state.selectedObjectId;
  const selectObject = (id: string) => {
    state.selectedObjectId = id;
    render();
  };
  const moveObject = (id: string, x: number, y: number) => {
    updateObject(id, { x: Math.round(x), y: Math.round(y) });
    syncInspectorPosition(id);
  };

  return class EditorPreviewScene extends Phaser.Scene {
    create(): void {
      renderCodeRandomScene(this, sceneData);

      for (const object of sceneData.objects) {
        const gameObject = this.createInteractiveObject(object);
        gameObject.on("pointerdown", () => selectObject(object.id));
        this.input.setDraggable(gameObject);

        if (object.id === selectedObjectId) {
          this.addSelectionBox(gameObject);
        }
      }

      this.input.on("drag", (_pointer: Phaser.Input.Pointer, gameObject: Phaser.GameObjects.GameObject, dragX: number, dragY: number) => {
        const id = gameObject.getData("objectId") as string | undefined;
        if (!id) {
          return;
        }

        if ("setPosition" in gameObject) {
          (gameObject as unknown as Phaser.GameObjects.Components.Transform).setPosition(dragX, dragY);
        }

        moveObject(id, dragX, dragY);
      });
    }

    private createInteractiveObject(object: CodeRandomSceneObject): Phaser.GameObjects.GameObject {
      if (object.type === "circle") {
        const circle = this.add.circle(object.x, object.y, object.radius ?? 36, colorToNumber(object.fill ?? "#77ffd8"), object.alpha ?? 1);
        circle.setInteractive({ draggable: true });
        circle.setData("objectId", object.id);
        return circle;
      }

      if (object.type === "text") {
        const text = this.add.text(object.x, object.y, object.text ?? object.name, {
          color: object.fill ?? "#e8f4ff",
          fontFamily: "Bahnschrift, Segoe UI, sans-serif",
          fontSize: `${object.fontSize ?? 32}px`,
          fontStyle: "700"
        });
        text.setAlpha(object.alpha ?? 1);
        text.setRotation(Phaser.Math.DegToRad(object.rotation ?? 0));
        text.setInteractive({ draggable: true });
        text.setData("objectId", object.id);
        return text;
      }

      const rectangle = this.add.rectangle(
        object.x,
        object.y,
        object.width ?? 96,
        object.height ?? 64,
        colorToNumber(object.fill ?? "#77ffd8"),
        object.alpha ?? 1
      );
      rectangle.setRotation(Phaser.Math.DegToRad(object.rotation ?? 0));
      rectangle.setInteractive({ draggable: true });
      rectangle.setData("objectId", object.id);
      return rectangle;
    }

    private addSelectionBox(gameObject: Phaser.GameObjects.GameObject): void {
      const bounds = (gameObject as unknown as Phaser.GameObjects.Components.GetBounds).getBounds();
      this.add.rectangle(bounds.centerX, bounds.centerY, bounds.width + 14, bounds.height + 14)
        .setStrokeStyle(3, 0xffdd66, 1);
    }
  };
}

function syncInspectorPosition(id: string): void {
  const selectedObject = state.scene.objects.find((object) => object.id === id);
  if (!selectedObject) {
    return;
  }

  document.querySelector<HTMLInputElement>('input[name="x"]')?.setAttribute("value", String(Math.round(selectedObject.x)));
  document.querySelector<HTMLInputElement>('input[name="y"]')?.setAttribute("value", String(Math.round(selectedObject.y)));
  const jsonArea = document.querySelector<HTMLTextAreaElement>("#scene-json");
  if (jsonArea) {
    jsonArea.value = state.jsonDraft;
  }
}

function refreshEditorPreview(): void {
  if (state.mode === "editor") {
    window.requestAnimationFrame(() => mountEditorPreview());
  }
}

function render(): void {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) {
    throw new Error("Missing app root");
  }

  editorGame?.destroy(true);
  editorGame = null;
  app.innerHTML = appTemplate();
  bindEvents();

  if (state.mode === "editor") {
    mountEditorPreview();
  }
}

function stringifyScene(scene: CodeRandomSceneData): string {
  return JSON.stringify(scene, null, 2);
}

function encodeSceneForUrl(scene: CodeRandomSceneData): string {
  return window.btoa(stringifyScene(scene));
}

function downloadJson(filename: string, scene: CodeRandomSceneData): void {
  const blob = new Blob([stringifyScene(scene)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function colorToNumber(value: string): number {
  return Number.parseInt(value.replace("#", ""), 16);
}

function capitalize(value: string): string {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

sdk.leaderboards.submitScore("hello-world", "main", 2400, "MVP Bot");
sdk.leaderboards.submitScore("hello-world", "main", 1200, "CodeRandom");
render();
