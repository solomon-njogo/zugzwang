"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type {
  AnalysisStatus,
  GameFilterQuery,
  InsightsResponse,
  Settings,
  SyncStatus,
} from "@zugzwang/contracts";
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Cpu,
  Database,
  DownloadCloud,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Square,
  UserCheck,
} from "lucide-react";
import { FilterBar } from "@/components/FilterBar";
import {
  serializeFiltersToQueryString,
  webApi,
} from "@/lib/api";

export function InsightsDashboard({
  initialFilters,
}: {
  initialFilters: GameFilterQuery;
}) {
  const [filters, setFilters] = useState<GameFilterQuery>(initialFilters);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [usernameInput, setUsernameInput] = useState("");
  const [depthInput, setDepthInput] = useState(10);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus | null>(
    null
  );
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [availableOpenings, setAvailableOpenings] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(
    async (activeFilters: GameFilterQuery) => {
      try {
        const [s, sync, analysis, ins, games] = await Promise.all([
          webApi.getSettings(),
          webApi.getSyncStatus(),
          webApi.getAnalysisStatus(),
          webApi.getInsights(activeFilters),
          webApi.listGames({ limit: 1 }),
        ]);
        setSettings(s);
        setUsernameInput((prev) => prev || s.username || "");
        setDepthInput(s.stockfishDepth);
        setSyncStatus(sync);
        setAnalysisStatus(analysis);
        setInsights(ins);
        setAvailableOpenings(games.availableOpenings);
        setErrorMsg(null);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Cannot reach singular backend (@zugzwang/api on port 4000)."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      webApi.getSettings(),
      webApi.getSyncStatus(),
      webApi.getAnalysisStatus(),
      webApi.getInsights(filters),
      webApi.listGames({ limit: 1 }),
    ])
      .then(([s, sync, analysis, ins, games]) => {
        if (!active) return;
        setSettings(s);
        setUsernameInput((prev) => prev || s.username || "");
        setDepthInput(s.stockfishDepth);
        setSyncStatus(sync);
        setAnalysisStatus(analysis);
        setInsights(ins);
        setAvailableOpenings(games.availableOpenings);
        setErrorMsg(null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Cannot reach singular backend (@zugzwang/api on port 4000)."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  // Poll sync/analysis progress while active
  const isJobRunning =
    syncStatus?.state === "running" || analysisStatus?.state === "running";

  useEffect(() => {
    if (!isJobRunning) return;
    const timer = window.setInterval(() => {
      void loadData(filters);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [isJobRunning, filters, loadData]);

  function handleFiltersChange(next: GameFilterQuery) {
    setFilters(next);
    const qs = serializeFiltersToQueryString(next);
    window.history.replaceState(null, "", `/${qs}`);
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!usernameInput.trim()) return;
    setBusyAction("save");
    try {
      const updated = await webApi.updateSettings({
        username: usernameInput.trim(),
        stockfishDepth: depthInput,
      });
      setSettings(updated);
      await loadData(filters);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save settings"
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSync() {
    setBusyAction("sync");
    try {
      const st = await webApi.startSync();
      setSyncStatus(st);
      await loadData(filters);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to start sync");
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAnalyze() {
    setBusyAction("analyze");
    try {
      const st = await webApi.startAnalysis({ depth: depthInput });
      setAnalysisStatus(st);
      await loadData(filters);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to start analysis"
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSeedDemo() {
    setBusyAction("demo");
    try {
      await webApi.importDemoGames();
      await loadData(filters);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to seed sample archive"
      );
    } finally {
      setBusyAction(null);
    }
  }

  const queryString = serializeFiltersToQueryString(filters);

  return (
    <main className="mx-auto flex w-full max-w-[1220px] flex-1 flex-col gap-5 px-3 py-5 sm:px-6 sm:py-7">
      {errorMsg && (
        <div
          role="alert"
          className="flex flex-col gap-2 rounded-xl border border-[#fa412d]/40 bg-[#fa412d]/10 p-4 text-sm text-[#ffb4ab] sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#fa412d]" />
            <div>
              <p className="font-semibold text-white">Backend Notice</p>
              <p className="text-xs text-[#ffd2cc]">{errorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadData(filters)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Setup + Sync + Analysis Control Panel */}
      <section className="rounded-2xl border border-white/10 bg-[#262421] p-4 sm:p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <form
            onSubmit={handleSaveSettings}
            className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end"
          >
            <label className="flex flex-1 flex-col gap-1.5 text-xs font-semibold text-[#c4c1bc]">
              <span>Chess.com Username</span>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="e.g. solo254mon"
                className="rounded-lg border border-white/10 bg-[#1a1815] px-3 py-2 text-sm text-white placeholder:text-[#7c7974] focus:border-[#81b64c] focus:outline-none"
              />
            </label>

            <label className="flex w-full flex-col gap-1.5 text-xs font-semibold text-[#c4c1bc] sm:w-32">
              <span>Engine Depth</span>
              <select
                value={depthInput}
                onChange={(e) => setDepthInput(Number(e.target.value))}
                className="rounded-lg border border-white/10 bg-[#1a1815] px-3 py-2 text-sm text-white focus:border-[#81b64c] focus:outline-none"
              >
                <option value={8}>Depth 8</option>
                <option value={10}>Depth 10</option>
                <option value={12}>Depth 12</option>
                <option value={14}>Depth 14</option>
              </select>
            </label>

            <button
              type="submit"
              disabled={busyAction !== null || !usernameInput.trim()}
              className="inline-flex h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#383633] px-4 text-xs font-bold text-white transition hover:bg-[#494642] disabled:opacity-50"
            >
              <UserCheck className="h-4 w-4 text-[#e7c07a]" />
              Save Username
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {syncStatus?.state === "running" ? (
              <button
                type="button"
                onClick={() => void webApi.stopSync().then(() => loadData(filters))}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[#fa412d]/20 px-3.5 text-xs font-bold text-[#ff8678] ring-1 ring-[#fa412d]/40 hover:bg-[#fa412d]/30"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Sync ({syncStatus.processedArchives}/{syncStatus.totalArchives})
              </button>
            ) : (
              <button
                type="button"
                disabled={!settings?.username || busyAction !== null}
                onClick={() => void handleSync()}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[#81b64c] px-4 text-xs font-extrabold text-white shadow-[0_3px_0_0_#537133] transition hover:bg-[#95bb4a] disabled:opacity-45"
              >
                <DownloadCloud className="h-4 w-4" />
                Sync Chess.com
              </button>
            )}

            {analysisStatus?.state === "running" ? (
              <button
                type="button"
                onClick={() =>
                  void webApi.stopAnalysis().then(() => loadData(filters))
                }
                className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[#fa412d]/20 px-3.5 text-xs font-bold text-[#ff8678] ring-1 ring-[#fa412d]/40 hover:bg-[#fa412d]/30"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Engine ({analysisStatus.analyzedGames}/{analysisStatus.totalGames})
              </button>
            ) : (
              <button
                type="button"
                disabled={
                  !settings?.username ||
                  busyAction !== null ||
                  (analysisStatus?.remainingGames ?? 0) === 0
                }
                onClick={() => void handleAnalyze()}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[#383633] px-3.5 text-xs font-bold text-white ring-1 ring-white/10 transition hover:bg-[#494642] disabled:opacity-45"
              >
                <Cpu className="h-4 w-4 text-[#81b64c]" />
                Analyze Remaining ({analysisStatus?.remainingGames ?? 0})
              </button>
            )}

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSeedDemo()}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-[#e7c07a]/35 bg-[#e7c07a]/10 px-3.5 text-xs font-bold text-[#f3d69d] transition hover:bg-[#e7c07a]/20 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Load Sample Archive
            </button>
          </div>
        </div>

        {/* Status strip */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-3 text-xs text-[#b6b4b0]">
          <span className="flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-[#e7c07a]" />
            Active player:{" "}
            <strong className="text-white">
              {settings?.username ? `@${settings.username}` : "Not configured"}
            </strong>
          </span>
          <span>
            Stored games:{" "}
            <strong className="font-mono text-white">
              {syncStatus?.storedGames ?? 0}
            </strong>
          </span>
          <span>
            Analyzed:{" "}
            <strong className="font-mono text-[#a8dc73]">
              {analysisStatus?.analyzedGames ?? 0}/{analysisStatus?.totalGames ?? 0}
            </strong>
          </span>
          <span>
            Engine backend:{" "}
            <strong className="font-mono uppercase text-white">
              {analysisStatus?.engineBackend ?? "wasm"}
            </strong>
          </span>
          {syncStatus?.state === "failed" && syncStatus.error && (
            <span className="text-[#ff8678]">Sync error: {syncStatus.error}</span>
          )}
        </div>
      </section>

      <FilterBar
        filters={filters}
        availableOpenings={availableOpenings}
        onChange={handleFiltersChange}
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xl border border-white/10 bg-[#262421]"
            />
          ))}
        </div>
      ) : !insights || insights.filteredGamesCount === 0 ? (
        <section className="rounded-2xl border border-dashed border-white/15 bg-[#262421]/60 p-8 text-center">
          <h2 className="text-lg font-bold text-white">
            No games match the current archive view
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-[#a8a49e]">
            Save your Chess.com username and click{" "}
            <strong className="text-white">Sync Chess.com</strong>, clear active
            filters, or load the curated 10-game sample archive to explore
            ZugZwang&apos;s diagnostics immediately.
          </p>
        </section>
      ) : (
        <>
          {/* Highlighted Pattern Cards */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-white">
                  Repeating Pattern Insights
                </h1>
                <p className="text-xs text-[#a8a49e]">
                  Computed from {insights.analyzedGamesCount} analyzed of{" "}
                  {insights.filteredGamesCount} matching games (select a card to
                  inspect supporting games).
                </p>
              </div>
              <Link
                href={`/games${queryString}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#81b64c] hover:underline"
              >
                View all {insights.filteredGamesCount} games
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {insights.highlights.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#262421] p-5 text-sm text-[#c4c1bc]">
                Games are stored! Click{" "}
                <strong className="text-white">Analyze Remaining</strong> above
                to evaluate moves with Stockfish and surface repeating patterns.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {insights.highlights.map((card) => {
                  const borderAccent =
                    card.severity === "high"
                      ? "border-[#fa412d]/40 hover:border-[#fa412d]"
                      : card.severity === "medium"
                        ? "border-[#ffa459]/40 hover:border-[#ffa459]"
                        : "border-white/10 hover:border-[#81b64c]/60";

                  return (
                    <Link
                      key={card.id}
                      href={`/patterns/${encodeURIComponent(card.id)}${queryString}`}
                      className={`flex flex-col justify-between gap-3 rounded-xl border bg-[#262421] p-4 transition hover:bg-[#2d2b28] ${borderAccent}`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#e7c07a]">
                            {card.type.replace("-", " ")}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#a8dc73]">
                            {card.metricLabel}
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-white">
                          {card.title}
                        </h2>
                        <p className="text-xs leading-relaxed text-[#b6b4b0]">
                          {card.summary}
                        </p>
                      </div>
                      <div className="flex items-center justify-between border-t border-white/5 pt-2 text-xs font-semibold text-[#e5e5e5]">
                        <span>
                          {card.gameCount} supporting game
                          {card.gameCount === 1 ? "" : "s"}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#81b64c]" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* Phase Breakdown + White vs Black Comparison */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-white/10 bg-[#262421] p-4">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#e7c07a]">
                Mistakes &amp; Blunders by Phase
              </h2>
              <div className="space-y-3">
                {insights.phases.map((p) => {
                  const errPct =
                    p.ownerMoves > 0
                      ? ((p.mistakes + p.blunders) / p.ownerMoves) * 100
                      : 0;
                  return (
                    <Link
                      key={p.phase}
                      href={`/patterns/${encodeURIComponent(`phase:${p.phase}`)}${queryString}`}
                      className="block rounded-lg border border-white/5 bg-[#1b1916] p-3 transition hover:border-[#81b64c]/50"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold capitalize text-white">
                          {p.phase}
                        </span>
                        <span className="font-mono text-[#cfcdc9]">
                          {p.mistakes} mistakes · {p.blunders} blunders ({p.ownerMoves} moves)
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#81b64c]"
                          style={{ width: `${Math.min(100, errPct * 4)}%` }}
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-white/10 bg-[#262421] p-4">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#e7c07a]">
                White vs Black Split
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[insights.colorSplit.white, insights.colorSplit.black].map(
                  (c) => {
                    const isWhite = c.color === "w";
                    return (
                      <Link
                        key={c.color}
                        href={`/patterns/${encodeURIComponent(`color:${c.color}`)}${queryString}`}
                        className="rounded-lg border border-white/5 bg-[#1b1916] p-3.5 transition hover:border-[#81b64c]/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-white">
                            {isWhite ? "White" : "Black"}
                          </span>
                          <span className="font-mono text-xs font-bold text-[#a8dc73]">
                            {Math.round(c.winRate * 100)}% wins
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs text-[#c4c1bc]">
                          {c.wins}W · {c.losses}L · {c.draws}D ({c.games} games)
                        </p>
                        <p className="mt-1.5 text-xs text-[#a8a49e]">
                          Error rate:{" "}
                          <strong className="font-mono text-white">
                            {(c.errorRate * 100).toFixed(1)}%
                          </strong>{" "}
                          ({c.mistakes}M / {c.blunders}B)
                        </p>
                      </Link>
                    );
                  }
                )}
              </div>

              {/* Time Trouble summary */}
              <Link
                href={`/patterns/time-trouble${queryString}`}
                className="mt-3 flex items-center justify-between rounded-lg border border-white/5 bg-[#1b1916] p-3.5 transition hover:border-[#ffa459]/50"
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-[#ffa459]" />
                  <div>
                    <div className="text-xs font-bold text-white">
                      Time Trouble &amp; Timeouts
                    </div>
                    <div className="text-[11px] text-[#a8a49e]">
                      {insights.timeTrouble.timeoutLosses} timeouts ·{" "}
                      {insights.timeTrouble.clockScrambleGames} severe clock
                      scrambles
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-[#ffb97d]">
                  {insights.timeTrouble.totalGames} games
                </span>
              </Link>
            </section>
          </div>

          {/* Piece Losses + Piece Reliance */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-white/10 bg-[#262421] p-4">
              <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#e7c07a]">
                <ShieldAlert className="h-4 w-4" />
                Most Frequently Hung Pieces
              </h2>
              {insights.pieceLosses.length === 0 ? (
                <p className="text-xs text-[#9e9c99]">
                  No piece-loss mistakes detected in this filtered set.
                </p>
              ) : (
                <div className="space-y-2">
                  {insights.pieceLosses.map((pl) => (
                    <Link
                      key={pl.piece}
                      href={`/patterns/${encodeURIComponent(`piece-loss:${pl.piece}`)}${queryString}`}
                      className="flex items-center justify-between rounded-lg border border-white/5 bg-[#1b1916] px-3 py-2.5 text-xs transition hover:border-[#fa412d]/50"
                    >
                      <span className="font-bold text-white">
                        {pl.label}
                      </span>
                      <span className="font-mono text-[#ff8678]">
                        {pl.gameCount} games ({pl.totalLosses} drops)
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-white/10 bg-[#262421] p-4">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-[#e7c07a]">
                Middlegame Piece Reliance (&ge;40% Move Share)
              </h2>
              {insights.pieceReliance.length === 0 ? (
                <p className="text-xs text-[#9e9c99]">
                  No single piece exceeded 40% of non-pawn middlegame moves.
                </p>
              ) : (
                <div className="space-y-2">
                  {insights.pieceReliance.map((pr) => (
                    <Link
                      key={pr.piece}
                      href={`/patterns/${encodeURIComponent(`piece-reliance:${pr.piece}`)}${queryString}`}
                      className="flex items-center justify-between rounded-lg border border-white/5 bg-[#1b1916] px-3 py-2.5 text-xs transition hover:border-[#81b64c]/50"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{pr.label}</span>
                        {pr.highlighted && (
                          <span className="rounded bg-[#ffa459]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#ffb97d]">
                            &ge;30% Archive Flag
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[#cfcdc9]">
                        {pr.gameCount} games (
                        {Math.round(pr.shareOfFilteredGames * 100)}%)
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Opening Performance Table (>=5 games per SRS FR-010) */}
          <section className="rounded-xl border border-white/10 bg-[#262421] p-4">
            <h2 className="mb-1 text-sm font-bold uppercase tracking-wider text-[#e7c07a]">
              Opening Records (&ge;5 Games in Filter)
            </h2>
            <p className="mb-3 text-xs text-[#9e9c99]">
              Openings with fewer than five matching games are hidden per SRS
              FR-010.
            </p>
            {insights.openings.length === 0 ? (
              <p className="text-xs text-[#a8a49e]">
                No single opening has reached five games in the current filtered
                set.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#9e9c99]">
                      <th className="py-2 pr-4">Opening</th>
                      <th className="px-3 py-2">Games</th>
                      <th className="px-3 py-2">W / L / D</th>
                      <th className="py-2 pl-3 text-right">Win Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {insights.openings.map((op) => (
                      <tr key={op.opening} className="hover:bg-white/5">
                        <td className="py-2.5 pr-4 font-semibold text-white">
                          <Link
                            href={`/patterns/${encodeURIComponent(
                              `opening:${op.opening
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "-")
                                .replace(/^-+|-+$/g, "")}`
                            )}${queryString}`}
                            className="hover:text-[#81b64c] hover:underline"
                          >
                            {op.opening}
                          </Link>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[#cfcdc9]">
                          {op.games}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[#cfcdc9]">
                          {op.wins}W · {op.losses}L · {op.draws}D
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono font-bold text-[#a8dc73]">
                          {Math.round(op.winRate * 100)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
