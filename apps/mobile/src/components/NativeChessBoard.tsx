import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Line, Polygon } from "react-native-svg";
import type { BoardTheme, MoveClassification } from "@zugzwang/contracts";
import { CLASSIFICATION_META, getLegalDestsFromFen } from "@zugzwang/domain";
import { ChessPieceSvg, type FenPieceChar } from "./ChessPieceSvg";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

const THEME_PALETTES: Record<
  BoardTheme,
  { light: string; dark: string; highlight: string }
> = {
  green: {
    light: "#ebecd0",
    dark: "#739552",
    highlight: "rgba(245, 246, 130, 0.72)",
  },
  wood: {
    light: "#ede0c8",
    dark: "#b58863",
    highlight: "rgba(245, 235, 110, 0.62)",
  },
  ice: {
    light: "#dee3e6",
    dark: "#8ca2ad",
    highlight: "rgba(155, 220, 255, 0.58)",
  },
};

function parseBoardPieces(fen: string): Map<string, FenPieceChar> {
  const map = new Map<string, FenPieceChar>();
  const boardPart = fen.split(" ")[0] ?? "";
  const rankRows = boardPart.split("/");

  for (let rIdx = 0; rIdx < 8 && rIdx < rankRows.length; rIdx += 1) {
    const row = rankRows[rIdx];
    let fileIdx = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") {
        fileIdx += Number(ch);
      } else if (fileIdx < 8) {
        const sq = `${FILES[fileIdx]}${RANKS[rIdx]}`;
        map.set(sq, ch as FenPieceChar);
        fileIdx += 1;
      }
    }
  }
  return map;
}

function squareCenterSvg(
  sq: string,
  orientation: "white" | "black"
): { x: number; y: number } {
  const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const rankIdx = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
  const col = orientation === "white" ? fileIdx : 7 - fileIdx;
  const row = orientation === "white" ? rankIdx : 7 - rankIdx;
  return {
    x: col * 100 + 50,
    y: row * 100 + 50,
  };
}

export interface NativeChessBoardProps {
  fen: string;
  orientation?: "white" | "black";
  theme?: BoardTheme;
  lastMove?: [string, string];
  bestMoveArrow?: [string, string];
  classificationBadge?: { square: string; classification: MoveClassification };
  interactive?: boolean;
  onMove?: (from: string, to: string) => void;
  size?: number;
}

export function NativeChessBoard({
  fen,
  orientation = "white",
  theme = "green",
  lastMove,
  bestMoveArrow,
  classificationBadge,
  interactive = true,
  onMove,
  size,
}: NativeChessBoardProps) {
  const { width } = useWindowDimensions();
  const boardSize = size ?? Math.min(Math.max(240, width - 28), 440);
  const sqSize = boardSize / 8;

  const [selectedSq, setSelectedSq] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSq(null);
  }, [fen]);

  const pieces = useMemo(() => parseBoardPieces(fen), [fen]);
  const legalState = useMemo(() => getLegalDestsFromFen(fen), [fen]);
  const legalDestsForSelected = useMemo(
    () =>
      selectedSq ? new Set(legalState.dests.get(selectedSq) ?? []) : new Set<string>(),
    [selectedSq, legalState]
  );

  const palette = THEME_PALETTES[theme];
  const displayRows = orientation === "white" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const displayCols = orientation === "white" ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  function handleSquarePress(sq: string) {
    if (!interactive) return;

    if (selectedSq && legalDestsForSelected.has(sq)) {
      onMove?.(selectedSq, sq);
      setSelectedSq(null);
      return;
    }

    if (selectedSq === sq) {
      setSelectedSq(null);
      return;
    }

    const piece = pieces.get(sq);
    if (!piece) {
      setSelectedSq(null);
      return;
    }

    const pieceIsWhite = piece === piece.toUpperCase();
    const turnIsWhite = legalState.turnColor === "white";
    if (pieceIsWhite === turnIsWhite && (legalState.dests.get(sq)?.length ?? 0) > 0) {
      setSelectedSq(sq);
    } else {
      setSelectedSq(null);
    }
  }

  const arrowGeometry = useMemo(() => {
    if (!bestMoveArrow) return null;
    const from = squareCenterSvg(bestMoveArrow[0], orientation);
    const to = squareCenterSvg(bestMoveArrow[1], orientation);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len < 10) return null;
    const ux = dx / len;
    const uy = dy / len;
    const endX = to.x - ux * 16;
    const endY = to.y - uy * 16;
    const perpX = -uy * 13;
    const perpY = ux * 13;
    const tip = `${to.x},${to.y}`;
    const left = `${endX + perpX - ux * 6},${endY + perpY - uy * 6}`;
    const right = `${endX - perpX - ux * 6},${endY - perpY - uy * 6}`;
    return {
      x1: from.x,
      y1: from.y,
      x2: endX,
      y2: endY,
      points: `${tip} ${left} ${right}`,
    };
  }, [bestMoveArrow, orientation]);

  const badgeMeta = classificationBadge
    ? CLASSIFICATION_META[classificationBadge.classification]
    : null;

  return (
    <View style={[styles.boardFrame, { width: boardSize, height: boardSize }]}>
      {displayRows.map((rankIdx, visualRow) => (
        <View key={RANKS[rankIdx]} style={styles.row}>
          {displayCols.map((fileIdx, visualCol) => {
            const sq = `${FILES[fileIdx]}${RANKS[rankIdx]}`;
            const isLight = (fileIdx + rankIdx) % 2 === 0;
            const piece = pieces.get(sq);
            const isSelected = selectedSq === sq;
            const isLast =
              lastMove && (lastMove[0] === sq || lastMove[1] === sq);
            const isLegalDest = legalDestsForSelected.has(sq);
            const isCheckKing =
              legalState.inCheck &&
              piece &&
              ((legalState.turnColor === "white" && piece === "K") ||
                (legalState.turnColor === "black" && piece === "k"));

            const showRank = visualCol === 0;
            const showFile = visualRow === 7;
            const coordColor = isLight ? palette.dark : palette.light;
            const hasBadgeHere =
              badgeMeta && classificationBadge?.square === sq;

            return (
              <Pressable
                key={sq}
                onPress={() => handleSquarePress(sq)}
                style={[
                  styles.square,
                  {
                    width: sqSize,
                    height: sqSize,
                    backgroundColor: isLight ? palette.light : palette.dark,
                  },
                ]}
              >
                {(isLast || isSelected) && (
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: palette.highlight },
                    ]}
                  />
                )}

                {isCheckKing && (
                  <View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: "rgba(250, 65, 45, 0.55)" },
                    ]}
                  />
                )}

                {showRank && (
                  <Text
                    style={[
                      styles.rankLabel,
                      { color: coordColor, fontSize: Math.max(9, sqSize * 0.2) },
                    ]}
                  >
                    {RANKS[rankIdx]}
                  </Text>
                )}

                {showFile && (
                  <Text
                    style={[
                      styles.fileLabel,
                      { color: coordColor, fontSize: Math.max(9, sqSize * 0.2) },
                    ]}
                  >
                    {FILES[fileIdx]}
                  </Text>
                )}

                {piece && (
                  <View pointerEvents="none" style={styles.pieceWrap}>
                    <ChessPieceSvg piece={piece} size={sqSize * 0.84} />
                  </View>
                )}

                {isLegalDest && !piece && (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.destDot,
                      {
                        width: sqSize * 0.3,
                        height: sqSize * 0.3,
                        borderRadius: sqSize * 0.15,
                      },
                    ]}
                  />
                )}

                {isLegalDest && piece && (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.destRing,
                      {
                        width: sqSize * 0.88,
                        height: sqSize * 0.88,
                        borderRadius: sqSize * 0.44,
                        borderWidth: Math.max(2, sqSize * 0.08),
                      },
                    ]}
                  />
                )}

                {hasBadgeHere && badgeMeta && (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.badge,
                      {
                        backgroundColor: badgeMeta.color,
                        width: Math.max(16, sqSize * 0.42),
                        height: Math.max(16, sqSize * 0.42),
                        borderRadius: Math.max(8, sqSize * 0.21),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { fontSize: Math.max(8, sqSize * 0.2) },
                      ]}
                    >
                      {badgeMeta.svgText}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}

      {arrowGeometry && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={boardSize} height={boardSize} viewBox="0 0 800 800">
            <Line
              x1={arrowGeometry.x1}
              y1={arrowGeometry.y1}
              x2={arrowGeometry.x2}
              y2={arrowGeometry.y2}
              stroke="#81b64c"
              strokeWidth={18}
              strokeLinecap="round"
              opacity={0.88}
            />
            <Polygon
              points={arrowGeometry.points}
              fill="#81b64c"
              opacity={0.92}
            />
          </Svg>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  boardFrame: {
    borderRadius: 6,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
  },
  square: {
    position: "relative",
    justifyContent: "center",
    alignItems: "center",
  },
  pieceWrap: {
    justifyContent: "center",
    alignItems: "center",
  },
  rankLabel: {
    position: "absolute",
    top: 2,
    left: 3,
    fontWeight: "700",
  },
  fileLabel: {
    position: "absolute",
    bottom: 1,
    right: 3,
    fontWeight: "700",
  },
  destDot: {
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  destRing: {
    position: "absolute",
    borderColor: "rgba(0,0,0,0.22)",
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    borderWidth: 1.5,
    borderColor: "#ffffff",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10,
  },
  badgeText: {
    color: "#ffffff",
    fontWeight: "900",
  },
});
