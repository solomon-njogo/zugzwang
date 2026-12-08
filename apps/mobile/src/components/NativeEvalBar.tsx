import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { EvalScore } from "@zugzwang/contracts";
import { formatEval } from "@zugzwang/domain";

function getWhiteSharePercent(ev?: EvalScore): number {
  if (!ev) return 50;
  if (ev.type === "mate") return ev.value > 0 ? 96 : 4;
  const clamped = Math.max(-1000, Math.min(1000, ev.value));
  const winProb = 1 / (1 + Math.exp(-0.004 * clamped));
  return Math.max(5, Math.min(95, winProb * 100));
}

export function NativeEvalBar({ evalScore }: { evalScore?: EvalScore }) {
  const whitePct = getWhiteSharePercent(evalScore);
  const label = formatEval(evalScore);

  return (
    <View style={styles.container}>
      <View style={styles.barTrack}>
        <View style={[styles.whiteFill, { width: `${whitePct}%` }]} />
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  barTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#403d39",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  whiteFill: {
    height: "100%",
    backgroundColor: "#f1f1f1",
  },
  label: {
    width: 48,
    textAlign: "right",
    fontSize: 12,
    fontWeight: "800",
    color: "#ffffff",
    fontVariant: ["tabular-nums"],
  },
});
