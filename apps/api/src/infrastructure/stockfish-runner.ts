import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chessops/chess";
import { parseFen } from "chessops/fen";
import { makeUci } from "chessops/util";
import type { Color, EngineAnalysis, EngineBackend, EvalScore } from "@zugzwang/contracts";
import { parseUciInfoLine } from "@zugzwang/domain";

export interface ChessEngine {
  readonly backend: EngineBackend;
  evaluate(fen: string, depth?: number): Promise<EngineAnalysis>;
  close(): Promise<void>;
}

const PIECE_CENTIPAWN_VALUES = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 0,
} as const;

function scorePositionStaticCp(pos: Chess): number {
  if (pos.isCheckmate()) {
    return pos.turn === "white" ? -9950 : 9950;
  }
  if (pos.isStalemate() || pos.isInsufficientMaterial()) {
    return 0;
  }

  let score = 0;
  for (const sq of pos.board.white) {
    const piece = pos.board.get(sq);
    if (piece) score += PIECE_CENTIPAWN_VALUES[piece.role];
  }
  for (const sq of pos.board.black) {
    const piece = pos.board.get(sq);
    if (piece) score -= PIECE_CENTIPAWN_VALUES[piece.role];
  }

  // Gentle mobility / center control bonus so tactical moves differentiate cleanly
  const legalCount = pos.allDests().size;
  score += pos.turn === "white" ? legalCount : -legalCount;
  if (pos.isCheck()) {
    score += pos.turn === "white" ? -35 : 35;
  }
  return score;
}

function negamax(
  pos: Chess,
  depth: number,
  alpha: number,
  beta: number
): { cpForSideToMove: number; pv: string[] } {
  if (pos.isCheckmate()) {
    return { cpForSideToMove: -9900 - depth * 10, pv: [] };
  }
  if (pos.isStalemate() || pos.isInsufficientMaterial()) {
    return { cpForSideToMove: 0, pv: [] };
  }
  if (depth <= 0) {
    const whiteCp = scorePositionStaticCp(pos);
    return {
      cpForSideToMove: pos.turn === "white" ? whiteCp : -whiteCp,
      pv: [],
    };
  }

  const dests = pos.allDests();
  const candidates: { from: number; to: number; scoreHint: number }[] = [];

  for (const [from, toSet] of dests) {
    for (const to of toSet) {
      const captured = pos.board.get(to);
      const hint = captured ? PIECE_CENTIPAWN_VALUES[captured.role] : 0;
      candidates.push({ from, to, scoreHint: hint });
    }
  }

  candidates.sort((a, b) => b.scoreHint - a.scoreHint);

  let bestScore = -Infinity;
  let bestPv: string[] = [];

  for (const cand of candidates.slice(0, 28)) {
    const clone = pos.clone();
    const movingPiece = clone.board.get(cand.from);
    const promotion: "queen" | undefined =
      movingPiece?.role === "pawn" && (cand.to >= 56 || cand.to <= 7)
        ? "queen"
        : undefined;
    const move = { from: cand.from, to: cand.to, promotion };
    const uci = makeUci(move);
    clone.play(move);

    const child = negamax(clone, depth - 1, -beta, -alpha);
    const score = -child.cpForSideToMove;
    if (score > bestScore) {
      bestScore = score;
      bestPv = [uci, ...child.pv];
    }
    if (score > alpha) {
      alpha = score;
    }
    if (alpha >= beta) {
      break;
    }
  }

  if (!Number.isFinite(bestScore)) {
    const whiteCp = scorePositionStaticCp(pos);
    return {
      cpForSideToMove: pos.turn === "white" ? whiteCp : -whiteCp,
      pv: [],
    };
  }

  return { cpForSideToMove: bestScore, pv: bestPv };
}

/**
 * Built-in chessops tactical minimax fallback so tests and offline dev runs
 * work reliably even when native/WASM Stockfish isn't spawned.
 */
export function createFastFallbackEngine(): ChessEngine {
  return {
    backend: "fast",
    async evaluate(fen: string, depth = 2): Promise<EngineAnalysis> {
      const setup = parseFen(fen);
      if (setup.isErr) {
        return {
          fen,
          depth: 1,
          eval: { type: "cp", value: 0 },
          bestMoveUci: "",
          pv: [],
          engineBackend: "fast",
        };
      }
      const posResult = Chess.fromSetup(setup.value);
      if (posResult.isErr) {
        return {
          fen,
          depth: 1,
          eval: { type: "cp", value: 0 },
          bestMoveUci: "",
          pv: [],
          engineBackend: "fast",
        };
      }
      const pos = posResult.value;
      const searchDepth = Math.min(2, Math.max(1, Math.floor(depth / 4)));
      const result = negamax(pos, searchDepth, -20000, 20000);
      const whiteCp =
        pos.turn === "white"
          ? result.cpForSideToMove
          : -result.cpForSideToMove;

      const evalScore: EvalScore =
        Math.abs(whiteCp) >= 9500
          ? { type: "mate", value: whiteCp > 0 ? 1 : -1 }
          : { type: "cp", value: Math.round(whiteCp) };

      return {
        fen,
        depth: searchDepth,
        eval: evalScore,
        bestMoveUci: result.pv[0] ?? "",
        pv: result.pv,
        engineBackend: "fast",
      };
    },
    async close() {},
  };
}

class UciProcessEngine implements ChessEngine {
  readonly backend: EngineBackend;
  private readonly proc: ChildProcessWithoutNullStreams;
  private queue: Promise<void> = Promise.resolve();
  private closed = false;
  private buffer = "";
  private lineListeners = new Set<(line: string) => void>();

  constructor(
    backend: EngineBackend,
    command: string,
    args: string[],
    cwd?: string
  ) {
    this.backend = backend;
    this.proc = spawn(command, args, {
      cwd,
      stdio: ["pipe", "pipe", "pipe"],
    });

    this.proc.stdout.setEncoding("utf8");
    this.proc.stdout.on("data", (chunk: string) => {
      this.buffer += chunk;
      let idx = this.buffer.indexOf("\n");
      while (idx !== -1) {
        const line = this.buffer.slice(0, idx).replace(/\r$/, "").trim();
        this.buffer = this.buffer.slice(idx + 1);
        if (line) {
          for (const listener of this.lineListeners) {
            listener(line);
          }
        }
        idx = this.buffer.indexOf("\n");
      }
    });

    this.proc.on("exit", () => {
      this.closed = true;
    });
  }

  private send(cmd: string) {
    if (!this.closed && this.proc.stdin.writable) {
      this.proc.stdin.write(`${cmd}\n`);
    }
  }

  private waitFor(
    predicate: (line: string) => boolean,
    onLine: (line: string) => void,
    timeoutMs: number
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      if (this.closed) {
        reject(new Error("UCI engine process has exited"));
        return;
      }

      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("UCI engine timed out"));
      }, timeoutMs);

      const handleExit = () => {
        cleanup();
        reject(new Error("UCI engine exited unexpectedly"));
      };

      const listener = (line: string) => {
        onLine(line);
        if (predicate(line)) {
          cleanup();
          resolve(line);
        }
      };

      const cleanup = () => {
        clearTimeout(timer);
        this.lineListeners.delete(listener);
        this.proc.off("exit", handleExit);
      };

      this.lineListeners.add(listener);
      this.proc.once("exit", handleExit);
    });
  }

  async init(): Promise<void> {
    const readyPromise = this.waitFor(
      (line) => line === "uciok",
      () => {},
      5000
    );
    this.send("uci");
    await readyPromise;

    const isReadyPromise = this.waitFor(
      (line) => line === "readyok",
      () => {},
      5000
    );
    this.send("isready");
    await isReadyPromise;
  }

  evaluate(fen: string, depth = 10): Promise<EngineAnalysis> {
    const task = this.queue.then(() => this.runEvaluate(fen, depth));
    this.queue = task.then(
      () => undefined,
      () => undefined
    );
    return task;
  }

  private async runEvaluate(
    fen: string,
    depth: number
  ): Promise<EngineAnalysis> {
    const turnPart = fen.split(" ")[1];
    const turn: Color = turnPart === "b" ? "b" : "w";

    const state: { latest: Omit<EngineAnalysis, "fen"> | null } = {
      latest: null,
    };
    const donePromise = this.waitFor(
      (line) => line.startsWith("bestmove"),
      (line) => {
        const parsed = parseUciInfoLine(line, turn);
        if (parsed) state.latest = parsed;
      },
      15000
    );

    this.send(`position fen ${fen}`);
    this.send(`go depth ${depth}`);
    const bestmoveLine = await donePromise;
    const bestMoveToken = bestmoveLine.split(/\s+/)[1] ?? "";
    const bestMoveUci =
      bestMoveToken && bestMoveToken !== "(none)"
        ? bestMoveToken
        : state.latest?.bestMoveUci ?? "";

    return {
      fen,
      depth: state.latest?.depth ?? depth,
      eval: state.latest?.eval ?? { type: "cp", value: 0 },
      bestMoveUci,
      pv: state.latest?.pv ?? (bestMoveUci ? [bestMoveUci] : []),
      engineBackend: this.backend,
    };
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    try {
      this.proc.stdin.write("quit\n");
    } catch {
      // ignore
    }
    this.proc.kill();
  }
}

function hasNativeStockfish(bin: string): boolean {
  try {
    const probe = spawnSync(bin, ["--help"], {
      timeout: 1500,
      stdio: "ignore",
    });
    return probe.error === undefined;
  } catch {
    return false;
  }
}

function resolveStockfishJsEntry(): string | null {
  const req = createRequire(import.meta.url);
  try {
    return req.resolve("stockfish.js/stockfish.wasm.js");
  } catch {
    try {
      return req.resolve("stockfish.js/stockfish.js");
    } catch {
      try {
        return req.resolve("stockfish.js");
      } catch {
        return null;
      }
    }
  }
}

export async function createChessEngine(options?: {
  preferredBackend?: EngineBackend;
  stockfishBin?: string;
}): Promise<ChessEngine> {
  const preferred =
    options?.preferredBackend ??
    (process.env.STOCKFISH_BACKEND as EngineBackend | undefined);

  if (preferred === "fast") {
    return createFastFallbackEngine();
  }

  const nativeBin = options?.stockfishBin ?? process.env.STOCKFISH_BIN ?? "stockfish";
  if ((preferred === undefined || preferred === "native") && hasNativeStockfish(nativeBin)) {
    const engine = new UciProcessEngine("native", nativeBin, []);
    try {
      await engine.init();
      return engine;
    } catch {
      await engine.close();
    }
  }

  if (preferred === undefined || preferred === "wasm") {
    const sfPath = resolveStockfishJsEntry();
    if (sfPath) {
      const workerPath = fileURLToPath(
        new URL("./stockfish-worker.cjs", import.meta.url)
      );
      const engine = new UciProcessEngine(
        "wasm",
        process.execPath,
        [workerPath, sfPath],
        dirname(sfPath)
      );
      try {
        await engine.init();
        return engine;
      } catch {
        await engine.close();
      }
    }
  }

  return createFastFallbackEngine();
}
