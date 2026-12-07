export type Color = "w" | "b";

export type EvalScore =
  | { type: "cp"; value: number }
  | { type: "mate"; value: number };

export type DiagnosticTag =
  | "time-scramble"
  | "impulsive-move"
  | "opening-gap"
  | "tactical-blunder"
  | "endgame-leak";

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder";

export type BoardTheme = "green" | "wood" | "ice";

export type CapturedPieceRole = "q" | "r" | "b" | "n" | "p";

export interface MaterialBalance {
  capturedByWhite: CapturedPieceRole[];
  capturedByBlack: CapturedPieceRole[];
  whiteAdvantage: number;
}

export interface GameReviewSummary {
  whiteAccuracy: number;
  blackAccuracy: number;
  counts: Record<Color, Record<MoveClassification, number>>;
  diagnostics: Record<DiagnosticTag, number>;
}

export interface MoveNode {
  id: string;
  ply: number;
  moveNumber: number;
  turn: Color;
  san: string;
  uci: string;
  from: string;
  to: string;
  fen: string;
  clockSeconds?: number;
  timeSpentSeconds?: number;
  eval?: EvalScore;
  evalDropCp?: number;
  bestMoveUci?: string;
  comment?: string;
  classification?: MoveClassification;
  diagnostic?: DiagnosticTag;
}

export interface ParsedGame {
  headers: Record<string, string>;
  initialFen: string;
  moves: MoveNode[];
}

export interface EngineAnalysis {
  fen: string;
  depth: number;
  eval: EvalScore;
  bestMoveUci: string;
  pv: string[];
}
