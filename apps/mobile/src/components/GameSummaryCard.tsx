import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { GameSummary } from "@zugzwang/contracts";

const OUTCOME_COLORS: Record<
  GameSummary["outcome"],
  { bg: string; text: string; label: string }
> = {
  win: { bg: "rgba(129,182,76,0.2)", text: "#a8dc73", label: "WIN" },
  loss: { bg: "rgba(250,65,45,0.2)", text: "#ff8678", label: "LOSS" },
  draw: { bg: "rgba(255,255,255,0.12)", text: "#d6d3ce", label: "DRAW" },
};

export function GameSummaryCard({
  game,
  onPress,
}: {
  game: GameSummary;
  onPress: () => void;
}) {
  const outcome = OUTCOME_COLORS[game.outcome];
  const dateText = new Date(game.endTime * 1000).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftBadges}>
          <View style={[styles.outcomeBadge, { backgroundColor: outcome.bg }]}>
            <Text style={[styles.outcomeText, { color: outcome.text }]}>
              {outcome.label}
            </Text>
          </View>
          <View
            style={[
              styles.colorPill,
              game.ownerColor === "w" ? styles.whitePill : styles.blackPill,
            ]}
          >
            <Text
              style={[
                styles.colorText,
                game.ownerColor === "w" ? styles.whitePillText : styles.blackPillText,
              ]}
            >
              {game.ownerColor === "w" ? "W" : "B"}
            </Text>
          </View>
          <Text style={styles.opponent} numberOfLines={1}>
            vs {game.opponentUsername} ({game.opponentRating})
          </Text>
        </View>
        <Text style={styles.dateText}>{dateText}</Text>
      </View>

      <Text style={styles.opening} numberOfLines={1}>
        {game.openingName}
      </Text>

      <View style={styles.bottomRow}>
        <Text style={styles.meta}>
          {game.timeClass.toUpperCase()} · {game.timeControl} · Elo{" "}
          {game.ownerRating}
        </Text>
        <View style={styles.errorPills}>
          {game.analyzedAt === null ? (
            <Text style={styles.pending}>Pending</Text>
          ) : (
            <>
              <Text style={styles.mistake}>{game.mistakeCount}M</Text>
              <Text style={styles.blunder}>{game.blunderCount}B</Text>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#262421",
    padding: 14,
    gap: 6,
  },
  cardPressed: {
    backgroundColor: "#2f2d29",
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  leftBadges: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  outcomeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  outcomeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  colorPill: {
    width: 20,
    height: 20,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  whitePill: {
    backgroundColor: "#ebecd0",
  },
  blackPill: {
    backgroundColor: "#141311",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  colorText: {
    fontSize: 11,
    fontWeight: "800",
  },
  whitePillText: {
    color: "#1f1e1b",
  },
  blackPillText: {
    color: "#ffffff",
  },
  opponent: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: "#ffffff",
  },
  dateText: {
    fontSize: 11,
    color: "#9e9c99",
  },
  opening: {
    fontSize: 12,
    fontWeight: "600",
    color: "#e7c07a",
  },
  bottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  meta: {
    fontSize: 11,
    color: "#a8a49e",
  },
  errorPills: {
    flexDirection: "row",
    gap: 8,
  },
  pending: {
    fontSize: 11,
    color: "#9e9c99",
  },
  mistake: {
    fontSize: 11,
    fontWeight: "800",
    color: "#ffb97d",
  },
  blunder: {
    fontSize: 11,
    fontWeight: "800",
    color: "#ff7b6b",
  },
});
