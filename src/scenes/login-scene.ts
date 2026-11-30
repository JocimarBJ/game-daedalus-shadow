import * as Phaser from "phaser";
import { centerDomOnResize } from "./scene-layout";
import { authService } from "../services/auth-service";
import { consumeStartupData } from "../services/startup-route";

interface LoginData {
  oauthCode?: string;
}

export class LoginScene extends Phaser.Scene {
  private domElement?: Phaser.GameObjects.DOMElement;
  private oauthCode = "";

  constructor() {
    super("LoginScene");
  }

  public init(data?: LoginData): void {
    const startupData = data?.oauthCode ? null : consumeStartupData("LoginScene");
    this.oauthCode = data?.oauthCode || startupData?.oauthCode || "";
  }

  public create(): void {
    if (!this.oauthCode && authService.isAuthenticated()) {
      this.scene.start("MainMenuScene");
      return;
    }

    this.createAtmosphere();
    this.createLoginForm();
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

  private createLoginForm(): void {
    const centerX = this.cameras.main.width / 2;
    const centerY = this.cameras.main.height / 2;

    const formHtml = `
      <div class="auth-wrapper">
        <div class="auth-header">
          <h1 class="auth-title">Daedalus' Shadow</h1>
          <p class="auth-subtitle">Portal de Acesso ao Labirinto</p>
          <div class="auth-divider">
            <span class="auth-divider-line"></span>
            <span class="auth-divider-icon">&#9671;</span>
            <span class="auth-divider-line"></span>
          </div>
        </div>

        <form id="login-form" class="auth-form">
          <div id="login-status" class="form-success-alert"></div>
          <div id="login-error" class="form-error-alert"></div>

          <div class="form-group">
            <label class="form-label" for="login-email">E-mail</label>
            <input 
              type="email" 
              id="login-email" 
              class="form-input" 
              placeholder="seu-email@dominio.com" 
              autocomplete="email"
              required 
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="login-password">Senha</label>
            <input 
              type="password" 
              id="login-password" 
              class="form-input" 
              placeholder="••••••••" 
              autocomplete="current-password"
              required 
            />
          </div>

          <button type="submit" id="btn-login-submit" class="form-button">
            Entrar
          </button>

          <div id="login-resend" class="verification-actions" style="display: none;">
            <button type="button" id="btn-login-resend" class="btn-text-action">
              Reenviar e-mail de confirmação
            </button>
          </div>
        </form>

        <div class="auth-separator">
          <span class="auth-separator-line"></span>
          <span class="auth-separator-text">OU</span>
          <span class="auth-separator-line"></span>
        </div>

        <button type="button" id="btn-login-google" class="google-button">
          <svg class="google-icon" viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
          </svg>
          <span>Entrar com o Google</span>
        </button>

        <div class="auth-footer">
          <span>Ainda não possui acesso?</span>
          <a id="link-to-register" class="auth-link">Criar Conta</a>
        </div>
      </div>
    `;

    this.domElement = this.add.dom(centerX, centerY).createFromHTML(formHtml);
    centerDomOnResize(this, this.domElement);

    const form = this.domElement.getChildByID("login-form") as HTMLFormElement;
    const emailInput = this.domElement.getChildByID("login-email") as HTMLInputElement;
    const passwordInput = this.domElement.getChildByID("login-password") as HTMLInputElement;
    const statusAlert = this.domElement.getChildByID("login-status") as HTMLDivElement;
    const errorAlert = this.domElement.getChildByID("login-error") as HTMLDivElement;
    const submitBtn = this.domElement.getChildByID("btn-login-submit") as HTMLButtonElement;
    const googleBtn = this.domElement.getChildByID("btn-login-google") as HTMLButtonElement;
    const registerLink = this.domElement.getChildByID("link-to-register") as HTMLElement;
    const resendBox = this.domElement.getChildByID("login-resend") as HTMLDivElement;
    const resendBtn = this.domElement.getChildByID("btn-login-resend") as HTMLButtonElement;

    const setBusy = (busy: boolean): void => {
      submitBtn.disabled = busy;
      googleBtn.disabled = busy;
      emailInput.disabled = busy;
      passwordInput.disabled = busy;
    };

    const showError = (message: string): void => {
      errorAlert.textContent = message;
      errorAlert.classList.add("visible");
    };

    const clearError = (): void => {
      errorAlert.textContent = "";
      errorAlert.classList.remove("visible");
      resendBox.style.display = "none";
    };

    form.addEventListener("submit", async (e: Event) => {
      e.preventDefault();
      if (submitBtn.disabled) {
        return;
      }
      clearError();

      const email = emailInput.value;
      const password = passwordInput.value;

      setBusy(true);
      submitBtn.textContent = "Autenticando...";

      const response = await authService.login(email, password);

      if (!this.sys.isActive()) {
        return;
      }

      if (!response.success) {
        setBusy(false);
        submitBtn.textContent = "Entrar";
        showError(response.error || "Falha na autenticação.");
        if (response.code === "ACCOUNT_DISABLED") {
          resendBox.style.display = "flex";
        }
        return;
      }

      this.scene.start("MainMenuScene");
    });

    resendBtn.addEventListener("click", () => {
      this.scene.start("EmailVerificationScene", { email: emailInput.value.trim() });
    });

    googleBtn.addEventListener("click", () => {
      if (googleBtn.disabled) {
        return;
      }
      clearError();
      setBusy(true);
      googleBtn.innerHTML = `<span>Conectando...</span>`;
      authService.startGoogleLogin();
    });

    registerLink.addEventListener("click", () => {
      this.scene.start("RegisterScene");
    });

    this.events.once("shutdown", () => {
      if (this.domElement) {
        this.domElement.destroy();
      }
    });

    if (this.oauthCode) {
      this.exchangeOAuthCode(this.oauthCode, {
        setBusy,
        showError,
        statusAlert,
      });
    }
  }

  private async exchangeOAuthCode(
    code: string,
    ui: {
      setBusy: (busy: boolean) => void;
      showError: (message: string) => void;
      statusAlert: HTMLDivElement;
    }
  ): Promise<void> {
    ui.setBusy(true);
    ui.statusAlert.textContent = "Entrando com Google...";
    ui.statusAlert.classList.add("visible");

    const response = await authService.exchangeOAuthCode(code);

    if (!this.sys.isActive()) {
      return;
    }

    if (!response.success) {
      ui.statusAlert.classList.remove("visible");
      ui.setBusy(false);
      ui.showError(
        response.code === "TOKEN_INVALID" || response.code === "TOKEN_EXPIRED"
          ? "Não foi possível concluir o login com Google. Tente novamente."
          : response.error || "Falha ao entrar com Google."
      );
      return;
    }

    this.scene.start("MainMenuScene");
  }
}
