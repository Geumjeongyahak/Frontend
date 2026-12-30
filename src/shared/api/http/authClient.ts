import axios from "axios";
import type { AxiosError, AxiosRequestHeaders, InternalAxiosRequestConfig } from "axios";
import { baseClientConfig } from "./publicClient";
import { createRefreshHandler, type RefreshSession } from "./refreshHandler";
import { getAccessToken } from "./tokenStorage";

export const authClient = axios.create(baseClientConfig);
const refreshHandler = createRefreshHandler();

export function configureAuthClient(refreshSession: RefreshSession) {
  refreshHandler.configure(refreshSession);
}

type RetryableRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  _skipAuthRefresh?: boolean;
};

function setAuthorizationHeader(headers: AxiosRequestHeaders, accessToken: string) {
  headers.Authorization = `Bearer ${accessToken}`;
}

authClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const accessToken = getAccessToken();

  if (!accessToken) {
    return config;
  }

  config.headers = config.headers ?? new axios.AxiosHeaders();
  setAuthorizationHeader(config.headers as AxiosRequestHeaders, accessToken);
  return config;
});

authClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status;

    if (
      !originalRequest ||
      status !== 401 ||
      originalRequest._retry ||
      originalRequest._skipAuthRefresh
    ) {
      return Promise.reject(error);
    }

    try {
      originalRequest._retry = true;

      const tokens = await refreshHandler.refreshAccessToken();

      originalRequest.headers = originalRequest.headers ?? new axios.AxiosHeaders();
      setAuthorizationHeader(originalRequest.headers as AxiosRequestHeaders, tokens.accessToken);

      return authClient(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);
