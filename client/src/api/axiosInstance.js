/**
 * axiosInstance.js
 *
 * Creates a single axios instance used by ALL frontend API calls.
 *
 * - Sets the base URL from the environment variable (VITE_API_BASE_URL).
 * - withCredentials: true enabled so HTTP-only refresh token cookies are sent.
 * - Automatically attaches the access token to every request.
 * - Handles 401 responses with automatic token refresh queue/retry logic.
 */

import axios from "axios";

// Base URL comes from .env (e.g. VITE_API_BASE_URL=https://apishield-backend-kgh1.onrender.com/api/v1 or http://localhost:5000/api/v1)
const baseURL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const axiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

export const ACCESS_TOKEN_STORAGE_KEY = "apiShield_token";

export function setStoredAccessToken(token) {
  if (token) localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
  else localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
}

export function getStoredAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
}

export function withSessionLock(callback) {
  return navigator.locks ? navigator.locks.request("apiShield:session", callback) : callback();
}

let refreshPromise = null;

export function refreshSession(rejectedToken) {
  refreshPromise ??= withSessionLock(async () => {
    const currentToken = getStoredAccessToken();
    if (rejectedToken && currentToken !== rejectedToken) {
      if (currentToken) return { data: { accessToken: currentToken } };
      throw new Error("Session was signed out.");
    }

    let response;
    try {
      response = await axiosInstance.post("/auth/refresh");
    } catch (error) {
      if (error.response?.status !== 409) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
      response = await axiosInstance.post("/auth/refresh");
    }
    const token = response.data?.accessToken;
    if (!token) throw new Error("No access token in refresh response.");
    setStoredAccessToken(token);
    return response;
  }).finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

// Auth endpoints where 401 should NOT trigger a refresh loop
const AUTH_BYPASS_URLS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/google",
  "/auth/google/callback",
];

const isAuthBypassUrl = (url = "") => {
  return AUTH_BYPASS_URLS.some((bypassPath) => url.includes(bypassPath));
};

// ── Request interceptor ──────────────────────────────────────────────────────
axiosInstance.interceptors.request.use(
  (config) => {
    // The browser stores and sends session cookies on the frontend origin.
    if (config.url?.startsWith("/auth/")) config.baseURL = "/api/v1";
    const token = getStoredAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor ─────────────────────────────────────────────────────
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If there is no response or not a 401, reject immediately
    if (!error.response || error.response.status !== 401) {
      return Promise.reject(error);
    }

    // Do not attempt refresh on auth endpoints (login, register, refresh itself)
    if (!originalRequest || isAuthBypassUrl(originalRequest.url)) {
      return Promise.reject(error);
    }

    // Prevent infinite loops on requests that have already been retried
    if (originalRequest._retry) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const rejectedToken = originalRequest.headers?.Authorization?.replace(/^Bearer /, "");
      const { data } = await refreshSession(rejectedToken);
      const newToken = data?.accessToken;
      if (!newToken) throw new Error("No access token in refresh response");

      // Update authorization header for the retried request
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newToken}`;

      return axiosInstance(originalRequest);
    } catch (refreshError) {
      if (refreshError.response?.status !== 401 && getStoredAccessToken()) {
        return Promise.reject(refreshError);
      }
      setStoredAccessToken(null);

      // Only redirect if currently in a protected path to avoid redirect loops on login/register/landing
      const currentPath = window.location.pathname;
      const isPublicPath = ["/", "/login", "/register", "/oauth/callback", "/verify-email"].includes(
        currentPath
      );

      if (!isPublicPath) {
        window.location.href = "/login";
      }

      return Promise.reject(refreshError);
    }
  }
);

export default axiosInstance;
