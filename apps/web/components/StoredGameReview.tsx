"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { GameDetail } from "@zugzwang/contracts";
import { ArrowLeft, ExternalLink } from "lucide-react";
import ChessWorkbench from "@/components/ChessWorkbench";
import { webApi } from "@/lib/api";

export function StoredGameReview({ gameId }: { gameId: string }) {
  const [game, setGame] = useState<GameDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    webApi
      .getGame(gameId)
      .then((res) => {
        if (active) {
          setGame(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load game review"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [gameId]);

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1220px] p-6">
        <div className="h-[520px] animate-pulse rounded-xl border border-white/10 bg-[#262421]" />
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="mx-auto w-full max-w-[900px] space-y-4 p-6">
        <Link
          href="/games"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b6b4b0] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Games
        </Link>
        <div className="rounded-xl border border-[#fa412d]/40 bg-[#fa412d]/10 p-5 text-sm text-[#ffd2cc]">
          {error ?? "Game not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b border-white/10 bg-[#1f1d1a] px-3 py-2 sm:px-6">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            href="/games"
            className="inline-flex items-center gap-1.5 font-semibold text-[#c4c1bc] hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Games
          </Link>
          <div className="flex items-center gap-3 text-[#b6b4b0]">
            <span>
              <strong className="text-white">{game.ownerUsername}</strong> (
              {game.ownerRating}) vs{" "}
              <strong className="text-white">{game.opponentUsername}</strong> (
              {game.opponentRating})
            </span>
            <a
              href={game.chesscomUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#81b64c] hover:underline"
            >
              Chess.com
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      <ChessWorkbench storedGame={game} embedded />
    </div>
  );
}
