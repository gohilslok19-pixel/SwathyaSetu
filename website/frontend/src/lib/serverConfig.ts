export const BACKEND_TOKEN_COOKIE_NAME = "swasthsetu_backend_token";

/**
 * Server-only backend & AI service URLs.
 * Never exposed via NEXT_PUBLIC_ environment variables.
 */
export function getServerBackendConfig() {
  return {
    backendApiUrl: (process.env.BACKEND_API_URL ?? "http://127.0.0.1:4000").replace(/\/+$/, ""),
    aiServiceUrl: (process.env.AI_SERVICE_URL ?? "http://127.0.0.1:8001").replace(/\/+$/, ""),
  };
}
