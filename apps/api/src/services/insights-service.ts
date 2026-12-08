import type {
  GameFilterQuery,
  InsightsResponse,
  PatternDetailResponse,
} from "@zugzwang/contracts";
import {
  computeArchiveInsights,
  findPatternCardById,
} from "@zugzwang/domain";
import type { ZugzwangDatabase } from "../db/database";

export class InsightsService {
  constructor(private readonly db: ZugzwangDatabase) {}

  getInsights(filters: GameFilterQuery = {}): InsightsResponse {
    const settings = this.db.getSettings();
    if (!settings.username) {
      return computeArchiveInsights([], new Map());
    }

    const { allMatching } = this.db.listFilteredGamesForUsername(
      settings.username,
      { ...filters, limit: undefined, offset: undefined }
    );

    const analyzedIds = allMatching
      .filter((g) => g.analyzedAt !== null)
      .map((g) => g.id);
    const evalsMap = this.db.getEvaluationsForGameIds(analyzedIds);

    return computeArchiveInsights(allMatching, evalsMap);
  }

  getPatternDetail(
    patternId: string,
    filters: GameFilterQuery = {}
  ): PatternDetailResponse | null {
    const settings = this.db.getSettings();
    if (!settings.username) return null;

    const { allMatching } = this.db.listFilteredGamesForUsername(
      settings.username,
      { ...filters, limit: undefined, offset: undefined }
    );

    const analyzedIds = allMatching
      .filter((g) => g.analyzedAt !== null)
      .map((g) => g.id);
    const evalsMap = this.db.getEvaluationsForGameIds(analyzedIds);

    const insights = computeArchiveInsights(allMatching, evalsMap);
    const pattern = findPatternCardById(insights, allMatching, patternId);
    if (!pattern) return null;

    const idSet = new Set(pattern.supportingGameIds);
    const supportingGames = allMatching.filter((g) => idSet.has(g.id));

    return {
      pattern,
      games: supportingGames,
    };
  }
}
