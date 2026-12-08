import { z } from "zod";
import { EngineBackendSchema, EvalScoreSchema } from "./common";

export const JobStateSchema = z.enum([
  "idle",
  "running",
  "completed",
  "failed",
  "stopped",
]);
export type JobState = z.infer<typeof JobStateSchema>;

export const SyncStatusSchema = z.object({
  state: JobStateSchema,
  username: z.string().nullable(),
  totalArchives: z.number().int().min(0),
  processedArchives: z.number().int().min(0),
  storedGames: z.number().int().min(0),
  newGames: z.number().int().min(0),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  error: z.string().nullable(),
});
export type SyncStatus = z.infer<typeof SyncStatusSchema>;

export const StartAnalysisRequestSchema = z.object({
  depth: z.number().int().min(4).max(24).optional(),
  forceRerun: z.boolean().optional(),
});
export type StartAnalysisRequest = z.infer<typeof StartAnalysisRequestSchema>;

export const AnalysisStatusSchema = z.object({
  state: JobStateSchema,
  username: z.string().nullable(),
  totalGames: z.number().int().min(0),
  analyzedGames: z.number().int().min(0),
  remainingGames: z.number().int().min(0),
  currentGameId: z.string().nullable(),
  engineBackend: EngineBackendSchema,
  depth: z.number().int().min(4).max(24),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  error: z.string().nullable(),
});
export type AnalysisStatus = z.infer<typeof AnalysisStatusSchema>;

export const EvaluatePositionRequestSchema = z.object({
  fen: z.string().trim().min(10, "Valid FEN is required"),
  depth: z.number().int().min(4).max(24).optional(),
});
export type EvaluatePositionRequest = z.infer<typeof EvaluatePositionRequestSchema>;

export const EngineAnalysisSchema = z.object({
  fen: z.string(),
  depth: z.number().int(),
  eval: EvalScoreSchema,
  bestMoveUci: z.string(),
  pv: z.array(z.string()),
  engineBackend: EngineBackendSchema.optional(),
});
export type EngineAnalysis = z.infer<typeof EngineAnalysisSchema>;
