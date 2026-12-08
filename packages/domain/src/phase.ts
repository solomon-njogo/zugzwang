import type { GamePhase } from "@zugzwang/contracts";
import { DIAGNOSTIC_THRESHOLDS, NON_PAWN_PIECE_VALUES } from "./thresholds";

export interface MaterialSummary {
  whiteQueens: number;
  blackQueens: number;
  whiteNonPawn: number;
  blackNonPawn: number;
}

export function summarizeNonPawnMaterialFromFen(fen: string): MaterialSummary {
  const boardPart = fen.split(" ")[0] ?? "";
  let whiteQueens = 0;
  let blackQueens = 0;
  let whiteNonPawn = 0;
  let blackNonPawn = 0;

  for (const ch of boardPart) {
    const lower = ch.toLowerCase();
    if (lower === "q" || lower === "r" || lower === "b" || lower === "n") {
      const val = NON_PAWN_PIECE_VALUES[lower];
      if (ch === ch.toUpperCase()) {
        whiteNonPawn += val;
        if (lower === "q") whiteQueens += 1;
      } else {
        blackNonPawn += val;
        if (lower === "q") blackQueens += 1;
      }
    }
  }

  return { whiteQueens, blackQueens, whiteNonPawn, blackNonPawn };
}

/**
 * Classifies game phase per SRS §3.3:
 * - Endgame: both sides have no queen, OR both sides have non-pawn material <= 10.
 *   (A position matching both opening and endgame is classified as endgame.)
 * - Opening: plies 1..20 (moves 1..10).
 * - Middlegame: every other position.
 */
export function classifyPhase(fen: string, ply: number): GamePhase {
  const mat = summarizeNonPawnMaterialFromFen(fen);

  const noQueens = mat.whiteQueens === 0 && mat.blackQueens === 0;
  const lowMaterial =
    mat.whiteNonPawn <= DIAGNOSTIC_THRESHOLDS.ENDGAME_MAX_NON_PAWN_MATERIAL &&
    mat.blackNonPawn <= DIAGNOSTIC_THRESHOLDS.ENDGAME_MAX_NON_PAWN_MATERIAL;

  if (noQueens || lowMaterial) {
    return "endgame";
  }

  if (ply <= DIAGNOSTIC_THRESHOLDS.OPENING_MAX_PLY) {
    return "opening";
  }

  return "middlegame";
}
