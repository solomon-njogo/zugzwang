import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  EvaluatePositionRequestSchema,
  GameFilterQuerySchema,
  StartAnalysisRequestSchema,
  UpdateSettingsRequestSchema,
  type EngineBackend,
  type GameFilterQuery,
} from "@zugzwang/contracts";
import type { ZugzwangDatabase } from "./db/database";
import type { ChessComGateway } from "./infrastructure/chesscom-gateway";
import type { AnalysisService } from "./services/analysis-service";
import { seedDemoArchiveForUser } from "./services/demo-seed";
import type { InsightsService } from "./services/insights-service";
import type { SyncService } from "./services/sync-service";

export interface AppDependencies {
  db: ZugzwangDatabase;
  gateway: ChessComGateway;
  syncService: SyncService;
  analysisService: AnalysisService;
  insightsService: InsightsService;
  engineBackend: EngineBackend;
}

function parseFiltersFromQuery(
  query: Record<string, string | undefined>
): GameFilterQuery {
  const raw: Record<string, unknown> = {};
  if (query.timeClass) raw.timeClass = query.timeClass;
  if (query.color) raw.color = query.color;
  if (query.outcome) raw.outcome = query.outcome;
  if (query.opening) raw.opening = query.opening;
  if (query.minRating !== undefined && query.minRating !== "") {
    raw.minRating = Number(query.minRating);
  }
  if (query.maxRating !== undefined && query.maxRating !== "") {
    raw.maxRating = Number(query.maxRating);
  }
  if (query.limit !== undefined && query.limit !== "") {
    raw.limit = Number(query.limit);
  }
  if (query.offset !== undefined && query.offset !== "") {
    raw.offset = Number(query.offset);
  }
  return GameFilterQuerySchema.parse(raw);
}

export function createApp(deps: AppDependencies) {
  const app = new Hono();

  app.use(
    "/api/*",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
    })
  );

  app.onError((err, c) => {
    const status =
      err.name === "ZodError" || err.message.includes("required") ? 400 : 500;
    return c.json(
      {
        error: err.message || "Internal server error",
      },
      status
    );
  });

  app.get("/api/v1/health", (c) => {
    return c.json({
      ok: true as const,
      service: "zugzwang-api",
      version: "0.1.0",
      db: "sqlite" as const,
      engineBackend: deps.engineBackend,
    });
  });

  app.get("/api/v1/settings", (c) => {
    return c.json(deps.db.getSettings());
  });

  app.put("/api/v1/settings", async (c) => {
    const body = UpdateSettingsRequestSchema.parse(await c.req.json());
    let profile = null;
    try {
      profile = await deps.gateway.getProfile(body.username);
    } catch {
      profile = null;
    }

    const updated = deps.db.updateSettings({
      username: body.username,
      stockfishDepth: body.stockfishDepth,
      profile,
    });
    return c.json(updated);
  });

  app.get("/api/v1/sync", (c) => {
    return c.json(deps.syncService.getStatus());
  });

  app.post("/api/v1/sync", (c) => {
    try {
      const status = deps.syncService.startSync();
      return c.json(status, 202);
    } catch (err) {
      return c.json(
        { error: err instanceof Error ? err.message : "Cannot start sync" },
        400
      );
    }
  });

  app.post("/api/v1/sync/stop", (c) => {
    return c.json(deps.syncService.stopSync());
  });

  app.get("/api/v1/analysis", (c) => {
    return c.json(deps.analysisService.getStatus());
  });

  app.post("/api/v1/analysis", async (c) => {
    let parsedBody = {};
    const rawText = await c.req.text();
    if (rawText.trim()) {
      parsedBody = StartAnalysisRequestSchema.parse(JSON.parse(rawText));
    }
    try {
      const status = deps.analysisService.startAnalysis(parsedBody);
      return c.json(status, 202);
    } catch (err) {
      return c.json(
        {
          error:
            err instanceof Error ? err.message : "Cannot start analysis",
        },
        400
      );
    }
  });

  app.post("/api/v1/analysis/stop", (c) => {
    return c.json(deps.analysisService.stopAnalysis());
  });

  app.post("/api/v1/engine/evaluate", async (c) => {
    const body = EvaluatePositionRequestSchema.parse(await c.req.json());
    const result = await deps.analysisService.evaluatePosition(
      body.fen,
      body.depth
    );
    return c.json(result);
  });

  app.post("/api/v1/games/seed-demo", async (c) => {
    let requestedUsername: string | undefined;
    const rawText = await c.req.text();
    if (rawText.trim()) {
      const body = JSON.parse(rawText) as { username?: string };
      requestedUsername = body.username;
    }
    const result = await seedDemoArchiveForUser(
      deps.db,
      deps.analysisService,
      requestedUsername
    );
    return c.json(result);
  });

  app.get("/api/v1/games", (c) => {
    const settings = deps.db.getSettings();
    if (!settings.username) {
      return c.json({
        total: 0,
        analyzedTotal: 0,
        availableOpenings: [],
        items: [],
      });
    }

    const filters = parseFiltersFromQuery(c.req.query());
    const result = deps.db.listFilteredGamesForUsername(
      settings.username,
      filters
    );

    return c.json({
      total: result.total,
      analyzedTotal: result.analyzedTotal,
      availableOpenings: result.availableOpenings,
      items: result.items,
    });
  });

  app.get("/api/v1/games/:id", (c) => {
    const id = c.req.param("id");
    const detail = deps.db.getGameDetail(id);
    if (!detail) {
      return c.json({ error: "Game not found" }, 404);
    }
    return c.json(detail);
  });

  app.get("/api/v1/insights", (c) => {
    const filters = parseFiltersFromQuery(c.req.query());
    return c.json(deps.insightsService.getInsights(filters));
  });

  app.get("/api/v1/insights/:patternId", (c) => {
    const patternId = decodeURIComponent(c.req.param("patternId"));
    const filters = parseFiltersFromQuery(c.req.query());
    const detail = deps.insightsService.getPatternDetail(patternId, filters);
    if (!detail) {
      return c.json({ error: "Pattern not found for active filter" }, 404);
    }
    return c.json(detail);
  });

  return app;
}
