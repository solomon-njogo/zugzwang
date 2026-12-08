import type {
  ChessComProfile,
  Color,
  GameOutcome,
  TimeClass,
} from "@zugzwang/contracts";
import { extractOpeningName, INITIAL_FEN, parseGamePgn } from "@zugzwang/domain";
import type { UpsertGameRecord } from "../db/database";

const BASE_URL = "https://api.chess.com/pub";
const USER_AGENT =
  "Zugzwang/0.2 (local chess diagnostics; https://github.com/solomon-njogo/zugzwang)";

const DRAW_RESULTS = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);

interface ChessComRawPlayer {
  rating: number;
  result: string;
  username: string;
  uuid?: string;
}

export interface ChessComRawGame {
  url: string;
  pgn?: string;
  time_control?: string;
  end_time: number;
  rated?: boolean;
  uuid?: string;
  fen?: string;
  time_class?: string;
  rules?: string;
  white: ChessComRawPlayer;
  black: ChessComRawPlayer;
  eco?: string;
}

export interface ChessComRawUser {
  username: string;
  name?: string;
  avatar?: string;
  url: string;
  country?: string;
  league?: string;
  followers?: number;
  joined?: number;
}

export interface ChessComGateway {
  getProfile(username: string): Promise<ChessComProfile | null>;
  getArchiveUrls(username: string): Promise<string[]>;
  getArchiveGames(archiveUrl: string): Promise<ChessComRawGame[]>;
}

function normalizeTimeClass(raw?: string): TimeClass {
  switch (raw?.toLowerCase()) {
    case "bullet":
      return "bullet";
    case "blitz":
      return "blitz";
    case "rapid":
      return "rapid";
    case "daily":
      return "daily";
    default:
      return "blitz";
  }
}

function normalizeOutcome(result: string): GameOutcome {
  if (result === "win") return "win";
  if (DRAW_RESULTS.has(result)) return "draw";
  return "loss";
}

function deriveStableGameId(username: string, game: ChessComRawGame): string {
  const cleanUser = username.toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const tail =
    game.uuid ??
    game.url.split("/").filter(Boolean).pop() ??
    String(game.end_time);
  const cleanTail = tail.replace(/[^a-zA-Z0-9_-]/g, "");
  return `${cleanUser}_${cleanTail}`;
}

export function normalizeChessComGame(
  ownerUsername: string,
  raw: ChessComRawGame
): UpsertGameRecord | null {
  if (!raw.pgn || !raw.pgn.trim()) return null;
  if (raw.rules && raw.rules !== "chess") return null;

  const ownerLower = ownerUsername.toLowerCase();
  const isWhite = raw.white.username.toLowerCase() === ownerLower;
  const isBlack = raw.black.username.toLowerCase() === ownerLower;
  if (!isWhite && !isBlack) return null;

  const ownerPlayer = isWhite ? raw.white : raw.black;
  const opponentPlayer = isWhite ? raw.black : raw.white;
  const ownerColor: Color = isWhite ? "w" : "b";

  const parsed = parseGamePgn(raw.pgn);
  const openingName = extractOpeningName(parsed.headers, raw.eco);
  const termination =
    parsed.headers.Termination?.trim() || ownerPlayer.result || "unknown";

  return {
    id: deriveStableGameId(ownerLower, raw),
    username: ownerLower,
    chesscomUrl: raw.url,
    pgn: raw.pgn,
    initialFen: parsed.initialFen || INITIAL_FEN,
    endTime: raw.end_time,
    timeClass: normalizeTimeClass(raw.time_class),
    timeControl: raw.time_control || parsed.headers.TimeControl || "",
    rated: Boolean(raw.rated),
    eco: parsed.headers.ECO ?? null,
    openingName,
    ownerColor,
    ownerRating: ownerPlayer.rating ?? 0,
    opponentUsername: opponentPlayer.username,
    opponentRating: opponentPlayer.rating ?? 0,
    outcome: normalizeOutcome(ownerPlayer.result),
    termination,
  };
}

export function createHttpChessComGateway(
  fetchImpl: typeof fetch = fetch
): ChessComGateway {
  async function getJson<T>(url: string): Promise<T> {
    const response = await fetchImpl(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error(
        `Chess.com API error (${response.status}) for ${url}`
      );
    }
    return (await response.json()) as T;
  }

  return {
    async getProfile(username: string): Promise<ChessComProfile | null> {
      const encoded = encodeURIComponent(username.trim().toLowerCase());
      try {
        const raw = await getJson<ChessComRawUser>(
          `${BASE_URL}/player/${encoded}`
        );
        const countryCode = raw.country
          ? raw.country.split("/").pop() ?? null
          : null;
        return {
          username: raw.username,
          name: raw.name ?? null,
          avatar: raw.avatar ?? null,
          url: raw.url,
          country: countryCode,
          league: raw.league ?? null,
          followers: raw.followers ?? null,
          joined: raw.joined ?? null,
        };
      } catch {
        return null;
      }
    },

    async getArchiveUrls(username: string): Promise<string[]> {
      const encoded = encodeURIComponent(username.trim().toLowerCase());
      const data = await getJson<{ archives?: string[] }>(
        `${BASE_URL}/player/${encoded}/games/archives`
      );
      return Array.isArray(data.archives) ? data.archives : [];
    },

    async getArchiveGames(archiveUrl: string): Promise<ChessComRawGame[]> {
      const data = await getJson<{ games?: ChessComRawGame[] }>(archiveUrl);
      return Array.isArray(data.games) ? data.games : [];
    },
  };
}
