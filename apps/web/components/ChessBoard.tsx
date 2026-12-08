"use client";

import { useEffect, useMemo, useRef } from "react";
import { Chessground } from "@lichess-org/chessground";
import type { Api } from "@lichess-org/chessground/api";
import type { DrawBrushes, DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";
import "@lichess-org/chessground/assets/chessground.base.css";
import "@lichess-org/chessground/assets/chessground.cburnett.css";
import "./chessboard-theme.css";
import type { BoardTheme, MoveClassification } from "@zugzwang/contracts";
import { CLASSIFICATION_META, getLegalDestsFromFen } from "@zugzwang/domain";

const CHESSCOM_BRUSHES: DrawBrushes = {
  green: { key: "g", color: "#f7941d", opacity: 0.9, lineWidth: 10 },
  red: { key: "r", color: "#fa412d", opacity: 0.9, lineWidth: 10 },
  blue: { key: "b", color: "#5c8bb0", opacity: 0.9, lineWidth: 10 },
  yellow: { key: "y", color: "#f7c631", opacity: 0.9, lineWidth: 10 },
  ccGreen: { key: "ccg", color: "#81b64c", opacity: 0.92, lineWidth: 11 },
  ccRed: { key: "ccr", color: "#fa412d", opacity: 0.92, lineWidth: 11 },
  ccOrange: { key: "cco", color: "#ffa459", opacity: 0.92, lineWidth: 11 },
  ccYellow: { key: "ccy", color: "#f7c631", opacity: 0.92, lineWidth: 11 },
  ccTeal: { key: "cct", color: "#1baca6", opacity: 0.92, lineWidth: 11 },
};

export interface ChessBoardProps {
  fen: string;
  orientation?: "white" | "black";
  theme?: BoardTheme;
  lastMove?: [Key, Key];
  shapes?: DrawShape[];
  classificationBadge?: { square: Key; classification: MoveClassification };
  onMove?: (from: string, to: string) => void;
  interactive?: boolean;
}

export default function ChessBoard({
  fen,
  orientation = "white",
  theme = "green",
  lastMove,
  shapes = [],
  classificationBadge,
  onMove,
  interactive = true,
}: ChessBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<Api | null>(null);
  const onMoveRef = useRef(onMove);

  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const autoShapes = useMemo<DrawShape[]>(() => {
    if (!classificationBadge) return shapes;
    const meta = CLASSIFICATION_META[classificationBadge.classification];
    const fontSize = meta.svgText.length > 1 ? 18 : 21;
    return [
      ...shapes,
      {
        orig: classificationBadge.square,
        customSvg: {
          center: "orig",
          html: `<circle cx="78" cy="22" r="19" fill="${meta.color}" stroke="#ffffff" stroke-width="4.5" /><text x="78" y="23" text-anchor="middle" dominant-baseline="central" fill="#ffffff" font-size="${fontSize}" font-weight="800" font-family="system-ui, sans-serif">${meta.svgText}</text>`,
        },
      },
    ];
  }, [shapes, classificationBadge]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const state = getLegalDestsFromFen(fen);
    const dests = state.dests as Map<Key, Key[]>;

    const api = Chessground(el, {
      fen,
      orientation,
      turnColor: state.turnColor,
      check: state.inCheck,
      lastMove,
      coordinates: true,
      highlight: {
        lastMove: true,
        check: true,
      },
      animation: {
        enabled: true,
        duration: 180,
      },
      movable: {
        free: false,
        color: interactive ? state.turnColor : undefined,
        dests: interactive ? dests : new Map(),
        showDests: true,
        events: {
          after: (orig, dest) => {
            onMoveRef.current?.(orig, dest);
          },
        },
      },
      drawable: {
        enabled: true,
        visible: true,
        brushes: CHESSCOM_BRUSHES,
        autoShapes,
      },
    });

    apiRef.current = api;

    const observer = new ResizeObserver(() => {
      api.redrawAll();
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      api.destroy();
      apiRef.current = null;
    };
    // Initialize once; subsequent updates go through api.set()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;

    const state = getLegalDestsFromFen(fen);
    const dests = state.dests as Map<Key, Key[]>;
    api.set({
      fen,
      orientation,
      turnColor: state.turnColor,
      check: state.inCheck,
      lastMove,
      movable: {
        free: false,
        color: interactive ? state.turnColor : undefined,
        dests: interactive ? dests : new Map(),
      },
      drawable: {
        brushes: CHESSCOM_BRUSHES,
        autoShapes,
      },
    });
  }, [fen, orientation, lastMove, autoShapes, interactive]);

  return (
    <div
      className={`cc-board cc-theme-${theme} relative aspect-square w-full overflow-hidden rounded-[4px] shadow-[0_8px_28px_rgba(0,0,0,0.45)]`}
      style={{ containerType: "inline-size" }}
    >
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
