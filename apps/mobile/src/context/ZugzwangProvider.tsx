import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createZugzwangClient, type ZugzwangClient } from "@zugzwang/api-client";
import type {
  AnalysisStatus,
  GameFilterQuery,
  GamesListResponse,
  HealthResponse,
  InsightsResponse,
  Settings,
  SyncStatus,
} from "@zugzwang/contracts";
import { resolveDefaultApiBaseUrl } from "../config/api";

interface ZugzwangContextValue {
  apiBaseUrl: string;
  setApiBaseUrl: (url: string) => void;
  client: ZugzwangClient;
  filters: GameFilterQuery;
  setFilters: (next: GameFilterQuery) => void;
  health: HealthResponse | null;
  settings: Settings | null;
  syncStatus: SyncStatus | null;
  analysisStatus: AnalysisStatus | null;
  insights: InsightsResponse | null;
  gamesData: GamesListResponse | null;
  loading: boolean;
  error: string | null;
  refreshAll: () => Promise<void>;
  saveSettings: (username: string, depth: number) => Promise<void>;
  startSync: () => Promise<void>;
  stopSync: () => Promise<void>;
  startAnalysis: () => Promise<void>;
  stopAnalysis: () => Promise<void>;
  seedDemo: () => Promise<void>;
}

const ZugzwangContext = createContext<ZugzwangContextValue | null>(null);

export function ZugzwangProvider({ children }: { children: React.ReactNode }) {
  const [apiBaseUrl, setApiBaseUrlState] = useState<string>(
    resolveDefaultApiBaseUrl
  );
  const [filters, setFilters] = useState<GameFilterQuery>({});
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [analysisStatus, setAnalysisStatus] = useState<AnalysisStatus | null>(
    null
  );
  const [insights, setInsights] = useState<InsightsResponse | null>(null);
  const [gamesData, setGamesData] = useState<GamesListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const client = useMemo(
    () => createZugzwangClient({ baseUrl: apiBaseUrl }),
    [apiBaseUrl]
  );

  const setApiBaseUrl = useCallback((url: string) => {
    const cleaned = url.trim().replace(/\/+$/, "");
    if (cleaned) {
      setApiBaseUrlState(cleaned);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const [h, s, sync, analysis, ins, games] = await Promise.all([
        client.getHealth(),
        client.getSettings(),
        client.getSyncStatus(),
        client.getAnalysisStatus(),
        client.getInsights(filters),
        client.listGames(filters),
      ]);
      setHealth(h);
      setSettings(s);
      setSyncStatus(sync);
      setAnalysisStatus(analysis);
      setInsights(ins);
      setGamesData(games);
      setError(null);
    } catch (err) {
      setHealth(null);
      setError(
        err instanceof Error
          ? err.message
          : `Cannot reach backend at ${apiBaseUrl}`
      );
    } finally {
      setLoading(false);
    }
  }, [client, filters, apiBaseUrl]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const isRunning =
    syncStatus?.state === "running" || analysisStatus?.state === "running";
  const wasRunningRef = useRef(false);

  useEffect(() => {
    if (isRunning) {
      wasRunningRef.current = true;
      const timer = setInterval(() => {
        void Promise.all([
          client.getSyncStatus(),
          client.getAnalysisStatus(),
        ]).then(([sync, analysis]) => {
          setSyncStatus(sync);
          setAnalysisStatus(analysis);
          if (sync.state !== "running" && analysis.state !== "running") {
            void refreshAll();
          }
        });
      }, 1500);
      return () => clearInterval(timer);
    }

    if (wasRunningRef.current) {
      wasRunningRef.current = false;
      void refreshAll();
    }
  }, [isRunning, client, refreshAll]);

  const saveSettings = useCallback(
    async (username: string, depth: number) => {
      const updated = await client.updateSettings({
        username: username.trim(),
        stockfishDepth: depth,
      });
      setSettings(updated);
      await refreshAll();
    },
    [client, refreshAll]
  );

  const startSync = useCallback(async () => {
    const st = await client.startSync();
    setSyncStatus(st);
  }, [client]);

  const stopSync = useCallback(async () => {
    const st = await client.stopSync();
    setSyncStatus(st);
    await refreshAll();
  }, [client, refreshAll]);

  const startAnalysis = useCallback(async () => {
    const st = await client.startAnalysis({
      depth: settings?.stockfishDepth ?? 10,
    });
    setAnalysisStatus(st);
  }, [client, settings?.stockfishDepth]);

  const stopAnalysis = useCallback(async () => {
    const st = await client.stopAnalysis();
    setAnalysisStatus(st);
    await refreshAll();
  }, [client, refreshAll]);

  const seedDemo = useCallback(async () => {
    await client.importDemoGames();
    await refreshAll();
  }, [client, refreshAll]);

  const value = useMemo<ZugzwangContextValue>(
    () => ({
      apiBaseUrl,
      setApiBaseUrl,
      client,
      filters,
      setFilters,
      health,
      settings,
      syncStatus,
      analysisStatus,
      insights,
      gamesData,
      loading,
      error,
      refreshAll,
      saveSettings,
      startSync,
      stopSync,
      startAnalysis,
      stopAnalysis,
      seedDemo,
    }),
    [
      apiBaseUrl,
      setApiBaseUrl,
      client,
      filters,
      health,
      settings,
      syncStatus,
      analysisStatus,
      insights,
      gamesData,
      loading,
      error,
      refreshAll,
      saveSettings,
      startSync,
      stopSync,
      startAnalysis,
      stopAnalysis,
      seedDemo,
    ]
  );

  return (
    <ZugzwangContext.Provider value={value}>
      {children}
    </ZugzwangContext.Provider>
  );
}

export function useZugzwang(): ZugzwangContextValue {
  const ctx = useContext(ZugzwangContext);
  if (!ctx) {
    throw new Error("useZugzwang must be used inside ZugzwangProvider");
  }
  return ctx;
}
