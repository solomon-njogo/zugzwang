import type {
  AnalysisStatus,
  EngineAnalysis,
  EvaluatePositionRequest,
  GameDetail,
  GameFilterQuery,
  GamesListResponse,
  HealthResponse,
  InsightsResponse,
  PatternDetailResponse,
  SeedDemoResponse,
  Settings,
  StartAnalysisRequest,
  SyncStatus,
  UpdateSettingsRequest,
} from "@zugzwang/contracts";

export class ZugzwangApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ZugzwangApiError";
    this.status = status;
    this.body = body;
  }
}

export interface ZugzwangClientOptions {
  /** Base origin (e.g. "http://127.0.0.1:4000") or "" for same-origin Next.js rewrites. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

function buildFilterSearchParams(filters: GameFilterQuery = {}): string {
  const params = new URLSearchParams();
  if (filters.timeClass) params.set("timeClass", filters.timeClass);
  if (filters.color) params.set("color", filters.color);
  if (filters.outcome) params.set("outcome", filters.outcome);
  if (filters.opening) params.set("opening", filters.opening);
  if (filters.minRating !== undefined) {
    params.set("minRating", String(filters.minRating));
  }
  if (filters.maxRating !== undefined) {
    params.set("maxRating", String(filters.maxRating));
  }
  if (filters.limit !== undefined) params.set("limit", String(filters.limit));
  if (filters.offset !== undefined) {
    params.set("offset", String(filters.offset));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function createZugzwangClient(options: ZugzwangClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? "").replace(/\/+$/, "");
  const doFetch = options.fetchImpl ?? fetch;

  async function request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<T> {
    const url = `${baseUrl}${path}`;
    const headers = new Headers(init.headers);
    if (init.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await doFetch(url, {
      ...init,
      headers,
    });

    const text = await res.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!res.ok) {
      const msg =
        typeof payload === "object" &&
        payload !== null &&
        "error" in payload &&
        typeof (payload as { error?: unknown }).error === "string"
          ? (payload as { error: string }).error
          : `Request failed with status ${res.status}`;
      throw new ZugzwangApiError(msg, res.status, payload);
    }

    return payload as T;
  }

  return {
    getHealth(): Promise<HealthResponse> {
      return request<HealthResponse>("/api/v1/health");
    },

    getSettings(): Promise<Settings> {
      return request<Settings>("/api/v1/settings");
    },

    updateSettings(body: UpdateSettingsRequest): Promise<Settings> {
      return request<Settings>("/api/v1/settings", {
        method: "PUT",
        body: JSON.stringify(body),
      });
    },

    getSyncStatus(): Promise<SyncStatus> {
      return request<SyncStatus>("/api/v1/sync");
    },

    startSync(): Promise<SyncStatus> {
      return request<SyncStatus>("/api/v1/sync", { method: "POST" });
    },

    stopSync(): Promise<SyncStatus> {
      return request<SyncStatus>("/api/v1/sync/stop", { method: "POST" });
    },

    getAnalysisStatus(): Promise<AnalysisStatus> {
      return request<AnalysisStatus>("/api/v1/analysis");
    },

    startAnalysis(body: StartAnalysisRequest = {}): Promise<AnalysisStatus> {
      return request<AnalysisStatus>("/api/v1/analysis", {
        method: "POST",
        body: JSON.stringify(body),
      });
    },

    stopAnalysis(): Promise<AnalysisStatus> {
      return request<AnalysisStatus>("/api/v1/analysis/stop", {
        method: "POST",
      });
    },

    evaluatePosition(
      body: EvaluatePositionRequest,
      signal?: AbortSignal
    ): Promise<EngineAnalysis> {
      return request<EngineAnalysis>("/api/v1/engine/evaluate", {
        method: "POST",
        body: JSON.stringify(body),
        signal,
      });
    },

    listGames(filters: GameFilterQuery = {}): Promise<GamesListResponse> {
      return request<GamesListResponse>(
        `/api/v1/games${buildFilterSearchParams(filters)}`
      );
    },

    getGame(id: string): Promise<GameDetail> {
      return request<GameDetail>(`/api/v1/games/${encodeURIComponent(id)}`);
    },

    importDemoGames(): Promise<SeedDemoResponse> {
      return request<SeedDemoResponse>("/api/v1/games/seed-demo", {
        method: "POST",
      });
    },

    getInsights(filters: GameFilterQuery = {}): Promise<InsightsResponse> {
      return request<InsightsResponse>(
        `/api/v1/insights${buildFilterSearchParams(filters)}`
      );
    },

    getPatternDetail(
      patternId: string,
      filters: GameFilterQuery = {}
    ): Promise<PatternDetailResponse> {
      return request<PatternDetailResponse>(
        `/api/v1/insights/${encodeURIComponent(patternId)}${buildFilterSearchParams(filters)}`
      );
    },
  };
}

export type ZugzwangClient = ReturnType<typeof createZugzwangClient>;
