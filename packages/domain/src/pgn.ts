import { parsePgn, startingPosition, parseComment } from "chessops/pgn";
import { parseSan, makeSanAndPlay } from "chessops/san";
import { makeFen, parseFen } from "chessops/fen";
import { Chess } from "chessops/chess";
import { makeSquare, makeUci, parseUci } from "chessops/util";
import { chessgroundDests } from "chessops/compat";
import type {
  CapturedPieceRole,
  Color,
  DiagnosticTag,
  EvalScore,
  GameReviewSummary,
  MaterialBalance,
  MoveClassification,
  MoveNode,
  ParsedGame,
  PieceRole,
} from "@zugzwang/contracts";
import {
  classifyWorkbenchMove,
  diagnoseMove,
  evalScoreToWhiteCp,
} from "./evaluator";
import { classifyPhase } from "./phase";

export const INITIAL_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const CLASSIFICATION_META: Record<
  MoveClassification,
  { label: string; symbol: string; svgText: string; color: string }
> = {
  brilliant: { label: "Brilliant", symbol: "!!", svgText: "!!", color: "#1baca6" },
  great: { label: "Great", symbol: "!", svgText: "!", color: "#5c8bb0" },
  best: { label: "Best", symbol: "★", svgText: "★", color: "#81b64c" },
  excellent: { label: "Excellent", symbol: "👍", svgText: "✓", color: "#81b64c" },
  good: { label: "Good", symbol: "✓", svgText: "✓", color: "#95af8a" },
  book: { label: "Book", symbol: "📖", svgText: "B", color: "#a88865" },
  inaccuracy: { label: "Inaccuracy", symbol: "?!", svgText: "?!", color: "#f7c631" },
  mistake: { label: "Mistake", symbol: "?", svgText: "?", color: "#ffa459" },
  blunder: { label: "Blunder", symbol: "??", svgText: "??", color: "#fa412d" },
};

export const PRESET_GAMES: {
  id: string;
  title: string;
  subtitle: string;
  pgn: string;
}[] = [
  {
    id: "italian-scramble",
    title: "Italian Game: Blitz Time Scramble",
    subtitle: "3+0 Blitz · Time pressure collapse after move 12",
    pgn: `[Event "Rated Blitz game"]
[Site "https://lichess.org/zugzwang-demo"]
[Date "2026.12.07"]
[White "ZugZwang_User"]
[Black "TacticalBot"]
[Result "0-1"]
[WhiteElo "1540"]
[BlackElo "1565"]
[TimeControl "180+0"]
[Opening "Italian Game: Two Knights Defense"]

1. e4 { [%eval 0.25] [%clk 0:03:00] } 1... e5 { [%eval 0.22] [%clk 0:03:00] }
2. Nf3 { [%eval 0.28] [%clk 0:02:58] } 2... Nc6 { [%eval 0.24] [%clk 0:02:58] }
3. Bc4 { [%eval 0.21] [%clk 0:02:55] } 3... Nf6 { [%eval 0.18] [%clk 0:02:54] }
4. Ng5 { [%eval 0.15] [%clk 0:02:50] } 4... d5 { [%eval 0.12] [%clk 0:02:50] }
5. exd5 { [%eval 0.24] [%clk 0:02:47] } 5... Na5 { [%eval 0.20] [%clk 0:02:46] }
6. Bb5+ { [%eval 0.22] [%clk 0:02:41] } 6... c6 { [%eval 0.25] [%clk 0:02:43] }
7. dxc6 { [%eval 0.20] [%clk 0:02:38] } 7... bxc6 { [%eval 0.18] [%clk 0:02:41] }
8. Qf3 { [%eval -0.45] [%clk 0:02:36] } 8... cxb5 { [%eval -0.38] [%clk 0:02:30] }
9. Qxa8 { [%eval -0.35] [%clk 0:02:34] } 9... Qc7 { [%eval -0.25] [%clk 0:02:25] }
10. Qf3 { [%eval -0.30] [%clk 0:02:10] } 10... Bb7 { [%eval -0.32] [%clk 0:02:18] }
11. Qg3 { [%eval -0.95] [%clk 0:01:22] } 11... h6 { [%eval -0.90] [%clk 0:02:12] }
12. Nf3 { [%eval -1.10] [%clk 0:00:54] } 12... Bd6 { [%eval -1.05] [%clk 0:02:05] }
13. Qxg7 { [%eval -3.85] [%clk 0:00:18] } 13... Rg8 { [%eval -3.80] [%clk 0:01:58] }
14. Qxh6 { [%eval -5.40] [%clk 0:00:16] } 14... Bxf3 { [%eval -5.35] [%clk 0:01:52] }
15. gxf3 { [%eval -5.60] [%clk 0:00:14] } 15... Rg6 { [%eval -5.50] [%clk 0:01:47] }
16. Qh4 { [%eval -7.20] [%clk 0:00:11] } 16... Qxc2 { [%eval -7.10] [%clk 0:01:40] }
17. Nc3 { [%eval -9.50] [%clk 0:00:09] } 17... Qd3 { [%eval -9.40] [%clk 0:01:35] } 0-1`,
  },
  {
    id: "qg-opening-collapse",
    title: "QGD: Elephant Trap Opening Gap",
    subtitle: "10+0 Rapid · Early opening prep gap on move 6",
    pgn: `[Event "Rapid Opening Prep Review"]
[Site "https://lichess.org/zugzwang-qgd"]
[Date "2026.12.06"]
[White "OpeningLearner"]
[Black "ClubMaster"]
[Result "0-1"]
[WhiteElo "1380"]
[BlackElo "1460"]
[TimeControl "600+0"]
[Opening "Queen's Gambit Declined: Elephant Trap"]

1. d4 { [%eval 0.20] [%clk 0:10:00] } 1... d5 { [%eval 0.22] [%clk 0:10:00] }
2. c4 { [%eval 0.25] [%clk 0:09:56] } 2... e6 { [%eval 0.24] [%clk 0:09:57] }
3. Nc3 { [%eval 0.22] [%clk 0:09:51] } 3... Nf6 { [%eval 0.21] [%clk 0:09:53] }
4. Bg5 { [%eval 0.24] [%clk 0:09:44] } 4... Nbd7 { [%eval 0.26] [%clk 0:09:47] }
5. cxd5 { [%eval 0.22] [%clk 0:09:38] } 5... exd5 { [%eval 0.25] [%clk 0:09:43] }
6. Nxd5 { [%eval -3.20] [%clk 0:09:30] } 6... Nxd5 { [%eval -3.15] [%clk 0:09:37] }
7. Bxd8 { [%eval -3.25] [%clk 0:09:24] } 7... Bb4+ { [%eval -3.20] [%clk 0:09:34] }
8. Qd2 { [%eval -3.30] [%clk 0:09:10] } 8... Bxd2+ { [%eval -3.25] [%clk 0:09:30] }
9. Kxd2 { [%eval -3.25] [%clk 0:09:07] } 9... Kxd8 { [%eval -3.22] [%clk 0:09:27] }
10. e4 { [%eval -3.40] [%clk 0:08:51] } 10... N5f6 { [%eval -3.35] [%clk 0:09:18] }
11. Bd3 { [%eval -3.55] [%clk 0:08:36] } 11... Nb6 { [%eval -3.50] [%clk 0:09:05] }
12. Ne2 { [%eval -3.65] [%clk 0:08:20] } 12... Be6 { [%eval -3.60] [%clk 0:08:52] }
13. b3 { [%eval -3.90] [%clk 0:08:05] } 13... Ke7 { [%eval -3.85] [%clk 0:08:40] } 0-1`,
  },
  {
    id: "rook-endgame-leak",
    title: "Rook Endgame: Impulsive Collapse",
    subtitle: "5+0 Blitz · Endgame conversion leak & mating net",
    pgn: `[Event "Rook Endgame Conversion Audit"]
[Site "https://lichess.org/zugzwang-endgame"]
[Date "2026.12.05"]
[White "EndgameTester"]
[Black "RookSpecialist"]
[Result "0-1"]
[WhiteElo "1620"]
[BlackElo "1645"]
[TimeControl "300+0"]
[SetUp "1"]
[FEN "8/5pp1/5k1p/3r4/4RPP1/7P/8/6K1 w - - 0 38"]

38. Kf2 { [%eval -0.15] [%clk 0:01:45] } 38... Rd2+ { [%eval -0.10] [%clk 0:01:55] }
39. Kg3 { [%eval -1.85] [%clk 0:01:44] } 39... Rd3+ { [%eval -1.80] [%clk 0:01:48] }
40. Kh4 { [%eval -6.40] [%clk 0:01:36] } 40... g5+ { [%eval -6.30] [%clk 0:01:42] }
41. fxg5+ { [%eval #-2] [%clk 0:01:32] } 41... hxg5+ { [%eval #-1] [%clk 0:01:39] }
42. Kh5 { [%eval #-1] [%clk 0:01:30] } 42... Rxh3# { [%eval #-1] [%clk 0:01:37] } 0-1`,
  },
];

export const SAMPLE_PGN = PRESET_GAMES[0].pgn;

function roleToPieceRole(role: string | undefined): PieceRole {
  switch (role) {
    case "pawn":
      return "p";
    case "knight":
      return "n";
    case "bishop":
      return "b";
    case "rook":
      return "r";
    case "queen":
      return "q";
    case "king":
      return "k";
    default:
      return "p";
  }
}

function toCapturedRole(role: string | undefined): CapturedPieceRole | undefined {
  switch (role) {
    case "queen":
      return "q";
    case "rook":
      return "r";
    case "bishop":
      return "b";
    case "knight":
      return "n";
    case "pawn":
      return "p";
    default:
      return undefined;
  }
}

export function parseGamePgn(pgnText: string): ParsedGame {
  const games = parsePgn(pgnText);
  if (games.length === 0) {
    return {
      headers: {},
      initialFen: INITIAL_FEN,
      moves: [],
    };
  }

  const game = games[0];
  const headers: Record<string, string> = {};
  for (const [k, v] of game.headers.entries()) {
    headers[k] = v;
  }

  const posResult = startingPosition(game.headers);
  const pos = posResult.isOk ? posResult.value : Chess.default();
  const initialFen = makeFen(pos.toSetup());

  const moves: MoveNode[] = [];
  const lastClock: Record<Color, number | undefined> = {
    w: undefined,
    b: undefined,
  };
  let prevEval: EvalScore = { type: "cp", value: 20 };
  let ply = 0;

  for (const node of game.moves.mainline()) {
    const move = parseSan(pos, node.san);
    if (!move) break;

    const fenBefore = makeFen(pos.toSetup());
    const turn: Color = pos.turn === "white" ? "w" : "b";
    const moveNumber = pos.fullmoves;
    const uci = makeUci(move);
    const from = "from" in move ? makeSquare(move.from) : uci.slice(0, 2);
    const to = "to" in move ? makeSquare(move.to) : uci.slice(2, 4);

    const movedPiece =
      "from" in move ? roleToPieceRole(pos.board.get(move.from)?.role) : "p";

    let capturedPiece: CapturedPieceRole | undefined;
    if ("to" in move) {
      const targetPiece = pos.board.get(move.to);
      if (targetPiece) {
        capturedPiece = toCapturedRole(targetPiece.role);
      } else if (
        movedPiece === "p" &&
        from[0] !== to[0]
      ) {
        // En passant capture
        capturedPiece = "p";
      }
    }

    const san = makeSanAndPlay(pos, move);
    const fen = makeFen(pos.toSetup());
    const pieceCount = pos.board.occupied.size();
    ply += 1;

    const phase = classifyPhase(fenBefore, ply);

    let clockSeconds: number | undefined;
    let evalScore: EvalScore | undefined;
    const textParts: string[] = [];

    for (const rawComment of node.comments ?? []) {
      const parsed = parseComment(rawComment);
      if (parsed.clock !== undefined) {
        clockSeconds = parsed.clock;
      }
      if (parsed.evaluation) {
        evalScore =
          "pawns" in parsed.evaluation
            ? { type: "cp", value: Math.round(parsed.evaluation.pawns * 100) }
            : { type: "mate", value: parsed.evaluation.mate };
      }
      if (parsed.text.trim()) {
        textParts.push(parsed.text.trim());
      }
    }

    let timeSpentSeconds: number | undefined;
    if (clockSeconds !== undefined) {
      const prev = lastClock[turn];
      if (prev !== undefined) {
        timeSpentSeconds = Math.max(0, prev - clockSeconds);
      }
      lastClock[turn] = clockSeconds;
    }

    let evalDropCp: number | undefined;
    let classification: MoveClassification | undefined;
    let diagnostic: DiagnosticTag | undefined;

    if (evalScore) {
      const prevCp = evalScoreToWhiteCp(prevEval);
      const currCp = evalScoreToWhiteCp(evalScore);
      const rawDrop = turn === "w" ? prevCp - currCp : currCp - prevCp;
      const rawGain = -rawDrop;
      evalDropCp = Math.max(0, rawDrop);
      classification = classifyWorkbenchMove(
        moveNumber,
        evalDropCp,
        rawGain,
        currCp,
        pieceCount
      );
      diagnostic = diagnoseMove(
        moveNumber,
        evalDropCp,
        clockSeconds,
        timeSpentSeconds,
        pieceCount
      );
      prevEval = evalScore;
    }

    moves.push({
      id: `ply-${ply}`,
      ply,
      moveNumber,
      turn,
      san,
      uci,
      from,
      to,
      fenBefore,
      fen,
      movedPiece,
      capturedPiece,
      phase,
      clockSeconds,
      timeSpentSeconds,
      eval: evalScore,
      evalDropCp,
      comment: textParts.length > 0 ? textParts.join(" ") : undefined,
      classification,
      diagnostic,
    });
  }

  return {
    headers,
    initialFen,
    moves,
  };
}

function emptyClassificationRecord(): Record<MoveClassification, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
}

function winPercent(cp: number): number {
  const clamped = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

export function computeGameReviewSummary(moves: MoveNode[]): GameReviewSummary {
  const counts: Record<Color, Record<MoveClassification, number>> = {
    w: emptyClassificationRecord(),
    b: emptyClassificationRecord(),
  };

  const diagnostics: Record<DiagnosticTag, number> = {
    "time-scramble": 0,
    "impulsive-move": 0,
    "opening-gap": 0,
    "tactical-blunder": 0,
    "endgame-leak": 0,
  };

  const accScores: Record<Color, number[]> = { w: [], b: [] };
  let prevWhiteWin = winPercent(20);

  for (const m of moves) {
    if (m.classification) {
      counts[m.turn][m.classification] += 1;
    }
    if (m.diagnostic) {
      diagnostics[m.diagnostic] += 1;
    }
    if (m.eval) {
      const currWhiteWin = winPercent(evalScoreToWhiteCp(m.eval));
      const moverPrevWin = m.turn === "w" ? prevWhiteWin : 100 - prevWhiteWin;
      const moverCurrWin = m.turn === "w" ? currWhiteWin : 100 - currWhiteWin;
      const loss = Math.max(0, moverPrevWin - moverCurrWin);
      const acc = Math.max(
        0,
        Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)
      );
      accScores[m.turn].push(acc);
      prevWhiteWin = currWhiteWin;
    }
  }

  const avg = (arr: number[]) =>
    arr.length === 0
      ? 100
      : Math.round((arr.reduce((sum, v) => sum + v, 0) / arr.length) * 10) /
        10;

  return {
    whiteAccuracy: avg(accScores.w),
    blackAccuracy: avg(accScores.b),
    counts,
    diagnostics,
  };
}

const STARTING_COUNTS: Record<CapturedPieceRole, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const PIECE_VALUES: Record<CapturedPieceRole, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

const ROLE_ORDER: CapturedPieceRole[] = ["q", "r", "b", "n", "p"];

export function computeMaterialFromFen(fen: string): MaterialBalance {
  const boardPart = fen.split(" ")[0] ?? "";
  const whiteCount: Record<CapturedPieceRole, number> = {
    q: 0,
    r: 0,
    b: 0,
    n: 0,
    p: 0,
  };
  const blackCount: Record<CapturedPieceRole, number> = {
    q: 0,
    r: 0,
    b: 0,
    n: 0,
    p: 0,
  };

  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (
      lower === "q" ||
      lower === "r" ||
      lower === "b" ||
      lower === "n" ||
      lower === "p"
    ) {
      if (ch === ch.toUpperCase()) {
        whiteCount[lower] += 1;
      } else {
        blackCount[lower] += 1;
      }
    }
  }

  const capturedByWhite: CapturedPieceRole[] = [];
  const capturedByBlack: CapturedPieceRole[] = [];
  let whiteSum = 0;
  let blackSum = 0;

  for (const role of ROLE_ORDER) {
    whiteSum += whiteCount[role] * PIECE_VALUES[role];
    blackSum += blackCount[role] * PIECE_VALUES[role];

    const missingBlack = Math.max(0, STARTING_COUNTS[role] - blackCount[role]);
    for (let i = 0; i < missingBlack; i++) {
      capturedByWhite.push(role);
    }

    const missingWhite = Math.max(0, STARTING_COUNTS[role] - whiteCount[role]);
    for (let i = 0; i < missingWhite; i++) {
      capturedByBlack.push(role);
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteSum - blackSum,
  };
}

export function getLegalDestsFromFen(fen: string): {
  turnColor: "white" | "black";
  dests: Map<string, string[]>;
  inCheck: boolean;
} {
  const setup = parseFen(fen);
  if (setup.isErr) {
    const fallback = Chess.default();
    return {
      turnColor: "white",
      dests: chessgroundDests(fallback) as Map<string, string[]>,
      inCheck: false,
    };
  }
  const posResult = Chess.fromSetup(setup.value);
  if (posResult.isErr) {
    const fallback = Chess.default();
    return {
      turnColor: "white",
      dests: chessgroundDests(fallback) as Map<string, string[]>,
      inCheck: false,
    };
  }
  const pos = posResult.value;
  return {
    turnColor: pos.turn,
    dests: chessgroundDests(pos) as Map<string, string[]>,
    inCheck: pos.isCheck(),
  };
}

export function playMoveOnFen(
  fen: string,
  from: string,
  to: string,
  promotion: "q" | "r" | "b" | "n" = "q"
): { san: string; uci: string; fen: string; turn: Color } | null {
  const setup = parseFen(fen);
  if (setup.isErr) return null;
  const posResult = Chess.fromSetup(setup.value);
  if (posResult.isErr) return null;
  const pos = posResult.value;

  const uciCandidate = `${from}${to}`;
  let move = parseUci(uciCandidate);
  if (!move || !pos.isLegal(move)) {
    move = parseUci(`${uciCandidate}${promotion}`);
  }
  if (!move || !pos.isLegal(move)) return null;

  const turn: Color = pos.turn === "white" ? "w" : "b";
  const uci = makeUci(move);
  const san = makeSanAndPlay(pos, move);
  const nextFen = makeFen(pos.toSetup());

  return { san, uci, fen: nextFen, turn };
}

export function formatEval(ev?: EvalScore): string {
  if (!ev) return "0.0";
  if (ev.type === "mate") {
    return `${ev.value > 0 ? "" : "-"}M${Math.abs(ev.value)}`;
  }
  const pawns = ev.value / 100;
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

export function formatClock(seconds?: number): string {
  if (seconds === undefined || seconds === null) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Parses starting base clock seconds from Chess.com / PGN TimeControl headers.
 * Returns null for daily correspondence controls like "1/259200" or missing headers.
 */
export function parseStartingClockSeconds(timeControl?: string | null): number | null {
  if (!timeControl) return null;
  const trimmed = timeControl.trim();
  if (!trimmed || trimmed.includes("/")) return null;
  const baseStr = trimmed.split("+")[0];
  const parsed = Number(baseStr);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

export function extractOpeningName(
  headers: Record<string, string>,
  ecoUrl?: string
): string {
  if (headers.Opening && headers.Opening.trim()) {
    return headers.Opening.trim();
  }
  const url = headers.ECOUrl || ecoUrl;
  if (url) {
    const segment = url.split("/openings/")[1] ?? url.split("/").pop();
    if (segment) {
      const cleaned = decodeURIComponent(segment)
        .replace(/-\d+\..*$/, "")
        .replace(/-/g, " ")
        .trim();
      if (cleaned) return cleaned;
    }
  }
  if (headers.ECO && headers.ECO.trim()) {
    return `ECO ${headers.ECO.trim()}`;
  }
  return "Unknown Opening";
}
