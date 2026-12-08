import Link from "next/link";
import type { GameSummary } from "@zugzwang/contracts";
import { ChevronRight } from "lucide-react";

const OUTCOME_BADGE: Record<GameSummary["outcome"], { label: string; cls: string }> = {
  win: {
    label: "WIN",
    cls: "bg-[#81b64c]/20 text-[#a8dc73] border-[#81b64c]/40",
  },
  loss: {
    label: "LOSS",
    cls: "bg-[#fa412d]/20 text-[#ff8678] border-[#fa412d]/40",
  },
  draw: {
    label: "DRAW",
    cls: "bg-white/10 text-[#d6d3ce] border-white/20",
  },
};

export function GameRowCard({ game }: { game: GameSummary }) {
  const badge = OUTCOME_BADGE[game.outcome];
  const dateLabel = new Date(game.endTime * 1000).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <Link
      href={`/games/${encodeURIComponent(game.id)}`}
      className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#262421] p-3.5 transition hover:border-[#81b64c]/60 hover:bg-[#2d2b28] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${badge.cls}`}
          >
            {badge.label}
          </span>
          <span
            className={`inline-flex h-5 w-5 items-center justify-center rounded text-[11px] font-bold ${
              game.ownerColor === "w"
                ? "bg-[#ebecd0] text-[#1f1e1b]"
                : "bg-[#141311] text-white ring-1 ring-white/20"
            }`}
            title={game.ownerColor === "w" ? "Played White" : "Played Black"}
          >
            {game.ownerColor === "w" ? "W" : "B"}
          </span>
          <span className="truncate text-sm font-semibold text-white">
            vs {game.opponentUsername} ({game.opponentRating})
          </span>
          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] font-medium text-[#b6b4b0] capitalize">
            {game.timeClass} · {game.timeControl}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#a8a49e]">
          <span className="truncate font-medium text-[#e7c07a]">
            {game.openingName}
          </span>
          <span>Rating: {game.ownerRating}</span>
          <span>{game.termination}</span>
          <span>{dateLabel}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
        <div className="flex items-center gap-1.5 font-mono text-xs">
          {game.analyzedAt === null ? (
            <span className="rounded bg-white/5 px-2 py-1 text-[11px] text-[#9e9c99]">
              Pending analysis
            </span>
          ) : (
            <>
              <span className="rounded bg-[#ffa459]/15 px-2 py-0.5 font-bold text-[#ffb97d]">
                {game.mistakeCount}M
              </span>
              <span className="rounded bg-[#fa412d]/15 px-2 py-0.5 font-bold text-[#ff7b6b]">
                {game.blunderCount}B
              </span>
            </>
          )}
        </div>
        <ChevronRight className="h-4 w-4 text-[#8b8987]" />
      </div>
    </Link>
  );
}
