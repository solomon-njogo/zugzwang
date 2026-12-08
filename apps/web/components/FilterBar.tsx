"use client";

import type { GameFilterQuery } from "@zugzwang/contracts";
import { Filter, RotateCcw } from "lucide-react";

interface FilterBarProps {
  filters: GameFilterQuery;
  availableOpenings: string[];
  onChange: (next: GameFilterQuery) => void;
}

export function FilterBar({
  filters,
  availableOpenings,
  onChange,
}: FilterBarProps) {
  const hasActiveFilters = Boolean(
    filters.timeClass ||
      filters.color ||
      filters.outcome ||
      filters.opening ||
      filters.minRating !== undefined ||
      filters.maxRating !== undefined
  );

  return (
    <section
      aria-label="Archive Filters"
      className="rounded-xl border border-white/10 bg-[#262421] p-3 sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e7c07a]">
          <Filter className="h-3.5 w-3.5" />
          <span>Filter Stored Archive</span>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => onChange({})}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#383633] px-2.5 py-1 text-xs font-semibold text-[#e5e5e5] transition hover:bg-[#474440]"
          >
            <RotateCcw className="h-3 w-3" />
            Clear filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#b6b4b0]">
          <span>Time Control</span>
          <select
            value={filters.timeClass ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                timeClass:
                  (e.target.value as GameFilterQuery["timeClass"]) || undefined,
              })
            }
            className="rounded-md border border-white/10 bg-[#1a1815] px-2.5 py-2 text-xs font-medium text-white focus:border-[#81b64c] focus:outline-none"
          >
            <option value="">All controls</option>
            <option value="bullet">Bullet</option>
            <option value="blitz">Blitz</option>
            <option value="rapid">Rapid</option>
            <option value="daily">Daily</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#b6b4b0]">
          <span>Color</span>
          <select
            value={filters.color ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                color: (e.target.value as GameFilterQuery["color"]) || undefined,
              })
            }
            className="rounded-md border border-white/10 bg-[#1a1815] px-2.5 py-2 text-xs font-medium text-white focus:border-[#81b64c] focus:outline-none"
          >
            <option value="">Both colors</option>
            <option value="w">White</option>
            <option value="b">Black</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#b6b4b0]">
          <span>Result</span>
          <select
            value={filters.outcome ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                outcome:
                  (e.target.value as GameFilterQuery["outcome"]) || undefined,
              })
            }
            className="rounded-md border border-white/10 bg-[#1a1815] px-2.5 py-2 text-xs font-medium text-white focus:border-[#81b64c] focus:outline-none"
          >
            <option value="">All results</option>
            <option value="win">Win</option>
            <option value="loss">Loss</option>
            <option value="draw">Draw</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#b6b4b0]">
          <span>Opening</span>
          <select
            value={filters.opening ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                opening: e.target.value || undefined,
              })
            }
            className="rounded-md border border-white/10 bg-[#1a1815] px-2.5 py-2 text-xs font-medium text-white focus:border-[#81b64c] focus:outline-none"
          >
            <option value="">All openings</option>
            {availableOpenings.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#b6b4b0]">
          <span>Min Rating</span>
          <input
            type="number"
            inputMode="numeric"
            placeholder="e.g. 1200"
            value={filters.minRating ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                minRating: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className="rounded-md border border-white/10 bg-[#1a1815] px-2.5 py-2 text-xs font-medium text-white placeholder:text-[#7c7974] focus:border-[#81b64c] focus:outline-none"
          />
        </label>

        <label className="flex flex-col gap-1 text-[11px] font-semibold text-[#b6b4b0]">
          <span>Max Rating</span>
          <input
            type="number"
            inputMode="numeric"
            placeholder="e.g. 1800"
            value={filters.maxRating ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                maxRating: e.target.value ? Number(e.target.value) : undefined,
              })
            }
            className="rounded-md border border-white/10 bg-[#1a1815] px-2.5 py-2 text-xs font-medium text-white placeholder:text-[#7c7974] focus:border-[#81b64c] focus:outline-none"
          />
        </label>
      </div>
    </section>
  );
}
