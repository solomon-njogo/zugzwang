import type {
  AnalysisStatus,
  EngineAnalysis,
  EvalScore,
  StoredMoveEvaluation,
} from "@zugzwang/contracts";
import {
  classifyPhase,
  classifySrsMoveLabel,
  classifyWorkbenchMove,
  detectLostPiece,
  diagnoseMove,
  evalScoreToWhiteCp,
  parseGamePgn,
} from "@zugzwang/domain";
import type { ZugzwangDatabase } from "../db/database";
import type { ChessEngine } from "../infrastructure/stockfish-runner";

export class AnalysisService {
  private status: AnalysisStatus;
  private stopRequested = false;
  private activePromise: Promise<void> | null = null;

  constructor(
    private readonly db: ZugzwangDatabase,
    private readonly engine: ChessEngine
  ) {
    const settings = db.getSettings();
    this.status = {
      state: "idle",
      username: settings.username,
      totalGames: 0,
      analyzedGames: 0,
      remainingGames: 0,
      currentGameId: null,
      engineBackend: engine.backend,
      depth: settings.stockfishDepth,
      startedAt: null,
      finishedAt: null,
      error: null,
    };
  }

  getStatus(): AnalysisStatus {
    const settings = this.db.getSettings();
    const counts = settings.username
      ? this.db.countGamesForUsername(settings.username)
      : { total: 0, analyzed: 0 };

    if (this.status.state !== "running") {
      return {
        ...this.status,
        username: settings.username,
        totalGames: counts.total,
        analyzedGames: counts.analyzed,
        remainingGames: Math.max(0, counts.total - counts.analyzed),
        engineBackend: this.engine.backend,
        depth: settings.stockfishDepth,
      };
    }

    return {
      ...this.status,
      engineBackend: this.engine.backend,
    };
  }

  startAnalysis(options?: {
    depth?: number;
    forceRerun?: boolean;
  }): AnalysisStatus {
    const settings = this.db.getSettings();
    if (!settings.username) {
      throw new Error("Configure a Chess.com username first.");
    }
    if (this.status.state === "running") {
      return this.getStatus();
    }

    const username = settings.username;
    const depth = options?.depth ?? settings.stockfishDepth ?? 10;
    const forceRerun = Boolean(options?.forceRerun);
    const counts = this.db.countGamesForUsername(username);
    const pending = this.db.listUnanalyzedGames(username, forceRerun);

    this.stopRequested = false;
    this.status = {
      state: "running",
      username,
      totalGames: counts.total,
      analyzedGames: forceRerun ? 0 : counts.analyzed,
      remainingGames: pending.length,
      currentGameId: null,
      engineBackend: this.engine.backend,
      depth,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      error: null,
    };

    this.activePromise = this.runBatch(username, depth, forceRerun);
    return this.getStatus();
  }

  stopAnalysis(): AnalysisStatus {
    if (this.status.state === "running") {
      this.stopRequested = true;
    }
    return this.getStatus();
  }

  async waitForIdle(): Promise<void> {
    if (this.activePromise) {
      await this.activePromise;
    }
  }

  async evaluatePosition(fen: string, depth?: number): Promise<EngineAnalysis> {
    const targetDepth = depth ?? this.db.getSettings().stockfishDepth ?? 10;
    return this.engine.evaluate(fen, targetDepth);
  }

  async analyzePendingSynchronously(
    username: string,
    opts?: {
      depth?: number;
      forceRerun?: boolean;
      usePgnEvaluationsWhenPresent?: boolean;
    }
  ): Promise<number> {
    const depth = opts?.depth ?? this.db.getSettings().stockfishDepth ?? 10;
    const pending = this.db.listUnanalyzedGames(
      username,
      Boolean(opts?.forceRerun)
    );
    let processed = 0;

    for (const gameRow of pending) {
      await this.analyzeStoredGame(
        gameRow.id,
        gameRow.pgn,
        gameRow.owner_color,
        depth,
        Boolean(opts?.usePgnEvaluationsWhenPresent)
      );
      processed += 1;
    }
    return processed;
  }

  private async runBatch(
    username: string,
    depth: number,
    forceRerun: boolean
  ): Promise<void> {
    try {
      const pending = this.db.listUnanalyzedGames(username, forceRerun);

      for (const gameRow of pending) {
        if (this.stopRequested) {
          this.status.state = "stopped";
          this.status.currentGameId = null;
          this.status.finishedAt = new Date().toISOString();
          return;
        }

        this.status.currentGameId = gameRow.id;
        await this.analyzeStoredGame(
          gameRow.id,
          gameRow.pgn,
          gameRow.owner_color,
          depth,
          false
        );
        this.status.analyzedGames += 1;
        this.status.remainingGames = Math.max(0, this.status.remainingGames - 1);
      }

      this.status.currentGameId = null;
      this.status.state = "completed";
      this.status.finishedAt = new Date().toISOString();
    } catch (err) {
      this.status.currentGameId = null;
      this.status.state = "failed";
      this.status.error =
        err instanceof Error ? err.message : "Engine batch analysis failed";
      this.status.finishedAt = new Date().toISOString();
    } finally {
      this.activePromise = null;
    }
  }

  private async analyzeStoredGame(
    gameId: string,
    pgn: string,
    ownerColor: "w" | "b",
    depth: number,
    usePgnEvaluationsWhenPresent: boolean
  ): Promise<void> {
    const parsed = parseGamePgn(pgn);
    const totalMoves = parsed.moves.length;

    if (totalMoves === 0) {
      this.db.saveGameEvaluations(gameId, [], 0, 0);
      return;
    }

    let prevEval: EvalScore = { type: "cp", value: 20 };
    let prevBestMove: string | null = null;

    const initialAllHaveEvals = parsed.moves.every((m) => m.eval !== undefined);
    const useEmbedded = usePgnEvaluationsWhenPresent && initialAllHaveEvals;

    if (!useEmbedded) {
      const startAnalysis = await this.engine.evaluate(parsed.initialFen, depth);
      prevEval = startAnalysis.eval;
      prevBestMove = startAnalysis.bestMoveUci || null;
    }

    const preliminary: {
      move: (typeof parsed.moves)[number];
      evalBefore: EvalScore;
      evalAfter: EvalScore;
      bestMoveUci: string | null;
      dropCp: number;
      rawGain: number;
      pieceCount: number;
    }[] = [];

    for (const move of parsed.moves) {
      if (this.stopRequested) {
        return;
      }

      let afterEval: EvalScore;
      let nextBestMove: string | null = null;

      if (useEmbedded && move.eval) {
        afterEval = move.eval;
      } else {
        const res = await this.engine.evaluate(move.fen, depth);
        afterEval = res.eval;
        nextBestMove = res.bestMoveUci || null;
      }

      const prevCp = evalScoreToWhiteCp(prevEval);
      const currCp = evalScoreToWhiteCp(afterEval);
      const rawDrop = move.turn === "w" ? prevCp - currCp : currCp - prevCp;
      const dropCp = Math.max(0, rawDrop);
      const rawGain = -rawDrop;
      const pieceCount = countPiecesOnFen(move.fen);

      preliminary.push({
        move,
        evalBefore: prevEval,
        evalAfter: afterEval,
        bestMoveUci: prevBestMove,
        dropCp,
        rawGain,
        pieceCount,
      });

      prevEval = afterEval;
      prevBestMove = nextBestMove;
    }

    const evaluations: StoredMoveEvaluation[] = [];
    let mistakeCount = 0;
    let blunderCount = 0;

    for (let i = 0; i < preliminary.length; i += 1) {
      const entry = preliminary[i];
      const nextEntry = preliminary[i + 1];
      const m = entry.move;

      const evalBeforeCp = evalScoreToWhiteCp(entry.evalBefore);
      const evalAfterCp = evalScoreToWhiteCp(entry.evalAfter);
      const srsLabel = classifySrsMoveLabel(entry.dropCp);
      const classification = classifyWorkbenchMove(
        m.moveNumber,
        entry.dropCp,
        entry.rawGain,
        evalAfterCp,
        entry.pieceCount
      );
      const diagnostic =
        diagnoseMove(
          m.moveNumber,
          entry.dropCp,
          m.clockSeconds,
          m.timeSpentSeconds,
          entry.pieceCount
        ) ?? null;

      const phase = classifyPhase(m.fenBefore, m.ply);
      const lostPiece =
        m.turn === ownerColor
          ? detectLostPiece({
              ownerColor,
              centipawnDrop: entry.dropCp,
              movedPiece: m.movedPiece ?? "p",
              capturedByOwner: m.capturedPiece ?? null,
              fenBeforeOwnerMove: m.fenBefore,
              ownerMoveTo: m.to,
              nextOpponentMove: nextEntry
                ? {
                    to: nextEntry.move.to,
                    capturedPiece: nextEntry.move.capturedPiece ?? null,
                    fenAfter: nextEntry.move.fen,
                  }
                : null,
            })
          : null;

      if (m.turn === ownerColor) {
        if (srsLabel === "mistake") mistakeCount += 1;
        else if (srsLabel === "blunder") blunderCount += 1;
      }

      evaluations.push({
        ply: m.ply,
        moveNumber: m.moveNumber,
        turn: m.turn,
        san: m.san,
        uci: m.uci,
        fenBefore: m.fenBefore,
        fenAfter: m.fen,
        phase,
        clockSeconds: m.clockSeconds ?? null,
        timeSpentSeconds: m.timeSpentSeconds ?? null,
        evalBeforeCp,
        evalAfterCp,
        evalScore: entry.evalAfter,
        bestMoveUci: entry.bestMoveUci,
        centipawnDrop: entry.dropCp,
        srsLabel,
        classification,
        diagnostic,
        lostPiece,
        movedPiece: m.movedPiece ?? "p",
      });
    }

    this.db.saveGameEvaluations(gameId, evaluations, mistakeCount, blunderCount);
  }
}

function countPiecesOnFen(fen: string): number {
  const board = fen.split(" ")[0] ?? "";
  let count = 0;
  for (const ch of board) {
    if (/[pnbrqkPNBRQK]/.test(ch)) count += 1;
  }
  return count;
}
