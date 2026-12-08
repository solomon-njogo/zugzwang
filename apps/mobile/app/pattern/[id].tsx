import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { PatternDetailResponse } from "@zugzwang/contracts";
import { GameSummaryCard } from "../../src/components/GameSummaryCard";
import { useZugzwang } from "../../src/context/ZugzwangProvider";

export default function PatternDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { client, filters } = useZugzwang();
  const [detail, setDetail] = useState<PatternDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const rawId = Array.isArray(id) ? id[0] : id;
    if (!rawId) return;

    client
      .getPatternDetail(decodeURIComponent(rawId), filters)
      .then((res) => {
        if (active) {
          setDetail(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load pattern detail"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [client, id, filters]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#81b64c" />
      </View>
    );
  }

  if (error || !detail) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          {error ?? "Pattern not found for the active filter."}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={detail.games}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.headerCard}>
            <View style={styles.headerTop}>
              <Text style={styles.tag}>
                {detail.pattern.type.replace("-", " ").toUpperCase()}
              </Text>
              <Text style={styles.metric}>{detail.pattern.metricLabel}</Text>
            </View>
            <Text style={styles.title}>{detail.pattern.title}</Text>
            <Text style={styles.summary}>{detail.pattern.summary}</Text>
            <Text style={styles.subHeading}>
              Supporting Games ({detail.games.length})
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <GameSummaryCard
            game={item}
            onPress={() =>
              router.push({
                pathname: "/game/[id]",
                params: { id: item.id },
              })
            }
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#16130f" },
  center: {
    flex: 1,
    backgroundColor: "#16130f",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: { color: "#ff8678", fontSize: 14, textAlign: "center" },
  listContent: { padding: 14, gap: 10, paddingBottom: 32 },
  headerCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#262421",
    padding: 16,
    gap: 6,
    marginBottom: 4,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  tag: { fontSize: 10, fontWeight: "800", color: "#e7c07a", letterSpacing: 0.8 },
  metric: { fontSize: 12, fontWeight: "800", color: "#a8dc73" },
  title: { fontSize: 20, fontWeight: "800", color: "#ffffff" },
  summary: { fontSize: 13, color: "#c4c1bc", lineHeight: 19 },
  subHeading: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "800",
    color: "#e7c07a",
    textTransform: "uppercase",
    letterSpacing: 0.7,
  },
});
