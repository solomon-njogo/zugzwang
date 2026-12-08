/**
 * Centralized diagnostic & pattern detection thresholds (SRS NFR-008).
 * Tuning any value here updates engine labeling and cross-archive insights
 * uniformly across backend, web, and mobile without editing screen code.
 */
export const DIAGNOSTIC_THRESHOLDS = {
  /** Minimum centipawn drop for an owner move to be labeled a Mistake (100-299 cp). */
  MISTAKE_MIN_CP: 100,
  /** Maximum centipawn drop for an owner move to be labeled a Mistake. */
  MISTAKE_MAX_CP: 299,
  /** Minimum centipawn drop for an owner move to be labeled a Blunder (>= 300 cp). */
  BLUNDER_MIN_CP: 300,
  /** Opening spans plies 1..20 (moves 1..10), unless endgame rules trigger earlier. */
  OPENING_MAX_PLY: 20,
  /** Non-pawn material <= 10 for both sides qualifies a position as Endgame. */
  ENDGAME_MAX_NON_PAWN_MATERIAL: 10,
  /** Share of a game's middlegame piece moves required to flag single-piece reliance. */
  RELIANCE_GAME_MOVE_SHARE: 0.4,
  /** Share of filtered analyzed games required to highlight a piece-reliance pattern. */
  RELIANCE_ARCHIVE_GAME_SHARE: 0.3,
  /** Owner clock fraction below which time trouble triggers when opponent >= 30%. */
  TIME_TROUBLE_OWNER_RATIO: 0.1,
  /** Opponent clock fraction required alongside owner < 10% for clock-based time trouble. */
  TIME_TROUBLE_OPPONENT_RATIO: 0.3,
  /** Minimum games in filtered set before an opening appears in Opening Insights. */
  OPENING_MIN_SAMPLE_GAMES: 5,
} as const;

export const NON_PAWN_PIECE_VALUES = {
  q: 9,
  r: 5,
  b: 3,
  n: 3,
  k: 0,
  p: 0,
} as const;
