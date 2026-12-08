import { createZugzwangClient } from "@zugzwang/api-client";
import type { GameFilterQuery, GameOutcome, TimeClass, Color } from "@zugzwang/contracts";

export const webApi = createZugzwangClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "",
});

export function parseFiltersFromSearchParams(params: {
  get(key: string): string | null;
}): GameFilterQuery {
  const filters: GameFilterQuery = {};
  const timeClass = params.get("timeClass");
  if (
    timeClass === "bullet" ||
    timeClass === "blitz" ||
    timeClass === "rapid" ||
    timeClass === "daily"
  ) {
    filters.timeClass = timeClass as TimeClass;
  }

  const color = params.get("color");
  if (color === "w" || color === "b") {
    filters.color = color as Color;
  }

  const outcome = params.get("outcome");
  if (outcome === "win" || outcome === "loss" || outcome === "draw") {
    filters.outcome = outcome as GameOutcome;
  }

  const opening = params.get("opening");
  if (opening) filters.opening = opening;

  const minRating = params.get("minRating");
  if (minRating && !Number.isNaN(Number(minRating))) {
    filters.minRating = Number(minRating);
  }

  const maxRating = params.get("maxRating");
  if (maxRating && !Number.isNaN(Number(maxRating))) {
    filters.maxRating = Number(maxRating);
  }

  return filters;
}

export function parseFiltersFromRecord(
  record: Record<string, string | string[] | undefined>
): GameFilterQuery {
  return parseFiltersFromSearchParams({
    get(key: string) {
      const value = record[key];
      if (Array.isArray(value)) return value[0] ?? null;
      return value ?? null;
    },
  });
}

export function serializeFiltersToQueryString(filters: GameFilterQuery): string {
  const sp = new URLSearchParams();
  if (filters.timeClass) sp.set("timeClass", filters.timeClass);
  if (filters.color) sp.set("color", filters.color);
  if (filters.outcome) sp.set("outcome", filters.outcome);
  if (filters.opening) sp.set("opening", filters.opening);
  if (filters.minRating !== undefined) sp.set("minRating", String(filters.minRating));
  if (filters.maxRating !== undefined) sp.set("maxRating", String(filters.maxRating));
  const str = sp.toString();
  return str ? `?${str}` : "";
}
