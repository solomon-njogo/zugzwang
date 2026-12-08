"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EngineAnalysis } from "@zugzwang/contracts";
import { parseUciInfoLine } from "@zugzwang/domain";
import { webApi } from "@/lib/api";

export type EngineStatus = "loading" | "ready" | "analyzing" | "unavailable";

export function useStockfish() {
  const workerRef = useRef<Worker | null>(null);
  const modeRef = useRef<"worker" | "api">("api");
  const abortRef = useRef<AbortController | null>(null);
  const currentFenRef = useRef<string>("");
  const currentTurnRef = useRef<"w" | "b">("w");

  const [status, setStatus] = useState<EngineStatus>("loading");
  const [analysis, setAnalysis] = useState<EngineAnalysis | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      let hasBrowserWorker = false;
      try {
        const res = await fetch("/stockfish/stockfish.js", { method: "HEAD" });
        hasBrowserWorker = res.ok;
      } catch {
        hasBrowserWorker = false;
      }

      if (cancelled) return;

      if (hasBrowserWorker) {
        try {
          const worker = new window.Worker("/stockfish/stockfish.js");
          workerRef.current = worker;
          modeRef.current = "worker";

          worker.onmessage = (event: MessageEvent<string>) => {
            const line = typeof event.data === "string" ? event.data : "";
            if (line === "uciok" || line.startsWith("bestmove")) {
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
            modeRef.current = "api";
            workerRef.current = null;
            setStatus("ready");
          };

          worker.postMessage("uci");
          return;
        } catch {
          modeRef.current = "api";
        }
      }

      modeRef.current = "api";
      setStatus("ready");
    }

    void init();

    return () => {
      cancelled = true;
      abortRef.current?.abort();
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const analyze = useCallback(
    (fen: string, depth = 12) => {
      if (status === "loading" || status === "unavailable") {
        return;
      }

      const turnPart = fen.split(" ")[1];
      currentTurnRef.current = turnPart === "b" ? "b" : "w";
      currentFenRef.current = fen;

      if (modeRef.current === "worker" && workerRef.current) {
        setStatus("analyzing");
        workerRef.current.postMessage("stop");
        workerRef.current.postMessage(`position fen ${fen}`);
        workerRef.current.postMessage(`go depth ${depth}`);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus("analyzing");

      webApi
        .evaluatePosition({ fen, depth: Math.min(depth, 12) }, controller.signal)
        .then((res) => {
          if (!controller.signal.aborted) {
            setAnalysis(res);
            setStatus("ready");
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setStatus("ready");
          }
        });
    },
    [status]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
    workerRef.current?.postMessage("stop");
    if (status === "analyzing") setStatus("ready");
  }, [status]);

  return { status, analysis, analyze, stop };
}
