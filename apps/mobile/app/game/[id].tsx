import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { GameDetail } from "@zugzwang/contracts";
import { MobileReviewStudio } from "../../src/components/MobileReviewStudio";
import { useZugzwang } from "../../src/context/ZugzwangProvider";

export default function StoredGameDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { client } = useZugzwang();
  const [game, setGame] = useState<GameDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const gameId = Array.isArray(id) ? id[0] : id;
    if (!gameId) return;

    client
      .getGame(decodeURIComponent(gameId))
      .then((res) => {
        if (active) {
          setGame(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load game review"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [client, id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#81b64c" />
      </View>
    );
  }

  if (error || !game) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error ?? "Game not found."}</Text>
      </View>
    );
  }

  return <MobileReviewStudio storedGame={game} />;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#16130f",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    color: "#ff8678",
    fontSize: 14,
    textAlign: "center",
  },
});
