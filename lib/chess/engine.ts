"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EngineAnalysis, EvalScore } from "@/lib/types";

export type EngineStatus = "loading" | "ready" | "analyzing" | "unavailable";

function parseUciInfoLine(
  line: string,
  turn: "w" | "b"
): Omit<EngineAnalysis, "fen"> | null {
  if (!line.startsWith("info ") || !line.includes(" score ")) return null;

  const depthMatch = /\bdepth (\d+)/.exec(line);
  const cpMatch = /\bscore cp (-?\d+)/.exec(line);
  const mateMatch = /\bscore mate (-?\d+)/.exec(line);
  const pvMatch = /\bpv (.+)$/.exec(line);

  if (!depthMatch || (!cpMatch && !mateMatch) || !pvMatch) return null;

  const depth = Number(depthMatch[1]);
  const pv = pvMatch[1].trim().split(/\s+/);
  const bestMoveUci = pv[0] ?? "";
  const sign = turn === "w" ? 1 : -1;

  const evalScore: EvalScore = cpMatch
    ? { type: "cp", value: Number(cpMatch[1]) * sign }
    : { type: "mate", value: Number(mateMatch![1]) * sign };

  return {
    depth,
    eval: evalScore,
    bestMoveUci,
    pv,
  };
}

export function useStockfish() {
  const workerRef = useRef<Worker | null>(null);
  const currentFenRef = useRef<string>("");
  const currentTurnRef = useRef<"w" | "b">("w");

  const [status, setStatus] = useState<EngineStatus>("loading");
  const [analysis, setAnalysis] = useState<EngineAnalysis | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const res = await fetch("/stockfish/stockfish.js", { method: "HEAD" });
        if (!res.ok) {
          if (!cancelled) setStatus("unavailable");
          return;
        }
      } catch {
        if (!cancelled) setStatus("unavailable");
        return;
      }

      if (cancelled) return;

      try {
        const worker = new window.Worker("/stockfish/stockfish.js");
        workerRef.current = worker;

        worker.onmessage = (event: MessageEvent<string>) => {
          const line = typeof event.data === "string" ? event.data : "";
          if (line === "uciok") {
            setStatus("ready");
            return;
          }
          if (line.startsWith("bestmove")) {
            setStatus("ready");
            return;
          }
          const parsed = parseUciInfoLine(line, currentTurnRef.current);
          if (parsed) {
            setAnalysis({
              fen: currentFenRef.current,
              ...parsed,
            });
          }
        };

        worker.onerror = () => {
          setStatus("unavailable");
        };

        worker.postMessage("uci");
      } catch {
        setStatus("unavailable");
      }
    }

    init();

    return () => {
      cancelled = true;
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const analyze = useCallback(
    (fen: string, depth = 16) => {
      if (!workerRef.current || status === "unavailable" || status === "loading") {
        return;
      }
      const turnPart = fen.split(" ")[1];
      currentTurnRef.current = turnPart === "b" ? "b" : "w";
      currentFenRef.current = fen;

      setStatus("analyzing");
      workerRef.current.postMessage("stop");
      workerRef.current.postMessage(`position fen ${fen}`);
      workerRef.current.postMessage(`go depth ${depth}`);
    },
    [status]
  );

  const stop = useCallback(() => {
    workerRef.current?.postMessage("stop");
    if (status === "analyzing") setStatus("ready");
  }, [status]);

  return { status, analysis, analyze, stop };
}
