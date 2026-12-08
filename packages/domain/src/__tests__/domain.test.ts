import assert from "node:assert/strict";
import test from "node:test";
import type { GameSummary, StoredMoveEvaluation } from "@zugzwang/contracts";
import {
  classifyPhase,
  classifySrsMoveLabel,
  computeArchiveInsights,
  detectLostPiece,
  filterGames,
  parseGamePgn,
} from "../index";

function makeSummary(overrides: Partial<GameSummary> = {}): GameSummary {
  return {
    id: overrides.id ?? "g-1",
    chesscomUrl: "https://www.chess.com/game/live/1",
    endTime: 1700000000,
    timeClass: "blitz",
    timeControl: "180+0",
    rated: true,
    eco: "C50",
    openingName: "Italian Game",
    ownerUsername: "solo254mon",
    ownerColor: "w",
    ownerRating: 1500,
    opponentUsername: "opponent",
    opponentRating: 1500,
    outcome: "loss",
    termination: "checkmated",
    analyzedAt: "2026-09-25T10:00:00.000Z",
    mistakeCount: 0,
    blunderCount: 0,
    ...overrides,
  };
}

function makeEval(
  overrides: Partial<StoredMoveEvaluation> = {}
): StoredMoveEvaluation {
  return {
    ply: 1,
    moveNumber: 1,
    turn: "w",
    san: "Nf3",
    uci: "g1f3",
    fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    fenAfter: "rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 1",
    phase: "opening",
    clockSeconds: 175,
    timeSpentSeconds: 5,
    evalBeforeCp: 20,
    evalAfterCp: 20,
    evalScore: { type: "cp", value: 20 },
    bestMoveUci: "g1f3",
    centipawnDrop: 0,
    srsLabel: "none",
    classification: "best",
    diagnostic: null,
    lostPiece: null,
    movedPiece: "n",
    ...overrides,
  };
}

test("SRS §3.3 phase rules handle opening, middlegame, and early queenless endgame override", () => {
  const fullBoard = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
  assert.equal(classifyPhase(fullBoard, 1), "opening");
  assert.equal(classifyPhase(fullBoard, 20), "opening");
  assert.equal(classifyPhase(fullBoard, 21), "middlegame");

  // Early queen trade at ply 10 matches both opening and endgame -> must be endgame
  const queenlessOpening = "rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR w KQkq - 0 6";
  assert.equal(classifyPhase(queenlessOpening, 10), "endgame");

  // Both sides <= 10 non-pawn material even with queen present (Q+P vs R+R)
  const lowMaterial = "4k3/4rr2/8/8/8/8/4Q3/4K3 w - - 0 18";
  assert.equal(classifyPhase(lowMaterial, 18), "endgame");

  // One side has 12 points (Q+B) -> middlegame after ply 20
  const middlegameHighMat = "4k3/4rr2/8/8/8/8/2B1Q3/4K3 w - - 0 24";
  assert.equal(classifyPhase(middlegameHighMat, 24), "middlegame");
});

test("SRS §1.3 centipawn cuts classify none, mistake, and blunder accurately", () => {
  assert.equal(classifySrsMoveLabel(0), "none");
  assert.equal(classifySrsMoveLabel(99), "none");
  assert.equal(classifySrsMoveLabel(100), "mistake");
  assert.equal(classifySrsMoveLabel(299), "mistake");
  assert.equal(classifySrsMoveLabel(300), "blunder");
});

test("SRS §3.3 piece-loss rule counts hung bishop as mistake/blunder and excludes sound sacrifice", () => {
  // Mistake hangs a bishop to opponent capture on next ply
  const hungBishop = detectLostPiece({
    ownerColor: "w",
    centipawnDrop: 240,
    movedPiece: "p",
    capturedByOwner: null,
    fenBeforeOwnerMove: "rnbqkbnr/pppp1ppp/8/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 3",
    ownerMoveTo: "a3",
    nextOpponentMove: {
      to: "c4",
      capturedPiece: "b",
      fenAfter: "r1bqkbnr/pppp1ppp/2n5/4p3/2n1P3/P4N2/1PPP1PPP/RNBQK2R w KQkq - 0 4",
    },
  });
  assert.equal(hungBishop, "b");

  // Sound bishop sacrifice (dropCp = 25 < 100) must NOT be counted
  const soundSac = detectLostPiece({
    ownerColor: "w",
    centipawnDrop: 25,
    movedPiece: "b",
    capturedByOwner: "p",
    fenBeforeOwnerMove: "rnbqk2r/pppp1ppp/5n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
    ownerMoveTo: "f7",
    nextOpponentMove: {
      to: "f7",
      capturedPiece: "b",
      fenAfter: "rnbq3r/pppp1kpp/5n2/2b1p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQ - 0 5",
    },
  });
  assert.equal(soundSac, null);
});

test("SRS FR-005..FR-012 archive insights detect queen reliance, time trouble, opening cutoff, and supporting games", () => {
  const games: GameSummary[] = [
    makeSummary({
      id: "g-queen-1",
      openingName: "Italian Game",
      ownerColor: "w",
      outcome: "loss",
      termination: "timeout",
      timeControl: "180+0",
    }),
    makeSummary({
      id: "g-queen-2",
      openingName: "Italian Game",
      ownerColor: "b",
      outcome: "win",
      termination: "checkmated",
      timeControl: "180+0",
    }),
    makeSummary({
      id: "g-scramble",
      openingName: "Italian Game",
      ownerColor: "w",
      outcome: "loss",
      termination: "resigned",
      timeControl: "600+0",
    }),
    makeSummary({
      id: "g-daily-noclock",
      timeClass: "daily",
      timeControl: "1/259200",
      openingName: "Italian Game",
      ownerColor: "w",
      outcome: "win",
      termination: "checkmated",
    }),
    makeSummary({
      id: "g-italian-5",
      openingName: "Italian Game",
      ownerColor: "b",
      outcome: "draw",
      termination: "agreed",
    }),
    makeSummary({
      id: "g-rare-opening",
      openingName: "Rare Gambits",
      ownerColor: "w",
      outcome: "loss",
      termination: "resigned",
    }),
  ];

  const evalMap = new Map<string, StoredMoveEvaluation[]>();

  // g-queen-1: 3 middlegame queen moves + 1 rook move (75% queen >= 40%), plus 1 hung bishop
  evalMap.set("g-queen-1", [
    makeEval({ ply: 23, turn: "w", phase: "middlegame", movedPiece: "q", san: "Qd3" }),
    makeEval({ ply: 25, turn: "w", phase: "middlegame", movedPiece: "q", san: "Qe4" }),
    makeEval({ ply: 27, turn: "w", phase: "middlegame", movedPiece: "q", san: "Qh4" }),
    makeEval({
      ply: 29,
      turn: "w",
      phase: "middlegame",
      movedPiece: "r",
      san: "Re1",
      centipawnDrop: 340,
      srsLabel: "blunder",
      classification: "blunder",
      lostPiece: "b",
    }),
    // Castling & pawn moves must be ignored for reliance denominator
    makeEval({ ply: 21, turn: "w", phase: "middlegame", movedPiece: "k", san: "O-O" }),
    makeEval({ ply: 31, turn: "w", phase: "middlegame", movedPiece: "p", san: "h3" }),
  ]);

  // g-queen-2: Black plays 2 middlegame queen moves out of 2 non-pawn moves (100% queen)
  evalMap.set("g-queen-2", [
    makeEval({ ply: 22, turn: "b", phase: "middlegame", movedPiece: "q", san: "Qd6" }),
    makeEval({ ply: 24, turn: "b", phase: "middlegame", movedPiece: "q", san: "Qg6" }),
  ]);

  // g-scramble: owner drops below 10% (<60s of 600s) while opponent has >= 30% (>=180s)
  evalMap.set("g-scramble", [
    makeEval({ ply: 30, turn: "b", phase: "middlegame", movedPiece: "n", clockSeconds: 240 }),
    makeEval({ ply: 31, turn: "w", phase: "middlegame", movedPiece: "n", clockSeconds: 45 }),
  ]);

  // g-daily-noclock: missing clock data must NOT trigger time trouble
  evalMap.set("g-daily-noclock", [
    makeEval({ ply: 11, turn: "w", phase: "opening", movedPiece: "b", clockSeconds: null }),
  ]);

  evalMap.set("g-italian-5", [
    makeEval({ ply: 22, turn: "b", phase: "middlegame", movedPiece: "r", san: "Rd8" }),
  ]);

  evalMap.set("g-rare-opening", [
    makeEval({
      ply: 9,
      turn: "w",
      phase: "opening",
      movedPiece: "n",
      centipawnDrop: 150,
      srsLabel: "mistake",
      classification: "mistake",
    }),
  ]);

  const insights = computeArchiveInsights(games, evalMap);

  // Piece loss: bishop hung in g-queen-1 only
  const bishopLoss = insights.pieceLosses.find((p) => p.piece === "b");
  assert.ok(bishopLoss);
  assert.deepEqual(bishopLoss.gameIds, ["g-queen-1"]);

  // Piece reliance: queen in 2 of 6 games (33.3% >= 30% threshold)
  const queenReliance = insights.pieceReliance.find((p) => p.piece === "q");
  assert.ok(queenReliance);
  assert.equal(queenReliance.highlighted, true);
  assert.deepEqual(queenReliance.gameIds, ["g-queen-1", "g-queen-2"]);

  // Time trouble: g-queen-1 (timeout) + g-scramble (clock <10% vs >=30%), NOT daily
  assert.equal(insights.timeTrouble.timeoutLosses, 1);
  assert.equal(insights.timeTrouble.clockScrambleGames, 1);
  assert.deepEqual(insights.timeTrouble.gameIds.sort(), ["g-queen-1", "g-scramble"]);

  // Openings: Italian Game (5 games) included; Rare Gambits (1 game) omitted
  assert.equal(insights.openings.length, 1);
  assert.equal(insights.openings[0].opening, "Italian Game");
  assert.equal(insights.openings[0].wins, 2);
  assert.equal(insights.openings[0].losses, 2);
  assert.equal(insights.openings[0].draws, 1);

  // Filter intersection (blitz + loss -> most recent first)
  const blitzLosses = filterGames(games, { timeClass: "blitz", outcome: "loss" });
  assert.equal(blitzLosses.length, 3);
  assert.ok(blitzLosses.every((g) => g.timeClass === "blitz" && g.outcome === "loss"));
});

test("parseGamePgn extracts moves, clocks, and phases accurately", () => {
  const parsed = parseGamePgn(
    `[Event "Test"]\n[White "A"]\n[Black "B"]\n\n1. e4 { [%eval 0.2] [%clk 0:03:00] } 1... e5 { [%eval 0.2] [%clk 0:03:00] } 2. Nf3 { [%eval 0.25] [%clk 0:02:55] } *`
  );
  assert.equal(parsed.moves.length, 3);
  assert.equal(parsed.moves[2].san, "Nf3");
  assert.equal(parsed.moves[2].movedPiece, "n");
  assert.equal(parsed.moves[2].phase, "opening");
  assert.equal(parsed.moves[2].timeSpentSeconds, 5);
});
