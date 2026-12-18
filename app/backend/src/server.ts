import { loadBackendEnvFiles } from "./config/loadEnvFile";
import { createApp } from "./app";
import { createBackendContainer } from "./container";

function startServer(): void {
  loadBackendEnvFiles();
  const container = createBackendContainer();
  const app = createApp(container);

  const server = app.listen(container.config.port, () => {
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
