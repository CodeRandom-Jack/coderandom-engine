import Phaser from "phaser";
import {
  createCodeRandomGame,
  createLifecycleBus,
  createLogger,
  engineInfo,
  normalizeSceneData,
  renderCodeRandomScene,
  type CodeRandomSceneData
} from "@coderandom-engine/runtime";
import { createEngineSdk } from "@coderandom-engine/sdk";
import manifest from "../game.crmanifest.json";
import defaultScene from "./scene/default-scene.json";
import "./styles.css";

const logger = createLogger("hello-world");
const lifecycle = createLifecycleBus();
const sdk = createEngineSdk({ storageKey: "coderandom-engine-hello-world", playerName: "Launcher Pilot" });
const activeSceneData = loadSceneData();

type CursorSet = Phaser.Types.Input.Keyboard.CursorKeys & {
  w: Phaser.Input.Keyboard.Key;
  a: Phaser.Input.Keyboard.Key;
  s: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  space: Phaser.Input.Keyboard.Key;
  l: Phaser.Input.Keyboard.Key;
  r: Phaser.Input.Keyboard.Key;
};

class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  create(): void {
    lifecycle.emit("boot", { gameId: manifest.id, engineVersion: engineInfo.version });
    this.scene.start("MainScene");
  }
}

class MainScene extends Phaser.Scene {
  private player?: Phaser.Physics.Arcade.Image;
  private cursors?: CursorSet;
  private score = 0;
  private scoreText?: HTMLElement | null;
  private feedbackText?: HTMLElement | null;
  private leaderboardList?: HTMLElement | null;

  constructor() {
    super("MainScene");
  }

  create(): void {
    this.scoreText = document.querySelector("#score");
    this.feedbackText = document.querySelector("#feedback");
    this.leaderboardList = document.querySelector("#leaderboard");

    this.addBackground();

    this.player = this.physics.add.image(640, 360, this.createPlayerTexture());
    this.player.setCircle(24);
    this.player.setCollideWorldBounds(true);
    this.player.setBounce(1, 1);
    this.player.setVelocity(180, 140);

    this.cursors = this.input.keyboard?.addKeys({
      ...this.input.keyboard.createCursorKeys(),
      w: Phaser.Input.Keyboard.KeyCodes.W,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      s: Phaser.Input.Keyboard.KeyCodes.S,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      l: Phaser.Input.Keyboard.KeyCodes.L,
      r: Phaser.Input.Keyboard.KeyCodes.R
    }) as CursorSet;

    this.input.on("pointerdown", () => this.addScore(25, "Pointer pulse added 25 score."));
    this.refreshHud(`Runtime ready. Loaded "${activeSceneData.name}" from scene JSON.`);
    this.refreshLeaderboard();
    lifecycle.emit("ready", { title: manifest.title, sceneName: activeSceneData.name });
  }

  update(_time: number, delta: number): void {
    if (!this.player || !this.cursors) {
      return;
    }

    const speed = 280;
    const velocity = new Phaser.Math.Vector2(0, 0);

    if (this.cursors.left.isDown || this.cursors.a.isDown) velocity.x -= 1;
    if (this.cursors.right.isDown || this.cursors.d.isDown) velocity.x += 1;
    if (this.cursors.up.isDown || this.cursors.w.isDown) velocity.y -= 1;
    if (this.cursors.down.isDown || this.cursors.s.isDown) velocity.y += 1;

    if (velocity.lengthSq() > 0) {
      velocity.normalize().scale(speed);
      this.player.setVelocity(velocity.x, velocity.y);
      this.addScore(Math.ceil(delta / 60), "Movement is generating score.");
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.space)) {
      this.addScore(100, "Space burst added 100 score.");
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.l)) {
      this.submitScore();
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.r)) {
      this.score = 0;
      this.refreshHud("Score reset.");
    }
  }

  private addBackground(): void {
    renderCodeRandomScene(this, activeSceneData);

    const graphics = this.add.graphics();
    for (let i = 0; i < 48; i += 1) {
      const x = Phaser.Math.Between(40, 1240);
      const y = Phaser.Math.Between(40, 680);
      const alpha = Phaser.Math.FloatBetween(0.16, 0.55);
      graphics.fillStyle(0x77ffd8, alpha);
      graphics.fillCircle(x, y, Phaser.Math.Between(1, 3));
    }
  }

  private createPlayerTexture(): string {
    const key = "coderandom-orb";
    const graphics = this.make.graphics({ x: 0, y: 0 }, false);
    graphics.fillStyle(0x77ffd8, 1);
    graphics.fillCircle(32, 32, 28);
    graphics.lineStyle(4, 0x7a63ff, 1);
    graphics.strokeCircle(32, 32, 26);
    graphics.generateTexture(key, 64, 64);
    graphics.destroy();
    return key;
  }

  private addScore(amount: number, feedback: string): void {
    this.score += amount;
    lifecycle.emit("score", { score: this.score });
    this.refreshHud(feedback);
  }

  private submitScore(): void {
    const submitted = sdk.leaderboards.submitScore(manifest.id, "main", this.score);
    sdk.stats.trackEvent(manifest.id, "score_submitted", { score: this.score });
    lifecycle.emit("submit-score", submitted);
    logger.info("Submitted mock score", submitted);
    this.refreshHud(`Submitted ${submitted.score} to the mock leaderboard.`);
    this.refreshLeaderboard();
  }

  private refreshHud(feedback: string): void {
    if (this.scoreText) {
      this.scoreText.textContent = `Score: ${this.score}`;
    }

    if (this.feedbackText) {
      this.feedbackText.textContent = feedback;
    }
  }

  private refreshLeaderboard(): void {
    if (!this.leaderboardList) {
      return;
    }

    const scores = sdk.leaderboards.getTopScores(manifest.id, "main");
    this.leaderboardList.innerHTML = scores
      .map((score) => `<li><span>${score.playerName}</span><strong>${score.score}</strong></li>`)
      .join("");
  }
}

function loadSceneData(): CodeRandomSceneData {
  const encodedScene = new URLSearchParams(window.location.search).get("scene");

  if (encodedScene) {
    try {
      return normalizeSceneData(JSON.parse(window.atob(encodedScene)) as Partial<CodeRandomSceneData>);
    } catch (error) {
      logger.warn("Failed to load scene from URL, falling back to bundled scene.", error);
    }
  }

  return normalizeSceneData(defaultScene as Partial<CodeRandomSceneData>);
}

createCodeRandomGame({
  title: manifest.title,
  width: manifest.width,
  height: manifest.height,
  scenes: [BootScene, MainScene],
  parent: "game"
});
