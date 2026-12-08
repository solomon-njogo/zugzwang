"use client";

import type { CapturedPieceRole, Color } from "@zugzwang/contracts";
import { formatClock } from "@zugzwang/domain";

interface PlayerBarProps {
  name: string;
  elo?: string;
  color: Color;
  isTurn: boolean;
  clockSeconds?: number;
  captured: CapturedPieceRole[];
  materialAdvantage: number;
}

const CAPTURED_GLYPHS: Record<CapturedPieceRole, string> = {
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

export default function PlayerBar({
  name,
  elo,
  color,
  isTurn,
  clockSeconds,
  captured,
  materialAdvantage,
}: PlayerBarProps) {
  const isLowTime = clockSeconds !== undefined && clockSeconds < 20;

  const clockClass = isLowTime
    ? "bg-[#b33430] text-white"
    : isTurn
      ? color === "w"
        ? "bg-white text-[#262421]"
        : "bg-[#45423e] text-white ring-1 ring-white/25"
      : "bg-[#21201d] text-[#8b8987]";

  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <div className="flex min-w-0 items-center gap-2.5">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] text-xl leading-none shadow-sm ${
            color === "w"
              ? "bg-[#ebecd0] text-[#302e2b]"
              : "bg-[#1f1e1b] text-[#e5e5e5] ring-1 ring-white/15"
          }`}
          aria-hidden="true"
        >
          {color === "w" ? "♔" : "♚"}
        </div>

        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="truncate text-sm font-semibold text-white">
              {name}
            </span>
            {elo && (
              <span className="shrink-0 text-xs text-[#9e9c99]">({elo})</span>
            )}
          </div>

          <div className="mt-0.5 flex min-h-[16px] items-center gap-1 text-xs leading-none text-[#9e9c99]">
            {captured.length > 0 && (
              <span className="flex flex-wrap items-center tracking-[-0.08em] text-[#cfcdc9]">
                {captured.map((role, idx) => (
                  <span key={`${role}-${idx}`}>{CAPTURED_GLYPHS[role]}</span>
                ))}
              </span>
            )}
            {materialAdvantage > 0 && (
              <span className="ml-0.5 text-[11px] font-semibold text-[#9e9c99]">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        className={`min-w-[82px] shrink-0 rounded-[4px] px-2.5 py-1 text-right font-mono text-sm font-bold tracking-tight transition-colors ${clockClass}`}
      >
        {formatClock(clockSeconds)}
      </div>
    </div>
  );
}
