import React, { useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { FilterModal } from "../../src/components/FilterModal";
import { GameSummaryCard } from "../../src/components/GameSummaryCard";
import { useZugzwang } from "../../src/context/ZugzwangProvider";

export default function GamesScreen() {
  const { gamesData, filters, setFilters, refreshAll } = useZugzwang();
  const [filterOpen, setFilterOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function onRefresh() {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.countText}>
          {gamesData
            ? `${gamesData.total} games (${gamesData.analyzedTotal} analyzed)`
            : "Loading archive..."}
        </Text>
        <Pressable
          style={styles.filterBtn}
          onPress={() => setFilterOpen(true)}
        >
          <Text style={styles.filterBtnText}>Filter</Text>
        </Pressable>
      </View>

      <FlatList
        data={gamesData?.items ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor="#81b64c"
          />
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
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No stored games match this filter. Sync your archive or load the
              demo games from Insights.
            </Text>
          </View>
        }
      />

      <FilterModal
        visible={filterOpen}
        filters={filters}
        availableOpenings={gamesData?.availableOpenings ?? []}
        onClose={() => setFilterOpen(false)}
        onApply={setFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#16130f" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  countText: { fontSize: 12, fontWeight: "700", color: "#c4c1bc" },
  filterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  filterBtnText: { fontSize: 12, fontWeight: "700", color: "#ffffff" },
  listContent: { padding: 14, gap: 10, paddingBottom: 32 },
  emptyBox: {
    padding: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#262421",
  },
  emptyText: {
    fontSize: 13,
    color: "#a8a49e",
    textAlign: "center",
    lineHeight: 19,
  },
});
