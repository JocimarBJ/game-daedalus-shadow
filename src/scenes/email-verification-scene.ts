import * as Phaser from "phaser";
import { centerDomOnResize } from "./scene-layout";
import { authService } from "../services/auth-service";
import { consumeStartupData } from "../services/startup-route";

interface VerificationData {
  email?: string;
  username?: string;
  token?: string;
}

type VerificationMode = "pending" | "verifying" | "verified" | "failed";

const RESEND_COOLDOWN_SECONDS = 30;
const RESEND_LABEL = "Reenviar e-mail";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export class EmailVerificationScene extends Phaser.Scene {
  private domElement?: Phaser.GameObjects.DOMElement;
  private userEmail = "";
  private token = "";
  private mode: VerificationMode = "pending";
  private failureMessage = "";
  private cooldownRemaining = 0;
  private cooldownTimer?: Phaser.Time.TimerEvent;
  private resending = false;

  constructor() {
    super("EmailVerificationScene");
  }

  public init(data?: VerificationData): void {
    const hasData = Boolean(data?.token || data?.email);
    const startupData = hasData ? null : consumeStartupData("EmailVerificationScene");

    this.token = data?.token || startupData?.token || "";
    this.userEmail = (data?.email || "").trim();
    this.mode = this.token ? "verifying" : "pending";
    this.failureMessage = "";
    this.cooldownRemaining = 0;
    this.cooldownTimer = undefined;
    this.resending = false;
  }

  public create(): void {
    this.createAtmosphere();
    this.createCard();
    this.renderBody();

    if (this.mode === "verifying") {
      this.verifyToken();
    }
  }

  private createAtmosphere(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    const bg = this.add.graphics();
    bg.fillGradientStyle(0x050608, 0x050608, 0x0b0e14, 0x0b0e14, 1);
    bg.fillRect(0, 0, width, height);

    for (let i = 0; i < 35; i++) {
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

  private createCard(): void {
    const centerX = this.cameras.main.width / 2;
    const centerY = this.cameras.main.height / 2;

    const cardHtml = `
      <div class="auth-wrapper verification-card">
        <div class="auth-header">
          <h1 class="auth-title">Verificação</h1>
          <p class="auth-subtitle">Confirmação de Identidade</p>
          <div class="auth-divider">
            <span class="auth-divider-line"></span>
            <span class="auth-divider-icon">&#9671;</span>
            <span class="auth-divider-line"></span>
          </div>
        </div>

        <div id="verify-body"></div>
      </div>
    `;

    this.domElement = this.add.dom(centerX, centerY).createFromHTML(cardHtml);
    centerDomOnResize(this, this.domElement);

    this.events.once("shutdown", () => {
      this.cooldownTimer?.remove(false);
      this.cooldownTimer = undefined;
      if (this.domElement) {
        this.domElement.destroy();
      }
    });
  }

  private renderBody(): void {
    const body = this.domElement?.getChildByID("verify-body") as HTMLDivElement | null;
    if (!body) {
      return;
    }

    const email = escapeHtml(this.userEmail);
    const backLink = `
      <div class="auth-footer">
        <a id="link-verify-login" class="auth-link">Voltar ao login</a>
      </div>
    `;
    const resendForm = `
      <form id="resend-form" class="auth-form">
        <div class="form-group">
          <label class="form-label" for="resend-email">E-mail</label>
          <input
            type="email"
            id="resend-email"
            class="form-input"
            placeholder="seu-email@dominio.com"
            autocomplete="email"
            value="${email}"
            required
          />
        </div>
        <button type="submit" id="btn-resend" class="form-button">${RESEND_LABEL}</button>
      </form>
    `;
    const alerts = `
      <div id="verify-error" class="form-error-alert"></div>
      <div id="verify-success" class="form-success-alert"></div>
    `;

    if (this.mode === "verifying") {
      body.innerHTML = `
        <p class="verification-notice">Confirmando seu e-mail...</p>
      `;
      return;
    }

    if (this.mode === "verified") {
      body.innerHTML = `
        <div class="form-success-alert visible">E-mail confirmado! Agora é só entrar.</div>
        <div class="auth-form" style="margin-top: 14px;">
          <button type="button" id="btn-go-login" class="form-button">Ir para o login</button>
        </div>
      `;
      this.bindClick("btn-go-login", () => this.scene.start("LoginScene"));
      return;
    }

    if (this.mode === "failed") {
      body.innerHTML = `
        <div id="verify-failure" class="form-error-alert visible"></div>
        ${alerts}
        ${resendForm}
        ${backLink}
      `;
      const failure = body.querySelector("#verify-failure");
      if (failure) {
        failure.textContent = this.failureMessage;
      }
      this.bindResendForm();
      this.bindClick("link-verify-login", () => this.scene.start("LoginScene"));
      return;
    }

    if (this.userEmail) {
      body.innerHTML = `
        <p class="verification-notice">
          Enviamos um link de confirmação para <strong class="highlight-email">${email}</strong>. Abra o link para ativar sua conta.
        </p>
        ${alerts}
        <form id="resend-form" class="auth-form">
          <button type="submit" id="btn-resend" class="form-button">${RESEND_LABEL}</button>
        </form>
        ${backLink}
      `;
    } else {
      body.innerHTML = `
        <p class="verification-notice">
          Informe seu e-mail para receber um novo link de confirmação.
        </p>
        ${alerts}
        ${resendForm}
        ${backLink}
      `;
    }
    this.bindResendForm();
    this.bindClick("link-verify-login", () => this.scene.start("LoginScene"));
  }

  private bindClick(id: string, handler: () => void): void {
    const element = this.domElement?.getChildByID(id);
    if (element) {
      element.addEventListener("click", handler);
    }
  }

  private bindResendForm(): void {
    const form = this.domElement?.getChildByID("resend-form") as HTMLFormElement | null;
    if (!form) {
      return;
    }
    form.addEventListener("submit", (e: Event) => {
      e.preventDefault();
      this.resend();
    });
    this.updateResendButton();
  }

  private updateResendButton(): void {
    const button = this.domElement?.getChildByID("btn-resend") as HTMLButtonElement | null;
    if (!button) {
      return;
    }
    if (this.resending) {
      button.disabled = true;
      button.textContent = "Reenviando...";
      return;
    }
    if (this.cooldownRemaining > 0) {
      button.disabled = true;
      button.textContent = `${RESEND_LABEL} (${this.cooldownRemaining}s)`;
      return;
    }
    button.disabled = false;
    button.textContent = RESEND_LABEL;
  }

  private showMessage(kind: "error" | "success", message: string): void {
    const error = this.domElement?.getChildByID("verify-error") as HTMLDivElement | null;
    const success = this.domElement?.getChildByID("verify-success") as HTMLDivElement | null;
    if (!error || !success) {
      return;
    }
    error.classList.remove("visible");
    success.classList.remove("visible");
    const target = kind === "error" ? error : success;
    target.textContent = message;
    target.classList.add("visible");
  }

  private startCooldown(): void {
    this.cooldownTimer?.remove(false);
    this.cooldownRemaining = RESEND_COOLDOWN_SECONDS;
    this.cooldownTimer = this.time.addEvent({
      delay: 1000,
      repeat: RESEND_COOLDOWN_SECONDS - 1,
      callback: () => {
        this.cooldownRemaining = Math.max(0, this.cooldownRemaining - 1);
        this.updateResendButton();
      },
    });
    this.updateResendButton();
  }

  private async resend(): Promise<void> {
    if (this.resending || this.cooldownRemaining > 0) {
      return;
    }

    const input = this.domElement?.getChildByID("resend-email") as HTMLInputElement | null;
    const email = (input ? input.value : this.userEmail).trim();
    if (!email) {
      this.showMessage("error", "Informe um e-mail válido.");
      return;
    }
    this.userEmail = email;

    this.resending = true;
    this.updateResendButton();

    const response = await authService.resendVerificationEmail(email);

    if (!this.sys.isActive()) {
      return;
    }

    this.resending = false;

    if (!response.success) {
      this.updateResendButton();
      this.showMessage("error", response.error || "Não foi possível reenviar o e-mail.");
      return;
    }

    this.showMessage("success", "E-mail reenviado. Verifique sua caixa de entrada.");
    this.startCooldown();
  }

  private async verifyToken(): Promise<void> {
    const response = await authService.verifyEmail(this.token);

    if (!this.sys.isActive()) {
      return;
    }

    if (response.success) {
      this.mode = "verified";
    } else {
      this.mode = "failed";
      this.failureMessage = response.error || "Não foi possível confirmar seu e-mail.";
    }
    this.renderBody();
  }
}
