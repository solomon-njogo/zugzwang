"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";
import {
  Award,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  FlipVertical2,
  ListTree,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import EvalBar from "@/components/EvalBar";
import PlayerBar from "@/components/PlayerBar";
import TimeVsEvalChart from "@/components/TimeVsEvalChart";
import { useStockfish } from "@/lib/chess/engine";
import {
  CLASSIFICATION_META,
  computeGameReviewSummary,
  computeMaterialFromFen,
  formatClock,
  formatEval,
  INITIAL_FEN,
  parseGamePgn,
  playMoveOnFen,
  PRESET_GAMES,
  SAMPLE_PGN,
} from "@/lib/chess/pgn";
import type {
  BoardTheme,
  Color,
  DiagnosticTag,
  MoveClassification,
  MoveNode,
} from "@/lib/types";

const ChessBoard = dynamic(() => import("@/components/ChessBoard"), {
  ssr: false,
  loading: () => (
    <div className="aspect-square w-full animate-pulse rounded-[4px] bg-[#262522] shadow-[0_8px_28px_rgba(0,0,0,0.45)]" />
  ),
});

const CLASSIFICATION_ORDER: MoveClassification[] = [
  "brilliant",
  "great",
  "best",
  "excellent",
  "good",
  "book",
  "inaccuracy",
  "mistake",
  "blunder",
];

const KEY_MOVE_TYPES = new Set<MoveClassification>([
  "brilliant",
  "great",
  "inaccuracy",
  "mistake",
  "blunder",
]);

const DIAGNOSTIC_META: Record<
  DiagnosticTag,
  { label: string; description: string; badgeClass: string }
> = {
  "time-scramble": {
    label: "Time Scramble",
    description:
      "Made under severe time pressure (<20s left on the clock), leading to a sharp evaluation drop.",
    badgeClass: "bg-[#fa412d]/15 text-[#ff7b6b] border-[#fa412d]/35",
  },
  "impulsive-move": {
    label: "Impulsive (<2s)",
    description:
      "Played in under 2 seconds in a critical position where deeper calculation was needed.",
    badgeClass: "bg-[#ffa459]/15 text-[#ffc088] border-[#ffa459]/35",
  },
  "opening-gap": {
    label: "Opening Prep Gap",
    description:
      "Early theoretical misstep within the first 10 moves that conceded immediate advantage.",
    badgeClass: "bg-[#5c8bb0]/15 text-[#88b7db] border-[#5c8bb0]/35",
  },
  "tactical-blunder": {
    label: "Tactical Blind Spot",
    description:
      "Missed a direct tactical refutation, hanging piece, or forcing sequence.",
    badgeClass: "bg-[#fa412d]/15 text-[#ff7b6b] border-[#fa412d]/35",
  },
  "endgame-leak": {
    label: "Endgame Leak",
    description:
      "Technical conversion slip in a simplified endgame (10 or fewer pieces remaining).",
    badgeClass: "bg-[#a88865]/20 text-[#d8ba98] border-[#a88865]/40",
  },
};

const THEME_CYCLE: { id: BoardTheme; label: string; swatch: string }[] = [
  { id: "green", label: "Green", swatch: "#739552" },
  { id: "wood", label: "Wood", swatch: "#b58863" },
  { id: "ice", label: "Ice", swatch: "#8ca2ad" },
];

export default function ChessWorkbench() {
  const [pgnInput, setPgnInput] = useState(SAMPLE_PGN);
  const [showPgnModal, setShowPgnModal] = useState(false);
  const [pgnDraft, setPgnDraft] = useState(SAMPLE_PGN);

  const game = useMemo(() => parseGamePgn(pgnInput), [pgnInput]);
  const summary = useMemo(
    () => computeGameReviewSummary(game.moves),
    [game.moves]
  );

  const [currentPly, setCurrentPly] = useState(0);
  const [orientation, setOrientation] = useState<"white" | "black">("white");
  const [boardTheme, setBoardTheme] = useState<BoardTheme>("green");
  const [activeTab, setActiveTab] = useState<"review" | "analysis">("review");
  const [isPlaying, setIsPlaying] = useState(false);
  const [exploreState, setExploreState] = useState<{
    fen: string;
    lastMove: [Key, Key];
    san: string;
  } | null>(null);

  const activeMoveBtnRef = useRef<HTMLButtonElement | null>(null);
  const { status: engineStatus, analysis, analyze, stop } = useStockfish();

  const currentMove: MoveNode | undefined =
    currentPly > 0 ? game.moves[currentPly - 1] : undefined;

  const activeFen =
    exploreState?.fen ?? currentMove?.fen ?? game.initialFen ?? INITIAL_FEN;

  const activeLastMove: [Key, Key] | undefined = exploreState
    ? exploreState.lastMove
    : currentMove
      ? [currentMove.from as Key, currentMove.to as Key]
      : undefined;

  const activeEval =
    analysis && analysis.fen === activeFen
      ? analysis.eval
      : currentMove?.eval;

  const material = useMemo(
    () => computeMaterialFromFen(activeFen),
    [activeFen]
  );

  const activeTurnColor: Color = useMemo(() => {
    const turnPart = activeFen.split(" ")[1];
    return turnPart === "b" ? "b" : "w";
  }, [activeFen]);

  const shapes: DrawShape[] = useMemo(() => {
    const list: DrawShape[] = [];
    if (
      !exploreState &&
      currentMove &&
      (currentMove.classification === "blunder" ||
        currentMove.classification === "mistake")
    ) {
      list.push({
        orig: currentMove.from as Key,
        dest: currentMove.to as Key,
        brush: currentMove.classification === "blunder" ? "ccRed" : "ccOrange",
      });
    }
    if (
      analysis &&
      analysis.fen === activeFen &&
      analysis.bestMoveUci.length >= 4
    ) {
      list.push({
        orig: analysis.bestMoveUci.slice(0, 2) as Key,
        dest: analysis.bestMoveUci.slice(2, 4) as Key,
        brush: "ccGreen",
      });
    }
    return list;
  }, [exploreState, currentMove, analysis, activeFen]);

  const classificationBadge = useMemo(() => {
    if (exploreState || !currentMove?.classification) return undefined;
    return {
      square: currentMove.to as Key,
      classification: currentMove.classification,
    };
  }, [exploreState, currentMove]);

  const goToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(game.moves.length, ply));
      setIsPlaying(false);
      setExploreState(null);
      setCurrentPly(clamped);
    },
    [game.moves.length]
  );

  const goToNextKeyMove = useCallback(() => {
    setIsPlaying(false);
    setExploreState(null);
    if (game.moves.length === 0) return;

    if (currentPly === 0) {
      const firstKey = game.moves.find(
        (m) => m.classification && KEY_MOVE_TYPES.has(m.classification)
      );
      setCurrentPly(firstKey ? firstKey.ply : 1);
      return;
    }

    const nextKey =
      game.moves.find(
        (m) =>
          m.ply > currentPly &&
          m.classification &&
          KEY_MOVE_TYPES.has(m.classification)
      ) ??
      game.moves.find(
        (m) => m.classification && KEY_MOVE_TYPES.has(m.classification)
      );

    if (nextKey) {
      setCurrentPly(nextKey.ply);
    } else {
      setCurrentPly(
        currentPly < game.moves.length ? currentPly + 1 : 0
      );
    }
  }, [currentPly, game.moves]);

  const handleBoardMove = useCallback(
    (from: string, to: string) => {
      setIsPlaying(false);
      const nextMainline = game.moves[currentPly];
      if (
        !exploreState &&
        nextMainline &&
        nextMainline.from === from &&
        nextMainline.to === to
      ) {
        setCurrentPly(currentPly + 1);
        return;
      }

      const played = playMoveOnFen(activeFen, from, to);
      if (!played) return;

      setExploreState({
        fen: played.fen,
        lastMove: [from as Key, to as Key],
        san: played.san,
      });
    },
    [game.moves, currentPly, exploreState, activeFen]
  );

  const cycleTheme = useCallback(() => {
    setBoardTheme((prev) => {
      const idx = THEME_CYCLE.findIndex((t) => t.id === prev);
      return THEME_CYCLE[(idx + 1) % THEME_CYCLE.length].id;
    });
  }, []);

  // Autoplay interval
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentPly((prev) => {
        if (prev >= game.moves.length) {
          setIsPlaying(false);
          return prev;
        }
        const next = prev + 1;
        if (next >= game.moves.length) {
          setIsPlaying(false);
        }
        return next;
      });
    }, 1100);
    return () => window.clearInterval(timer);
  }, [isPlaying, game.moves.length]);

  // Keep active move visible in Analysis move table
  useEffect(() => {
    if (activeTab === "analysis" && activeMoveBtnRef.current) {
      activeMoveBtnRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [currentPly, activeTab]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLInputElement
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToPly(currentPly - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToPly(currentPly + 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        goToPly(0);
      } else if (e.key === "End") {
        e.preventDefault();
        goToPly(game.moves.length);
      } else if (e.key === " ") {
        e.preventDefault();
        setExploreState(null);
        setIsPlaying((playing) => {
          if (!playing && currentPly >= game.moves.length) {
            setCurrentPly(0);
          }
          return !playing;
        });
      } else if (e.key.toLowerCase() === "f") {
        setOrientation((o) => (o === "white" ? "black" : "white"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentPly, game.moves.length, goToPly]);

  const movePairs = useMemo(() => {
    const pairs: { moveNumber: number; white?: MoveNode; black?: MoveNode }[] =
      [];
    for (const m of game.moves) {
      const last = pairs[pairs.length - 1];
      if (
        m.turn === "w" ||
        !last ||
        last.moveNumber !== m.moveNumber ||
        last.black
      ) {
        pairs.push({
          moveNumber: m.moveNumber,
          white: m.turn === "w" ? m : undefined,
          black: m.turn === "b" ? m : undefined,
        });
      } else {
        last.black = m;
      }
    }
    return pairs;
  }, [game.moves]);

  const whiteName = game.headers.White ?? "White";
  const blackName = game.headers.Black ?? "Black";
  const whiteElo = game.headers.WhiteElo;
  const blackElo = game.headers.BlackElo;

  const getLatestClock = (color: Color): number | undefined => {
    for (let i = Math.min(currentPly, game.moves.length) - 1; i >= 0; i--) {
      if (game.moves[i].turn === color && game.moves[i].clockSeconds !== undefined) {
        return game.moves[i].clockSeconds;
      }
    }
    return undefined;
  };

  const topColor: Color = orientation === "white" ? "b" : "w";
  const bottomColor: Color = orientation === "white" ? "w" : "b";

  const topProps = {
    name: topColor === "w" ? whiteName : blackName,
    elo: topColor === "w" ? whiteElo : blackElo,
    color: topColor,
    isTurn: activeTurnColor === topColor,
    clockSeconds: getLatestClock(topColor),
    captured:
      topColor === "w" ? material.capturedByWhite : material.capturedByBlack,
    materialAdvantage:
      topColor === "w"
        ? Math.max(0, material.whiteAdvantage)
        : Math.max(0, -material.whiteAdvantage),
  };

  const bottomProps = {
    name: bottomColor === "w" ? whiteName : blackName,
    elo: bottomColor === "w" ? whiteElo : blackElo,
    color: bottomColor,
    isTurn: activeTurnColor === bottomColor,
    clockSeconds: getLatestClock(bottomColor),
    captured:
      bottomColor === "w"
        ? material.capturedByWhite
        : material.capturedByBlack,
    materialAdvantage:
      bottomColor === "w"
        ? Math.max(0, material.whiteAdvantage)
        : Math.max(0, -material.whiteAdvantage),
  };

  const totalBlunders =
    summary.counts.w.blunder + summary.counts.b.blunder;
  const currentThemeObj =
    THEME_CYCLE.find((t) => t.id === boardTheme) ?? THEME_CYCLE[0];
  const canRetry =
    !exploreState &&
    currentMove &&
    (currentMove.classification === "mistake" ||
      currentMove.classification === "blunder");

  return (
    <div className="flex min-h-dvh flex-col bg-[#302e2b] text-white md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden shrink-0 flex-col justify-between border-r border-black/25 bg-[#262421] px-2.5 py-4 md:flex md:w-[68px] xl:w-[196px]">
        <div className="flex flex-col gap-5">
          {/* Brand */}
          <div className="flex items-center gap-2.5 px-1.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#81b64c] text-xl font-bold text-white shadow-[0_3px_0_0_#537133]">
              ♟
            </div>
            <div className="hidden min-w-0 xl:block">
              <div className="truncate text-base font-extrabold tracking-tight text-white">
                ZugZwang
              </div>
              <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#81b64c]">
                Game Review
              </div>
            </div>
          </div>

          {/* Nav items */}
          <nav className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm font-semibold transition ${
                activeTab === "review"
                  ? "bg-[#383633] text-white"
                  : "text-[#b6b4b0] hover:bg-[#302e2b] hover:text-white"
              }`}
              title="Game Review"
            >
              <Award className="h-5 w-5 shrink-0 text-[#81b64c]" />
              <span className="hidden xl:inline">Review</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("analysis")}
              className={`flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm font-semibold transition ${
                activeTab === "analysis"
                  ? "bg-[#383633] text-white"
                  : "text-[#b6b4b0] hover:bg-[#302e2b] hover:text-white"
              }`}
              title="Moves & Engine Analysis"
            >
              <ListTree className="h-5 w-5 shrink-0 text-[#5c8bb0]" />
              <span className="hidden xl:inline">Analysis</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPgnDraft(pgnInput);
                setShowPgnModal(true);
              }}
              className="flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm font-semibold text-[#b6b4b0] transition hover:bg-[#302e2b] hover:text-white"
              title="Import PGN"
            >
              <FileText className="h-5 w-5 shrink-0 text-[#f7c631]" />
              <span className="hidden xl:inline">Import PGN</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setOrientation((o) => (o === "white" ? "black" : "white"))
              }
              className="flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm font-semibold text-[#b6b4b0] transition hover:bg-[#302e2b] hover:text-white"
              title="Flip Board (F)"
            >
              <FlipVertical2 className="h-5 w-5 shrink-0 text-[#b6b4b0]" />
              <span className="hidden xl:inline">Flip Board</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              className="flex items-center gap-3 rounded-md px-2.5 py-2.5 text-sm font-semibold text-[#b6b4b0] transition hover:bg-[#302e2b] hover:text-white"
              title={`Board Theme: ${currentThemeObj.label}`}
            >
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] ring-1 ring-white/25"
                style={{ backgroundColor: currentThemeObj.swatch }}
              >
                <Palette className="h-3 w-3 text-white drop-shadow" />
              </span>
              <span className="hidden xl:inline">
                Theme: {currentThemeObj.label}
              </span>
            </button>
          </nav>
        </div>

        {/* Engine Status Card */}
        <div
          className="rounded-md bg-[#1f1e1b] p-2 text-xs text-[#9e9c99] ring-1 ring-white/5"
          title={
            engineStatus === "unavailable"
              ? "Place stockfish.js & stockfish.wasm in public/stockfish/ to enable local engine analysis"
              : "Stockfish WASM worker"
          }
        >
          <div className="flex items-center justify-center gap-2 xl:justify-start">
            <Cpu
              className={`h-4 w-4 shrink-0 ${
                engineStatus === "ready" || engineStatus === "analyzing"
                  ? "text-[#81b64c]"
                  : "text-[#8b8987]"
              }`}
            />
            <span className="hidden truncate font-medium text-[#e5e5e5] xl:inline">
              {engineStatus === "analyzing"
                ? `Depth ${analysis?.depth ?? "..."}`
                : engineStatus === "ready"
                  ? "Stockfish Ready"
                  : engineStatus === "loading"
                    ? "Loading Engine..."
                    : "PGN Eval Mode"}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="flex items-center justify-between border-b border-black/30 bg-[#262421] px-3 py-2.5 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-[#81b64c] text-base font-bold text-white shadow-[0_2px_0_0_#537133]">
            ♟
          </div>
          <span className="text-sm font-extrabold tracking-tight">
            ZugZwang
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleTheme}
            className="inline-flex items-center gap-1.5 rounded bg-[#383633] px-2.5 py-1.5 text-xs font-semibold text-[#e5e5e5]"
          >
            <span
              className="h-3 w-3 rounded-xs ring-1 ring-white/30"
              style={{ backgroundColor: currentThemeObj.swatch }}
            />
            {currentThemeObj.label}
          </button>
          <button
            type="button"
            onClick={() => {
              setPgnDraft(pgnInput);
              setShowPgnModal(true);
            }}
            className="inline-flex items-center gap-1 rounded bg-[#81b64c] px-2.5 py-1.5 text-xs font-bold text-white shadow-[0_2px_0_0_#537133]"
          >
            <FileText className="h-3.5 w-3.5" />
            PGN
          </button>
        </div>
      </header>

      {/* Main Stage: Board + Game Review Sidebar */}
      <main className="mx-auto flex w-full max-w-[1220px] flex-1 flex-col justify-center gap-4 p-3 sm:p-4 lg:flex-row lg:items-stretch lg:gap-6">
        {/* Center Board Column */}
        <section className="mx-auto flex w-full max-w-[600px] flex-col justify-center gap-1.5">
          <PlayerBar {...topProps} />

          <div className="grid grid-cols-[24px_minmax(0,1fr)] items-stretch gap-2 sm:grid-cols-[28px_minmax(0,1fr)]">
            <EvalBar evalScore={activeEval} orientation={orientation} />
            <ChessBoard
              fen={activeFen}
              orientation={orientation}
              theme={boardTheme}
              lastMove={activeLastMove}
              shapes={shapes}
              classificationBadge={classificationBadge}
              onMove={handleBoardMove}
            />
          </div>

          <PlayerBar {...bottomProps} />
        </section>

        {/* Right Chess.com Game Review & Analysis Panel */}
        <aside className="flex w-full shrink-0 flex-col overflow-hidden rounded-lg border border-[#3c3a37]/60 bg-[#262522] shadow-[0_8px_28px_rgba(0,0,0,0.38)] lg:max-h-[calc(100dvh-2rem)] lg:w-[390px] xl:w-[420px]">
          {/* Panel Tabs */}
          <div className="grid grid-cols-2 border-b border-[#3c3a37] bg-[#1f1e1b]">
            <button
              type="button"
              onClick={() => setActiveTab("review")}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs uppercase tracking-wider transition ${
                activeTab === "review"
                  ? "border-b-2 border-[#81b64c] bg-[#262522] font-bold text-white"
                  : "font-semibold text-[#9e9c99] hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Review
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("analysis")}
              className={`flex items-center justify-center gap-1.5 py-3 text-xs uppercase tracking-wider transition ${
                activeTab === "analysis"
                  ? "border-b-2 border-[#81b64c] bg-[#262522] font-bold text-white"
                  : "font-semibold text-[#9e9c99] hover:text-white"
              }`}
            >
              <ListTree className="h-3.5 w-3.5" />
              Analysis
            </button>
          </div>

          {/* Coach Commentary Bubble */}
          <div className="border-b border-[#3c3a37]/70 bg-[#2b2926] p-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#81b64c] text-base font-extrabold text-white ring-2 ring-white/20">
                ♟
              </div>
              <div className="relative flex-1 rounded-lg bg-[#f5f5f5] px-3 py-2 text-xs leading-relaxed text-[#262421] shadow-sm">
                {exploreState ? (
                  <div>
                    <div className="font-bold text-[#262421]">
                      Exploring variation:{" "}
                      <span className="font-mono">{exploreState.san}</span>
                    </div>
                    <p className="mt-0.5 text-[#4a4743]">
                      Test alternative lines on the board, or click{" "}
                      <span className="font-semibold">Back to Game</span> to
                      return to the review.
                    </p>
                  </div>
                ) : currentPly === 0 ? (
                  <div>
                    <div className="font-bold text-[#262421]">
                      Game Review Ready
                    </div>
                    <p className="mt-0.5 text-[#4a4743]">
                      White accuracy:{" "}
                      <span className="font-bold text-[#262421]">
                        {summary.whiteAccuracy.toFixed(1)}%
                      </span>{" "}
                      · Black:{" "}
                      <span className="font-bold text-[#262421]">
                        {summary.blackAccuracy.toFixed(1)}%
                      </span>
                      . Found{" "}
                      <span className="font-bold text-[#c93424]">
                        {totalBlunders} blunder{totalBlunders === 1 ? "" : "s"}
                      </span>
                      —click <span className="font-semibold">Start Review</span>{" "}
                      to diagnose why.
                    </p>
                  </div>
                ) : currentMove ? (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        {currentMove.classification && (
                          <span
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold text-white"
                            style={{
                              backgroundColor:
                                CLASSIFICATION_META[currentMove.classification]
                                  .color,
                            }}
                          >
                            {
                              CLASSIFICATION_META[currentMove.classification]
                                .svgText
                            }{" "}
                            {
                              CLASSIFICATION_META[currentMove.classification]
                                .label
                            }
                          </span>
                        )}
                        <span className="font-mono font-bold text-[#262421]">
                          {currentMove.moveNumber}
                          {currentMove.turn === "w" ? "." : "..."}{" "}
                          {currentMove.san}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-bold text-[#53504b]">
                        {formatEval(currentMove.eval)}
                      </span>
                    </div>

                    <p className="mt-1 text-[#3d3a36]">
                      {currentMove.diagnostic ? (
                        <>
                          <span className="font-bold text-[#b33430]">
                            {DIAGNOSTIC_META[currentMove.diagnostic].label}:
                          </span>{" "}
                          {DIAGNOSTIC_META[currentMove.diagnostic].description}
                        </>
                      ) : currentMove.classification === "book" ? (
                        "Standard opening book theory."
                      ) : currentMove.classification === "great" ? (
                        "Strong forcing move that seizes the initiative."
                      ) : (
                        "Solid move maintaining position balance."
                      )}
                    </p>

                    {(currentMove.timeSpentSeconds !== undefined ||
                      currentMove.clockSeconds !== undefined) && (
                      <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-[#66635e]">
                        {currentMove.timeSpentSeconds !== undefined && (
                          <span>{currentMove.timeSpentSeconds}s spent</span>
                        )}
                        {currentMove.clockSeconds !== undefined && (
                          <span>
                            · {formatClock(currentMove.clockSeconds)} remaining
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Tab Body */}
          {activeTab === "review" ? (
            <div className="cc-scrollbar flex-1 space-y-3.5 overflow-y-auto p-3">
              <TimeVsEvalChart
                moves={game.moves}
                currentPly={currentPly}
                onSelectPly={goToPly}
              />

              {/* Chess.com Accuracy Boxes */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col items-center rounded-md border border-[#3c3a37]/70 bg-[#1f1e1b] p-2.5">
                  <span className="max-w-full truncate text-xs font-semibold text-[#e5e5e5]">
                    {whiteName}
                  </span>
                  <div className="mt-1.5 w-full rounded bg-[#f5f5f5] py-1 text-center font-mono text-lg font-extrabold text-[#262421]">
                    {summary.whiteAccuracy.toFixed(1)}
                  </div>
                  <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#9e9c99]">
                    Accuracy
                  </span>
                </div>

                <div className="flex flex-col items-center rounded-md border border-[#3c3a37]/70 bg-[#1f1e1b] p-2.5">
                  <span className="max-w-full truncate text-xs font-semibold text-[#e5e5e5]">
                    {blackName}
                  </span>
                  <div className="mt-1.5 w-full rounded bg-[#161513] py-1 text-center font-mono text-lg font-extrabold text-white ring-1 ring-white/15">
                    {summary.blackAccuracy.toFixed(1)}
                  </div>
                  <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-[#9e9c99]">
                    Accuracy
                  </span>
                </div>
              </div>

              {/* Move Classification Breakdown Table */}
              <div className="overflow-hidden rounded-md border border-[#3c3a37]/70 bg-[#1f1e1b]">
                <div className="border-b border-[#3c3a37]/60 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#9e9c99]">
                  Move Classification
                </div>
                <div className="divide-y divide-[#2e2c29]">
                  {CLASSIFICATION_ORDER.map((cls) => {
                    const meta = CLASSIFICATION_META[cls];
                    const wCount = summary.counts.w[cls];
                    const bCount = summary.counts.b[cls];
                    const total = wCount + bCount;

                    return (
                      <button
                        key={cls}
                        type="button"
                        disabled={total === 0}
                        onClick={() => {
                          const match =
                            game.moves.find(
                              (m) =>
                                m.classification === cls && m.ply > currentPly
                            ) ??
                            game.moves.find((m) => m.classification === cls);
                          if (match) goToPly(match.ply);
                        }}
                        className="grid w-full grid-cols-[44px_1fr_44px] items-center px-3 py-1.5 text-xs transition hover:bg-[#2a2825] disabled:opacity-45 disabled:hover:bg-transparent"
                      >
                        <span className="text-left font-mono font-bold text-[#f1f1f1]">
                          {wCount}
                        </span>
                        <span className="flex items-center justify-center gap-2">
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold text-white"
                            style={{ backgroundColor: meta.color }}
                          >
                            {meta.svgText}
                          </span>
                          <span className="font-medium text-[#dad8d6]">
                            {meta.label}
                          </span>
                        </span>
                        <span className="text-right font-mono font-bold text-[#f1f1f1]">
                          {bCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ZugZwang Root-Cause Autopsy */}
              <div className="overflow-hidden rounded-md border border-[#3c3a37]/70 bg-[#1f1e1b]">
                <div className="border-b border-[#3c3a37]/60 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#9e9c99]">
                  ZugZwang Blunder Autopsy
                </div>
                <div className="grid grid-cols-1 gap-1.5 p-2.5 sm:grid-cols-2">
                  {(Object.keys(DIAGNOSTIC_META) as DiagnosticTag[]).map(
                    (tag) => {
                      const count = summary.diagnostics[tag];
                      const meta = DIAGNOSTIC_META[tag];
                      return (
                        <button
                          key={tag}
                          type="button"
                          disabled={count === 0}
                          onClick={() => {
                            const match =
                              game.moves.find(
                                (m) =>
                                  m.diagnostic === tag && m.ply > currentPly
                              ) ??
                              game.moves.find((m) => m.diagnostic === tag);
                            if (match) goToPly(match.ply);
                          }}
                          className={`flex items-center justify-between rounded border px-2.5 py-2 text-left text-xs transition ${
                            count > 0
                              ? `${meta.badgeClass} hover:brightness-110`
                              : "border-[#3c3a37]/50 bg-[#262522] text-[#7c7974]"
                          }`}
                        >
                          <span className="truncate font-semibold">
                            {meta.label}
                          </span>
                          <span className="ml-2 font-mono font-extrabold">
                            {count}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Analysis Tab: Engine Strip + Striped 2-Column Move Table */
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex items-center justify-between gap-2 border-b border-[#3c3a37]/70 bg-[#1f1e1b] px-3 py-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded bg-[#383633] px-2 py-0.5 font-mono font-bold text-white">
                    {formatEval(activeEval)}
                  </span>
                  <span className="truncate font-mono text-[11px] text-[#9e9c99]">
                    {analysis && analysis.fen === activeFen
                      ? `d${analysis.depth}: ${analysis.pv.slice(0, 4).join(" ")}`
                      : engineStatus === "unavailable"
                        ? "PGN annotation mode"
                        : "Engine ready"}
                  </span>
                </div>
                {(engineStatus === "ready" || engineStatus === "analyzing") && (
                  <button
                    type="button"
                    onClick={() =>
                      engineStatus === "analyzing"
                        ? stop()
                        : analyze(activeFen, 16)
                    }
                    className="shrink-0 rounded bg-[#81b64c]/20 px-2.5 py-1 text-[11px] font-bold text-[#95bb4a] ring-1 ring-[#81b64c]/40 hover:bg-[#81b64c]/30"
                  >
                    {engineStatus === "analyzing" ? "Stop" : "Analyze"}
                  </button>
                )}
              </div>

              <div className="cc-scrollbar flex-1 overflow-y-auto">
                {movePairs.length === 0 ? (
                  <p className="p-6 text-center text-xs text-[#9e9c99]">
                    No moves found in PGN.
                  </p>
                ) : (
                  <div className="font-mono text-xs">
                    {movePairs.map((pair, rowIdx) => (
                      <div
                        key={pair.moveNumber}
                        className={`grid grid-cols-[40px_1fr_1fr] items-center ${
                          rowIdx % 2 === 0 ? "bg-[#2a2825]" : "bg-[#242320]"
                        }`}
                      >
                        <span className="px-2.5 py-2 text-[#8b8987]">
                          {pair.moveNumber}.
                        </span>
                        {[pair.white, pair.black].map((m, colIdx) => {
                          if (!m) {
                            return (
                              <span
                                key={`empty-${pair.moveNumber}-${colIdx}`}
                                className="px-2.5 py-2 text-[#7c7974]"
                              >
                                {colIdx === 0 ? "..." : ""}
                              </span>
                            );
                          }
                          const isActive =
                            currentPly === m.ply && !exploreState;
                          const clsMeta = m.classification
                            ? CLASSIFICATION_META[m.classification]
                            : null;

                          return (
                            <button
                              key={m.id}
                              ref={isActive ? activeMoveBtnRef : undefined}
                              type="button"
                              onClick={() => goToPly(m.ply)}
                              className={`flex items-center justify-between gap-1 px-2.5 py-2 text-left transition ${
                                isActive
                                  ? "bg-[#45423e] text-white ring-1 ring-inset ring-[#81b64c]"
                                  : "text-[#e5e5e5] hover:bg-[#383633]"
                              }`}
                            >
                              <span className="flex items-center gap-1.5 truncate">
                                {clsMeta && (
                                  <span
                                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold text-white"
                                    style={{ backgroundColor: clsMeta.color }}
                                    title={clsMeta.label}
                                  >
                                    {clsMeta.svgText}
                                  </span>
                                )}
                                <span className="font-sans text-xs font-bold">
                                  {m.san}
                                </span>
                              </span>
                              <span className="shrink-0 text-[10px] text-[#9e9c99]">
                                {m.clockSeconds !== undefined
                                  ? formatClock(m.clockSeconds)
                                  : formatEval(m.eval)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pinned Bottom Control Dock */}
          <div className="space-y-2.5 border-t border-[#3c3a37] bg-[#1f1e1b] p-3">
            {/* Primary 3D Green CTA Row */}
            <div className="flex items-center gap-2">
              {exploreState ? (
                <button
                  type="button"
                  onClick={() => setExploreState(null)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#383633] px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_0_#21201d] transition hover:bg-[#45423e] active:translate-y-[2px] active:shadow-[0_2px_0_0_#21201d]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Back to Game
                </button>
              ) : (
                canRetry && (
                  <button
                    type="button"
                    onClick={() => goToPly(currentPly - 1)}
                    className="flex items-center justify-center gap-1.5 rounded-md bg-[#383633] px-4 py-2.5 text-sm font-bold text-white shadow-[0_4px_0_0_#21201d] transition hover:bg-[#45423e] active:translate-y-[2px] active:shadow-[0_2px_0_0_#21201d]"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Retry
                  </button>
                )
              )}

              <button
                type="button"
                onClick={goToNextKeyMove}
                disabled={game.moves.length === 0}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#81b64c] px-4 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_0_#537133] transition hover:bg-[#95bb4a] active:translate-y-[2px] active:shadow-[0_2px_0_0_#537133] disabled:opacity-45"
              >
                {currentPly === 0 ? "Start Review" : "Next Key Move"}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Transport Toolbar */}
            <div className="grid grid-cols-6 gap-1.5">
              <button
                type="button"
                onClick={() => goToPly(0)}
                disabled={currentPly === 0 && !exploreState}
                className="flex items-center justify-center rounded bg-[#383633] py-2 text-[#dad8d6] transition hover:bg-[#45423e] disabled:opacity-35"
                title="First move (Home)"
              >
                <ChevronFirst className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goToPly(currentPly - 1)}
                disabled={currentPly === 0 && !exploreState}
                className="flex items-center justify-center rounded bg-[#383633] py-2 text-[#dad8d6] transition hover:bg-[#45423e] disabled:opacity-35"
                title="Previous move (Left Arrow)"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setExploreState(null);
                  setIsPlaying((playing) => {
                    if (!playing && currentPly >= game.moves.length) {
                      setCurrentPly(0);
                    }
                    return !playing;
                  });
                }}
                disabled={game.moves.length === 0}
                className="flex items-center justify-center rounded bg-[#383633] py-2 text-[#dad8d6] transition hover:bg-[#45423e] disabled:opacity-35"
                title="Autoplay (Space)"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => goToPly(currentPly + 1)}
                disabled={currentPly >= game.moves.length && !exploreState}
                className="flex items-center justify-center rounded bg-[#383633] py-2 text-[#dad8d6] transition hover:bg-[#45423e] disabled:opacity-35"
                title="Next move (Right Arrow)"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => goToPly(game.moves.length)}
                disabled={currentPly >= game.moves.length && !exploreState}
                className="flex items-center justify-center rounded bg-[#383633] py-2 text-[#dad8d6] transition hover:bg-[#45423e] disabled:opacity-35"
                title="Last move (End)"
              >
                <ChevronLast className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setOrientation((o) => (o === "white" ? "black" : "white"))
                }
                className="flex items-center justify-center rounded bg-[#383633] py-2 text-[#dad8d6] transition hover:bg-[#45423e]"
                title="Flip board (F)"
              >
                <FlipVertical2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </aside>
      </main>

      {/* Chess.com Style Import PGN Modal */}
      {showPgnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl overflow-hidden rounded-lg border border-[#3c3a37] bg-[#262522] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#3c3a37] bg-[#1f1e1b] px-4 py-3">
              <h2 className="text-sm font-bold text-white">
                Import Game for Review
              </h2>
              <button
                type="button"
                onClick={() => setShowPgnModal(false)}
                className="rounded p-1 text-[#9e9c99] hover:bg-[#383633] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-4">
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9e9c99]">
                  Sample Diagnostic Games
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {PRESET_GAMES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPgnDraft(preset.pgn)}
                      className={`rounded-md border p-2 text-left transition ${
                        pgnDraft.trim() === preset.pgn.trim()
                          ? "border-[#81b64c] bg-[#81b64c]/15"
                          : "border-[#3c3a37] bg-[#1f1e1b] hover:border-[#5a5753]"
                      }`}
                    >
                      <div className="truncate text-xs font-bold text-white">
                        {preset.title}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[10px] text-[#9e9c99]">
                        {preset.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="pgn-textarea"
                  className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#9e9c99]"
                >
                  Paste PGN (Chess.com / Lichess)
                </label>
                <textarea
                  id="pgn-textarea"
                  value={pgnDraft}
                  onChange={(e) => setPgnDraft(e.target.value)}
                  rows={9}
                  className="cc-scrollbar w-full rounded-md border border-[#3c3a37] bg-[#161513] p-3 font-mono text-xs text-[#e5e5e5] focus:border-[#81b64c] focus:outline-none"
                  placeholder="Paste PGN with [%eval ...] and [%clk ...] annotations..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPgnModal(false)}
                  className="rounded-md bg-[#383633] px-4 py-2 text-xs font-semibold text-[#dad8d6] hover:bg-[#45423e]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPgnInput(pgnDraft);
                    setIsPlaying(false);
                    setCurrentPly(0);
                    setExploreState(null);
                    setShowPgnModal(false);
                  }}
                  className="rounded-md bg-[#81b64c] px-4 py-2 text-xs font-extrabold text-white shadow-[0_3px_0_0_#537133] transition hover:bg-[#95bb4a] active:translate-y-[1px] active:shadow-[0_2px_0_0_#537133]"
                >
                  Load Game Review
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
