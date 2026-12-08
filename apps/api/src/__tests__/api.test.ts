import assert from "node:assert/strict";
import test from "node:test";
import type {
  AnalysisStatus,
  GameDetail,
  GamesListResponse,
  InsightsResponse,
  PatternDetailResponse,
  Settings,
  SyncStatus,
} from "@zugzwang/contracts";
import { createApp } from "../app";
import { ZugzwangDatabase } from "../db/database";
import type {
  ChessComGateway,
  ChessComRawGame,
} from "../infrastructure/chesscom-gateway";
import { createFastFallbackEngine } from "../infrastructure/stockfish-runner";
import { AnalysisService } from "../services/analysis-service";
import { InsightsService } from "../services/insights-service";
import { SyncService } from "../services/sync-service";

function makeMockGateway(archivesMap: Record<string, ChessComRawGame[]>) {
  const archiveCalls: string[] = [];
  const gateway: ChessComGateway = {
    async getProfile(username: string) {
      return {
        username,
        name: "Test Player",
        avatar: null,
        url: `https://www.chess.com/member/${username}`,
        country: "KE",
        league: "Legend",
        followers: 10,
        joined: 1640995200,
      };
    },
    async getArchiveUrls() {
      return Object.keys(archivesMap);
    },
    async getArchiveGames(archiveUrl: string) {
      archiveCalls.push(archiveUrl);
      return archivesMap[archiveUrl] ?? [];
    },
  };
  return { gateway, archiveCalls };
}

test("Singular backend API executes full settings -> sync (with resume) -> analysis (with resume) -> insights -> pattern drill-down -> game detail", async () => {
  const db = new ZugzwangDatabase(":memory:");
  const engine = createFastFallbackEngine();

  const pgn1 = `[Event "Blitz 1"]
[Site "https://www.chess.com/game/live/9001"]
[White "solo254mon"]
[Black "RivalA"]
[Result "0-1"]
[WhiteElo "1520"]
[BlackElo "1540"]
[TimeControl "180+0"]
[ECO "C50"]
[Opening "Italian Game"]
[Termination "RivalA won on time"]

1. e4 { [%clk 0:03:00] } 1... e5 { [%clk 0:03:00] }
2. Nf3 { [%clk 0:02:55] } 2... Nc6 { [%clk 0:02:57] }
3. Bc4 { [%clk 0:02:45] } 3... Bc5 { [%clk 0:02:53] }
4. Qe2 { [%clk 0:00:10] } 4... Nf6 { [%clk 0:02:45] } 0-1`;

  const pgn2 = `[Event "Rapid 2"]
[Site "https://www.chess.com/game/live/9002"]
[White "RivalB"]
[Black "solo254mon"]
[Result "0-1"]
[WhiteElo "1480"]
[BlackElo "1510"]
[TimeControl "600+0"]
[ECO "B20"]
[Opening "Sicilian Defense"]
[Termination "solo254mon won by checkmate"]

1. e4 { [%clk 0:10:00] } 1... c5 { [%clk 0:10:00] }
2. Nf3 { [%clk 0:09:50] } 2... Nc6 { [%clk 0:09:50] } 0-1`;

  const month1 = "https://api.chess.com/pub/player/solo254mon/games/2026/11";
  const month2 = "https://api.chess.com/pub/player/solo254mon/games/2026/12";

  const { gateway, archiveCalls } = makeMockGateway({
    [month1]: [
      {
        url: "https://www.chess.com/game/live/9001",
        uuid: "9001",
        end_time: 1796000000,
        time_class: "blitz",
        time_control: "180+0",
        rated: true,
        rules: "chess",
        pgn: pgn1,
        white: { rating: 1520, result: "timeout", username: "solo254mon" },
        black: { rating: 1540, result: "win", username: "RivalA" },
      },
    ],
    [month2]: [
      {
        url: "https://www.chess.com/game/live/9002",
        uuid: "9002",
        end_time: 1796100000,
        time_class: "rapid",
        time_control: "600+0",
        rated: true,
        rules: "chess",
        pgn: pgn2,
        white: { rating: 1480, result: "resigned", username: "RivalB" },
        black: { rating: 1510, result: "win", username: "solo254mon" },
      },
    ],
  });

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

  try {
    // 1. Configure settings
    const putRes = await app.request("/api/v1/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "solo254mon", stockfishDepth: 8 }),
    });
    assert.equal(putRes.status, 200);
    const settings = (await putRes.json()) as Settings;
    assert.equal(settings.username, "solo254mon");

    // 2. First archive sync
    const syncStart = await app.request("/api/v1/sync", { method: "POST" });
    assert.equal(syncStart.status, 202);
    await syncService.waitForIdle();

    const syncStatusRes = await app.request("/api/v1/sync");
    const syncStatus = (await syncStatusRes.json()) as SyncStatus;
    assert.equal(syncStatus.state, "completed");
    assert.equal(syncStatus.storedGames, 2);
    assert.equal(archiveCalls.length, 2);

    // Second sync skips completed historical month1 and only re-fetches latest month2
    await app.request("/api/v1/sync", { method: "POST" });
    await syncService.waitForIdle();
    assert.equal(archiveCalls.length, 3);
    assert.equal(archiveCalls[2], month2);

    // 3. Batch analysis
    const analysisStart = await app.request("/api/v1/analysis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ depth: 6 }),
    });
    assert.equal(analysisStart.status, 202);
    await analysisService.waitForIdle();

    const analysisStatusRes = await app.request("/api/v1/analysis");
    const analysisStatus = (await analysisStatusRes.json()) as AnalysisStatus;
    assert.equal(analysisStatus.state, "completed");
    assert.equal(analysisStatus.analyzedGames, 2);
    assert.equal(analysisStatus.remainingGames, 0);

    // 4. Filterable games list ordered most recent first
    const blitzGamesRes = await app.request("/api/v1/games?timeClass=blitz");
    const blitzGames = (await blitzGamesRes.json()) as GamesListResponse;
    assert.equal(blitzGames.total, 1);
    assert.equal(blitzGames.items[0].id, "solo254mon_9001");

    // 5. Insights and pattern drill-down
    const insightsRes = await app.request("/api/v1/insights");
    const insights = (await insightsRes.json()) as InsightsResponse;
    assert.equal(insights.filteredGamesCount, 2);
    assert.equal(insights.analyzedGamesCount, 2);
    assert.equal(insights.timeTrouble.timeoutLosses, 1);

    const ttDetailRes = await app.request("/api/v1/insights/time-trouble");
    assert.equal(ttDetailRes.status, 200);
    const ttDetail = (await ttDetailRes.json()) as PatternDetailResponse;
    assert.equal(ttDetail.games.length, 1);
    assert.equal(ttDetail.games[0].id, "solo254mon_9001");

    // 6. Game detail with stored move evaluations
    const detailRes = await app.request("/api/v1/games/solo254mon_9001");
    assert.equal(detailRes.status, 200);
    const detail = (await detailRes.json()) as GameDetail;
    assert.equal(detail.evaluations.length, 8);

    // 7. Interactive single-FEN evaluation
    const evalRes = await app.request("/api/v1/engine/evaluate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
        depth: 6,
      }),
    });
    assert.equal(evalRes.status, 200);
    const evalData = (await evalRes.json()) as { bestMoveUci: string };
    assert.ok(evalData.bestMoveUci.length >= 4);

    // 8. Seed demo & switch username clears active view (FR-014)
    const demoRes = await app.request("/api/v1/games/seed-demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "another_player" }),
    });
    assert.equal(demoRes.status, 200);
    const otherGamesRes = await app.request("/api/v1/games");
    const otherGames = (await otherGamesRes.json()) as GamesListResponse;
    assert.equal(otherGames.total, 10);
  } finally {
    await engine.close();
    db.close();
  }
});
