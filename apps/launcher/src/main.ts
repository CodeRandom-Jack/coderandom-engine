import { engineInfo, type GameManifest, validateManifest } from "@coderandom-engine/runtime";
import { createEngineSdk } from "@coderandom-engine/sdk";
import registry from "./data/registry.json";
import helloManifest from "../../../games/hello-world/game.crmanifest.json";
import "./styles.css";

type Mode = "play" | "editor";
type LaunchState = "library" | "running";

type RegistryEntry = {
  manifestPath: string;
  installPath: string;
  status: "installed" | "missing";
  lastPlayedAt: string | null;
};

type EditableManifest = GameManifest & { featuresText: string; targetsText: string };

const sdk = createEngineSdk({ storageKey: "coderandom-engine-launcher" });
const manifests: GameManifest[] = [helloManifest as GameManifest];
const entries = registry as RegistryEntry[];

const state = {
  mode: "play" as Mode,
  launchState: "library" as LaunchState,
  selectedGameId: "hello-world",
  statusMessage: "Launcher ready. Start the Hello World dev server, then launch from Play Mode.",
  editorMessage: "Select a project to inspect the manifest.",
  manifestDraft: toEditableManifest(manifests[0])
};

function toEditableManifest(manifest: GameManifest): EditableManifest {
  return {
    ...manifest,
    features: { ...manifest.features },
    targets: [...manifest.targets],
    targetsText: manifest.targets.join(", "),
    featuresText: JSON.stringify(manifest.features, null, 2)
  };
}

function getSelectedManifest(): GameManifest {
  return manifests.find((manifest) => manifest.id === state.selectedGameId) ?? manifests[0];
}

function appTemplate(): string {
  const selected = getSelectedManifest();
  const validation = validateManifest(editorDraftToManifest());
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
          ${statusRow("Mock API", "online")}
          ${statusRow("Runtime", engineInfo.version)}
        </section>
        <p class="small-note">Desktop wrapper target: .NET WPF + WebView2 first, Electron/Avalonia later.</p>
      </aside>
      <section class="workspace">
        ${state.mode === "play" ? playModeTemplate(selected, leaderboard) : editorModeTemplate(validation)}
      </section>
    </main>
  `;
}

function statusRow(label: string, value: string): string {
  return `<div class="status-row"><span>${label}</span><strong>${value}</strong></div>`;
}

function playModeTemplate(manifest: GameManifest, leaderboard: ReturnType<typeof sdk.leaderboards.getTopScores>): string {
  const card = `
    <article class="game-card selected">
      <div>
        <p class="eyebrow">Installed game</p>
        <h2>${manifest.title}</h2>
        <p>${manifest.description}</p>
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
        <button data-action="open-folder">Open Game Folder</button>
      </div>
    </article>
  `;

  const player = state.launchState === "running"
    ? `
      <div class="player-frame">
        <iframe title="Hello World game preview" src="http://127.0.0.1:5174"></iframe>
      </div>
    `
    : `
      <div class="preview-empty">
        <span class="orb"></span>
        <h3>Game preview dock</h3>
        <p>Run <code>npm run dev:hello</code>, then launch the game here. Phaser loads through Vite, not <code>file://</code>.</p>
      </div>
    `;

  return `
    <header class="workspace-header">
      <div>
        <p class="eyebrow">Play Mode</p>
        <h2>Library and game preview</h2>
      </div>
      <span class="status-chip">${state.statusMessage}</span>
    </header>
    <div class="play-grid">
      <section>${card}</section>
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
        <ol>${leaderboard.map((score) => `<li><span>${score.playerName}</span><strong>${score.score}</strong></li>`).join("") || "<li><span>No scores yet</span><strong>0</strong></li>"}</ol>
      </section>
    </div>
  `;
}

function editorModeTemplate(validation: ReturnType<typeof validateManifest>): string {
  const draft = state.manifestDraft;
  return `
    <header class="workspace-header">
      <div>
        <p class="eyebrow">Editor Mode</p>
        <h2>Project dashboard and manifest tools</h2>
      </div>
      <span class="status-chip">${state.editorMessage}</span>
    </header>
    <div class="editor-grid">
      <section class="panel project-list">
        <h3>Local projects</h3>
        ${manifests.map((manifest) => `
          <button class="project-button ${manifest.id === state.selectedGameId ? "active" : ""}" data-action="select-project" data-id="${manifest.id}">
            <strong>${manifest.title}</strong>
            <span>${manifest.slug}</span>
          </button>
        `).join("")}
      </section>
      <section class="panel manifest-panel">
        <div class="panel-head">
          <h3>Manifest editor</h3>
          <span class="${validation.ok ? "valid" : "invalid"}">${validation.ok ? "Valid" : `${validation.errors.length} issue(s)`}</span>
        </div>
        <form id="manifest-form">
          ${field("id", "ID", draft.id)}
          ${field("title", "Title", draft.title)}
          ${field("slug", "Slug", draft.slug)}
          ${textarea("description", "Description", draft.description)}
          ${field("author", "Author", draft.author)}
          ${field("version", "Version", draft.version)}
          ${field("engineVersion", "Engine Version", draft.engineVersion)}
          ${field("width", "Width", String(draft.width), "number")}
          ${field("height", "Height", String(draft.height), "number")}
          ${field("entry", "Entry", draft.entry)}
          ${field("targetsText", "Targets", draft.targetsText)}
          ${textarea("featuresText", "Features JSON", draft.featuresText)}
        </form>
      </section>
      <section class="panel action-panel">
        <h3>Actions</h3>
        <div class="stack">
          <button class="primary" data-action="preview">Preview</button>
          <button data-action="build-web">Build Web</button>
          <button data-action="validate">Validate Manifest</button>
          <button data-action="open-folder">Open Project Folder</button>
          <button data-action="mock-publish">Mock Publish</button>
        </div>
        <div class="export-box">
          <h4>Export placeholder</h4>
          <p>Web export target: <code>games/hello-world/dist/</code></p>
          <p>Planned desktop export: <code>.crgame</code> package and standalone wrapper.</p>
        </div>
        <div class="publish-box">
          <h4>Mock publish</h4>
          <p>Future API: <code>https://engine.coderandom.com/api</code></p>
          <p>First hosted service target: leaderboards.</p>
        </div>
        <ul class="validation-list">
          ${validation.errors.map((error) => `<li>${error}</li>`).join("") || "<li>Manifest passes MVP validation.</li>"}
        </ul>
      </section>
    </div>
  `;
}

function meta(label: string, value: string): string {
  return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
}

function field(name: keyof EditableManifest, label: string, value: string, type = "text"): string {
  return `<label><span>${label}</span><input name="${name}" type="${type}" value="${escapeAttr(value)}" /></label>`;
}

function textarea(name: keyof EditableManifest, label: string, value: string): string {
  return `<label class="wide"><span>${label}</span><textarea name="${name}" rows="4">${escapeHtml(value)}</textarea></label>`;
}

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function editorDraftToManifest(): GameManifest {
  let features: GameManifest["features"];
  try {
    features = JSON.parse(state.manifestDraft.featuresText) as GameManifest["features"];
  } catch {
    features = {} as GameManifest["features"];
  }

  return {
    ...state.manifestDraft,
    width: Number(state.manifestDraft.width),
    height: Number(state.manifestDraft.height),
    targets: state.manifestDraft.targetsText.split(",").map((target) => target.trim()).filter(Boolean),
    features
  };
}

function bindEvents(): void {
  document.querySelectorAll<HTMLElement>("[data-action]").forEach((element) => {
    element.addEventListener("click", () => handleAction(element.dataset.action ?? "", element));
  });

  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("#manifest-form input, #manifest-form textarea").forEach((input) => {
    input.addEventListener("input", () => {
      const key = input.name as keyof EditableManifest;
      state.manifestDraft = { ...state.manifestDraft, [key]: input.value };
    });
  });
}

function handleAction(action: string, element: HTMLElement): void {
  if (action === "mode") {
    state.mode = element.dataset.mode as Mode;
  }

  if (action === "launch" || action === "preview") {
    state.mode = "play";
    state.launchState = "running";
    state.statusMessage = "Launching Hello World at http://127.0.0.1:5174.";
  }

  if (action === "restart") {
    state.launchState = "library";
    render();
    window.setTimeout(() => {
      state.launchState = "running";
      state.statusMessage = "Restarted game preview iframe.";
      render();
    }, 60);
    return;
  }

  if (action === "back-library") {
    state.launchState = "library";
    state.statusMessage = "Returned to the library.";
  }

  if (action === "open-folder") {
    state.editorMessage = "Open folder is documented for the future desktop wrapper. Current path: games/hello-world.";
    state.statusMessage = "Open folder would target games/hello-world in a native wrapper.";
  }

  if (action === "select-project") {
    state.selectedGameId = element.dataset.id ?? state.selectedGameId;
    state.manifestDraft = toEditableManifest(getSelectedManifest());
    state.editorMessage = `Selected ${state.manifestDraft.title}.`;
  }

  if (action === "build-web") {
    state.editorMessage = "Build Web would run: npm run build:hello";
  }

  if (action === "validate") {
    const result = validateManifest(editorDraftToManifest());
    state.editorMessage = result.ok ? "Manifest is valid." : `Manifest needs attention: ${result.errors[0]}`;
  }

  if (action === "mock-publish") {
    state.editorMessage = "Mock publish queued for engine.coderandom.com. No network request was made.";
  }

  render();
}

function render(): void {
  const app = document.querySelector<HTMLDivElement>("#app");
  if (!app) {
    throw new Error("Missing app root");
  }

  app.innerHTML = appTemplate();
  bindEvents();
}

sdk.leaderboards.submitScore("hello-world", "main", 2400, "MVP Bot");
sdk.leaderboards.submitScore("hello-world", "main", 1200, "CodeRandom");
render();
