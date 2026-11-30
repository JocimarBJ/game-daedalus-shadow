export interface StartupRouteData {
  EmailVerificationScene: { token: string };
  LoginScene: { oauthCode: string };
}

export type StartupRoute = {
  [S in keyof StartupRouteData]: { scene: S; data: StartupRouteData[S] };
}[keyof StartupRouteData];

const VERIFY_EMAIL_PATH = "/auth/verify-email";
const LOGIN_PATH = "/auth/login";

function normalizePath(pathname: string): string {
  return pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
}

function parseLocation(): StartupRoute | null {
  if (typeof window === "undefined") {
    return null;
  }
  const path = normalizePath(window.location.pathname);
  const params = new URLSearchParams(window.location.search);

  if (path === VERIFY_EMAIL_PATH) {
    const token = params.get("token");
    return token ? { scene: "EmailVerificationScene", data: { token } } : null;
  }

  if (path === LOGIN_PATH) {
    const code = params.get("code");
    return code ? { scene: "LoginScene", data: { oauthCode: code } } : null;
  }

  return null;
}

let pendingRoute: StartupRoute | null = parseLocation();

export function getStartupRoute(): StartupRoute | null {
  return pendingRoute;
}

export function consumeStartupData<S extends StartupRoute["scene"]>(
  scene: S
): StartupRouteData[S] | null {
  if (!pendingRoute || pendingRoute.scene !== scene) {
    return null;
  }
  const data = pendingRoute.data as StartupRouteData[S];
  pendingRoute = null;
  return data;
}

export function cleanStartupUrl(): void {
  if (typeof window === "undefined") {
    return;
  }
  const path = normalizePath(window.location.pathname);
  if (path === VERIFY_EMAIL_PATH || path === LOGIN_PATH) {
    window.history.replaceState(null, "", "/");
  }
}
