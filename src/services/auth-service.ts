import { API_URL, ApiError, apiClient, tokenStore } from "./api-client";

export interface User {
  id: string;
  username: string;
  email: string;
}

export interface AuthResponse {
  success: boolean;
  user?: User;
  error?: string;
  code?: string;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface RegisterResponse {
  id: string;
  username: string;
  email: string;
}

interface JwtPayload {
  id?: unknown;
  sub?: unknown;
}

const USERNAME_CACHE_KEY = "daedalus_username_by_email";
const LEGACY_STORAGE_KEYS = ["daedalus_users", "daedalus_session"];

const GENERIC_ERROR_MESSAGE = "Algo deu errado. Tente novamente.";

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: "E-mail ou senha incorretos.",
  ACCOUNT_DISABLED:
    "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.",
  EMAIL_ALREADY_IN_USE: "Este e-mail já está cadastrado.",
  TOKEN_INVALID: "Link de verificação inválido.",
  TOKEN_EXPIRED: "Link de verificação expirado. Solicite um novo.",
  EMAIL_ALREADY_VERIFIED: "Este e-mail já foi verificado.",
};

const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 120;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 100;

function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    let base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    while (base64.length % 4 !== 0) {
      base64 += "=";
    }
    const binary = atob(base64);
    let encoded = "";
    for (let i = 0; i < binary.length; i++) {
      encoded += "%" + ("00" + binary.charCodeAt(i).toString(16)).slice(-2);
    }
    const parsed: unknown = JSON.parse(decodeURIComponent(encoded));
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    return parsed as JwtPayload;
  } catch {
    return null;
  }
}

class AuthService {
  constructor() {
    this.removeLegacyStorage();
  }

  private removeLegacyStorage(): void {
    try {
      LEGACY_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      return;
    }
  }

  private readUsernameCache(): Record<string, string> {
    try {
      const stored = localStorage.getItem(USERNAME_CACHE_KEY);
      if (!stored) {
        return {};
      }
      const parsed: unknown = JSON.parse(stored);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
      return {};
    } catch {
      return {};
    }
  }

  private cacheUsername(email: string, username: string): void {
    try {
      const cache = this.readUsernameCache();
      cache[email.toLowerCase()] = username;
      localStorage.setItem(USERNAME_CACHE_KEY, JSON.stringify(cache));
    } catch {
      return;
    }
  }

  private resolveUsername(email: string): string {
    const cached = this.readUsernameCache()[email.toLowerCase()];
    if (typeof cached === "string" && cached) {
      return cached;
    }
    const localPart = email.split("@")[0];
    return localPart || email;
  }

  private failure(error: unknown): AuthResponse {
    if (error instanceof ApiError) {
      if (error.code === "NETWORK_ERROR" || error.code === "VALIDATION_ERROR") {
        return { success: false, error: error.message, code: error.code };
      }
      return {
        success: false,
        error: ERROR_MESSAGES[error.code] || error.message || GENERIC_ERROR_MESSAGE,
        code: error.code,
      };
    }
    return { success: false, error: GENERIC_ERROR_MESSAGE };
  }

  private validatePassword(password: string): string | null {
    if (
      password.length < PASSWORD_MIN_LENGTH ||
      password.length > PASSWORD_MAX_LENGTH
    ) {
      return (
        "A senha deve ter entre " +
        PASSWORD_MIN_LENGTH +
        " e " +
        PASSWORD_MAX_LENGTH +
        " caracteres."
      );
    }
    if (
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      return "A senha deve conter ao menos uma letra minúscula, uma maiúscula e um número.";
    }
    return null;
  }

  private completeLogin(tokens: TokenPair): AuthResponse {
    tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
    const user = this.getCurrentUser();
    if (!user) {
      tokenStore.clear();
      return { success: false, error: GENERIC_ERROR_MESSAGE };
    }
    return { success: true, user };
  }

  public async login(email: string, password: string): Promise<AuthResponse> {
    try {
      const tokens = await apiClient.post<TokenPair>(
        "/auth/login",
        { email: email.trim(), password },
        { auth: false }
      );
      return this.completeLogin(tokens);
    } catch (error) {
      return this.failure(error);
    }
  }

  public async register(
    username: string,
    email: string,
    password: string
  ): Promise<AuthResponse> {
    const trimmedUsername = username.trim();
    const trimmedEmail = email.trim();

    if (!trimmedUsername) {
      return {
        success: false,
        error: "Nome de usuário é obrigatório.",
        code: "VALIDATION_ERROR",
      };
    }

    if (
      trimmedUsername.length < USERNAME_MIN_LENGTH ||
      trimmedUsername.length > USERNAME_MAX_LENGTH
    ) {
      return {
        success: false,
        error:
          "O nome de usuário deve ter entre " +
          USERNAME_MIN_LENGTH +
          " e " +
          USERNAME_MAX_LENGTH +
          " caracteres.",
        code: "VALIDATION_ERROR",
      };
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return {
        success: false,
        error: "Informe um e-mail válido.",
        code: "VALIDATION_ERROR",
      };
    }

    const passwordError = this.validatePassword(password);
    if (passwordError) {
      return { success: false, error: passwordError, code: "VALIDATION_ERROR" };
    }

    try {
      const created = await apiClient.post<RegisterResponse>(
        "/auth/register",
        { username: trimmedUsername, email: trimmedEmail, password },
        { auth: false }
      );
      const createdEmail = created.email || trimmedEmail;
      const createdUsername = created.username || trimmedUsername;
      this.cacheUsername(createdEmail, createdUsername);
      return {
        success: true,
        user: {
          id: created.id,
          username: createdUsername,
          email: createdEmail,
        },
      };
    } catch (error) {
      return this.failure(error);
    }
  }

  public async verifyEmail(token: string): Promise<AuthResponse> {
    try {
      await apiClient.post<unknown>(
        "/auth/verify-email?token=" + encodeURIComponent(token),
        undefined,
        { auth: false }
      );
      return { success: true };
    } catch (error) {
      return this.failure(error);
    }
  }

  public async resendVerificationEmail(email: string): Promise<AuthResponse> {
    try {
      await apiClient.post<unknown>(
        "/auth/resend-verification-email?email=" +
          encodeURIComponent(email.trim()),
        undefined,
        { auth: false }
      );
      return { success: true };
    } catch (error) {
      return this.failure(error);
    }
  }

  public startGoogleLogin(): void {
    window.location.assign(API_URL + "/oauth2/authorization/google");
  }

  public async exchangeOAuthCode(code: string): Promise<AuthResponse> {
    try {
      const tokens = await apiClient.post<TokenPair>(
        "/auth/oauth2/exchange?code=" + encodeURIComponent(code),
        undefined,
        { auth: false }
      );
      return this.completeLogin(tokens);
    } catch (error) {
      return this.failure(error);
    }
  }

  public getCurrentUser(): User | null {
    const accessToken = tokenStore.getAccessToken();
    if (!accessToken) {
      return null;
    }
    const payload = decodeJwtPayload(accessToken);
    if (
      !payload ||
      typeof payload.id !== "string" ||
      typeof payload.sub !== "string"
    ) {
      return null;
    }
    return {
      id: payload.id,
      username: this.resolveUsername(payload.sub),
      email: payload.sub,
    };
  }

  public isAuthenticated(): boolean {
    return tokenStore.getRefreshToken() !== null && this.getCurrentUser() !== null;
  }

  public logout(): void {
    tokenStore.clear();
  }
}

export const authService = new AuthService();
