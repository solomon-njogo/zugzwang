import type {
  CapturedPieceRole,
  Color,
  DiagnosticTag,
  EngineAnalysis,
  EvalScore,
  MoveClassification,
  PieceRole,
  SrsMoveLabel,
} from "@zugzwang/contracts";
import { DIAGNOSTIC_THRESHOLDS } from "./thresholds";

const CAPTURED_PIECE_VALUES: Record<CapturedPieceRole, number> = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  p: 1,
};

export function evalScoreToWhiteCp(ev: EvalScore): number {
  if (ev.type === "cp") return ev.value;
  return ev.value > 0 ? 10000 - ev.value * 10 : -10000 - ev.value * 10;
}

export function whiteCpToEvalScore(cp: number): EvalScore {
  if (Math.abs(cp) >= 9000) {
    const mateIn = Math.max(1, Math.round((10000 - Math.abs(cp)) / 10));
    return { type: "mate", value: cp > 0 ? mateIn : -mateIn };
  }
  return { type: "cp", value: Math.round(cp) };
}

export function parseUciInfoLine(
  line: string,
  turn: Color
): Omit<EngineAnalysis, "fen"> | null {
  if (!line.startsWith("info ") || !line.includes(" score ")) return null;

  const depthMatch = /\bdepth (\d+)/.exec(line);
  const cpMatch = /\bscore cp (-?\d+)/.exec(line);
  const mateMatch = /\bscore mate (-?\d+)/.exec(line);
  const pvMatch = /\bpv (.+)$/.exec(line);

  if (!depthMatch || (!cpMatch && !mateMatch) || !pvMatch) return null;

  const depth = Number(depthMatch[1]);
  const pv = pvMatch[1].trim().split(/\s+/);
  const bestMoveUci = pv[0] ?? "";
  const sign = turn === "w" ? 1 : -1;

  const evalScore: EvalScore = cpMatch
    ? { type: "cp", value: Number(cpMatch[1]) * sign }
    : { type: "mate", value: Number(mateMatch![1]) * sign };

  return {
    depth,
    eval: evalScore,
    bestMoveUci,
    pv,
  };
}

/**
 * SRS §1.3 label classification:
 * - Mistake: 100-299 cp drop
 * - Blunder: >= 300 cp drop
 * - None: < 100 cp drop
 */
export function classifySrsMoveLabel(dropCp: number): SrsMoveLabel {
  if (dropCp >= DIAGNOSTIC_THRESHOLDS.BLUNDER_MIN_CP) return "blunder";
  if (dropCp >= DIAGNOSTIC_THRESHOLDS.MISTAKE_MIN_CP) return "mistake";
  return "none";
}

export function classifyWorkbenchMove(
  moveNumber: number,
  dropCp: number,
  rawGain: number,
  currCp: number,
  pieceCount: number
): MoveClassification {
  if (moveNumber <= 3 && pieceCount >= 28 && dropCp <= 25) return "book";
  if (
    dropCp === 0 &&
    moveNumber > 3 &&
    Math.abs(currCp) < 400 &&
    rawGain >= 80
  ) {
    return "great";
  }
  if (dropCp <= 15) return "best";
  if (dropCp <= 35) return "excellent";
  if (dropCp <= 70) return "good";
  if (dropCp < DIAGNOSTIC_THRESHOLDS.MISTAKE_MIN_CP) return "inaccuracy";
  if (dropCp <= DIAGNOSTIC_THRESHOLDS.MISTAKE_MAX_CP) return "mistake";
  return "blunder";
}

export function diagnoseMove(
  moveNumber: number,
  dropCp: number,
  clockSeconds?: number | null,
  timeSpentSeconds?: number | null,
  pieceCount?: number
): DiagnosticTag | undefined {
  if (dropCp < DIAGNOSTIC_THRESHOLDS.MISTAKE_MIN_CP) return undefined;
  if (
    clockSeconds !== undefined &&
    clockSeconds !== null &&
    clockSeconds < 20
  ) {
    return "time-scramble";
  }
  if (
    timeSpentSeconds !== undefined &&
    timeSpentSeconds !== null &&
    timeSpentSeconds < 2 &&
    dropCp >= 150
  ) {
    return "impulsive-move";
  }
  if (pieceCount !== undefined && pieceCount <= 10) {
    return "endgame-leak";
  }
  if (moveNumber <= 10 && (pieceCount === undefined || pieceCount >= 24)) {
    return "opening-gap";
  }
  return "tactical-blunder";
}

function countSidePieces(fen: string, color: Color): Record<CapturedPieceRole, number> {
  const boardPart = fen.split(" ")[0] ?? "";
  const counts: Record<CapturedPieceRole, number> = {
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
      const isWhite = ch === ch.toUpperCase();
      if ((color === "w" && isWhite) || (color === "b" && !isWhite)) {
        counts[lower] += 1;
      }
    }
  }
  return counts;
}

export interface LostPieceContext {
  ownerColor: Color;
  centipawnDrop: number;
  movedPiece: PieceRole;
  capturedByOwner?: CapturedPieceRole | null;
  fenBeforeOwnerMove: string;
  nextOpponentMove?: {
    to: string;
    capturedPiece?: CapturedPieceRole | null;
    fenAfter: string;
  } | null;
  ownerMoveTo: string;
}

/**
 * SRS §3.3 Piece-loss rule:
 * Count a lost piece when the owner's move is a mistake or blunder (>=100 cp drop)
 * and the following opponent move captures that piece or drops material on the board.
 * Non-mistake drops are sound sacrifices and are NOT counted.
 */
export function detectLostPiece(ctx: LostPieceContext): CapturedPieceRole | null {
  if (ctx.centipawnDrop < DIAGNOSTIC_THRESHOLDS.MISTAKE_MIN_CP) {
    return null;
  }

  const next = ctx.nextOpponentMove;
  if (!next || !next.capturedPiece) {
    return null;
  }

  const opponentCaptured = next.capturedPiece;
  const ownerCaptured = ctx.capturedByOwner ?? null;

  // Case 1: Owner moved a piece onto a square and opponent immediately captured it
  // for free or captured a higher-value piece than the owner took.
  if (
    next.to === ctx.ownerMoveTo &&
    ctx.movedPiece !== "k" &&
    ctx.movedPiece === opponentCaptured
  ) {
    if (
      !ownerCaptured ||
      CAPTURED_PIECE_VALUES[opponentCaptured] > CAPTURED_PIECE_VALUES[ownerCaptured]
    ) {
      return opponentCaptured;
    }
  }

  // Case 2: Owner moved another piece/pawn (leaving a piece hanging), and opponent
  // immediately captured the undefended piece on the next ply.
  if (!ownerCaptured) {
    return opponentCaptured;
  }

  // Case 3: Check net piece drop across the two-ply sequence if values differ.
  const beforeCounts = countSidePieces(ctx.fenBeforeOwnerMove, ctx.ownerColor);
  const afterCounts = countSidePieces(next.fenAfter, ctx.ownerColor);
  if (
    afterCounts[opponentCaptured] < beforeCounts[opponentCaptured] &&
    CAPTURED_PIECE_VALUES[opponentCaptured] > CAPTURED_PIECE_VALUES[ownerCaptured]
  ) {
    return opponentCaptured;
  }

  return null;
}
