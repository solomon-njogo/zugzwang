import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  CapturedPieceRole,
  ChessComProfile,
  Color,
  DiagnosticTag,
  GameDetail,
  GameFilterQuery,
  GameOutcome,
  GamePhase,
  GameSummary,
  MoveClassification,
  PieceRole,
  Settings,
  SrsMoveLabel,
  StoredMoveEvaluation,
  TimeClass,
} from "@zugzwang/contracts";
import { filterGames } from "@zugzwang/domain";

export interface UpsertGameRecord {
  id: string;
  username: string;
  chesscomUrl: string;
  pgn: string;
  initialFen: string;
  endTime: number;
  timeClass: TimeClass;
  timeControl: string;
  rated: boolean;
  eco: string | null;
  openingName: string;
  ownerColor: Color;
  ownerRating: number;
  opponentUsername: string;
  opponentRating: number;
  outcome: GameOutcome;
  termination: string;
}

interface GameRow {
  id: string;
  username: string;
  chesscom_url: string;
  pgn: string;
  initial_fen: string;
  end_time: number;
  time_class: TimeClass;
  time_control: string;
  rated: number;
  eco: string | null;
  opening_name: string;
  owner_color: Color;
  owner_rating: number;
  opponent_username: string;
  opponent_rating: number;
  outcome: GameOutcome;
  termination: string;
  analyzed_at: string | null;
  mistake_count: number;
  blunder_count: number;
}

interface EvalRow {
  game_id: string;
  ply: number;
  move_number: number;
  turn: Color;
  san: string;
  uci: string;
  fen_before: string;
  fen_after: string;
  phase: GamePhase;
  clock_seconds: number | null;
  time_spent_seconds: number | null;
  eval_before_cp: number;
  eval_after_cp: number;
  eval_type: "cp" | "mate";
  eval_value: number;
  best_move_uci: string | null;
  centipawn_drop: number;
  srs_label: SrsMoveLabel;
  classification: MoveClassification;
  diagnostic: DiagnosticTag | null;
  lost_piece: CapturedPieceRole | null;
  moved_piece: PieceRole;
}

function mapGameRowToSummary(row: GameRow): GameSummary {
  return {
    id: row.id,
    chesscomUrl: row.chesscom_url,
    endTime: row.end_time,
    timeClass: row.time_class,
    timeControl: row.time_control,
    rated: row.rated === 1,
    eco: row.eco,
    openingName: row.opening_name,
    ownerUsername: row.username,
    ownerColor: row.owner_color,
    ownerRating: row.owner_rating,
    opponentUsername: row.opponent_username,
    opponentRating: row.opponent_rating,
    outcome: row.outcome,
    termination: row.termination,
    analyzedAt: row.analyzed_at,
    mistakeCount: row.mistake_count,
    blunderCount: row.blunder_count,
  };
}

function mapEvalRow(row: EvalRow): StoredMoveEvaluation {
  return {
    ply: row.ply,
    moveNumber: row.move_number,
    turn: row.turn,
    san: row.san,
    uci: row.uci,
    fenBefore: row.fen_before,
    fenAfter: row.fen_after,
    phase: row.phase,
    clockSeconds: row.clock_seconds,
    timeSpentSeconds: row.time_spent_seconds,
    evalBeforeCp: row.eval_before_cp,
    evalAfterCp: row.eval_after_cp,
    evalScore: {
      type: row.eval_type,
      value: row.eval_value,
    },
    bestMoveUci: row.best_move_uci,
    centipawnDrop: row.centipawn_drop,
    srsLabel: row.srs_label,
    classification: row.classification,
    diagnostic: row.diagnostic,
    lostPiece: row.lost_piece,
    movedPiece: row.moved_piece,
  };
}

export class ZugzwangDatabase {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.init();
  }

  private init() {
    this.db.exec("PRAGMA foreign_keys = ON;");
    try {
      this.db.exec("PRAGMA journal_mode = WAL;");
    } catch {
      // Ignore in-memory WAL refusal
    }

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        username TEXT,
        stockfish_depth INTEGER NOT NULL DEFAULT 10,
        profile_json TEXT,
        updated_at TEXT
      );

      INSERT OR IGNORE INTO settings (id, username, stockfish_depth, profile_json, updated_at)
      VALUES (1, NULL, 10, NULL, NULL);

      CREATE TABLE IF NOT EXISTS synced_archives (
        username TEXT NOT NULL,
        archive_url TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        synced_at TEXT,
        PRIMARY KEY (username, archive_url)
      );

      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        chesscom_url TEXT NOT NULL,
        pgn TEXT NOT NULL,
        initial_fen TEXT NOT NULL,
        end_time INTEGER NOT NULL,
        time_class TEXT NOT NULL,
        time_control TEXT NOT NULL,
        rated INTEGER NOT NULL,
        eco TEXT,
        opening_name TEXT NOT NULL,
        owner_color TEXT NOT NULL,
        owner_rating INTEGER NOT NULL,
        opponent_username TEXT NOT NULL,
        opponent_rating INTEGER NOT NULL,
        outcome TEXT NOT NULL,
        termination TEXT NOT NULL,
        analyzed_at TEXT,
        mistake_count INTEGER NOT NULL DEFAULT 0,
        blunder_count INTEGER NOT NULL DEFAULT 0
      );

      CREATE INDEX IF NOT EXISTS idx_games_username_end_time
        ON games (username, end_time DESC);

      CREATE TABLE IF NOT EXISTS move_evaluations (
        game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
        ply INTEGER NOT NULL,
        move_number INTEGER NOT NULL,
        turn TEXT NOT NULL,
        san TEXT NOT NULL,
        uci TEXT NOT NULL,
        fen_before TEXT NOT NULL,
        fen_after TEXT NOT NULL,
        phase TEXT NOT NULL,
        clock_seconds REAL,
        time_spent_seconds REAL,
        eval_before_cp INTEGER NOT NULL,
        eval_after_cp INTEGER NOT NULL,
        eval_type TEXT NOT NULL,
        eval_value INTEGER NOT NULL,
        best_move_uci TEXT,
        centipawn_drop INTEGER NOT NULL,
        srs_label TEXT NOT NULL,
        classification TEXT NOT NULL,
        diagnostic TEXT,
        lost_piece TEXT,
        moved_piece TEXT NOT NULL,
        PRIMARY KEY (game_id, ply)
      );
    `);
  }

  close() {
    this.db.close();
  }

  getSettings(): Settings {
    const row = this.db
      .prepare(
        "SELECT username, stockfish_depth, profile_json, updated_at FROM settings WHERE id = 1"
      )
      .get() as
      | {
          username: string | null;
          stockfish_depth: number;
          profile_json: string | null;
          updated_at: string | null;
        }
      | undefined;

    let profile: ChessComProfile | null = null;
    if (row?.profile_json) {
      try {
        profile = JSON.parse(row.profile_json) as ChessComProfile;
      } catch {
        profile = null;
      }
    }

    return {
      username: row?.username ?? null,
      stockfishDepth: row?.stockfish_depth ?? 10,
      updatedAt: row?.updated_at ?? null,
      profile,
    };
  }

  updateSettings(input: {
    username: string;
    stockfishDepth?: number;
    profile?: ChessComProfile | null;
  }): Settings {
    const current = this.getSettings();
    const normalizedUsername = input.username.trim().toLowerCase();
    const depth = input.stockfishDepth ?? current.stockfishDepth ?? 10;
    const updatedAt = new Date().toISOString();
    const nextProfile =
      input.profile !== undefined
        ? input.profile
        : current.username?.toLowerCase() === normalizedUsername
          ? current.profile ?? null
          : null;

    this.db
      .prepare(
        `UPDATE settings
         SET username = ?, stockfish_depth = ?, profile_json = ?, updated_at = ?
         WHERE id = 1`
      )
      .run(
        normalizedUsername,
        depth,
        nextProfile ? JSON.stringify(nextProfile) : null,
        updatedAt
      );

    return this.getSettings();
  }

  saveProfile(username: string, profile: ChessComProfile | null) {
    const current = this.getSettings();
    if (current.username?.toLowerCase() !== username.toLowerCase()) return;
    this.db
      .prepare("UPDATE settings SET profile_json = ? WHERE id = 1")
      .run(profile ? JSON.stringify(profile) : null);
  }

  getCompletedArchiveUrls(username: string): Set<string> {
    const rows = this.db
      .prepare(
        "SELECT archive_url FROM synced_archives WHERE username = ? AND completed = 1"
      )
      .all(username.toLowerCase()) as { archive_url: string }[];
    return new Set(rows.map((r) => r.archive_url));
  }

  markArchiveCompleted(username: string, archiveUrl: string) {
    this.db
      .prepare(
        `INSERT INTO synced_archives (username, archive_url, completed, synced_at)
         VALUES (?, ?, 1, ?)
         ON CONFLICT (username, archive_url) DO UPDATE SET
           completed = 1,
           synced_at = excluded.synced_at`
      )
      .run(username.toLowerCase(), archiveUrl, new Date().toISOString());
  }

  upsertGames(games: UpsertGameRecord[]): number {
    if (games.length === 0) return 0;

    const existsStmt = this.db.prepare("SELECT 1 FROM games WHERE id = ?");
    const upsertStmt = this.db.prepare(`
      INSERT INTO games (
        id, username, chesscom_url, pgn, initial_fen, end_time,
        time_class, time_control, rated, eco, opening_name,
        owner_color, owner_rating, opponent_username, opponent_rating,
        outcome, termination
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (id) DO NOTHING
    `);

    let inserted = 0;
    this.db.exec("BEGIN;");
    try {
      for (const g of games) {
        const already = existsStmt.get(g.id);
        if (!already) {
          upsertStmt.run(
            g.id,
            g.username.toLowerCase(),
            g.chesscomUrl,
            g.pgn,
            g.initialFen,
            g.endTime,
            g.timeClass,
            g.timeControl,
            g.rated ? 1 : 0,
            g.eco ?? null,
            g.openingName,
            g.ownerColor,
            g.ownerRating,
            g.opponentUsername,
            g.opponentRating,
            g.outcome,
            g.termination
          );
          inserted += 1;
        }
      }
      this.db.exec("COMMIT;");
    } catch (err) {
      this.db.exec("ROLLBACK;");
      throw err;
    }

    return inserted;
  }

  countGamesForUsername(username: string): {
    total: number;
    analyzed: number;
  } {
    const row = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN analyzed_at IS NOT NULL THEN 1 ELSE 0 END) AS analyzed
         FROM games
         WHERE username = ?`
      )
      .get(username.toLowerCase()) as
      | { total: number; analyzed: number | null }
      | undefined;
    return {
      total: row?.total ?? 0,
      analyzed: row?.analyzed ?? 0,
    };
  }

  listAllGamesForUsername(username: string): GameSummary[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM games WHERE username = ? ORDER BY end_time DESC`
      )
      .all(username.toLowerCase()) as unknown as GameRow[];
    return rows.map(mapGameRowToSummary);
  }

  listFilteredGamesForUsername(
    username: string,
    filters: GameFilterQuery = {}
  ): {
    total: number;
    analyzedTotal: number;
    availableOpenings: string[];
    allMatching: GameSummary[];
    items: GameSummary[];
  } {
    const all = this.listAllGamesForUsername(username);
    const availableOpenings = Array.from(
      new Set(all.map((g) => g.openingName).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b));

    const matching = filterGames(all, filters);
    const offset = filters.offset ?? 0;
    const limit = filters.limit ?? matching.length;
    const items = matching.slice(offset, offset + Math.max(0, limit));
    const analyzedTotal = matching.filter((g) => g.analyzedAt !== null).length;

    return {
      total: matching.length,
      analyzedTotal,
      availableOpenings,
      allMatching: matching,
      items,
    };
  }

  listUnanalyzedGames(username: string, forceRerun = false): GameRow[] {
    const sql = forceRerun
      ? "SELECT * FROM games WHERE username = ? ORDER BY end_time DESC"
      : "SELECT * FROM games WHERE username = ? AND analyzed_at IS NULL ORDER BY end_time DESC";
    return this.db
      .prepare(sql)
      .all(username.toLowerCase()) as unknown as GameRow[];
  }

  getGameDetail(id: string): GameDetail | null {
    const row = this.db
      .prepare("SELECT * FROM games WHERE id = ?")
      .get(id) as unknown as GameRow | undefined;
    if (!row) return null;

    const evalRows = this.db
      .prepare(
        "SELECT * FROM move_evaluations WHERE game_id = ? ORDER BY ply ASC"
      )
      .all(id) as unknown as EvalRow[];

    return {
      ...mapGameRowToSummary(row),
      pgn: row.pgn,
      initialFen: row.initial_fen,
      evaluations: evalRows.map(mapEvalRow),
    };
  }

  getEvaluationsForGameIds(
    gameIds: string[]
  ): Map<string, StoredMoveEvaluation[]> {
    const result = new Map<string, StoredMoveEvaluation[]>();
    if (gameIds.length === 0) return result;

    // Batch in chunks of 400 to stay safely below SQLite parameter limits
    for (let i = 0; i < gameIds.length; i += 400) {
      const chunk = gameIds.slice(i, i + 400);
      const placeholders = chunk.map(() => "?").join(", ");
      const rows = this.db
        .prepare(
          `SELECT * FROM move_evaluations
           WHERE game_id IN (${placeholders})
           ORDER BY game_id, ply ASC`
        )
        .all(...chunk) as unknown as EvalRow[];

      for (const row of rows) {
        let list = result.get(row.game_id);
        if (!list) {
          list = [];
          result.set(row.game_id, list);
        }
        list.push(mapEvalRow(row));
      }
    }

    return result;
  }

  saveGameEvaluations(
    gameId: string,
    evaluations: StoredMoveEvaluation[],
    mistakeCount: number,
    blunderCount: number
  ) {
    const deleteStmt = this.db.prepare(
      "DELETE FROM move_evaluations WHERE game_id = ?"
    );
    const insertStmt = this.db.prepare(`
      INSERT INTO move_evaluations (
        game_id, ply, move_number, turn, san, uci, fen_before, fen_after,
        phase, clock_seconds, time_spent_seconds, eval_before_cp, eval_after_cp,
        eval_type, eval_value, best_move_uci, centipawn_drop, srs_label,
        classification, diagnostic, lost_piece, moved_piece
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateGameStmt = this.db.prepare(`
      UPDATE games
      SET analyzed_at = ?, mistake_count = ?, blunder_count = ?
      WHERE id = ?
    `);

    this.db.exec("BEGIN;");
    try {
      deleteStmt.run(gameId);
      for (const ev of evaluations) {
        insertStmt.run(
          gameId,
          ev.ply,
          ev.moveNumber,
          ev.turn,
          ev.san,
          ev.uci,
          ev.fenBefore,
          ev.fenAfter,
          ev.phase,
          ev.clockSeconds ?? null,
          ev.timeSpentSeconds ?? null,
          ev.evalBeforeCp,
          ev.evalAfterCp,
          ev.evalScore.type,
          ev.evalScore.value,
          ev.bestMoveUci ?? null,
          ev.centipawnDrop,
          ev.srsLabel,
          ev.classification,
          ev.diagnostic ?? null,
          ev.lostPiece ?? null,
          ev.movedPiece
        );
      }
      updateGameStmt.run(
        new Date().toISOString(),
        mistakeCount,
        blunderCount,
        gameId
      );
      this.db.exec("COMMIT;");
    } catch (err) {
      this.db.exec("ROLLBACK;");
      throw err;
    }
  }
}
