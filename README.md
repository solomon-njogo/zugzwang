# ZugZwang

> **Don't just count blunders—diagnose them.**

**ZugZwang** is a chess diagnostic platform that syncs your public Chess.com archive, evaluates moves with Stockfish, and pinpoints the repeating root causes behind dropped rating points across a **Next.js website**, an **Expo mobile app**, and a **singular backend**:

- **Time Management Leaks:** Flags timeout losses and severe clock scrambles (`<10%` remaining vs opponent `>=30%`).
- **Opening Preparation Gaps:** Tracks opening win/loss/draw records (`>=5` games) and early theoretical breakdowns.
- **Tactical Blind Spots & Hung Pieces:** Identifies piece types most often dropped to mistakes (`100-299 cp`) and blunders (`>=300 cp`), excluding sound sacrifices.
- **Piece Reliance:** Surfaces middlegame over-reliance when a single piece accounts for `>=40%` of non-pawn moves across `>=30%` of games.
- **Phase & Color Splits:** Separates opening, middlegame, and endgame error rates alongside White vs. Black performance.

## Monorepo Layout

```text
zugzwang/
├── apps/
│   ├── api/                 # Singular backend (Hono + node:sqlite + Chess.com sync + Stockfish UCI)
│   ├── web/                 # Next.js 16 PWA website (Insights, Games, Pattern Drill-down, Chessground Workbench)
│   └── mobile/              # Expo SDK 58 mobile app (iOS / Android / Web with SVG chessboard & charts)
├── packages/
│   ├── contracts/           # @zugzwang/contracts (Zod REST schemas & DTOs)
│   ├── domain/              # @zugzwang/domain (Pure chessops PGN/FEN parser & SRS diagnostic rules)
│   └── api-client/          # @zugzwang/api-client (Shared typed HTTP SDK)
└── docs/
    ├── SRS.md               # Software Requirements Specification
    └── ARCHITECTURE.md      # System boundaries, API contract, and environment variables
```

## Quick Start

Install dependencies (requires Node `>=22.13` / `24.x` for `node:sqlite` and `pnpm`):

```bash
pnpm install
```

Run the singular backend, Next.js website, and Expo mobile bundler together:

```bash
pnpm dev
```

Or launch individual apps:

```bash
# 1. Singular backend API (http://localhost:4000)
pnpm dev:api

# 2. Next.js website (http://localhost:3000)
pnpm dev:web

# 3. Expo mobile app (iOS Simulator / Android Emulator / Expo Go / Web)
pnpm dev:mobile
```

## Verification Commands

```bash
pnpm test
pnpm typecheck
pnpm --filter @zugzwang/web build
pnpm --filter @zugzwang/web lint
```
