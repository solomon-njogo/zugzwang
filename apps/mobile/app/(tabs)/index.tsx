import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { FilterModal } from "../../src/components/FilterModal";
import { useZugzwang } from "../../src/context/ZugzwangProvider";

export default function InsightsScreen() {
  const {
    settings,
    insights,
    gamesData,
    filters,
    setFilters,
    loading,
    error,
    refreshAll,
    seedDemo,
    apiBaseUrl,
  } = useZugzwang();

  const [filterOpen, setFilterOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const hasFilters = Boolean(
    filters.timeClass ||
      filters.color ||
      filters.outcome ||
      filters.opening ||
      filters.minRating !== undefined ||
      filters.maxRating !== undefined
  );

  async function onRefresh() {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  }

  async function handleSeedDemo() {
    setSeeding(true);
    try {
      await seedDemo();
    } finally {
      setSeeding(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          tintColor="#81b64c"
        />
      }
    >
      {/* Header + Filter Trigger */}
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>
            {settings?.username ? `@${settings.username}` : "ZugZwang"}
          </Text>
          <Text style={styles.heading}>Pattern Insights</Text>
        </View>
        <Pressable
          style={[styles.filterBtn, hasFilters && styles.filterBtnActive]}
          onPress={() => setFilterOpen(true)}
        >
          <Text style={styles.filterBtnText}>
            {hasFilters ? "Filters Active" : "Filter"}
          </Text>
        </Pressable>
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorTitle}>Cannot reach backend</Text>
          <Text style={styles.errorBody}>
            {error} ({apiBaseUrl}). Start @zugzwang/api on port 4000 or adjust
            the backend URL in Sync &amp; Setup.
          </Text>
          <Pressable
            style={styles.retryBtn}
            onPress={() => void refreshAll()}
          >
            <Text style={styles.retryText}>Retry Connection</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#81b64c"
          style={{ marginTop: 32 }}
        />
      ) : !insights || insights.filteredGamesCount === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No games in this archive view</Text>
          <Text style={styles.emptyBody}>
            Configure your Chess.com username in Sync &amp; Setup or load the
            10-game diagnostic sample archive right now.
          </Text>
          <View style={styles.emptyActions}>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => void handleSeedDemo()}
              disabled={seeding}
            >
              <Text style={styles.primaryBtnText}>
                {seeding ? "Loading Demo..." : "Load Sample Archive"}
              </Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.push("/(tabs)/settings")}
            >
              <Text style={styles.secondaryBtnText}>Open Sync &amp; Setup</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <Text style={styles.subSummary}>
            {insights.analyzedGamesCount} analyzed of{" "}
            {insights.filteredGamesCount} matching games
          </Text>

          {/* Highlighted Pattern Cards */}
          {insights.highlights.map((card) => (
            <Pressable
              key={card.id}
              onPress={() =>
                router.push({
                  pathname: "/pattern/[id]",
                  params: { id: card.id },
                })
              }
              style={({ pressed }) => [
                styles.patternCard,
                card.severity === "high" && styles.highCard,
                card.severity === "medium" && styles.mediumCard,
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTag}>
                  {card.type.replace("-", " ").toUpperCase()}
                </Text>
                <Text style={styles.cardMetric}>{card.metricLabel}</Text>
              </View>
              <Text style={styles.cardTitle}>{card.title}</Text>
              <Text style={styles.cardSummary}>{card.summary}</Text>
              <Text style={styles.cardLink}>
                Inspect {card.gameCount} supporting game
                {card.gameCount === 1 ? "" : "s"} &rarr;
              </Text>
            </Pressable>
          ))}

          {/* Phase Breakdown */}
          <View style={styles.sectionBox}>
            <Text style={styles.sectionTitle}>Mistakes by Phase</Text>
            {insights.phases.map((p) => (
              <Pressable
                key={p.phase}
                onPress={() =>
                  router.push({
                    pathname: "/pattern/[id]",
                    params: { id: `phase:${p.phase}` },
                  })
                }
                style={styles.rowItem}
              >
                <Text style={styles.rowLabel}>{p.phase.toUpperCase()}</Text>
                <Text style={styles.rowValue}>
                  {p.mistakes}M · {p.blunders}B ({p.ownerMoves} moves)
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Color Split */}
          <View style={styles.sectionBox}>
            <Text style={styles.sectionTitle}>White vs Black Split</Text>
            <View style={styles.splitRow}>
              {[insights.colorSplit.white, insights.colorSplit.black].map(
                (c) => (
                  <Pressable
                    key={c.color}
                    style={styles.splitTile}
                    onPress={() =>
                      router.push({
                        pathname: "/pattern/[id]",
                        params: { id: `color:${c.color}` },
                      })
                    }
                  >
                    <Text style={styles.splitColor}>
                      {c.color === "w" ? "White" : "Black"}
                    </Text>
                    <Text style={styles.splitRecord}>
                      {c.wins}W-{c.losses}L-{c.draws}D
                    </Text>
                    <Text style={styles.splitErr}>
                      {(c.errorRate * 100).toFixed(1)}% error rate
                    </Text>
                  </Pressable>
                )
              )}
            </View>
          </View>

          {/* Openings >= 5 games */}
          <View style={styles.sectionBox}>
            <Text style={styles.sectionTitle}>
              Opening Records (&ge;5 Games)
            </Text>
            {insights.openings.length === 0 ? (
              <Text style={styles.mutedText}>
                No openings reached five games in this filtered set.
              </Text>
            ) : (
              insights.openings.map((op) => (
                <View key={op.opening} style={styles.rowItem}>
                  <Text style={[styles.rowLabel, { flex: 1 }]} numberOfLines={1}>
                    {op.opening}
                  </Text>
                  <Text style={styles.rowValue}>
                    {op.wins}W-{op.losses}L-{op.draws}D (
                    {Math.round(op.winRate * 100)}%)
                  </Text>
                </View>
              ))
            )}
          </View>
        </>
      )}

      <FilterModal
        visible={filterOpen}
        filters={filters}
        availableOpenings={gamesData?.availableOpenings ?? []}
        onClose={() => setFilterOpen(false)}
        onApply={setFilters}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#16130f" },
  content: { padding: 14, gap: 12, paddingBottom: 32 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    color: "#e7c07a",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  heading: {
    fontSize: 22,
    fontWeight: "800",
    color: "#ffffff",
  },
  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  filterBtnActive: {
    backgroundColor: "rgba(129,182,76,0.2)",
    borderColor: "#81b64c",
  },
  filterBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  errorBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(250,65,45,0.45)",
    backgroundColor: "rgba(250,65,45,0.12)",
    padding: 14,
    gap: 6,
  },
  errorTitle: { fontSize: 14, fontWeight: "800", color: "#ffffff" },
  errorBody: { fontSize: 12, color: "#ffd2cc", lineHeight: 17 },
  retryBtn: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  retryText: { fontSize: 12, fontWeight: "700", color: "#ffffff" },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#262421",
    padding: 20,
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: "#ffffff" },
  emptyBody: { fontSize: 13, color: "#c4c1bc", lineHeight: 19 },
  emptyActions: { flexDirection: "row", gap: 10, marginTop: 6 },
  primaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#81b64c",
    alignItems: "center",
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "800", fontSize: 13 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#383633",
    alignItems: "center",
  },
  secondaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 13 },
  subSummary: { fontSize: 12, color: "#a8a49e" },
  patternCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#262421",
    padding: 14,
    gap: 5,
  },
  highCard: { borderColor: "rgba(250,65,45,0.45)" },
  mediumCard: { borderColor: "rgba(255,164,89,0.45)" },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTag: {
    fontSize: 10,
    fontWeight: "800",
    color: "#e7c07a",
    letterSpacing: 0.7,
  },
  cardMetric: {
    fontSize: 12,
    fontWeight: "800",
    color: "#a8dc73",
  },
  cardTitle: { fontSize: 16, fontWeight: "800", color: "#ffffff" },
  cardSummary: { fontSize: 12, color: "#c4c1bc", lineHeight: 17 },
  cardLink: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "700",
    color: "#81b64c",
  },
  sectionBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#262421",
    padding: 14,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#e7c07a",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  rowItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#1b1916",
    gap: 8,
  },
  rowLabel: { fontSize: 12, fontWeight: "700", color: "#ffffff" },
  rowValue: { fontSize: 12, fontWeight: "700", color: "#cfcdc9" },
  splitRow: { flexDirection: "row", gap: 10 },
  splitTile: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: "#1b1916",
    padding: 12,
    gap: 3,
  },
  splitColor: { fontSize: 14, fontWeight: "800", color: "#ffffff" },
  splitRecord: { fontSize: 12, fontWeight: "700", color: "#a8dc73" },
  splitErr: { fontSize: 11, color: "#a8a49e" },
  mutedText: { fontSize: 12, color: "#9e9c99" },
});
