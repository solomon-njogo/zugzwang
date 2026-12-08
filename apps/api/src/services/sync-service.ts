import type { SyncStatus } from "@zugzwang/contracts";
import type { ZugzwangDatabase } from "../db/database";
import {
  normalizeChessComGame,
  type ChessComGateway,
} from "../infrastructure/chesscom-gateway";
import type { UpsertGameRecord } from "../db/database";

export class SyncService {
  private status: SyncStatus = {
    state: "idle",
    username: null,
    totalArchives: 0,
    processedArchives: 0,
    storedGames: 0,
    newGames: 0,
    startedAt: null,
    finishedAt: null,
    error: null,
  };

  private stopRequested = false;
  private activePromise: Promise<void> | null = null;

  constructor(
    private readonly db: ZugzwangDatabase,
    private readonly gateway: ChessComGateway
  ) {}

  getStatus(): SyncStatus {
    const settings = this.db.getSettings();
    const counts = settings.username
      ? this.db.countGamesForUsername(settings.username)
      : { total: 0, analyzed: 0 };

    return {
      ...this.status,
      username: settings.username ?? this.status.username,
      storedGames:
        this.status.state === "running"
          ? this.status.storedGames
          : counts.total,
    };
  }

  startSync(): SyncStatus {
    const settings = this.db.getSettings();
    if (!settings.username) {
      throw new Error("Configure a Chess.com username before starting sync.");
    }

    if (this.status.state === "running") {
      return this.getStatus();
    }

    const username = settings.username;
    const existingCounts = this.db.countGamesForUsername(username);
    this.stopRequested = false;
    this.status = {
      state: "running",
      username,
      totalArchives: 0,
      processedArchives: 0,
      storedGames: existingCounts.total,
      newGames: 0,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      error: null,
    };

    this.activePromise = this.runSync(username);
    return this.getStatus();
  }

  stopSync(): SyncStatus {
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

  private async runSync(username: string): Promise<void> {
    try {
      const profile = await this.gateway.getProfile(username);
      if (profile) {
        this.db.saveProfile(username, profile);
      }

      const archiveUrls = await this.gateway.getArchiveUrls(username);
      const completedSet = this.db.getCompletedArchiveUrls(username);
      const latestArchiveUrl = archiveUrls.at(-1);

      this.status.totalArchives = archiveUrls.length;

      for (const archiveUrl of archiveUrls) {
        if (this.stopRequested) {
          this.status.state = "stopped";
          this.status.finishedAt = new Date().toISOString();
          return;
        }

        // Skip historical archives already completed (FR-004), but always refresh the latest month.
        const isLatest = archiveUrl === latestArchiveUrl;
        if (completedSet.has(archiveUrl) && !isLatest) {
          this.status.processedArchives += 1;
          continue;
        }

        const rawGames = await this.gateway.getArchiveGames(archiveUrl);
        const normalized: UpsertGameRecord[] = [];
        for (const raw of rawGames) {
          const item = normalizeChessComGame(username, raw);
          if (item) normalized.push(item);
        }

        const inserted = this.db.upsertGames(normalized);
        this.db.markArchiveCompleted(username, archiveUrl);

        this.status.newGames += inserted;
        this.status.storedGames = this.db.countGamesForUsername(username).total;
        this.status.processedArchives += 1;
      }

      this.status.state = "completed";
      this.status.finishedAt = new Date().toISOString();
    } catch (err) {
      this.status.state = "failed";
      this.status.error =
        err instanceof Error ? err.message : "Chess.com archive sync failed";
      this.status.finishedAt = new Date().toISOString();
    } finally {
      this.activePromise = null;
    }
  }
}
