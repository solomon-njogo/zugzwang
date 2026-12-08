import { z } from "zod";
import {
  CapturedPieceRoleSchema,
  ColorSchema,
  GamePhaseSchema,
  PieceRoleSchema,
} from "./common";
import { GameSummarySchema } from "./games";

export const PatternTypeSchema = z.enum([
  "phase-mistakes",
  "piece-loss",
  "piece-reliance",
  "time-trouble",
  "color-split",
  "opening-record",
]);
export type PatternType = z.infer<typeof PatternTypeSchema>;

export const PatternCardSchema = z.object({
  id: z.string(),
  type: PatternTypeSchema,
  title: z.string(),
  summary: z.string(),
  severity: z.enum(["high", "medium", "info"]),
  gameCount: z.number().int().min(0),
  metricLabel: z.string(),
  supportingGameIds: z.array(z.string()),
});
export type PatternCard = z.infer<typeof PatternCardSchema>;

export const PhaseStatSchema = z.object({
  phase: GamePhaseSchema,
  ownerMoves: z.number().int().min(0),
  mistakes: z.number().int().min(0),
  blunders: z.number().int().min(0),
  mistakeRate: z.number().min(0),
  blunderRate: z.number().min(0),
  gameIdsWithErrors: z.array(z.string()),
});
export type PhaseStat = z.infer<typeof PhaseStatSchema>;

export const PieceLossStatSchema = z.object({
  piece: CapturedPieceRoleSchema,
  label: z.string(),
  gameCount: z.number().int().min(0),
  totalLosses: z.number().int().min(0),
  gameIds: z.array(z.string()),
});
export type PieceLossStat = z.infer<typeof PieceLossStatSchema>;

export const ReliancePieceSchema = PieceRoleSchema.exclude(["p"]);
export type ReliancePiece = z.infer<typeof ReliancePieceSchema>;

export const PieceRelianceStatSchema = z.object({
  piece: ReliancePieceSchema,
  label: z.string(),
  gameCount: z.number().int().min(0),
  shareOfFilteredGames: z.number().min(0),
  highlighted: z.boolean(),
  gameIds: z.array(z.string()),
});
export type PieceRelianceStat = z.infer<typeof PieceRelianceStatSchema>;

export const TimeTroubleStatSchema = z.object({
  timeoutLosses: z.number().int().min(0),
  clockScrambleGames: z.number().int().min(0),
  totalGames: z.number().int().min(0),
  gameIds: z.array(z.string()),
});
export type TimeTroubleStat = z.infer<typeof TimeTroubleStatSchema>;

export const ColorSplitStatSchema = z.object({
  color: ColorSchema,
  games: z.number().int().min(0),
  wins: z.number().int().min(0),
  losses: z.number().int().min(0),
  draws: z.number().int().min(0),
  winRate: z.number().min(0),
  ownerMoves: z.number().int().min(0),
  mistakes: z.number().int().min(0),
  blunders: z.number().int().min(0),
  errorRate: z.number().min(0),
});
export type ColorSplitStat = z.infer<typeof ColorSplitStatSchema>;

export const OpeningRecordStatSchema = z.object({
  opening: z.string(),
  games: z.number().int().min(0),
  wins: z.number().int().min(0),
  losses: z.number().int().min(0),
  draws: z.number().int().min(0),
  winRate: z.number().min(0),
  gameIds: z.array(z.string()),
});
export type OpeningRecordStat = z.infer<typeof OpeningRecordStatSchema>;

export const InsightsResponseSchema = z.object({
  filteredGamesCount: z.number().int().min(0),
  analyzedGamesCount: z.number().int().min(0),
  highlights: z.array(PatternCardSchema),
  phases: z.array(PhaseStatSchema),
  pieceLosses: z.array(PieceLossStatSchema),
  pieceReliance: z.array(PieceRelianceStatSchema),
  timeTrouble: TimeTroubleStatSchema,
  colorSplit: z.object({
    white: ColorSplitStatSchema,
    black: ColorSplitStatSchema,
  }),
  openings: z.array(OpeningRecordStatSchema),
});
export type InsightsResponse = z.infer<typeof InsightsResponseSchema>;

export const PatternDetailResponseSchema = z.object({
  pattern: PatternCardSchema,
  games: z.array(GameSummarySchema),
});
export type PatternDetailResponse = z.infer<typeof PatternDetailResponseSchema>;
