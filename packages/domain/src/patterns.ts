import type {
  CapturedPieceRole,
  ColorSplitStat,
  GameFilterQuery,
  GamePhase,
  GameSummary,
  InsightsResponse,
  OpeningRecordStat,
  PatternCard,
  PhaseStat,
  PieceLossStat,
  PieceRelianceStat,
  ReliancePiece,
  StoredMoveEvaluation,
  TimeTroubleStat,
} from "@zugzwang/contracts";
import { parseStartingClockSeconds } from "./pgn";
import { DIAGNOSTIC_THRESHOLDS } from "./thresholds";

const PIECE_LABELS: Record<Exclude<ReliancePiece, "k"> | "k", string> = {
  q: "Queen",
  r: "Rook",
  b: "Bishop",
  n: "Knight",
  k: "King",
};

const CAPTURED_LABELS: Record<CapturedPieceRole, string> = {
  q: "Queen",
  r: "Rook",
  b: "Bishop",
  n: "Knight",
  p: "Pawn",
};

const PHASE_LABELS: Record<GamePhase, string> = {
  opening: "Opening",
  middlegame: "Middlegame",
  endgame: "Endgame",
};

export function slugifyOpening(opening: string): string {
  return opening
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Filters games by intersection (SRS §3.3 Filter rule) and orders most recently ended first.
 */
export function filterGames(
  games: GameSummary[],
  filter: GameFilterQuery = {}
): GameSummary[] {
  const result = games.filter((game) => {
    if (filter.timeClass && game.timeClass !== filter.timeClass) return false;
    if (filter.color && game.ownerColor !== filter.color) return false;
    if (filter.outcome && game.outcome !== filter.outcome) return false;
    if (
      filter.opening &&
      game.openingName.toLowerCase() !== filter.opening.toLowerCase()
    ) {
      return false;
    }
    if (
      filter.minRating !== undefined &&
      game.ownerRating < filter.minRating
    ) {
      return false;
    }
    if (
      filter.maxRating !== undefined &&
      game.ownerRating > filter.maxRating
    ) {
      return false;
    }
    return true;
  });

  return result.sort((a, b) => b.endTime - a.endTime);
}

function isTimeoutLoss(game: GameSummary): boolean {
  if (game.outcome !== "loss") return false;
  return /\b(timeout|time)\b/i.test(game.termination);
}

function hasClockScramble(
  game: GameSummary,
  evals: StoredMoveEvaluation[]
): boolean {
  if (game.timeClass === "daily") return false;
  const startingSeconds = parseStartingClockSeconds(game.timeControl);
  if (!startingSeconds) return false;

  let ownerClock: number | null = null;
  let opponentClock: number | null = null;

  for (const ev of evals) {
    if (ev.clockSeconds === null) continue;
    if (ev.turn === game.ownerColor) {
      ownerClock = ev.clockSeconds;
      if (
        opponentClock !== null &&
        ownerClock <
          startingSeconds * DIAGNOSTIC_THRESHOLDS.TIME_TROUBLE_OWNER_RATIO &&
        opponentClock >=
          startingSeconds * DIAGNOSTIC_THRESHOLDS.TIME_TROUBLE_OPPONENT_RATIO
      ) {
        return true;
      }
    } else {
      opponentClock = ev.clockSeconds;
    }
  }

  return false;
}

export function computeArchiveInsights(
  filteredGames: GameSummary[],
  evaluationsByGameId: Map<string, StoredMoveEvaluation[]>
): InsightsResponse {
  const analyzedGames = filteredGames.filter((g) => g.analyzedAt !== null);

  // 1. Phase Mistakes (FR-005)
  const phaseOrder: GamePhase[] = ["opening", "middlegame", "endgame"];
  const phaseBuckets = new Map<
    GamePhase,
    {
      ownerMoves: number;
      mistakes: number;
      blunders: number;
      gameIds: Set<string>;
    }
  >();
  for (const p of phaseOrder) {
    phaseBuckets.set(p, {
      ownerMoves: 0,
      mistakes: 0,
      blunders: 0,
      gameIds: new Set<string>(),
    });
  }

  // 2. Piece Losses (FR-006)
  const pieceRoles: CapturedPieceRole[] = ["q", "r", "b", "n", "p"];
  const pieceLossBuckets = new Map<
    CapturedPieceRole,
    { totalLosses: number; gameIds: Set<string> }
  >();
  for (const r of pieceRoles) {
    pieceLossBuckets.set(r, { totalLosses: 0, gameIds: new Set<string>() });
  }

  // 3. Piece Reliance (FR-007)
  const relianceRoles: ReliancePiece[] = ["q", "r", "b", "n", "k"];
  const relianceBuckets = new Map<ReliancePiece, Set<string>>();
  for (const r of relianceRoles) {
    relianceBuckets.set(r, new Set<string>());
  }

  // 4. Time Trouble (FR-008)
  let timeoutLosses = 0;
  let clockScrambleGames = 0;
  const timeTroubleGameIds = new Set<string>();

  // 5. Color Split (FR-009)
  const colorAccumulator = {
    w: {
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      ownerMoves: 0,
      mistakes: 0,
      blunders: 0,
      gameIdsWithErrors: [] as string[],
    },
    b: {
      games: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      ownerMoves: 0,
      mistakes: 0,
      blunders: 0,
      gameIdsWithErrors: [] as string[],
    },
  };

  // 6. Openings (FR-010)
  const openingBuckets = new Map<
    string,
    { wins: number; losses: number; draws: number; gameIds: string[] }
  >();

  for (const game of filteredGames) {
    const colorAcc = colorAccumulator[game.ownerColor];
    colorAcc.games += 1;
    if (game.outcome === "win") colorAcc.wins += 1;
    else if (game.outcome === "loss") colorAcc.losses += 1;
    else colorAcc.draws += 1;

    const openingKey =
      game.openingName.trim() ||
      (game.eco ? `ECO ${game.eco}` : "Unknown Opening");
    let op = openingBuckets.get(openingKey);
    if (!op) {
      op = { wins: 0, losses: 0, draws: 0, gameIds: [] };
      openingBuckets.set(openingKey, op);
    }
    if (game.outcome === "win") op.wins += 1;
    else if (game.outcome === "loss") op.losses += 1;
    else op.draws += 1;
    op.gameIds.push(game.id);

    const evals = evaluationsByGameId.get(game.id) ?? [];
    const isTimeout = isTimeoutLoss(game);
    const isScramble = hasClockScramble(game, evals);
    if (isTimeout) timeoutLosses += 1;
    if (isScramble) clockScrambleGames += 1;
    if (isTimeout || isScramble) timeTroubleGameIds.add(game.id);

    if (game.analyzedAt === null) continue;

    let hadErrorInGame = false;
    const middlegameNonPawnMoves = new Map<ReliancePiece, number>();
    let totalMiddlegameNonPawnMoves = 0;

    for (const ev of evals) {
      if (ev.turn !== game.ownerColor) continue;

      colorAcc.ownerMoves += 1;
      const phaseBucket = phaseBuckets.get(ev.phase)!;
      phaseBucket.ownerMoves += 1;

      if (ev.srsLabel === "mistake") {
        phaseBucket.mistakes += 1;
        colorAcc.mistakes += 1;
        phaseBucket.gameIds.add(game.id);
        hadErrorInGame = true;
      } else if (ev.srsLabel === "blunder") {
        phaseBucket.blunders += 1;
        colorAcc.blunders += 1;
        phaseBucket.gameIds.add(game.id);
        hadErrorInGame = true;
      }

      if (ev.lostPiece) {
        const lossBucket = pieceLossBuckets.get(ev.lostPiece)!;
        lossBucket.totalLosses += 1;
        lossBucket.gameIds.add(game.id);
      }

      // Piece reliance rule: middlegame only, ignore pawns and castling
      if (
        ev.phase === "middlegame" &&
        ev.movedPiece !== "p" &&
        !ev.san.startsWith("O-O")
      ) {
        const rp = ev.movedPiece as ReliancePiece;
        middlegameNonPawnMoves.set(rp, (middlegameNonPawnMoves.get(rp) ?? 0) + 1);
        totalMiddlegameNonPawnMoves += 1;
      }
    }

    if (hadErrorInGame) {
      colorAcc.gameIdsWithErrors.push(game.id);
    }

    if (totalMiddlegameNonPawnMoves > 0) {
      for (const [piece, count] of middlegameNonPawnMoves.entries()) {
        if (
          count / totalMiddlegameNonPawnMoves >=
          DIAGNOSTIC_THRESHOLDS.RELIANCE_GAME_MOVE_SHARE
        ) {
          relianceBuckets.get(piece)!.add(game.id);
        }
      }
    }
  }

  const phases: PhaseStat[] = phaseOrder.map((phase) => {
    const b = phaseBuckets.get(phase)!;
    return {
      phase,
      ownerMoves: b.ownerMoves,
      mistakes: b.mistakes,
      blunders: b.blunders,
      mistakeRate: b.ownerMoves > 0 ? b.mistakes / b.ownerMoves : 0,
      blunderRate: b.ownerMoves > 0 ? b.blunders / b.ownerMoves : 0,
      gameIdsWithErrors: Array.from(b.gameIds),
    };
  });

  const pieceLosses: PieceLossStat[] = pieceRoles
    .map((piece) => {
      const b = pieceLossBuckets.get(piece)!;
      return {
        piece,
        label: CAPTURED_LABELS[piece],
        gameCount: b.gameIds.size,
        totalLosses: b.totalLosses,
        gameIds: Array.from(b.gameIds),
      };
    })
    .filter((item) => item.gameCount > 0)
    .sort((a, b) => b.gameCount - a.gameCount || b.totalLosses - a.totalLosses);

  const pieceReliance: PieceRelianceStat[] = relianceRoles
    .map((piece) => {
      const ids = Array.from(relianceBuckets.get(piece)!);
      const share =
        analyzedGames.length > 0 ? ids.length / analyzedGames.length : 0;
      return {
        piece,
        label: PIECE_LABELS[piece],
        gameCount: ids.length,
        shareOfFilteredGames: share,
        highlighted:
          analyzedGames.length > 0 &&
          share >= DIAGNOSTIC_THRESHOLDS.RELIANCE_ARCHIVE_GAME_SHARE,
        gameIds: ids,
      };
    })
    .filter((item) => item.gameCount > 0)
    .sort((a, b) => b.shareOfFilteredGames - a.shareOfFilteredGames);

  const timeTrouble: TimeTroubleStat = {
    timeoutLosses,
    clockScrambleGames,
    totalGames: timeTroubleGameIds.size,
    gameIds: Array.from(timeTroubleGameIds),
  };

  const toColorSplit = (color: "w" | "b"): ColorSplitStat => {
    const acc = colorAccumulator[color];
    const errors = acc.mistakes + acc.blunders;
    return {
      color,
      games: acc.games,
      wins: acc.wins,
      losses: acc.losses,
      draws: acc.draws,
      winRate: acc.games > 0 ? acc.wins / acc.games : 0,
      ownerMoves: acc.ownerMoves,
      mistakes: acc.mistakes,
      blunders: acc.blunders,
      errorRate: acc.ownerMoves > 0 ? errors / acc.ownerMoves : 0,
    };
  };

  const colorSplit = {
    white: toColorSplit("w"),
    black: toColorSplit("b"),
  };

  const openings: OpeningRecordStat[] = Array.from(openingBuckets.entries())
    .map(([opening, data]) => {
      const gamesCount = data.wins + data.losses + data.draws;
      return {
        opening,
        games: gamesCount,
        wins: data.wins,
        losses: data.losses,
        draws: data.draws,
        winRate: gamesCount > 0 ? data.wins / gamesCount : 0,
        gameIds: data.gameIds,
      };
    })
    .filter((o) => o.games >= DIAGNOSTIC_THRESHOLDS.OPENING_MIN_SAMPLE_GAMES)
    .sort((a, b) => b.games - a.games || a.winRate - b.winRate);

  const highlights: PatternCard[] = [];

  for (const pl of pieceLosses) {
    highlights.push({
      id: `piece-loss:${pl.piece}`,
      type: "piece-loss",
      title: `Hanging ${pl.label}`,
      summary: `Lost a ${pl.label.toLowerCase()} following a mistake or blunder in ${pl.gameCount} game${pl.gameCount === 1 ? "" : "s"} (${pl.totalLosses} total drops).`,
      severity: pl.gameCount >= 2 ? "high" : "medium",
      gameCount: pl.gameCount,
      metricLabel: `${pl.gameCount} games`,
      supportingGameIds: pl.gameIds,
    });
  }

  for (const pr of pieceReliance.filter((item) => item.highlighted)) {
    const pct = Math.round(pr.shareOfFilteredGames * 100);
    highlights.push({
      id: `piece-reliance:${pr.piece}`,
      type: "piece-reliance",
      title: `${pr.label} Over-Reliance`,
      summary: `${pr.label} accounted for >=40% of your non-pawn middlegame moves in ${pr.gameCount} of ${analyzedGames.length} analyzed games (${pct}%).`,
      severity: pct >= 50 ? "high" : "medium",
      gameCount: pr.gameCount,
      metricLabel: `${pct}% of games`,
      supportingGameIds: pr.gameIds,
    });
  }

  if (timeTrouble.totalGames > 0) {
    highlights.push({
      id: "time-trouble",
      type: "time-trouble",
      title: "Time Trouble Pressure",
      summary: `${timeTrouble.timeoutLosses} timeout loss${timeTrouble.timeoutLosses === 1 ? "" : "es"} and ${timeTrouble.clockScrambleGames} severe clock-scramble game${timeTrouble.clockScrambleGames === 1 ? "" : "s"} (<10% vs >=30% clock).`,
      severity: timeTrouble.totalGames >= 2 ? "high" : "medium",
      gameCount: timeTrouble.totalGames,
      metricLabel: `${timeTrouble.totalGames} games`,
      supportingGameIds: timeTrouble.gameIds,
    });
  }

  const worstPhase = [...phases]
    .filter((p) => p.mistakes + p.blunders > 0)
    .sort(
      (a, b) =>
        b.mistakeRate + b.blunderRate - (a.mistakeRate + a.blunderRate)
    )[0];
  if (worstPhase) {
    const totalErr = worstPhase.mistakes + worstPhase.blunders;
    const errRatePct = (
      (totalErr / Math.max(1, worstPhase.ownerMoves)) *
      100
    ).toFixed(1);
    highlights.push({
      id: `phase:${worstPhase.phase}`,
      type: "phase-mistakes",
      title: `${PHASE_LABELS[worstPhase.phase]} Breakdown`,
      summary: `${worstPhase.mistakes} mistake${worstPhase.mistakes === 1 ? "" : "s"} and ${worstPhase.blunders} blunder${worstPhase.blunders === 1 ? "" : "s"} across ${worstPhase.ownerMoves} ${PHASE_LABELS[worstPhase.phase].toLowerCase()} moves (${errRatePct}% error rate).`,
      severity: Number(errRatePct) >= 12 ? "high" : "medium",
      gameCount: worstPhase.gameIdsWithErrors.length,
      metricLabel: `${errRatePct}% error rate`,
      supportingGameIds: worstPhase.gameIdsWithErrors,
    });
  }

  if (colorSplit.white.games > 0 && colorSplit.black.games > 0) {
    const worseColor =
      colorSplit.black.errorRate > colorSplit.white.errorRate ? "b" : "w";
    const stat = worseColor === "b" ? colorSplit.black : colorSplit.white;
    const label = worseColor === "b" ? "Black" : "White";
    const errPct = (stat.errorRate * 100).toFixed(1);
    highlights.push({
      id: `color:${worseColor}`,
      type: "color-split",
      title: `Playing as ${label}`,
      summary: `${stat.wins}W-${stat.losses}L-${stat.draws}D (${Math.round(stat.winRate * 100)}% wins) with a ${errPct}% mistake/blunder rate as ${label}.`,
      severity: "info",
      gameCount: stat.games,
      metricLabel: `${errPct}% error rate`,
      supportingGameIds: colorAccumulator[worseColor].gameIdsWithErrors.length
        ? colorAccumulator[worseColor].gameIdsWithErrors
        : filteredGames
            .filter((g) => g.ownerColor === worseColor)
            .map((g) => g.id),
    });
  }

  for (const op of openings.slice(0, 3)) {
    const winPct = Math.round(op.winRate * 100);
    highlights.push({
      id: `opening:${slugifyOpening(op.opening)}`,
      type: "opening-record",
      title: `Opening: ${op.opening}`,
      summary: `${op.wins}W-${op.losses}L-${op.draws}D across ${op.games} games (${winPct}% win rate).`,
      severity: winPct < 45 ? "medium" : "info",
      gameCount: op.games,
      metricLabel: `${winPct}% wins`,
      supportingGameIds: op.gameIds,
    });
  }

  return {
    filteredGamesCount: filteredGames.length,
    analyzedGamesCount: analyzedGames.length,
    highlights,
    phases,
    pieceLosses,
    pieceReliance,
    timeTrouble,
    colorSplit,
    openings,
  };
}

/**
 * Resolves a single pattern card by ID across all possible phase, piece-loss,
 * piece-reliance, time-trouble, color, and opening patterns so drill-down links
 * remain valid even for non-top-ranked items.
 */
export function findPatternCardById(
  insights: InsightsResponse,
  filteredGames: GameSummary[],
  patternId: string
): PatternCard | null {
  const fromHighlights = insights.highlights.find((h) => h.id === patternId);
  if (fromHighlights) return fromHighlights;

  if (patternId.startsWith("phase:")) {
    const phase = patternId.slice("phase:".length) as GamePhase;
    const p = insights.phases.find((item) => item.phase === phase);
    if (!p) return null;
    const errRatePct = (
      ((p.mistakes + p.blunders) / Math.max(1, p.ownerMoves)) *
      100
    ).toFixed(1);
    return {
      id: patternId,
      type: "phase-mistakes",
      title: `${PHASE_LABELS[p.phase]} Mistakes`,
      summary: `${p.mistakes} mistakes and ${p.blunders} blunders across ${p.ownerMoves} moves (${errRatePct}% error rate).`,
      severity: "medium",
      gameCount: p.gameIdsWithErrors.length,
      metricLabel: `${errRatePct}% error rate`,
      supportingGameIds: p.gameIdsWithErrors,
    };
  }

  if (patternId.startsWith("piece-reliance:")) {
    const piece = patternId.slice("piece-reliance:".length) as ReliancePiece;
    const pr = insights.pieceReliance.find((item) => item.piece === piece);
    if (!pr) return null;
    const pct = Math.round(pr.shareOfFilteredGames * 100);
    return {
      id: patternId,
      type: "piece-reliance",
      title: `${pr.label} Reliance`,
      summary: `${pr.label} accounted for >=40% of non-pawn middlegame moves in ${pr.gameCount} games (${pct}%).`,
      severity: pr.highlighted ? "high" : "info",
      gameCount: pr.gameCount,
      metricLabel: `${pct}% of games`,
      supportingGameIds: pr.gameIds,
    };
  }

  if (patternId.startsWith("color:")) {
    const color = patternId.slice("color:".length) as "w" | "b";
    const stat =
      color === "w" ? insights.colorSplit.white : insights.colorSplit.black;
    const matchingIds = filteredGames
      .filter((g) => g.ownerColor === color)
      .map((g) => g.id);
    const label = color === "w" ? "White" : "Black";
    return {
      id: patternId,
      type: "color-split",
      title: `Playing as ${label}`,
      summary: `${stat.wins}W-${stat.losses}L-${stat.draws}D (${Math.round(stat.winRate * 100)}% win rate) as ${label}.`,
      severity: "info",
      gameCount: stat.games,
      metricLabel: `${(stat.errorRate * 100).toFixed(1)}% error rate`,
      supportingGameIds: matchingIds,
    };
  }

  if (patternId.startsWith("opening:")) {
    const slug = patternId.slice("opening:".length);
    const op = insights.openings.find(
      (item) => slugifyOpening(item.opening) === slug
    );
    if (!op) return null;
    return {
      id: patternId,
      type: "opening-record",
      title: `Opening: ${op.opening}`,
      summary: `${op.wins}W-${op.losses}L-${op.draws}D across ${op.games} games.`,
      severity: "info",
      gameCount: op.games,
      metricLabel: `${Math.round(op.winRate * 100)}% wins`,
      supportingGameIds: op.gameIds,
    };
  }

  return null;
}
