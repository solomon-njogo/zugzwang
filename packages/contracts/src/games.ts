import { z } from "zod";
import {
  CapturedPieceRoleSchema,
  ColorSchema,
  DiagnosticTagSchema,
  EvalScoreSchema,
  GameOutcomeSchema,
  GamePhaseSchema,
  MoveClassificationSchema,
  PieceRoleSchema,
  SrsMoveLabelSchema,
  TimeClassSchema,
} from "./common";

export const GameFilterQuerySchema = z.object({
  timeClass: TimeClassSchema.optional(),
  color: ColorSchema.optional(),
  outcome: GameOutcomeSchema.optional(),
  opening: z.string().trim().min(1).optional(),
  minRating: z.number().int().min(0).max(4000).optional(),
  maxRating: z.number().int().min(0).max(4000).optional(),
  limit: z.number().int().min(1).max(500).optional(),
  offset: z.number().int().min(0).optional(),
});
export type GameFilterQuery = z.infer<typeof GameFilterQuerySchema>;

export const GameSummarySchema = z.object({
  id: z.string(),
  chesscomUrl: z.string(),
  endTime: z.number().int(),
  timeClass: TimeClassSchema,
  timeControl: z.string(),
  rated: z.boolean(),
  eco: z.string().nullable(),
  openingName: z.string(),
  ownerUsername: z.string(),
  ownerColor: ColorSchema,
  ownerRating: z.number().int(),
  opponentUsername: z.string(),
  opponentRating: z.number().int(),
  outcome: GameOutcomeSchema,
  termination: z.string(),
  analyzedAt: z.string().nullable(),
  mistakeCount: z.number().int().min(0),
  blunderCount: z.number().int().min(0),
});
export type GameSummary = z.infer<typeof GameSummarySchema>;

export const StoredMoveEvaluationSchema = z.object({
  ply: z.number().int().min(1),
  moveNumber: z.number().int().min(1),
  turn: ColorSchema,
  san: z.string(),
  uci: z.string(),
  fenBefore: z.string(),
  fenAfter: z.string(),
  phase: GamePhaseSchema,
  clockSeconds: z.number().nullable(),
  timeSpentSeconds: z.number().nullable(),
  evalBeforeCp: z.number(),
  evalAfterCp: z.number(),
  evalScore: EvalScoreSchema,
  bestMoveUci: z.string().nullable(),
  centipawnDrop: z.number().min(0),
  srsLabel: SrsMoveLabelSchema,
  classification: MoveClassificationSchema,
  diagnostic: DiagnosticTagSchema.nullable(),
  lostPiece: CapturedPieceRoleSchema.nullable(),
  movedPiece: PieceRoleSchema,
});
export type StoredMoveEvaluation = z.infer<typeof StoredMoveEvaluationSchema>;

export const GameDetailSchema = GameSummarySchema.extend({
  pgn: z.string(),
  initialFen: z.string(),
  evaluations: z.array(StoredMoveEvaluationSchema),
});
export type GameDetail = z.infer<typeof GameDetailSchema>;

export const GamesListResponseSchema = z.object({
  total: z.number().int().min(0),
  analyzedTotal: z.number().int().min(0),
  availableOpenings: z.array(z.string()),
  items: z.array(GameSummarySchema),
});
export type GamesListResponse = z.infer<typeof GamesListResponseSchema>;

export const SeedDemoResponseSchema = z.object({
  seededGames: z.number().int().min(0),
  analyzedGames: z.number().int().min(0),
  username: z.string(),
});
export type SeedDemoResponse = z.infer<typeof SeedDemoResponseSchema>;

export interface MaterialBalance {
  capturedByWhite: z.infer<typeof CapturedPieceRoleSchema>[];
  capturedByBlack: z.infer<typeof CapturedPieceRoleSchema>[];
  whiteAdvantage: number;
}

export interface GameReviewSummary {
  whiteAccuracy: number;
  blackAccuracy: number;
  counts: Record<z.infer<typeof ColorSchema>, Record<z.infer<typeof MoveClassificationSchema>, number>>;
  diagnostics: Record<z.infer<typeof DiagnosticTagSchema>, number>;
}

export interface MoveNode {
  id: string;
  ply: number;
  moveNumber: number;
  turn: z.infer<typeof ColorSchema>;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fen: string;
  movedPiece?: z.infer<typeof PieceRoleSchema>;
  capturedPiece?: z.infer<typeof CapturedPieceRoleSchema>;
  phase?: z.infer<typeof GamePhaseSchema>;
  clockSeconds?: number;
  timeSpentSeconds?: number;
  eval?: z.infer<typeof EvalScoreSchema>;
  evalDropCp?: number;
  bestMoveUci?: string;
  comment?: string;
  classification?: z.infer<typeof MoveClassificationSchema>;
  diagnostic?: z.infer<typeof DiagnosticTagSchema>;
}

export interface ParsedGame {
  headers: Record<string, string>;
  initialFen: string;
  moves: MoveNode[];
}
