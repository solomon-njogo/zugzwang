"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { GameFilterQuery, GamesListResponse } from "@zugzwang/contracts";
import { FilterBar } from "@/components/FilterBar";
import { GameRowCard } from "@/components/GameRowCard";
import { serializeFiltersToQueryString, webApi } from "@/lib/api";

export function GamesArchiveView({
  initialFilters,
}: {
  initialFilters: GameFilterQuery;
}) {
  const [filters, setFilters] = useState<GameFilterQuery>(initialFilters);
  const [data, setData] = useState<GamesListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    webApi
      .listGames(filters)
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load games from backend"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters]);

  function handleFiltersChange(next: GameFilterQuery) {
    setLoading(true);
    setFilters(next);
    window.history.replaceState(
      null,
      "",
      `/games${serializeFiltersToQueryString(next)}`
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[1220px] flex-1 flex-col gap-5 px-3 py-5 sm:px-6 sm:py-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-white">
            Stored Chess.com Archive
          </h1>
          <p className="text-xs text-[#a8a49e]">
            Ordered most recently ended first. Select any game to review moves
            and Stockfish diagnostics.
          </p>
        </div>
        <Link
          href={`/${serializeFiltersToQueryString(filters)}`}
          className="rounded-lg bg-[#383633] px-3 py-2 text-xs font-bold text-white hover:bg-[#494642]"
        >
          View Filtered Insights
        </Link>
      </div>

      <FilterBar
        filters={filters}
        availableOpenings={data?.availableOpenings ?? []}
        onChange={handleFiltersChange}
      />

      {error && (
        <div className="rounded-xl border border-[#fa412d]/40 bg-[#fa412d]/10 p-4 text-xs text-[#ffd2cc]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-xl border border-white/10 bg-[#262421]"
            />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#262421]/60 p-8 text-center text-sm text-[#a8a49e]">
          No stored games match these filters. Sync your Chess.com archive or
          load the sample archive from Insights.
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#c4c1bc]">
            Showing {data.items.length} of {data.total} games (
            {data.analyzedTotal} analyzed)
          </div>
          {data.items.map((game) => (
            <GameRowCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </main>
  );
}
