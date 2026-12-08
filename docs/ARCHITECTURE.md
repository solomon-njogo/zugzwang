# ZugZwang Monorepo Architecture

ZugZwang is structured as a pnpm + Turborepo TypeScript monorepo with a **singular backend** (`apps/api`) serving both the **Next.js website** (`apps/web`) and the **Expo mobile app** (`apps/mobile`), backed by shared domain, contract, and SDK packages (`packages/*`).

## System Boundaries

```text
+-----------------------+          +-----------------------+
|   apps/web (Next 16)  |          | apps/mobile (Expo 58) |
| - Insights Dashboard  |          | - Insights & Filters  |
| - Pattern Drill-down  |          | - Games Archive       |
| - Chessground Review  |          | - SVG Chess Workbench |
| - PWA + Rewrites      |          | - Sync & Engine Setup |
+-----------+-----------+          +-----------+-----------+
            |                                  |
            +----------------+-----------------+
                             |
                             v
            +----------------+-----------------+
            |      @zugzwang/api-client        |
            |  (Typed Fetch SDK + Zod DTOs)    |
            +----------------+-----------------+
                             | HTTP/JSON (/api/v1/*)
                             v
+----------------------------+-----------------------------+
|                 apps/api (Singular Backend)              |
|  Hono + @hono/node-server + node:sqlite (WAL mode)       |
|  - Chess.com Published Data API Sync (resumable months)  |
|  - Stockfish UCI Engine (native bin -> wasm -> chessops) |
|  - SRS Pattern Insights Aggregator                       |
+----------------------------+-----------------------------+
                             |
             +---------------+---------------+
             v                               v
+------------+------------+     +------------+------------+
|    @zugzwang/domain     |     |   @zugzwang/contracts   |
| - chessops PGN/FEN      |     | - Zod schemas & types   |
| - SRS phase/piece rules |     | - Settings/Sync/Games   |
| - Centralized thresholds|     | - Insights/Pattern DTOs |
+-------------------------+     +-------------------------+
```

## Dependency Direction

1. **`@zugzwang/contracts`** (`packages/contracts`): Zero internal dependencies; defines all Zod schemas and TypeScript wire DTOs.
2. **`@zugzwang/domain`** (`packages/domain`): Depends only on `@zugzwang/contracts` and `chessops`. Pure, platform-agnostic TypeScript (no DOM, no React, no Node runtime APIs in production exports) implementing the SRS §3.3 rules:
   - Centralized thresholds (`DIAGNOSTIC_THRESHOLDS`, SRS NFR-008)
   - Phase rules (`classifyPhase`)
   - Piece-loss detection (`detectLostPiece`)
   - Piece reliance, time trouble, color split, opening `>=5` game cutoff, and intersection filtering (`computeArchiveInsights`, `filterGames`)
   - PGN parsing, move classification, and legal destination calculation
3. **`@zugzwang/api-client`** (`packages/api-client`): Depends only on `@zugzwang/contracts`. Typed HTTP client consumed identically by `apps/web` and `apps/mobile`.
4. **`@zugzwang/api`** (`apps/api`): The **singular backend**. Owns SQLite persistence (`apps/api/data/zugzwang.sqlite`), Chess.com Published Data API sync, Stockfish UCI evaluation (`native` binary -> `stockfish.js` WASM worker -> `chessops` tactical fallback), and `/api/v1/*` routes.
5. **`@zugzwang/web`** (`apps/web`): Next.js 16.3.6 App Router PWA (`Insights`, `Pattern Detail`, `Games`, `Game Review`, `Workbench`). Proxies `/api/v1/*` to `ZUGZWANG_API_ORIGIN` (`http://127.0.0.1:4000` by default) via Next.js `rewrites()`.
6. **`@zugzwang/mobile`** (`apps/mobile`): Expo SDK 58 + Expo Router app for iOS, Android, and Expo Web with custom `react-native-svg` chessboard, evaluation mountain chart, filters modal, sync/analysis controls, and interactive game review.

## Singular Backend API (`/api/v1/*`)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Service health, SQLite status, and active engine backend |
| `GET` | `/api/v1/settings` | Read active Chess.com username, profile, and Stockfish depth |
| `PUT` | `/api/v1/settings` | Save username and Stockfish depth |
| `GET` | `/api/v1/sync` | Poll Chess.com archive sync status & progress |
| `POST` | `/api/v1/sync` | Start or resume background Chess.com archive sync |
| `POST` | `/api/v1/sync/stop` | Stop running archive sync |
| `GET` | `/api/v1/analysis` | Poll batch Stockfish analysis progress |
| `POST` | `/api/v1/analysis` | Start or resume batch Stockfish analysis on unanalyzed games |
| `POST` | `/api/v1/analysis/stop` | Stop running batch analysis |
| `POST` | `/api/v1/engine/evaluate` | Evaluate a single FEN interactively (`Workbench`) |
| `GET` | `/api/v1/games` | Filterable list of stored games (`timeClass`, `color`, `outcome`, `opening`, `minRating`, `maxRating`) |
| `GET` | `/api/v1/games/:id` | Stored game PGN and per-ply Stockfish evaluations |
| `POST` | `/api/v1/games/seed-demo` | Seed and pre-analyze 10 sample Chess.com games for instant exploration |
| `GET` | `/api/v1/insights` | Cross-archive SRS pattern insights computed over filtered stored games |
| `GET` | `/api/v1/insights/:patternId` | Pattern detail and supporting game list |

## Environment Variables

- `PORT` (default `4000`) & `HOST` (default `0.0.0.0`) — `@zugzwang/api` bind address.
- `DATABASE_PATH` (default `./data/zugzwang.sqlite`) — SQLite file path inside `apps/api`.
- `STOCKFISH_BIN` — Optional path to native Stockfish binary.
- `STOCKFISH_BACKEND` — Optional override (`native` | `wasm` | `fast`).
- `ZUGZWANG_API_ORIGIN` (default `http://127.0.0.1:4000`) — Server-side Next.js rewrite upstream for `/api/v1/*`.
- `NEXT_PUBLIC_API_URL` — Optional direct browser origin override for `apps/web`.
- `EXPO_PUBLIC_API_URL` — Optional backend URL override for `apps/mobile` (otherwise auto-resolves Expo Metro host IP on port `4000`, `10.0.2.2:4000` on Android emulator, or `localhost:4000` on iOS/Web).
