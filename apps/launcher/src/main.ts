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

type View = "home" | "play" | "editor";
type PlayerStatus = "ready" | "launching" | "running" | "error" | "missing";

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

type ValidationState = {
  level: "ok" | "warning" | "error";
  title: string;
  details: string[];
};

const sceneStorageKey = "coderandom-engine-editor-scene";
const gamePreviewUrl = "http://127.0.0.1:5174/";
const sdk = createEngineSdk({ storageKey: "coderandom-engine-launcher" });
const manifests: GameManifest[] = [helloManifest as GameManifest];
const entries = registry as RegistryEntry[];

let editorGame: Phaser.Game | null = null;

const state = {
  view: "home" as View,
  selectedGameId: "hello-world",
  selectedObjectId: "",
  scene: loadInitialScene(),
  jsonDraft: "",
  editorMessage: "Editor ready. Make a few changes, then save to local storage.",
  playerStatus: "ready" as PlayerStatus,
  playerMessage: "Choose Hello World to launch the local preview.",
  previewNonce: 0,
  showJsonPanel: false,
  previewMode: "phaser" as "phaser" | "fallback"
};

state.selectedObjectId = state.scene.objects[0]?.id ?? "";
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

function getSelectedEntry(): RegistryEntry | undefined {
  return entries.find((entry) => entry.manifestPath.includes(state.selectedGameId));
}

function getSelectedObject(): CodeRandomSceneObject | undefined {
  return state.scene.objects.find((object) => object.id === state.selectedObjectId);
}

function getValidationState(): ValidationState {
  const details = validateScene(state.scene);

  if (details.length === 0) {
    return {
      level: "ok",
      title: "Valid scene",
      details: ["Scene JSON passes the current alpha validation checks."]
    };
  }

  return {
    level: "warning",
    title: `${details.length} validation issue${details.length === 1 ? "" : "s"}`,
    details
  };
}

function appTemplate(): string {
  return `
    <main class="app-shell">
      <section class="app-frame">
        ${chromeTemplate()}
        <section class="app-content">
          ${viewTemplate()}
        </section>
      </section>
    </main>
  `;
}

function chromeTemplate(): string {
  const installedGames = entries.filter((entry) => entry.status === "installed").length;
  const validation = getValidationState();

  return `
    <header class="top-chrome">
      <div class="brand-lockup">
        <p class="eyebrow">Alpha launcher</p>
        <div>
          <h1>CodeRandom Engine</h1>
          <p class="subtle-copy">Phaser-first play and scene editing in one lightweight shell.</p>
        </div>
      </div>
      <div class="chrome-meta">
        <span class="badge quiet">Version ${engineInfo.version}</span>
        <span class="badge quiet">${installedGames} installed game${installedGames === 1 ? "" : "s"}</span>
        <span class="badge ${validation.level === "ok" ? "success" : "warning"}">${escapeHtml(validation.title)}</span>
      </div>
    </header>
  `;
}

function viewTemplate(): string {
  if (state.view === "play") {
    return playViewTemplate();
  }

  if (state.view === "editor") {
    return editorViewTemplate();
  }

  return homeViewTemplate();
}

function homeViewTemplate(): string {
  const selectedManifest = getSelectedManifest();
  const installedGames = entries.filter((entry) => entry.status === "installed").length;

  return `
    <section class="home-view">
      <div class="hero-copy">
        <p class="eyebrow">Open launcher</p>
        <h2>Choose how you want to work.</h2>
        <p class="hero-text">Start from a clean home screen, launch a local Phaser build, or edit the current scene without dropping into a cluttered dashboard.</p>
      </div>
      <div class="mode-grid">
        <article class="mode-card mode-play">
          <div class="mode-card-head">
            <span class="mode-kicker">Play</span>
            <span class="badge quiet">${installedGames} installed</span>
          </div>
          <div class="mode-copy">
            <h3>Browse and launch local games.</h3>
            <p>Jump into the game library, inspect manifest details, and launch Hello World into the player area.</p>
          </div>
          <dl class="summary-list">
            ${summaryRow("Highlighted game", selectedManifest.title)}
            ${summaryRow("Version", selectedManifest.version)}
            ${summaryRow("Author", selectedManifest.author)}
          </dl>
          <div class="mode-footer">
            <button class="primary large-button" data-action="open-play">Open Game Library</button>
          </div>
        </article>
        <article class="mode-card mode-edit">
          <div class="mode-card-head">
            <span class="mode-kicker">Edit</span>
            <span class="badge quiet">1 local project</span>
          </div>
          <div class="mode-copy">
            <h3>Create and edit Phaser scenes and projects.</h3>
            <p>Open the alpha scene editor, adjust objects clearly, and preview the result before sending it back into Play Mode.</p>
          </div>
          <dl class="summary-list">
            ${summaryRow("Current project", state.scene.name)}
            ${summaryRow("Canvas", `${state.scene.width} x ${state.scene.height}`)}
            ${summaryRow("Objects", state.scene.objects.length.toString())}
          </dl>
          <div class="mode-footer">
            <button class="primary large-button" data-action="open-editor">Open Editor</button>
          </div>
        </article>
      </div>
    </section>
  `;
}

function playViewTemplate(): string {
  const manifest = getSelectedManifest();
  const entry = getSelectedEntry();
  const leaderboard = sdk.leaderboards.getTopScores(manifest.id, "main");

  return `
    <section class="tool-view">
      ${toolHeaderTemplate("play", "Game Library", "Browse local games and launch a Phaser preview.", [
        actionButton("back-home", "Back to Home"),
        actionButton("refresh-leaderboard", "Refresh Board")
      ])}
      <div class="play-layout">
        <section class="panel game-library-panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">Installed games</p>
              <h3>Local library</h3>
            </div>
            <span class="badge quiet">${entries.length} total</span>
          </div>
          <article class="library-card selected">
            <div class="library-card-top">
              <div>
                <h4>${escapeHtml(manifest.title)}</h4>
                <p>${escapeHtml(manifest.description)}</p>
              </div>
              <span class="badge ${entry?.status === "installed" ? "success" : "warning"}">${escapeHtml(entry?.status ?? "missing")}</span>
            </div>
            <dl class="meta-grid">
              ${meta("Author", manifest.author)}
              ${meta("Version", manifest.version)}
              ${meta("Engine", manifest.engineVersion)}
              ${meta("Targets", manifest.targets.join(", "))}
            </dl>
            <div class="feature-list">
              ${Object.entries(manifest.features).map(([feature, enabled]) => `<span class="pill ${enabled ? "on" : ""}">${escapeHtml(formatFeatureName(feature))}</span>`).join("")}
            </div>
            <div class="button-row">
              <button data-action="select-game" data-id="${manifest.id}">Select Game</button>
              <button class="primary" data-action="launch">Launch Game</button>
              <button data-action="restart">Restart Game</button>
            </div>
          </article>
        </section>
        <section class="play-main-column">
          <section class="panel player-panel">
            <div class="panel-head">
              <div>
                <p class="eyebrow">Player</p>
                <h3>Hello World preview</h3>
              </div>
              <span class="badge ${playerStatusClass(state.playerStatus)}">${escapeHtml(formatPlayerStatus(state.playerStatus))}</span>
            </div>
            <p class="panel-copy">${escapeHtml(state.playerMessage)}</p>
            ${playerTemplate()}
          </section>
          <section class="panel leaderboard-panel">
            <div class="panel-head">
              <div>
                <p class="eyebrow">Scores</p>
                <h3>Mock Leaderboard</h3>
              </div>
              <span class="badge quiet">Board main</span>
            </div>
            ${leaderboard.length > 0
              ? `<ol class="leaderboard-list">${leaderboard.map((score) => `<li><span>${escapeHtml(score.playerName)}</span><strong>${score.score}</strong></li>`).join("")}</ol>`
              : `<div class="empty-state compact-empty"><h4>No scores yet</h4><p>Launch the game and submit a score to populate the mock board.</p></div>`}
          </section>
        </section>
      </div>
    </section>
  `;
}

function playerTemplate(): string {
  if (state.playerStatus === "running") {
    const sceneParam = encodeSceneForUrl(state.scene);
    const iframeSrc = `${gamePreviewUrl}?scene=${sceneParam}&launcher=${state.previewNonce}`;

    return `
      <div class="player-shell">
        <iframe title="Hello World preview" src="${iframeSrc}"></iframe>
      </div>
    `;
  }

  if (state.playerStatus === "launching") {
    return `
      <div class="empty-state player-state">
        <h4>Launching local preview</h4>
        <p>Checking the Hello World dev server and preparing the current scene for preview.</p>
      </div>
    `;
  }

  if (state.playerStatus === "missing") {
    return `
      <div class="empty-state player-state">
        <h4>Game dev server not detected</h4>
        <p>Start the Hello World dev server with:</p>
        <code>npm run dev:hello</code>
      </div>
    `;
  }

  if (state.playerStatus === "error") {
    return `
      <div class="empty-state player-state">
        <h4>Preview error</h4>
        <p>The launcher could not reach the local game preview. Restart the game server and try again.</p>
      </div>
    `;
  }

  return `
    <div class="empty-state player-state">
      <h4>Ready to launch</h4>
      <p>Select Hello World and open the player when the local dev server is running.</p>
      <code>npm run dev:hello</code>
    </div>
  `;
}

function editorViewTemplate(): string {
  const selectedObject = getSelectedObject();
  const validation = getValidationState();

  return `
    <section class="tool-view">
      ${toolHeaderTemplate("editor", state.scene.name, "Edit the current scene, inspect one object at a time, and preview the result.", [
        actionButton("back-home", "Back to Home"),
        actionButton("save-scene", "Save"),
        actionButton("load-scene", "Load"),
        actionButton("reset-scene", "Reset"),
        actionButton("preview-game", "Preview Game", true)
      ], `
        <span class="badge ${validation.level === "ok" ? "success" : "warning"}">${escapeHtml(validation.title)}</span>
        <span class="badge quiet">${escapeHtml(state.editorMessage)}</span>
      `)}
      <div class="editor-layout">
        <section class="panel editor-sidebar">
          <div class="panel-section">
            <div class="panel-head">
              <div>
                <p class="eyebrow">Scene settings</p>
                <h3>Project setup</h3>
              </div>
            </div>
            <div class="field-grid">
              ${sceneField("name", "Scene Title", state.scene.name, "text", true)}
              ${sceneField("width", "Width", String(state.scene.width), "number")}
              ${sceneField("height", "Height", String(state.scene.height), "number")}
              ${sceneField("backgroundColor", "Background Colour", state.scene.backgroundColor, "color", true)}
            </div>
          </div>
          <div class="panel-section">
            <div class="panel-head">
              <div>
                <p class="eyebrow">Objects</p>
                <h3>Scene object list</h3>
              </div>
              <span class="badge quiet">${state.scene.objects.length}</span>
            </div>
            <div class="button-grid">
              <button data-action="add-object" data-type="rectangle">Add Rectangle</button>
              <button data-action="add-object" data-type="circle">Add Circle</button>
              <button data-action="add-object" data-type="text">Add Text</button>
            </div>
            <div class="object-list">
              ${state.scene.objects.map((object, index) => `
                <button class="object-card ${object.id === state.selectedObjectId ? "active" : ""}" data-action="select-object" data-id="${object.id}">
                  <div class="object-card-top">
                    <strong>${escapeHtml(object.name)}</strong>
                    <span>${escapeHtml(object.type)}</span>
                  </div>
                  <span>${escapeHtml(positionSummary(object))}</span>
                  <small>Layer ${index + 1}</small>
                </button>
              `).join("")}
            </div>
          </div>
        </section>
        <section class="panel preview-panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">Preview</p>
              <h3>Scene preview</h3>
            </div>
            <div class="preview-summary">
              <span>${state.scene.width} x ${state.scene.height}</span>
              <span>${state.previewMode === "phaser" ? "Phaser runtime" : "SVG fallback"}</span>
            </div>
          </div>
          <p class="panel-copy">This preview uses the current scene JSON and keeps the selected object in sync with the inspector.</p>
          <div class="preview-stage">
            <div id="editor-preview" class="editor-preview" aria-label="Scene preview area"></div>
            <div id="editor-fallback" class="fallback-preview" hidden></div>
          </div>
        </section>
        <section class="panel inspector-panel">
          <div class="panel-head">
            <div>
              <p class="eyebrow">Inspector</p>
              <h3>${selectedObject ? escapeHtml(selectedObject.name) : "No selection"}</h3>
            </div>
            ${selectedObject ? `<span class="badge quiet">${escapeHtml(selectedObject.type)}</span>` : ""}
          </div>
          ${selectedObject ? inspectorTemplate(selectedObject) : `<div class="empty-state compact-empty"><h4>Select an object</h4><p>Pick an object from the list to edit its properties and nudge it around the scene.</p></div>`}
        </section>
      </div>
      <details class="panel json-shell" ${state.showJsonPanel ? "open" : ""}>
        <summary data-action="toggle-json">Scene JSON</summary>
        <div class="json-shell-body">
          <div class="json-toolbar">
            <span class="badge quiet">Alpha scene schema v1</span>
            <div class="button-row compact">
              <button data-action="apply-json">Apply JSON</button>
              <button data-action="export-json">Export JSON</button>
            </div>
          </div>
          <textarea id="scene-json" aria-label="Scene JSON">${escapeHtml(state.jsonDraft)}</textarea>
          <div class="validation-box ${validation.level === "ok" ? "validation-ok" : "validation-warning"}">
            <strong>${escapeHtml(validation.title)}</strong>
            <ul class="validation-list">
              ${validation.details.map((detail) => `<li>${escapeHtml(detail)}</li>`).join("")}
            </ul>
          </div>
        </div>
      </details>
    </section>
  `;
}

function toolHeaderTemplate(
  kind: "play" | "editor",
  title: string,
  description: string,
  buttons: string[],
  trailing = ""
): string {
  return `
    <header class="tool-header">
      <div>
        <p class="eyebrow">${kind === "play" ? "Play" : "Edit"}</p>
        <h2>${escapeHtml(title)}</h2>
        <p class="tool-copy">${escapeHtml(description)}</p>
      </div>
      <div class="tool-actions">
        ${trailing}
        ${buttons.join("")}
      </div>
    </header>
  `;
}

function inspectorTemplate(object: CodeRandomSceneObject): string {
  const sizeFields = object.type === "circle"
    ? objectField("radius", "Radius", String(object.radius ?? 36), "number")
    : `${objectField("width", "Width", String(object.width ?? 96), "number")}${objectField("height", "Height", String(object.height ?? 64), "number")}`;
  const textFields = object.type === "text"
    ? `${objectField("text", "Text", object.text ?? "", "text", true)}${objectField("fontSize", "Font Size", String(object.fontSize ?? 32), "number")}`
    : "";

  return `
    <div class="inspector-shell">
      <form class="field-grid">
        ${objectField("name", "Name", object.name, "text", true)}
        <label class="wide-field">
          <span>Type</span>
          <input value="${escapeAttr(object.type)}" disabled />
        </label>
        ${objectField("x", "X", String(Math.round(object.x)), "number")}
        ${objectField("y", "Y", String(Math.round(object.y)), "number")}
        ${sizeFields}
        ${objectField("rotation", "Rotation", String(object.rotation ?? 0), "number")}
        ${objectField("fill", "Fill", object.fill ?? "#77ffd8", "color")}
        ${objectField("alpha", "Alpha", String(object.alpha ?? 1), "number")}
        ${textFields}
      </form>
      <div class="inspector-actions">
        <div class="button-grid">
          <button data-action="nudge" data-x="0" data-y="-8">Move Up</button>
          <button data-action="nudge" data-x="-8" data-y="0">Move Left</button>
          <button data-action="nudge" data-x="8" data-y="0">Move Right</button>
          <button data-action="nudge" data-x="0" data-y="8">Move Down</button>
        </div>
        <div class="button-row">
          <button data-action="duplicate-object">Duplicate Object</button>
          <button data-action="delete-object">Delete Object</button>
        </div>
      </div>
    </div>
  `;
}

function summaryRow(label: string, value: string): string {
  return `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function meta(label: string, value: string): string {
  return `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`;
}

function sceneField(name: EditableSceneField, label: string, value: string, type = "text", wide = false): string {
  return `<label class="${wide ? "wide-field" : ""}"><span>${label}</span><input name="${name}" type="${type}" value="${escapeAttr(value)}" data-scene-field /></label>`;
}

function objectField(name: EditableObjectField, label: string, value: string, type = "text", wide = false): string {
  const step = type === "number" ? (name === "alpha" ? "0.05" : "1") : undefined;
  const stepAttr = step ? ` step="${step}"` : "";
  return `<label class="${wide ? "wide-field" : ""}"><span>${label}</span><input name="${name}" type="${type}" value="${escapeAttr(value)}"${stepAttr} data-object-field /></label>`;
}

function actionButton(action: string, label: string, primary = false): string {
  return `<button class="${primary ? "primary" : ""}" data-action="${action}">${escapeHtml(label)}</button>`;
}

function bindEvents(): void {
  document.querySelectorAll<HTMLElement>("[data-action]").forEach((element) => {
    element.addEventListener("click", (event) => {
      if (element.tagName === "SUMMARY") {
        state.showJsonPanel = !state.showJsonPanel;
        return;
      }

      event.preventDefault();
      handleAction(element.dataset.action ?? "", element);
    });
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
  if (action === "open-play") {
    state.view = "play";
    state.playerMessage = "Browse the local library and launch Hello World when you are ready.";
    render();
    return;
  }

  if (action === "open-editor") {
    state.view = "editor";
    state.editorMessage = "Editor ready. Select an object or adjust the scene settings.";
    render();
    return;
  }

  if (action === "back-home") {
    state.view = "home";
    render();
    return;
  }

  if (action === "select-game") {
    state.selectedGameId = element.dataset.id ?? state.selectedGameId;
  }

  if (action === "launch" || action === "preview-game") {
    state.view = action === "preview-game" ? "play" : state.view;
    void launchGamePreview(action === "preview-game");
    render();
    return;
  }

  if (action === "restart") {
    void restartGamePreview();
    render();
    return;
  }

  if (action === "refresh-leaderboard") {
    state.playerMessage = "Mock leaderboard refreshed from local launcher storage.";
  }

  if (action === "add-object") {
    addObject((element.dataset.type ?? "rectangle") as CodeRandomSceneObjectType);
  }

  if (action === "select-object") {
    state.selectedObjectId = element.dataset.id ?? state.selectedObjectId;
  }

  if (action === "duplicate-object") {
    duplicateSelectedObject();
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
    loadSceneFromStorage();
  }

  if (action === "reset-scene") {
    resetScene();
  }

  if (action === "apply-json") {
    applySceneJsonDraft();
  }

  if (action === "export-json") {
    exportScene();
  }

  render();
}

async function launchGamePreview(fromEditor = false): Promise<void> {
  state.playerStatus = "launching";
  state.playerMessage = fromEditor
    ? "Opening Play Mode with the current scene draft."
    : "Checking the Hello World dev server.";
  render();

  const available = await checkGamePreviewAvailability();
  if (!available) {
    state.playerStatus = "missing";
    state.playerMessage = "Game dev server not detected. Start it with npm run dev:hello.";
    render();
    return;
  }

  state.previewNonce += 1;
  state.playerStatus = "running";
  state.playerMessage = `Running Hello World with "${state.scene.name}" in the player area.`;
  render();
}

async function restartGamePreview(): Promise<void> {
  state.playerStatus = "launching";
  state.playerMessage = "Restarting the Hello World preview.";
  render();

  const available = await checkGamePreviewAvailability();
  if (!available) {
    state.playerStatus = "missing";
    state.playerMessage = "Game dev server not detected. Start it with npm run dev:hello.";
    render();
    return;
  }

  state.previewNonce += 1;
  state.playerStatus = "running";
  state.playerMessage = "Hello World restarted with the latest scene state.";
  render();
}

async function checkGamePreviewAvailability(): Promise<boolean> {
  try {
    await fetch(gamePreviewUrl, {
      mode: "no-cors",
      cache: "no-store"
    });
    return true;
  } catch {
    return false;
  }
}

function updateSceneField(input: HTMLInputElement): void {
  const key = input.name as EditableSceneField;
  const rawValue = input.type === "number" ? Number(input.value) : input.value;
  const nextScene = normalizeSceneData({ ...state.scene, [key]: rawValue });
  state.scene = nextScene;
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
  const rawValue = input.type === "number" ? Number(input.value) : input.value;
  updateObject(selectedObject.id, { [key]: rawValue });
  state.editorMessage = "Inspector values updated.";
  refreshEditorPreview();
}

function addObject(type: CodeRandomSceneObjectType): void {
  const count = state.scene.objects.filter((object) => object.type === type).length + 1;
  const object = normalizeSceneData({
    ...state.scene,
    objects: [
      ...state.scene.objects,
      {
        id: createObjectId(type),
        name: `${capitalize(type)} ${count}`,
        type,
        x: 180 + state.scene.objects.length * 32,
        y: 160 + state.scene.objects.length * 28,
        width: 180,
        height: 96,
        radius: 44,
        rotation: 0,
        fill: type === "text" ? "#e8f6ff" : "#77ffd8",
        alpha: 1,
        text: type === "text" ? "New Text" : undefined,
        fontSize: type === "text" ? 32 : undefined
      }
    ]
  }).objects.at(-1);

  if (!object) {
    return;
  }

  state.scene.objects = [...state.scene.objects, object];
  state.selectedObjectId = object.id;
  state.jsonDraft = stringifyScene(state.scene);
  state.editorMessage = `Added ${object.name}.`;
}

function duplicateSelectedObject(): void {
  const selectedObject = getSelectedObject();
  if (!selectedObject) {
    return;
  }

  const duplicate = normalizeSceneData({
    ...state.scene,
    objects: [
      ...state.scene.objects,
      {
        ...selectedObject,
        id: createObjectId(selectedObject.type),
        name: `${selectedObject.name} Copy`,
        x: selectedObject.x + 24,
        y: selectedObject.y + 24
      }
    ]
  }).objects.at(-1);

  if (!duplicate) {
    return;
  }

  state.scene.objects = [...state.scene.objects, duplicate];
  state.selectedObjectId = duplicate.id;
  state.jsonDraft = stringifyScene(state.scene);
  state.editorMessage = `Duplicated ${selectedObject.name}.`;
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
  refreshEditorPreview();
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
  state.editorMessage = "Saved the current scene to local storage.";
}

function loadSceneFromStorage(): void {
  const raw = localStorage.getItem(sceneStorageKey);

  if (!raw) {
    state.editorMessage = "No saved scene found in local storage yet.";
    return;
  }

  try {
    state.scene = normalizeSceneData(JSON.parse(raw) as Partial<CodeRandomSceneData>);
    state.selectedObjectId = state.scene.objects[0]?.id ?? "";
    state.jsonDraft = stringifyScene(state.scene);
    state.editorMessage = "Loaded the saved scene from local storage.";
    refreshEditorPreview();
  } catch {
    state.editorMessage = "Saved scene data is invalid. Reset to the bundled default if needed.";
  }
}

function resetScene(): void {
  state.scene = normalizeSceneData(bundledHelloScene as Partial<CodeRandomSceneData>);
  state.selectedObjectId = state.scene.objects[0]?.id ?? "";
  state.jsonDraft = stringifyScene(state.scene);
  state.editorMessage = "Reset to the bundled Hello World scene.";
  refreshEditorPreview();
}

function applySceneJsonDraft(): void {
  try {
    const parsed = JSON.parse(state.jsonDraft) as Partial<CodeRandomSceneData>;
    const issues = validateSceneDraft(parsed);
    if (issues.length > 0) {
      state.editorMessage = issues[0];
      return;
    }

    state.scene = normalizeSceneData(parsed);
    state.selectedObjectId = state.scene.objects[0]?.id ?? "";
    state.jsonDraft = stringifyScene(state.scene);
    state.editorMessage = "Applied the JSON draft to the editor.";
    refreshEditorPreview();
  } catch {
    state.editorMessage = "Scene JSON is invalid. Fix the JSON and try again.";
  }
}

function exportScene(): void {
  downloadJson(`${slugify(state.scene.name)}.crscene.json`, state.scene);
  state.editorMessage = "Exported the current scene JSON.";
}

function validateScene(scene: CodeRandomSceneData): string[] {
  const errors: string[] = [];

  if (!scene.name.trim()) {
    errors.push("Scene title is required.");
  }

  if (!Number.isFinite(scene.width) || scene.width <= 0 || !Number.isFinite(scene.height) || scene.height <= 0) {
    errors.push("Width and height must be positive numbers.");
  }

  if (!/^#[0-9a-f]{6}$/i.test(scene.backgroundColor)) {
    errors.push("Background colour must be a hex value such as #071019.");
  }

  if (!Array.isArray(scene.objects)) {
    errors.push("Objects must be an array.");
    return errors;
  }

  for (const object of scene.objects) {
    if (!["rectangle", "circle", "text"].includes(object.type)) {
      errors.push(`Object "${object.name}" uses an unknown type.`);
    }

    if (!Number.isFinite(object.x) || !Number.isFinite(object.y)) {
      errors.push(`Object "${object.name}" needs numeric x and y values.`);
    }

    if (object.type === "text" && !(object.text ?? "").trim()) {
      errors.push(`Text object "${object.name}" needs text content.`);
    }
  }

  return errors;
}

function validateSceneDraft(scene: Partial<CodeRandomSceneData>): string[] {
  const errors: string[] = [];
  const rawName = typeof scene.name === "string" ? scene.name.trim() : "";

  if (!rawName) {
    errors.push("Scene JSON needs a non-empty name.");
  }

  if (!Number.isFinite(Number(scene.width)) || Number(scene.width) <= 0) {
    errors.push("Scene JSON width must be a positive number.");
  }

  if (!Number.isFinite(Number(scene.height)) || Number(scene.height) <= 0) {
    errors.push("Scene JSON height must be a positive number.");
  }

  if (typeof scene.backgroundColor !== "string" || !/^#[0-9a-f]{6}$/i.test(scene.backgroundColor)) {
    errors.push("Scene JSON backgroundColor must be a hex colour.");
  }

  if (!Array.isArray(scene.objects)) {
    errors.push("Scene JSON objects must be an array.");
    return errors;
  }

  scene.objects.forEach((object, index) => {
    const label = typeof object?.name === "string" && object.name.trim() ? object.name : `Object ${index + 1}`;
    if (!object || (object.type !== "rectangle" && object.type !== "circle" && object.type !== "text")) {
      errors.push(`${label} has an unknown object type.`);
      return;
    }

    if (!Number.isFinite(Number(object.x)) || !Number.isFinite(Number(object.y))) {
      errors.push(`${label} needs numeric x and y values.`);
    }

    if (object.type === "text" && !(typeof object.text === "string" && object.text.trim())) {
      errors.push(`${label} needs text content.`);
    }
  });

  return errors;
}

function mountEditorPreview(): void {
  const parent = document.querySelector<HTMLDivElement>("#editor-preview");
  const fallback = document.querySelector<HTMLDivElement>("#editor-fallback");

  if (!parent || !fallback) {
    return;
  }

  parent.innerHTML = "";
  fallback.hidden = true;
  fallback.innerHTML = "";

  editorGame?.destroy(true);
  editorGame = null;

  try {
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
    state.previewMode = "phaser";
  } catch {
    state.previewMode = "fallback";
    fallback.hidden = false;
    fallback.innerHTML = svgPreviewTemplate(state.scene, state.selectedObjectId);
  }
}

function createEditorPreviewScene(): typeof Phaser.Scene {
  const sceneData = normalizeSceneData(state.scene);
  const selectedObjectId = state.selectedObjectId;

  return class EditorPreviewScene extends Phaser.Scene {
    create(): void {
      renderCodeRandomScene(this, sceneData);

      for (const object of sceneData.objects) {
        const gameObject = this.createInteractiveObject(object);
        gameObject.on("pointerdown", () => {
          state.selectedObjectId = object.id;
          render();
        });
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

        const positioned = gameObject as unknown as Phaser.GameObjects.Components.Transform;
        positioned.setPosition(Math.round(dragX), Math.round(dragY));
        updateObject(id, { x: Math.round(dragX), y: Math.round(dragY) });
        syncInspectorPosition(id);
      });
    }

    private createInteractiveObject(object: CodeRandomSceneObject): Phaser.GameObjects.GameObject {
      if (object.type === "circle") {
        const circle = this.add.circle(object.x, object.y, object.radius ?? 36, colorToNumber(object.fill ?? "#77ffd8"), object.alpha ?? 1);
        circle.setRotation(Phaser.Math.DegToRad(object.rotation ?? 0));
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
      this.add.rectangle(bounds.centerX, bounds.centerY, bounds.width + 18, bounds.height + 18)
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
  if (state.view === "editor") {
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

  if (state.view === "editor") {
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

function svgPreviewTemplate(scene: CodeRandomSceneData, selectedObjectId: string): string {
  const objectMarkup = scene.objects.map((object) => {
    const isSelected = object.id === selectedObjectId;
    const outline = isSelected ? `stroke="#ffdd66" stroke-width="6"` : 'stroke="transparent" stroke-width="0"';
    const alpha = object.alpha ?? 1;
    const rotation = object.rotation ?? 0;

    if (object.type === "circle") {
      return `<circle cx="${object.x}" cy="${object.y}" r="${object.radius ?? 36}" fill="${object.fill ?? "#77ffd8"}" fill-opacity="${alpha}" ${outline} />`;
    }

    if (object.type === "text") {
      return `
        <g transform="translate(${object.x} ${object.y}) rotate(${rotation})">
          <text fill="${object.fill ?? "#e8f4ff"}" font-size="${object.fontSize ?? 32}" font-family="Bahnschrift, Segoe UI, sans-serif" font-weight="700">${escapeHtml(object.text ?? object.name)}</text>
          ${isSelected ? `<rect x="-10" y="-34" width="${Math.max((object.text ?? object.name).length * ((object.fontSize ?? 32) * 0.7), 80)}" height="${(object.fontSize ?? 32) + 18}" fill="none" stroke="#ffdd66" stroke-width="4" rx="8" />` : ""}
        </g>
      `;
    }

    const width = object.width ?? 96;
    const height = object.height ?? 64;
    return `
      <rect
        x="${object.x - width / 2}"
        y="${object.y - height / 2}"
        width="${width}"
        height="${height}"
        rx="10"
        fill="${object.fill ?? "#77ffd8"}"
        fill-opacity="${alpha}"
        transform="rotate(${rotation} ${object.x} ${object.y})"
        ${outline}
      />
    `;
  }).join("");

  return `
    <svg viewBox="0 0 ${scene.width} ${scene.height}" role="img" aria-label="Scene fallback preview">
      <rect width="${scene.width}" height="${scene.height}" fill="${scene.backgroundColor}" />
      ${objectMarkup}
    </svg>
  `;
}

function colorToNumber(value: string): number {
  return Number.parseInt(value.replace("#", ""), 16);
}

function positionSummary(object: CodeRandomSceneObject): string {
  if (object.type === "circle") {
    return `x ${Math.round(object.x)}, y ${Math.round(object.y)}, r ${Math.round(object.radius ?? 36)}`;
  }

  if (object.type === "text") {
    return `x ${Math.round(object.x)}, y ${Math.round(object.y)}, ${Math.round(object.fontSize ?? 32)}px`;
  }

  return `x ${Math.round(object.x)}, y ${Math.round(object.y)}, ${Math.round(object.width ?? 96)} x ${Math.round(object.height ?? 64)}`;
}

function createObjectId(type: CodeRandomSceneObjectType): string {
  const unique = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().slice(0, 8)
    : `${Date.now()}-${Math.round(Math.random() * 9999)}`;
  return `${type}-${unique}`;
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "scene";
}

function formatFeatureName(value: string): string {
  return value
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function formatPlayerStatus(status: PlayerStatus): string {
  if (status === "missing") {
    return "Game dev server not detected";
  }

  return capitalize(status);
}

function playerStatusClass(status: PlayerStatus): string {
  if (status === "running") {
    return "success";
  }

  if (status === "launching" || status === "ready") {
    return "quiet";
  }

  return "warning";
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
