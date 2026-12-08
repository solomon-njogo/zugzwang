"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type {
  GameFilterQuery,
  PatternDetailResponse,
} from "@zugzwang/contracts";
import { ArrowLeft } from "lucide-react";
import { GameRowCard } from "@/components/GameRowCard";
import { serializeFiltersToQueryString, webApi } from "@/lib/api";

export function PatternDetailView({
  patternId,
  initialFilters,
}: {
  patternId: string;
  initialFilters: GameFilterQuery;
}) {
  const [detail, setDetail] = useState<PatternDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    webApi
      .getPatternDetail(patternId, initialFilters)
      .then((res) => {
        if (active) {
          setDetail(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load pattern detail"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [patternId, initialFilters]);

  const backHref = `/${serializeFiltersToQueryString(initialFilters)}`;

  return (
    <main className="mx-auto flex w-full max-w-[1000px] flex-1 flex-col gap-5 px-3 py-5 sm:px-6 sm:py-7">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-[#b6b4b0] hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Insights
      </Link>

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl border border-white/10 bg-[#262421]" />
      ) : error || !detail ? (
        <div className="rounded-xl border border-[#fa412d]/40 bg-[#fa412d]/10 p-5 text-sm text-[#ffd2cc]">
          {error ?? "Pattern not found for the current filter."}
        </div>
      ) : (
        <>
          <section className="rounded-2xl border border-white/10 bg-[#262421] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded bg-white/5 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#e7c07a]">
                {detail.pattern.type.replace("-", " ")}
              </span>
              <span className="font-mono text-xs font-bold text-[#a8dc73]">
                {detail.pattern.metricLabel}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
              {detail.pattern.title}
            </h1>
            <p className="mt-1.5 text-sm text-[#c4c1bc]">
              {detail.pattern.summary}
            </p>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#e7c07a]">
              Supporting Games ({detail.games.length})
            </h2>
            {detail.games.length === 0 ? (
              <p className="rounded-xl border border-white/10 bg-[#262421] p-5 text-xs text-[#a8a49e]">
                No supporting games remain under this filter.
              </p>
            ) : (
              <div className="space-y-2.5">
                {detail.games.map((g) => (
                  <GameRowCard key={g.id} game={g} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
