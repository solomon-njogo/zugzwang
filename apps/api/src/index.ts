import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { ZugzwangDatabase } from "./db/database";
import { createHttpChessComGateway } from "./infrastructure/chesscom-gateway";
import { createChessEngine } from "./infrastructure/stockfish-runner";
import { AnalysisService } from "./services/analysis-service";
import { InsightsService } from "./services/insights-service";
import { SyncService } from "./services/sync-service";

async function main() {
  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.HOST ?? "0.0.0.0";
  const dbPath = resolve(
    process.cwd(),
    process.env.DATABASE_PATH ?? "./data/zugzwang.sqlite"
  );

  const db = new ZugzwangDatabase(dbPath);
  const gateway = createHttpChessComGateway();
  const engine = await createChessEngine();
  const syncService = new SyncService(db, gateway);
  const analysisService = new AnalysisService(db, engine);
  const insightsService = new InsightsService(db);

  const app = createApp({
    db,
    gateway,
    syncService,
    analysisService,
    insightsService,
    engineBackend: engine.backend,
  });

  const server = serve(
    {
      fetch: app.fetch,
      port,
      hostname: host,
    },
    (info) => {
      console.log(
        `[zugzwang-api] listening on http://${host}:${info.port} (db=${dbPath}, engine=${engine.backend})`
      );
    }
  );

  const shutdown = async () => {
    syncService.stopSync();
    analysisService.stopAnalysis();
    server.close();
    await engine.close();
    db.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch((err) => {
  console.error("[zugzwang-api] fatal startup error:", err);
  process.exit(1);
});
