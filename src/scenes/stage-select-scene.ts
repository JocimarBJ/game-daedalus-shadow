import * as Phaser from "phaser";
import { centerDomOnResize } from "./scene-layout";
import { levelService, LevelDto } from "../services/level-service";
import { ApiError } from "../services/api-client";

interface StageInfo {
  id: number;
  title: string;
  subtitle: string;
  unlocked: boolean;
  difficulty: string;
  completed: boolean;
  bestTimeSeconds: number | null;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatTime = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
};

export class StageSelectScene extends Phaser.Scene {
  private domElement?: Phaser.GameObjects.DOMElement;
  private isActive = false;

  private stages: StageInfo[] = [
    {
      id: 1,
      title: "Fase I",
      subtitle: "Vestíbulo de Pedra",
      unlocked: true,
      difficulty: "Normal",
      completed: false,
      bestTimeSeconds: null,
    },
    {
      id: 2,
      title: "Fase II",
      subtitle: "Catacumbas Profundas",
      unlocked: false,
      difficulty: "Difícil",
      completed: false,
      bestTimeSeconds: null,
    },
    {
      id: 3,
      title: "Fase III",
      subtitle: "Corredores do Caos",
      unlocked: false,
      difficulty: "Pesadelo",
      completed: false,
      bestTimeSeconds: null,
    },
    {
      id: 4,
      title: "Fase IV",
      subtitle: "O Covil de Dédalo",
      unlocked: false,
      difficulty: "Lendário",
      completed: false,
      bestTimeSeconds: null,
    },
  ];

  constructor() {
    super("StageSelectScene");
  }

  public create(): void {
    this.isActive = true;
    this.events.once("shutdown", () => {
      this.isActive = false;
      this.clearDom();
    });
    this.createAtmosphere();
    void this.loadStages();
  }

  private clearDom(): void {
    if (this.domElement) {
      this.domElement.destroy();
      this.domElement = undefined;
    }
  }

  private async loadStages(): Promise<void> {
    this.showLoading();

    try {
      const levels = await levelService.list();
      if (!this.isActive) {
        return;
      }
      this.applyLevels(levels);
      this.createStageSelectionUI();
    } catch (error) {
      if (!this.isActive) {
        return;
      }
      if (error instanceof ApiError && error.status === 401 && error.code === "SESSION_EXPIRED") {
        this.scene.start("LoginScene");
        return;
      }
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Não foi possível carregar as fases.";
      this.showError(message);
    }
  }

  private applyLevels(levels: LevelDto[]): void {
    this.stages.forEach((stage, index) => {
      const level = levels.find((item) => item.levelNumber === stage.id);
      stage.completed = level?.completed ?? false;
      stage.bestTimeSeconds = level?.bestTimeSeconds ?? null;
      const previous = index > 0 ? this.stages[index - 1] : undefined;
      stage.unlocked = !previous || previous.completed;
    });
  }

  private mountHtml(html: string): void {
    this.clearDom();
    const centerX = this.cameras.main.width / 2;
    const centerY = this.cameras.main.height / 2;
    this.domElement = this.add.dom(centerX, centerY).createFromHTML(html);
    centerDomOnResize(this, this.domElement);
  }

  private headerHtml(): string {
    return `
      <div class="stage-select-header">
        <h1 class="auth-title">Seleção de Fases</h1>
        <p class="auth-subtitle">Escolha o limiar da sua descida</p>
        <div class="auth-divider">
          <span class="auth-divider-line"></span>
          <span class="auth-divider-icon">&#9671;</span>
          <span class="auth-divider-line"></span>
        </div>
      </div>
    `;
  }

  private backButtonHtml(): string {
    return `
      <button id="btn-back-menu" class="menu-button" style="width: 240px; margin: 0 auto;">
        <span class="btn-bullet">&#9671;</span>
        <span class="btn-text">Voltar ao Menu</span>
        <span class="btn-bullet">&#9671;</span>
      </button>
    `;
  }

  private bindBackButton(): void {
    const backBtn = this.domElement?.getChildByID("btn-back-menu") as HTMLButtonElement | null;
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        this.scene.start("MainMenuScene");
      });
    }
  }

  private showLoading(): void {
    this.mountHtml(`
      <div class="stage-select-wrapper">
        ${this.headerHtml()}
        <p class="stage-status-message">Carregando fases...</p>
        <div class="stage-select-footer">
          ${this.backButtonHtml()}
        </div>
      </div>
    `);
    this.bindBackButton();
  }

  private showError(message: string): void {
    this.mountHtml(`
      <div class="stage-select-wrapper">
        ${this.headerHtml()}
        <div class="form-error-alert visible">${escapeHtml(message)}</div>
        <div class="stage-select-footer">
          <button id="btn-retry-stages" class="menu-button primary" style="width: 240px; margin: 0 auto 12px auto;">
            <span class="btn-bullet">&#9671;</span>
            <span class="btn-text">Tentar novamente</span>
            <span class="btn-bullet">&#9671;</span>
          </button>
          ${this.backButtonHtml()}
        </div>
      </div>
    `);
    this.bindBackButton();

    const retryBtn = this.domElement?.getChildByID("btn-retry-stages") as HTMLButtonElement | null;
    if (retryBtn) {
      retryBtn.addEventListener("click", () => {
        void this.loadStages();
      });
    }
  }

  private createAtmosphere(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x050608, 0x050608, 0x0b0e14, 0x0b0e14, 1);
    bg.fillRect(0, 0, width, height);

    for (let i = 0; i < 40; i++) {
      const x = Phaser.Math.Between(20, width - 20);
      const y = Phaser.Math.Between(20, height - 20);
      const radius = Phaser.Math.FloatBetween(1, 2.8);
      const alpha = Phaser.Math.FloatBetween(0.1, 0.4);

      const ember = this.add.circle(x, y, radius, 0xd4af37, alpha);

      this.tweens.add({
        targets: ember,
        y: y - Phaser.Math.Between(30, 90),
        alpha: 0,
        duration: Phaser.Math.Between(2500, 5000),
        repeat: -1,
        yoyo: true,
        ease: "Sine.easeInOut",
        delay: Phaser.Math.Between(0, 2000),
      });
    }
  }

  private createStageSelectionUI(): void {
    const stagesHtml = this.stages
      .map((stage) => {
        const statusClass = stage.unlocked ? "unlocked" : "locked";
        const badgeText = stage.unlocked ? stage.difficulty : "Bloqueada";
        const icon = stage.unlocked ? "&#9670;" : "&#128274;";
        const bestTime =
          stage.completed && stage.bestTimeSeconds !== null
            ? `<span class="stage-best">Melhor: ${formatTime(stage.bestTimeSeconds)}</span>`
            : "";

        return `
          <div class="stage-card ${statusClass}" data-stage-id="${stage.id}">
            <div class="stage-card-header">
              <span class="stage-num">${stage.title}</span>
              <span class="stage-diff-badge ${statusClass}">${badgeText}</span>
            </div>
            <div class="stage-card-body">
              <span class="stage-icon">${icon}</span>
              <h3 class="stage-name">${stage.subtitle}</h3>
              ${bestTime}
            </div>
            <div class="stage-card-footer">
              <span class="stage-action">${stage.unlocked ? "Iniciar Desafio" : "Requer Fase Anterior"}</span>
            </div>
          </div>
        `;
      })
      .join("");

    this.mountHtml(`
      <div class="stage-select-wrapper">
        ${this.headerHtml()}

        <div class="stages-grid">
          ${stagesHtml}
        </div>

        <div class="stage-select-footer">
          ${this.backButtonHtml()}
        </div>
      </div>
    `);
    this.bindBackButton();

    const cards = this.domElement?.node.querySelectorAll(".stage-card.unlocked");
    cards?.forEach((card) => {
      card.addEventListener("click", () => {
        const stageId = card.getAttribute("data-stage-id");
        this.scene.start("demo", { stageId: Number(stageId) });
      });
    });
  }
}
