import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import {
  decodeJwtUser,
  isAccessTokenStale,
  isIdleTimeoutExceeded,
  notifyLoginAcrossTabs,
  useSessionStore
} from "./session";
import type { ApiEnvelope } from "./types";

const API_BASE_URL =
  (typeof import.meta !== "undefined" && (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_API_BASE_URL) ||
  "http://localhost:3000";

export function unwrapEnvelope<T>(value: ApiEnvelope<T> | T): T {
  if (value && typeof value === "object" && "data" in (value as ApiEnvelope<T>)) {
    return (value as ApiEnvelope<T>).data;
  }
  return value as T;
}

/**
 * Server response shape after Step 7F: refresh token lives in an httpOnly
 * cookie, so the JSON body only carries the access token.
 */
interface AccessTokenResponse {
  access_token: string;
}

interface LoginPublicKeyResponse {
  keyId: string;
  algorithm: "RSA-OAEP-256";
  publicKey: JsonWebKey;
}

interface EncryptedCredentialPayload {
  keyId: string;
  encryptedPassword: string;
}

const REFRESH_LOCK_NAME = "social-crm-token-refresh";
/** Auth calls run while holding the cross-tab lock, so they must not hang on a dead connection. */
const AUTH_REQUEST_TIMEOUT_MS = 15_000;
/** Longest a tab waits for another tab's refresh before refreshing on its own. */
const LOCK_WAIT_TIMEOUT_MS = 20_000;

/**
 * Runs `work` while holding a lock shared by every tab of this origin (Web
 * Locks API). If the lock is not granted within LOCK_WAIT_TIMEOUT_MS (another
 * tab frozen mid-refresh), or Web Locks are unsupported, runs `work` without it.
 * Not reentrant: `work` must never request the same lock.
 */
function withCrossTabLock<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!locks?.request) return work();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOCK_WAIT_TIMEOUT_MS);
  let granted = false;
  return (
    locks.request(name, { signal: controller.signal }, () => {
      granted = true;
      clearTimeout(timer);
      return work();
    }) as Promise<T>
  ).catch((error: unknown) => {
    clearTimeout(timer);
    if (!granted && controller.signal.aborted) return work();
    throw error;
  });
}

function bearerToken(config: InternalAxiosRequestConfig): string | null {
  const header = config.headers?.Authorization;
  return typeof header === "string" && header.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
}

function arrayBufferToBase64(value: ArrayBuffer) {
  const bytes = new Uint8Array(value);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export class AuthenticatedHttp {
  protected readonly http: AxiosInstance;
  /** In-flight refresh request shared across concurrent callers (single-flight). */
  private refreshPromise: Promise<string> | null = null;
  /** Session epoch the in-flight refresh belongs to. */
  private refreshEpoch = -1;

  constructor() {
    this.http = axios.create({
      baseURL: `${API_BASE_URL}/api`,
      // Required so the httpOnly refresh cookie travels with /auth/refresh and /auth/logout.
      withCredentials: true
    });

    this.http.interceptors.request.use((config) => this.attachToken(config));
    this.http.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => this.handleAuthError(error)
    );
  }

  /**
   * Attach the bearer token. If the access token is within 30 seconds of
   * expiry, refresh proactively to avoid a 401-then-retry round trip.
   *
   * Skips refresh on the auth endpoints (no token to attach for login;
   * /auth/refresh manages its own flow via the cookie).
   */
  private async attachToken(config: InternalAxiosRequestConfig) {
    const url = config.url ?? "";
    const isAuthEndpoint =
      url.includes("/auth/login") ||
      url.includes("/auth/login-key") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/logout");

    const accessToken = useSessionStore.getState().accessToken;
    if (!accessToken) return config;

    if (!isAuthEndpoint && isAccessTokenStale(30, accessToken)) {
      try {
        const fresh = await this.runRefresh();
        config.headers.Authorization = `Bearer ${fresh}`;
        return config;
      } catch {
        // Fall through and let the request 401 — handleAuthError will clean up.
      }
    }

    config.headers.Authorization = `Bearer ${accessToken}`;
    return config;
  }

  private async handleAuthError(error: AxiosError) {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    if (!original || original._retry || error.response?.status !== 401) {
      return Promise.reject(error);
    }
    // A 401 from the auth endpoints themselves must not trigger a refresh:
    // for /auth/refresh that would await its own pending promise and hang the
    // tab instead of signing out.
    const url = original.url ?? "";
    if (url.includes("/auth/refresh") || url.includes("/auth/logout") || url.includes("/auth/login")) {
      return Promise.reject(error);
    }

    const { accessToken, sessionEpoch } = useSessionStore.getState();
    if (!accessToken) {
      // Already cleared — propagate the error so the caller sees the 401.
      return Promise.reject(error);
    }

    original._retry = true;

    // Another tab refreshed while this request was in flight (each refresh
    // revokes the previous session, so the token it was sent with is now
    // rejected). If this tab already adopted a newer token for the same user,
    // retry with it instead of rotating the session yet again.
    const sentWith = bearerToken(original);
    if (sentWith && sentWith !== accessToken && !isAccessTokenStale(30, accessToken)) {
      const sentUser = decodeJwtUser(sentWith)?.userId;
      if (sentUser && sentUser === decodeJwtUser(accessToken)?.userId) {
        original.headers.Authorization = `Bearer ${accessToken}`;
        return this.http.request(original);
      }
    }

    try {
      const nextAccess = await this.runRefresh(sentWith ?? accessToken);
      original.headers.Authorization = `Bearer ${nextAccess}`;
      return this.http.request(original);
    } catch (refreshError) {
      // Only end the session this request belonged to: keep the reason if it
      // already ended (e.g. idle), and never sign out a newer session that
      // started while this refresh was waiting.
      const state = useSessionStore.getState();
      if (state.accessToken && state.sessionEpoch === sessionEpoch) state.clearSession("expired");
      return Promise.reject(refreshError);
    }
  }

  /**
   * Single-flight refresh. The httpOnly cookie carries the refresh token
   * automatically — we POST an empty body. Returns the fresh access token.
   *
   * Every tab shares one refresh cookie and the server rotates it on each
   * refresh, so two tabs refreshing at once would race: the second one sends
   * an already-rotated token and gets a 401. A cross-tab lock serialises
   * refreshes, so each one uses the newest cookie, and a tab that waited skips
   * its refresh when another tab already produced a fresh token.
   */
  private runRefresh(baselineToken: string | null = useSessionStore.getState().accessToken): Promise<string> {
    const startedInEpoch = useSessionStore.getState().sessionEpoch;
    // A refresh from an earlier session (signed out and in again while it
    // waited for the lock) must not be handed to callers in the new session.
    if (this.refreshPromise && this.refreshEpoch === startedInEpoch) return this.refreshPromise;

    const refreshOnce = async (): Promise<string> => {
      const state = useSessionStore.getState();
      if (state.sessionEpoch !== startedInEpoch) {
        throw new Error("Session ended while waiting to refresh");
      }
      if (state.accessToken && state.accessToken !== baselineToken && !isAccessTokenStale(30, state.accessToken)) {
        return state.accessToken; // another tab refreshed while we waited for the lock
      }
      const response = await this.http.post<ApiEnvelope<AccessTokenResponse> | AccessTokenResponse>(
        "/auth/refresh",
        {},
        { timeout: AUTH_REQUEST_TIMEOUT_MS }
      );
      const next = unwrapEnvelope(response.data).access_token;
      if (useSessionStore.getState().sessionEpoch !== startedInEpoch) {
        // Signed out (idle, manual, other tab) while this refresh was in
        // flight. Drop the token and revoke the session it rotated into,
        // in case the server answered it before processing the logout.
        // Already holding the lock, so use the unlocked call.
        await this.postLogout();
        throw new Error("Session ended while refreshing");
      }
      useSessionStore.getState().setSession(next);
      notifyLoginAcrossTabs(next);
      return next;
    };

    const promise = withCrossTabLock(REFRESH_LOCK_NAME, refreshOnce).finally(() => {
      if (this.refreshPromise === promise) this.refreshPromise = null;
    });
    this.refreshPromise = promise;
    this.refreshEpoch = startedInEpoch;
    return promise;
  }

  /**
   * On page load there is no in-memory access token, but a valid httpOnly
   * refresh cookie may still exist from a prior session. Try a single refresh.
   * Returns true if a session was restored, false if the user must log in.
   */
  async bootstrapSession(): Promise<boolean> {
    // The browser was left signed in past the idle timeout (closed, slept or
    // frozen before the idle check could run). Revoke instead of restoring.
    if (isIdleTimeoutExceeded()) {
      await this.revokeServerSession();
      useSessionStore.getState().clearSession("idle");
      return false;
    }
    try {
      await this.runRefresh();
      return true;
    } catch {
      // No valid cookie or refresh failed — user is unauthenticated.
      return false;
    }
  }

  async login(username: string, password: string) {
    const credential = await this.encryptPasswordCredential(password);
    const response = await this.http.post<ApiEnvelope<AccessTokenResponse> | AccessTokenResponse>(
      "/auth/login",
      { username, ...credential }
    );
    const accessToken = unwrapEnvelope(response.data).access_token;
    useSessionStore.getState().setSession(accessToken);
    notifyLoginAcrossTabs(accessToken);
    return { accessToken, user: decodeJwtUser(accessToken) };
  }

  protected async encryptPasswordCredential(password: string): Promise<EncryptedCredentialPayload> {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) {
      throw new Error("Secure credential encryption is not available in this browser.");
    }

    const keyResponse = await this.http.get<ApiEnvelope<LoginPublicKeyResponse> | LoginPublicKeyResponse>("/auth/login-key");
    const loginKey = unwrapEnvelope(keyResponse.data);
    const publicKey = await subtle.importKey(
      "jwk",
      loginKey.publicKey,
      { name: "RSA-OAEP", hash: "SHA-256" },
      false,
      ["encrypt"]
    );
    const encrypted = await subtle.encrypt(
      { name: "RSA-OAEP" },
      publicKey,
      new TextEncoder().encode(password)
    );

    return {
      keyId: loginKey.keyId,
      encryptedPassword: arrayBufferToBase64(encrypted)
    };
  }

  /**
   * Logout: tells the server to revoke the refresh session and clear the
   * cookie, then drops the access token locally. Cross-tab logout fires via
   * BroadcastChannel inside clearSession().
   */
  async logout() {
    try {
      await this.revokeServerSession();
    } finally {
      useSessionStore.getState().clearSession("manual");
    }
  }

  /**
   * Revokes the server-side refresh session (cookie-authenticated, no access
   * token needed). Used after an idle sign-out has already cleared the local
   * session, so a page reload cannot silently restore it. Best-effort.
   */
  async revokeServerSession(): Promise<void> {
    // Under the refresh lock so it revokes the newest session: a concurrent
    // refresh in another tab would otherwise rotate the session out from
    // under it and leave the new one alive.
    await withCrossTabLock(REFRESH_LOCK_NAME, () => this.postLogout());
  }

  /** POST /auth/logout without the lock — only for callers already holding it. */
  private async postLogout(): Promise<void> {
    await this.http.post("/auth/logout", {}, { timeout: AUTH_REQUEST_TIMEOUT_MS }).catch(() => undefined);
  }
}
