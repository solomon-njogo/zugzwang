"use client";

import type { EvalScore, MoveNode } from "@/lib/types";

interface TimeVsEvalChartProps {
  moves: MoveNode[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

function evalToNormalized(ev?: EvalScore): number {
  if (!ev) return 0;
  if (ev.type === "mate") return ev.value > 0 ? 1 : -1;
  return Math.max(-1, Math.min(1, ev.value / 600));
}

export default function TimeVsEvalChart({
  moves,
  currentPly,
  onSelectPly,
}: TimeVsEvalChartProps) {
  if (moves.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center rounded-md border border-[#3c3a37]/70 bg-[#1f1e1b] text-xs text-[#9e9c99]">
        Load a PGN to view evaluation &amp; time profile
      </div>
    );
  }

  const width = 560;
  const height = 92;
  const midY = height / 2;
  const maxTime = Math.max(10, ...moves.map((m) => m.timeSpentSeconds ?? 0));

  const points = moves.map((m, idx) => {
    const x =
      moves.length === 1 ? width / 2 : (idx / (moves.length - 1)) * width;
    const norm = evalToNormalized(m.eval);
    const y = midY - norm * (midY - 6);
    return { x, y, move: m };
  });

  const polyline = points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  const whiteMountainPath = `M 0,${height} L ${points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" L ")} L ${width},${height} Z`;

  const activePoint = currentPly > 0 ? points[currentPly - 1] : undefined;

  return (
    <div className="rounded-md border border-[#3c3a37]/70 bg-[#1f1e1b] p-2.5">
      <div className="mb-2 flex items-center justify-between text-[11px] text-[#9e9c99]">
        <span className="font-semibold text-[#e5e5e5]">
          Evaluation &amp; Move Time
        </span>
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#fa412d]" />
            Blunder
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#ffa459]" />
            Mistake
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-[#5c8bb0]/70" />
            Time
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-24 w-full cursor-pointer overflow-hidden rounded-[3px] bg-[#2b2926]"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = (e.clientX - rect.left) / rect.width;
          const idx = Math.round(relX * (moves.length - 1));
          const clamped = Math.max(0, Math.min(moves.length - 1, idx));
          onSelectPly(clamped + 1);
        }}
      >
        {/* White advantage fill from bottom up to eval curve */}
        <path d={whiteMountainPath} fill="#f1f1f1" fillOpacity={0.9} />

        {/* Equality 0.0 midline */}
        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="#7c7974"
          strokeDasharray="3 3"
          strokeWidth={1}
          strokeOpacity={0.65}
        />

        {/* Time spent bars along bottom */}
        {points.map(({ x, move }) => {
          if (!move.timeSpentSeconds) return null;
          const barH = Math.max(2, (move.timeSpentSeconds / maxTime) * 26);
          return (
            <rect
              key={`t-${move.id}`}
              x={x - 2}
              y={height - barH}
              width={4}
              height={barH}
              rx={1}
              fill="rgba(92, 139, 176, 0.55)"
            />
          );
        })}

        {/* Crisp curve highlight */}
        <polyline
          fill="none"
          stroke="#81b64c"
          strokeWidth={1.6}
          points={polyline}
        />

        {/* Key move markers */}
        {points.map(({ x, y, move }) => {
          let color: string | null = null;
          if (move.classification === "blunder") color = "#fa412d";
          else if (move.classification === "mistake") color = "#ffa459";
          else if (move.classification === "brilliant") color = "#1baca6";
          else if (move.classification === "great") color = "#5c8bb0";
          if (!color) return null;

          return (
            <circle
              key={`m-${move.id}`}
              cx={x}
              cy={y}
              r={3.5}
              fill={color}
              stroke="#1f1e1b"
              strokeWidth={1.2}
            />
          );
        })}

        {/* Active ply cursor */}
        {activePoint && (
          <g>
            <line
              x1={activePoint.x}
              y1={0}
              x2={activePoint.x}
              y2={height}
              stroke="#81b64c"
              strokeWidth={1.75}
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r={4.5}
              fill="#81b64c"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          </g>
        )}
      </svg>
    </div>
  );
}
