import { z } from "zod";

export const ChessComProfileSchema = z.object({
  username: z.string(),
  name: z.string().nullable().optional(),
  avatar: z.string().nullable().optional(),
  url: z.string(),
  country: z.string().nullable().optional(),
  league: z.string().nullable().optional(),
  followers: z.number().nullable().optional(),
  joined: z.number().nullable().optional(),
});
export type ChessComProfile = z.infer<typeof ChessComProfileSchema>;

export const SettingsSchema = z.object({
  username: z.string().nullable(),
  stockfishDepth: z.number().int().min(4).max(24),
  updatedAt: z.string().nullable(),
  profile: ChessComProfileSchema.nullable().optional(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const UpdateSettingsRequestSchema = z.object({
  username: z.string().trim().min(1, "Chess.com username is required").max(80),
  stockfishDepth: z.number().int().min(4).max(24).optional(),
});
export type UpdateSettingsRequest = z.infer<typeof UpdateSettingsRequestSchema>;
