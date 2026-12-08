import { z } from "zod";

export const ColorSchema = z.enum(["w", "b"]);
export type Color = z.infer<typeof ColorSchema>;

export const OrientationSchema = z.enum(["white", "black"]);
export type Orientation = z.infer<typeof OrientationSchema>;

export const BoardThemeSchema = z.enum(["green", "wood", "ice"]);
export type BoardTheme = z.infer<typeof BoardThemeSchema>;

export const TimeClassSchema = z.enum(["bullet", "blitz", "rapid", "daily"]);
export type TimeClass = z.infer<typeof TimeClassSchema>;

export const GameOutcomeSchema = z.enum(["win", "loss", "draw"]);
export type GameOutcome = z.infer<typeof GameOutcomeSchema>;

export const GamePhaseSchema = z.enum(["opening", "middlegame", "endgame"]);
export type GamePhase = z.infer<typeof GamePhaseSchema>;

export const EvalScoreSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("cp"),
    value: z.number(),
  }),
  z.object({
    type: z.literal("mate"),
    value: z.number(),
  }),
]);
export type EvalScore = z.infer<typeof EvalScoreSchema>;

export const SrsMoveLabelSchema = z.enum(["none", "mistake", "blunder"]);
export type SrsMoveLabel = z.infer<typeof SrsMoveLabelSchema>;

export const MoveClassificationSchema = z.enum([
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
]);
export type MoveClassification = z.infer<typeof MoveClassificationSchema>;

export const DiagnosticTagSchema = z.enum([
  "time-scramble",
  "impulsive-move",
  "opening-gap",
  "tactical-blunder",
  "endgame-leak",
]);
export type DiagnosticTag = z.infer<typeof DiagnosticTagSchema>;

export const PieceRoleSchema = z.enum(["p", "n", "b", "r", "q", "k"]);
export type PieceRole = z.infer<typeof PieceRoleSchema>;

export const CapturedPieceRoleSchema = z.enum(["q", "r", "b", "n", "p"]);
export type CapturedPieceRole = z.infer<typeof CapturedPieceRoleSchema>;

export const EngineBackendSchema = z.enum(["native", "wasm", "fast"]);
export type EngineBackend = z.infer<typeof EngineBackendSchema>;

export const HealthResponseSchema = z.object({
  ok: z.literal(true),
  service: z.string(),
  version: z.string(),
  db: z.literal("sqlite"),
  engineBackend: EngineBackendSchema,
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
