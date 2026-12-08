import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useZugzwang } from "../../src/context/ZugzwangProvider";

const DEPTH_OPTIONS = [8, 10, 12, 14] as const;

export default function SettingsScreen() {
  const {
    apiBaseUrl,
    setApiBaseUrl,
    health,
    settings,
    syncStatus,
    analysisStatus,
    refreshAll,
    saveSettings,
    startSync,
    stopSync,
    startAnalysis,
    stopAnalysis,
    seedDemo,
    error,
  } = useZugzwang();

  const [urlDraft, setUrlDraft] = useState(apiBaseUrl);
  const [usernameDraft, setUsernameDraft] = useState(settings?.username ?? "");
  const [depthDraft, setDepthDraft] = useState(settings?.stockfishDepth ?? 10);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (settings?.username && !usernameDraft) {
      setUsernameDraft(settings.username);
    }
    if (settings?.stockfishDepth) {
      setDepthDraft(settings.stockfishDepth);
    }
  }, [settings?.username, settings?.stockfishDepth, usernameDraft]);

  async function handleSaveUser() {
    if (!usernameDraft.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await saveSettings(usernameDraft.trim(), depthDraft);
      setFeedback(`Saved Chess.com user @${usernameDraft.trim().toLowerCase()}`);
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Failed to save username"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAction(fn: () => Promise<void>, successMsg: string) {
    setBusy(true);
    setFeedback(null);
    try {
      await fn();
      setFeedback(successMsg);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Backend Connection Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Singular Backend Connection</Text>
          <View
            style={[
              styles.statusPill,
              health ? styles.onlinePill : styles.offlinePill,
            ]}
          >
            <Text style={styles.statusText}>
              {health ? `Connected (${health.engineBackend})` : "Offline"}
            </Text>
          </View>
        </View>

        <TextInput
          value={urlDraft}
          onChangeText={setUrlDraft}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="http://localhost:4000"
          placeholderTextColor="#7c7974"
          style={styles.input}
        />

        <View style={styles.btnRow}>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              setApiBaseUrl(urlDraft);
              void refreshAll();
            }}
          >
            <Text style={styles.secondaryBtnText}>Save &amp; Ping Backend</Text>
          </Pressable>
        </View>
        {error && <Text style={styles.errorText}>{error}</Text>}
      </View>

      {/* Chess.com User Setup */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Chess.com Account &amp; Depth</Text>
        <TextInput
          value={usernameDraft}
          onChangeText={setUsernameDraft}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Chess.com username (e.g. solo254mon)"
          placeholderTextColor="#7c7974"
          style={styles.input}
        />

        <View style={styles.depthRow}>
          {DEPTH_OPTIONS.map((d) => (
            <Pressable
              key={d}
              onPress={() => setDepthDraft(d)}
              style={[
                styles.depthChip,
                depthDraft === d && styles.depthChipActive,
              ]}
            >
              <Text style={styles.depthText}>d{d}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={styles.primaryBtn}
          onPress={() => void handleSaveUser()}
          disabled={busy || !usernameDraft.trim()}
        >
          <Text style={styles.primaryBtnText}>Save Settings</Text>
        </Pressable>
      </View>

      {/* Sync & Stockfish Batch Pipeline */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Archive Sync &amp; Stockfish</Text>
        <Text style={styles.metricLine}>
          Stored games: {syncStatus?.storedGames ?? 0} · Sync:{" "}
          {syncStatus?.state ?? "idle"} (
          {syncStatus?.processedArchives ?? 0}/{syncStatus?.totalArchives ?? 0}{" "}
          months)
        </Text>
        <Text style={styles.metricLine}>
          Analyzed: {analysisStatus?.analyzedGames ?? 0}/
          {analysisStatus?.totalGames ?? 0} · Engine:{" "}
          {analysisStatus?.state ?? "idle"}
        </Text>

        <View style={styles.btnRow}>
          {syncStatus?.state === "running" ? (
            <Pressable
              style={styles.stopBtn}
              onPress={() => void handleAction(stopSync, "Sync stopped")}
            >
              <Text style={styles.primaryBtnText}>Stop Sync</Text>
            </Pressable>
          ) : (
            <Pressable
              style={styles.primaryBtn}
              disabled={busy || !settings?.username}
              onPress={() => void handleAction(startSync, "Archive sync started")}
            >
              <Text style={styles.primaryBtnText}>Sync Chess.com</Text>
            </Pressable>
          )}

          {analysisStatus?.state === "running" ? (
            <Pressable
              style={styles.stopBtn}
              onPress={() => void handleAction(stopAnalysis, "Analysis stopped")}
            >
              <Text style={styles.primaryBtnText}>Stop Engine</Text>
            </Pressable>
          ) : (
            <Pressable
              style={styles.secondaryBtn}
              disabled={
                busy ||
                !settings?.username ||
                (analysisStatus?.remainingGames ?? 0) === 0
              }
              onPress={() =>
                void handleAction(startAnalysis, "Stockfish batch started")
              }
            >
              <Text style={styles.secondaryBtnText}>
                Analyze ({analysisStatus?.remainingGames ?? 0})
              </Text>
            </Pressable>
          )}
        </View>

        <Pressable
          style={styles.goldBtn}
          disabled={busy}
          onPress={() =>
            void handleAction(seedDemo, "Loaded 10-game sample archive")
          }
        >
          <Text style={styles.goldBtnText}>Load Sample Demo Archive</Text>
        </Pressable>

        {feedback && <Text style={styles.feedbackText}>{feedback}</Text>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#16130f" },
  content: { padding: 14, gap: 14, paddingBottom: 32 },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#262421",
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#e7c07a",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  onlinePill: { backgroundColor: "rgba(129,182,76,0.22)" },
  offlinePill: { backgroundColor: "rgba(250,65,45,0.22)" },
  statusText: { fontSize: 11, fontWeight: "700", color: "#ffffff" },
  input: {
    borderRadius: 10,
    backgroundColor: "#1a1815",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: "#ffffff",
  },
  depthRow: { flexDirection: "row", gap: 8 },
  depthChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#1a1815",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
  },
  depthChipActive: {
    backgroundColor: "rgba(129,182,76,0.2)",
    borderColor: "#81b64c",
  },
  depthText: { fontSize: 12, fontWeight: "800", color: "#ffffff" },
  btnRow: { flexDirection: "row", gap: 10 },
  primaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#81b64c",
    alignItems: "center",
  },
  primaryBtnText: { fontSize: 13, fontWeight: "800", color: "#ffffff" },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#383633",
    alignItems: "center",
  },
  secondaryBtnText: { fontSize: 13, fontWeight: "700", color: "#ffffff" },
  stopBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#c93424",
    alignItems: "center",
  },
  goldBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "rgba(231,192,122,0.14)",
    borderWidth: 1,
    borderColor: "rgba(231,192,122,0.4)",
    alignItems: "center",
  },
  goldBtnText: { fontSize: 13, fontWeight: "800", color: "#f3d69d" },
  metricLine: { fontSize: 12, color: "#c4c1bc" },
  feedbackText: { fontSize: 12, fontWeight: "700", color: "#a8dc73" },
  errorText: { fontSize: 12, color: "#ff8678" },
});
