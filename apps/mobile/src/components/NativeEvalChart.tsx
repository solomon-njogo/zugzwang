import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";
import type { EvalScore, MoveNode } from "@zugzwang/contracts";

interface NativeEvalChartProps {
  moves: MoveNode[];
  currentPly: number;
  onSelectPly: (ply: number) => void;
}

function evalToNormalized(ev?: EvalScore): number {
  if (!ev) return 0;
  if (ev.type === "mate") return ev.value > 0 ? 1 : -1;
  return Math.max(-1, Math.min(1, ev.value / 600));
}

export function NativeEvalChart({
  moves,
  currentPly,
  onSelectPly,
}: NativeEvalChartProps) {
  const [chartWidth, setChartWidth] = useState(320);

  if (moves.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          Load a PGN to view evaluation &amp; move-time chart
        </Text>
      </View>
    );
  }

  const width = 320;
  const height = 84;
  const midY = height / 2;
  const maxTime = Math.max(10, ...moves.map((m) => m.timeSpentSeconds ?? 0));

  const points = moves.map((m, idx) => {
    const x =
      moves.length === 1 ? width / 2 : (idx / (moves.length - 1)) * width;
    const norm = evalToNormalized(m.eval);
    const y = midY - norm * (midY - 6);
    return { x, y, move: m };
  });

  const polyline = points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

  const mountain = `M 0,${height} L ${points
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" L ")} L ${width},${height} Z`;

  const activePoint = currentPly > 0 ? points[currentPly - 1] : undefined;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>Evaluation &amp; Time</Text>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: "#fa412d" }]} />
            <Text style={styles.legendText}>Blunder</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: "#ffa459" }]} />
            <Text style={styles.legendText}>Mistake</Text>
          </View>
        </View>
      </View>

      <Pressable
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0) setChartWidth(w);
        }}
        onPress={(e) => {
          const relX = Math.max(
            0,
            Math.min(1, e.nativeEvent.locationX / Math.max(1, chartWidth))
          );
          const idx = Math.round(relX * (moves.length - 1));
          onSelectPly(Math.max(0, Math.min(moves.length - 1, idx)) + 1);
        }}
        style={styles.svgContainer}
      >
        <Svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
        >
          <Path d={mountain} fill="#f1f1f1" fillOpacity={0.85} />
          <Line
            x1={0}
            y1={midY}
            x2={width}
            y2={midY}
            stroke="#7c7974"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
          {points.map(({ x, move }) => {
            if (!move.timeSpentSeconds) return null;
            const barH = Math.max(2, (move.timeSpentSeconds / maxTime) * 24);
            return (
              <Rect
                key={`t-${move.id}`}
                x={x - 1.5}
                y={height - barH}
                width={3}
                height={barH}
                fill="rgba(92,139,176,0.65)"
              />
            );
          })}
          <Polyline
            fill="none"
            stroke="#81b64c"
            strokeWidth={1.6}
            points={polyline}
          />
          {points.map(({ x, y, move }) => {
            const color =
              move.classification === "blunder"
                ? "#fa412d"
                : move.classification === "mistake"
                  ? "#ffa459"
                  : move.classification === "great"
                    ? "#5c8bb0"
                    : null;
            if (!color) return null;
            return (
              <Circle
                key={`m-${move.id}`}
                cx={x}
                cy={y}
                r={3.2}
                fill={color}
                stroke="#1f1e1b"
                strokeWidth={1}
              />
            );
          })}
          {activePoint && (
            <>
              <Line
                x1={activePoint.x}
                y1={0}
                x2={activePoint.x}
                y2={height}
                stroke="#81b64c"
                strokeWidth={1.8}
              />
              <Circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={4.2}
                fill="#81b64c"
                stroke="#ffffff"
                strokeWidth={1.4}
              />
            </>
          )}
        </Svg>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyBox: {
    height: 76,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#1f1e1b",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  emptyText: {
    fontSize: 12,
    color: "#9e9c99",
  },
  card: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#1f1e1b",
    padding: 10,
    gap: 6,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e5e5e5",
  },
  legend: {
    flexDirection: "row",
    gap: 10,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    color: "#9e9c99",
  },
  svgContainer: {
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#2b2926",
  },
});
