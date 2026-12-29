import axios from "axios";
import { clearTokens, getRefreshToken, getTokenStateVersion, setTokens } from "./tokenStorage";

export type TokenPair = { accessToken: string; refreshToken: string };
export type RefreshSession = (body: { refreshToken: string }) => Promise<TokenPair>;

export function createRefreshHandler() {
  let refreshSession: RefreshSession | undefined;
  let refreshPromise: Promise<TokenPair> | null = null;

  function configure(session: RefreshSession) {
    refreshSession = session;
  }

  function isRefreshTokenRejected(error: unknown) {
    if (!axios.isAxiosError(error)) return false;
    if (error.response?.status === 401) return true;
    const data = error.response?.data as { code?: unknown; errorCode?: unknown } | undefined;
    return data?.code === "AUTH004" || data?.errorCode === "AUTH004";
  }

  async function refreshAccessToken() {
    const refreshToken = getRefreshToken();
    const tokenStateAtRequestStart = getTokenStateVersion();

    if (!refreshToken) {
      clearTokens();
      throw new Error("Refresh token not found.");
    }

    if (!refreshPromise) {
      refreshPromise = (async () => {
        try {
          if (!refreshSession) throw new Error("Auth refresh is not configured.");
          const tokens = await refreshSession({ refreshToken });

          if (
            getTokenStateVersion() !== tokenStateAtRequestStart ||
            getRefreshToken() !== refreshToken
          ) {
            throw new Error("Auth state changed while refreshing token.");
          }

          setTokens(tokens.accessToken, tokens.refreshToken);
          return tokens;
        } catch (error) {
          // 네트워크 오류·5xx는 일시적일 수 있으므로 토큰을 유지한다. 인증 만료(401/AUTH004)일 때만 지운다.
          if (
            isRefreshTokenRejected(error) &&
            getTokenStateVersion() === tokenStateAtRequestStart &&
            getRefreshToken() === refreshToken
          ) {
            clearTokens();
          }
          throw error;
        }
      })().finally(() => {
        refreshPromise = null;
      });
    }

    return refreshPromise;
  }

  return { configure, refreshAccessToken };
}
