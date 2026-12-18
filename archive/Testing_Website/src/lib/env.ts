import type { DataSourceMode } from "@/types/domain";

/**
 * Typed client-safe environment configuration.
 * Never expose secrets, API keys, or Gemini credentials to browser code.
 */
export interface PublicAppConfig {
  appName: string;
  appEnv: string;
  dataMode: DataSourceMode;
  apiBaseUrl: string;
  enableDemoBanner: boolean;
}

function parseDataMode(value: string | undefined): DataSourceMode {
  return value === "api" ? "api" : "mock";
}

export const publicConfig: PublicAppConfig = {
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "SwasthSetu",
  appEnv: process.env.NEXT_PUBLIC_APP_ENV ?? "development",
  dataMode: parseDataMode(process.env.NEXT_PUBLIC_DATA_MODE),
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
  enableDemoBanner: (process.env.NEXT_PUBLIC_SHOW_DEMO_BANNER ?? "true") !== "false",
};
