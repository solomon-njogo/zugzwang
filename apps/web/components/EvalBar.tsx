"use client";

import type { EvalScore } from "@zugzwang/contracts";
import { formatEval } from "@zugzwang/domain";

interface EvalBarProps {
  evalScore?: EvalScore;
  orientation?: "white" | "black";
}

function getWhiteSharePercent(ev?: EvalScore): number {
  if (!ev) return 50;
  if (ev.type === "mate") {
    return ev.value > 0 ? 98 : 2;
  }
  const clamped = Math.max(-1000, Math.min(1000, ev.value));
  const winProb = 1 / (1 + Math.exp(-0.004 * clamped));
  return Math.max(4, Math.min(96, winProb * 100));
}

function formatChessComBarLabel(ev?: EvalScore): string {
  if (!ev) return "0.0";
  if (ev.type === "mate") {
    return `M${Math.abs(ev.value)}`;
  }
  return Math.abs(ev.value / 100).toFixed(1);
}

export default function EvalBar({
  evalScore,
  orientation = "white",
}: EvalBarProps) {
  const whitePercent = getWhiteSharePercent(evalScore);
  const label = formatChessComBarLabel(evalScore);
  const tooltip = formatEval(evalScore);
  const whiteWinning =
    evalScore?.type === "mate"
      ? evalScore.value > 0
      : (evalScore?.value ?? 0) >= 0;

  return (
    <div
      className="relative flex h-full w-6 shrink-0 flex-col overflow-hidden rounded-[3px] bg-[#403d39] select-none sm:w-7"
      title={`Evaluation: ${tooltip}`}
    >
      <div
        className="w-full transition-all duration-[400ms] ease-out"
        style={{
          height: `${orientation === "white" ? 100 - whitePercent : whitePercent}%`,
          backgroundColor: orientation === "white" ? "#403d39" : "#ffffff",
        }}
      />
      <div
        className="w-full flex-1 transition-all duration-[400ms] ease-out"
        style={{
          backgroundColor: orientation === "white" ? "#ffffff" : "#403d39",
        }}
      />
      <span
        className={`pointer-events-none absolute inset-x-0 text-center font-sans text-[10px] font-extrabold tracking-tighter ${
          whiteWinning
            ? orientation === "white"
              ? "bottom-1.5 text-[#403d39]"
              : "top-1.5 text-[#403d39]"
            : orientation === "white"
              ? "top-1.5 text-white"
              : "bottom-1.5 text-white"
        }`}
      >
        {label}
      </span>
    </div>
  );
}
