declare const __API_URL__: string;

const RAW_API_URL: string = __API_URL__;

export const API_URL: string = RAW_API_URL.replace(/\/+$/, "");

const ACCESS_TOKEN_KEY = "daedalus_access_token";
const REFRESH_TOKEN_KEY = "daedalus_refresh_token";

const NETWORK_ERROR_MESSAGE = "Não foi possível conectar ao servidor.";
const GENERIC_ERROR_MESSAGE = "Algo deu errado. Tente novamente.";
const SESSION_EXPIRED_MESSAGE = "Sua sessão expirou. Entre novamente.";

const FIELD_LABELS: Record<string, string> = {
  username: "Nome de usuário",
  email: "E-mail",
  password: "Senha",
};

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly fieldErrors: Record<string, string[]>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: Record<string, string[]> = {}
  ) {
    super(message);
    Object.setPrototypeOf(this, ApiError.prototype);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface ErrorBody {
  error?: unknown;
  message?: unknown;
  errors?: unknown;
}

export const tokenStore = {
  getAccessToken(): string | null {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },

  clear(): void {
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      return;
    }
  },
};

function toFieldErrors(raw: unknown): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!raw || typeof raw !== "object") {
    return result;
  }
  const source = raw as Record<string, unknown>;
  Object.keys(source).forEach((field) => {
    const value = source[field];
    if (Array.isArray(value)) {
      result[field] = value.filter((item): item is string => typeof item === "string");
    } else if (typeof value === "string") {
      result[field] = [value];
    }
  });
  return result;
}

function buildValidationMessage(fieldErrors: Record<string, string[]>): string {
  const parts = Object.keys(fieldErrors)
    .filter((field) => fieldErrors[field].length > 0)
    .map((field) => {
      const label = FIELD_LABELS[field] || field;
      return label + ": " + fieldErrors[field].join(", ") + ".";
    });
  if (parts.length === 0) {
    return "Dados inválidos. Verifique os campos e tente novamente.";
  }
  return parts.join(" ");
}

async function parseError(response: Response): Promise<ApiError> {
  let body: ErrorBody | null = null;
  try {
    const text = await response.text();
    if (text) {
      body = JSON.parse(text) as ErrorBody;
    }
  } catch {
    body = null;
  }

  const code =
    body && typeof body.error === "string" && body.error
      ? body.error
      : "HTTP_" + response.status;

  if (code === "VALIDATION_ERROR") {
    const fieldErrors = toFieldErrors(body ? body.errors : undefined);
    return new ApiError(
      response.status,
      code,
      buildValidationMessage(fieldErrors),
      fieldErrors
    );
  }

  const message =
    body && typeof body.message === "string" && body.message
      ? body.message
      : GENERIC_ERROR_MESSAGE;

  return new ApiError(response.status, code, message);
}

async function send(
  method: string,
  path: string,
  body: unknown,
  accessToken: string | null
): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) {
    headers["Authorization"] = "Bearer " + accessToken;
  }
  try {
    return await fetch(API_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_ERROR_MESSAGE);
  }
}

async function parseSuccess<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

let refreshPromise: Promise<string> | null = null;

async function performRefresh(): Promise<string> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) {
    tokenStore.clear();
    throw new ApiError(401, "SESSION_EXPIRED", SESSION_EXPIRED_MESSAGE);
  }

  const response = await send(
    "POST",
    "/auth/refresh?refreshToken=" + encodeURIComponent(refreshToken),
    undefined,
    null
  );

  if (!response.ok) {
    tokenStore.clear();
    throw new ApiError(401, "SESSION_EXPIRED", SESSION_EXPIRED_MESSAGE);
  }

  const tokens = await parseSuccess<TokenPair>(response);
  tokenStore.setTokens(tokens.accessToken, tokens.refreshToken);
  return tokens.accessToken;
}

function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().then(
      (token) => {
        refreshPromise = null;
        return token;
      },
      (error) => {
        refreshPromise = null;
        throw error;
      }
    );
  }
  return refreshPromise;
}

async function isRejectedToken(response: Response): Promise<boolean> {
  if (response.status === 401) {
    return true;
  }
  if (response.status !== 400) {
    return false;
  }
  try {
    const body = (await response.clone().json()) as ErrorBody;
    return body.error === "TOKEN_INVALID";
  } catch {
    return false;
  }
}

async function request<T>(
  method: string,
  path: string,
  body: unknown,
  auth: boolean
): Promise<T> {
  const usedToken = auth ? tokenStore.getAccessToken() : null;
  let response = await send(method, path, body, usedToken);

  if (auth && (await isRejectedToken(response))) {
    const currentToken = tokenStore.getAccessToken();
    const freshToken =
      currentToken && currentToken !== usedToken
        ? currentToken
        : await refreshAccessToken();
    response = await send(method, path, body, freshToken);
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  return parseSuccess<T>(response);
}

export const apiClient = {
  get<T>(path: string): Promise<T> {
    return request<T>("GET", path, undefined, true);
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: { auth?: boolean }
  ): Promise<T> {
    const auth = options && options.auth !== undefined ? options.auth : true;
    return request<T>("POST", path, body, auth);
  },

  put<T>(path: string, body?: unknown): Promise<T> {
    return request<T>("PUT", path, body, true);
  },

  patch<T>(path: string, body?: unknown): Promise<T> {
    return request<T>("PATCH", path, body, true);
  },

  async delete(path: string): Promise<void> {
    await request<void>("DELETE", path, undefined, true);
  },
};
