import { loadBackendEnvFiles } from "./config/loadEnvFile";
import { createApp } from "./app";
import { createBackendContainer } from "./container";

function startServer(): void {
  loadBackendEnvFiles();
  const container = createBackendContainer();
  const app = createApp(container);

  const server = app.listen(container.config.port, "0.0.0.0", () => {
    process.stdout.write(
      JSON.stringify({
        level: "info",
        event: "server_started",
        service: "swasthsetu-backend",
        env: container.config.appEnv,
        port: container.config.port,
      }) + "\n"
    );
  });

  // Prevent 502 races behind ngrok/Cloudflare/Next proxies and support concurrent keep-alive traffic
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 30_000;

  const shutdown = async (signal: string) => {
    process.stdout.write(
      JSON.stringify({
        level: "info",
        event: "server_shutdown_initiated",
        signal,
      }) + "\n"
    );
    server.close(async () => {
      await container.db.close().catch(() => undefined);
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startServer();
