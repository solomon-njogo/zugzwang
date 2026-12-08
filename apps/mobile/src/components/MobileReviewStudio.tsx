import React, { useCallback, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type {
  BoardTheme,
  Color,
  DiagnosticTag,
  EngineAnalysis,
  GameDetail,
  MoveClassification,
  MoveNode,
} from "@zugzwang/contracts";
import {
  CLASSIFICATION_META,
  computeGameReviewSummary,
  computeMaterialFromFen,
  formatClock,
  formatEval,
  INITIAL_FEN,
  parseGamePgn,
  playMoveOnFen,
  PRESET_GAMES,
  SAMPLE_PGN,
} from "@zugzwang/domain";
import { useZugzwang } from "../context/ZugzwangProvider";
import { NativeChessBoard } from "./NativeChessBoard";
import { NativeEvalBar } from "./NativeEvalBar";
import { NativeEvalChart } from "./NativeEvalChart";

const KEY_MOVE_TYPES = new Set<MoveClassification>([
  "brilliant",
  "great",
  "inaccuracy",
  "mistake",
  "blunder",
]);

const DIAGNOSTIC_LABELS: Record<DiagnosticTag, string> = {
  "time-scramble": "Time Scramble (<20s)",
  "impulsive-move": "Impulsive Move (<2s)",
  "opening-gap": "Opening Prep Gap",
  "tactical-blunder": "Tactical Blind Spot",
  "endgame-leak": "Endgame Conversion Leak",
};

const THEMES: BoardTheme[] = ["green", "wood", "ice"];

export function MobileReviewStudio({
  storedGame,
  initialPgn,
}: {
  storedGame?: GameDetail;
  initialPgn?: string;
}) {
  const { client } = useZugzwang();
  const startingPgn = storedGame?.pgn ?? initialPgn ?? SAMPLE_PGN;

  const [pgnInput, setPgnInput] = useState(startingPgn);
  const [pgnDraft, setPgnDraft] = useState(startingPgn);
  const [showPgnModal, setShowPgnModal] = useState(false);

  const [currentPly, setCurrentPly] = useState(0);
  const [orientation, setOrientation] = useState<"white" | "black">(
    storedGame?.ownerColor === "b" ? "black" : "white"
  );
  const [theme, setTheme] = useState<BoardTheme>("green");
  const [exploreState, setExploreState] = useState<{
    fen: string;
    lastMove: [string, string];
    san: string;
  } | null>(null);

  const [liveAnalysis, setLiveAnalysis] = useState<EngineAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const game = useMemo(() => {
    const parsed = parseGamePgn(pgnInput);
    if (
      !storedGame ||
      pgnInput !== storedGame.pgn ||
      storedGame.evaluations.length === 0
    ) {
      return parsed;
    }

    const evalByPly = new Map(storedGame.evaluations.map((e) => [e.ply, e]));
    return {
      ...parsed,
      moves: parsed.moves.map((m) => {
        const stored = evalByPly.get(m.ply);
        if (!stored) return m;
        return {
          ...m,
          phase: stored.phase,
          clockSeconds: stored.clockSeconds ?? m.clockSeconds,
          timeSpentSeconds: stored.timeSpentSeconds ?? m.timeSpentSeconds,
          eval: stored.evalScore,
          evalDropCp: stored.centipawnDrop,
          bestMoveUci: stored.bestMoveUci ?? m.bestMoveUci,
          classification: stored.classification,
          diagnostic: stored.diagnostic ?? undefined,
        };
      }),
    };
  }, [pgnInput, storedGame]);

  const summary = useMemo(
    () => computeGameReviewSummary(game.moves),
    [game.moves]
  );

  const currentMove: MoveNode | undefined =
    currentPly > 0 ? game.moves[currentPly - 1] : undefined;

  const activeFen =
    exploreState?.fen ?? currentMove?.fen ?? game.initialFen ?? INITIAL_FEN;

  const activeLastMove: [string, string] | undefined = exploreState
    ? exploreState.lastMove
    : currentMove
      ? [currentMove.from, currentMove.to]
      : undefined;

  const activeEval =
    liveAnalysis && liveAnalysis.fen === activeFen
      ? liveAnalysis.eval
      : currentMove?.eval;

  const bestMoveArrow: [string, string] | undefined = useMemo(() => {
    if (
      liveAnalysis &&
      liveAnalysis.fen === activeFen &&
      liveAnalysis.bestMoveUci.length >= 4
    ) {
      return [
        liveAnalysis.bestMoveUci.slice(0, 2),
        liveAnalysis.bestMoveUci.slice(2, 4),
      ];
    }
    if (
      !exploreState &&
      currentMove &&
      (currentMove.classification === "mistake" ||
        currentMove.classification === "blunder") &&
      currentMove.bestMoveUci &&
      currentMove.bestMoveUci.length >= 4
    ) {
      return [
        currentMove.bestMoveUci.slice(0, 2),
        currentMove.bestMoveUci.slice(2, 4),
      ];
    }
    return undefined;
  }, [liveAnalysis, activeFen, exploreState, currentMove]);

  const classificationBadge = useMemo(() => {
    if (exploreState || !currentMove?.classification) return undefined;
    return {
      square: currentMove.to,
      classification: currentMove.classification,
    };
  }, [exploreState, currentMove]);

  const material = useMemo(
    () => computeMaterialFromFen(activeFen),
    [activeFen]
  );

  const goToPly = useCallback(
    (ply: number) => {
      setExploreState(null);
      setCurrentPly(Math.max(0, Math.min(game.moves.length, ply)));
    },
    [game.moves.length]
  );

  const goToNextKeyMove = useCallback(() => {
    setExploreState(null);
    if (game.moves.length === 0) return;

    const nextKey =
      game.moves.find(
        (m) =>
          m.ply > currentPly &&
          m.classification &&
          KEY_MOVE_TYPES.has(m.classification)
      ) ??
      game.moves.find(
        (m) => m.classification && KEY_MOVE_TYPES.has(m.classification)
      );

    if (nextKey) {
      setCurrentPly(nextKey.ply);
    } else {
      setCurrentPly(currentPly < game.moves.length ? currentPly + 1 : 0);
    }
  }, [currentPly, game.moves]);

  const handleBoardMove = useCallback(
    (from: string, to: string) => {
      const nextMainline = game.moves[currentPly];
      if (
        !exploreState &&
        nextMainline &&
        nextMainline.from === from &&
        nextMainline.to === to
      ) {
        setCurrentPly(currentPly + 1);
        return;
      }

      const played = playMoveOnFen(activeFen, from, to);
      if (!played) return;

      setExploreState({
        fen: played.fen,
        lastMove: [from, to],
        san: played.san,
      });
    },
    [game.moves, currentPly, exploreState, activeFen]
  );

  async function runEngineEval() {
    setAnalyzing(true);
    try {
      const res = await client.evaluatePosition({
        fen: activeFen,
        depth: 10,
      });
      setLiveAnalysis(res);
    } catch {
      // Backend unreachable; keep existing eval
    } finally {
      setAnalyzing(false);
    }
  }

  const whiteName = game.headers.White ?? "White";
  const blackName = game.headers.Black ?? "Black";
  const topColor: Color = orientation === "white" ? "b" : "w";
  const bottomColor: Color = orientation === "white" ? "w" : "b";

  const getLatestClock = (color: Color): number | undefined => {
    for (let i = Math.min(currentPly, game.moves.length) - 1; i >= 0; i -= 1) {
      if (
        game.moves[i].turn === color &&
        game.moves[i].clockSeconds !== undefined
      ) {
        return game.moves[i].clockSeconds;
      }
    }
    return undefined;
  };

  const renderPlayerStrip = (color: Color) => {
    const isWhite = color === "w";
    const adv = isWhite
      ? Math.max(0, material.whiteAdvantage)
      : Math.max(0, -material.whiteAdvantage);
    return (
      <View style={styles.playerStrip}>
        <View style={styles.playerLeft}>
          <View
            style={[
              styles.playerDot,
              isWhite ? styles.whiteDot : styles.blackDot,
            ]}
          />
          <Text style={styles.playerName} numberOfLines={1}>
            {isWhite ? whiteName : blackName}
          </Text>
          {adv > 0 && <Text style={styles.matAdv}>+{adv}</Text>}
        </View>
        <Text style={styles.clockBadge}>
          {formatClock(getLatestClock(color))}
        </Text>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      {/* Top Toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.toolbarLeft}>
          <Pressable
            style={styles.toolBtn}
            onPress={() =>
              setOrientation((o) => (o === "white" ? "black" : "white"))
            }
          >
            <Text style={styles.toolBtnText}>Flip</Text>
          </Pressable>
          <Pressable
            style={styles.toolBtn}
            onPress={() =>
              setTheme((prev) => THEMES[(THEMES.indexOf(prev) + 1) % THEMES.length])
            }
          >
            <Text style={styles.toolBtnText}>Theme: {theme}</Text>
          </Pressable>
        </View>

        <View style={styles.toolbarLeft}>
          <Pressable
            style={styles.evalBtn}
            onPress={() => void runEngineEval()}
            disabled={analyzing}
          >
            <Text style={styles.evalBtnText}>
              {analyzing ? "Thinking..." : "Stockfish Eval"}
            </Text>
          </Pressable>

          {!storedGame && (
            <Pressable
              style={styles.pgnBtn}
              onPress={() => {
                setPgnDraft(pgnInput);
                setShowPgnModal(true);
              }}
            >
              <Text style={styles.pgnBtnText}>PGN</Text>
            </Pressable>
          )}
        </View>
      </View>

      <NativeEvalBar evalScore={activeEval} />
      {renderPlayerStrip(topColor)}

      <NativeChessBoard
        fen={activeFen}
        orientation={orientation}
        theme={theme}
        lastMove={activeLastMove}
        bestMoveArrow={bestMoveArrow}
        classificationBadge={classificationBadge}
        onMove={handleBoardMove}
      />

      {renderPlayerStrip(bottomColor)}

      {/* Coach Commentary */}
      <View style={styles.commentCard}>
        {exploreState ? (
          <>
            <Text style={styles.commentTitle}>
              Variation: {exploreState.san}
            </Text>
            <Text style={styles.commentBody}>
              Tap Back to Game below to return to move {currentPly}.
            </Text>
          </>
        ) : currentPly === 0 ? (
          <>
            <Text style={styles.commentTitle}>Game Review Ready</Text>
            <Text style={styles.commentBody}>
              White accuracy {summary.whiteAccuracy.toFixed(1)}% · Black{" "}
              {summary.blackAccuracy.toFixed(1)}%. Tap Key Move or play on the
              board.
            </Text>
          </>
        ) : currentMove ? (
          <>
            <View style={styles.commentHeaderRow}>
              <Text style={styles.commentTitle}>
                {currentMove.moveNumber}
                {currentMove.turn === "w" ? "." : "..."} {currentMove.san}
              </Text>
              {currentMove.classification && (
                <View
                  style={[
                    styles.clsBadge,
                    {
                      backgroundColor:
                        CLASSIFICATION_META[currentMove.classification].color,
                    },
                  ]}
                >
                  <Text style={styles.clsBadgeText}>
                    {CLASSIFICATION_META[currentMove.classification].svgText}{" "}
                    {CLASSIFICATION_META[currentMove.classification].label}
                  </Text>
                </View>
              )}
              <Text style={styles.commentEval}>
                {formatEval(activeEval)}
              </Text>
            </View>
            <Text style={styles.commentBody}>
              {currentMove.diagnostic
                ? DIAGNOSTIC_LABELS[currentMove.diagnostic]
                : currentMove.classification === "book"
                  ? "Standard opening theory."
                  : "Solid move maintaining balance."}
            </Text>
          </>
        ) : null}

        {liveAnalysis && liveAnalysis.fen === activeFen && (
          <Text style={styles.engineLine}>
            Engine d{liveAnalysis.depth} ({liveAnalysis.engineBackend}):{" "}
            {liveAnalysis.pv.slice(0, 5).join(" ")}
          </Text>
        )}
      </View>

      {/* Transport Controls */}
      <View style={styles.controlsRow}>
        <Pressable
          style={styles.navBtn}
          onPress={() => goToPly(0)}
          disabled={currentPly === 0 && !exploreState}
        >
          <Text style={styles.navBtnText}>|&lt;</Text>
        </Pressable>
        <Pressable
          style={styles.navBtn}
          onPress={() => goToPly(currentPly - 1)}
          disabled={currentPly === 0 && !exploreState}
        >
          <Text style={styles.navBtnText}>&lt;</Text>
        </Pressable>

        {exploreState ? (
          <Pressable
            style={styles.primaryBtn}
            onPress={() => setExploreState(null)}
          >
            <Text style={styles.primaryBtnText}>Back to Game</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.primaryBtn} onPress={goToNextKeyMove}>
            <Text style={styles.primaryBtnText}>
              {currentPly === 0 ? "Start Review" : "Key Move"}
            </Text>
          </Pressable>
        )}

        <Pressable
          style={styles.navBtn}
          onPress={() => goToPly(currentPly + 1)}
          disabled={currentPly >= game.moves.length && !exploreState}
        >
          <Text style={styles.navBtnText}>&gt;</Text>
        </Pressable>
        <Pressable
          style={styles.navBtn}
          onPress={() => goToPly(game.moves.length)}
          disabled={currentPly >= game.moves.length && !exploreState}
        >
          <Text style={styles.navBtnText}>&gt;|</Text>
        </Pressable>
      </View>

      <NativeEvalChart
        moves={game.moves}
        currentPly={currentPly}
        onSelectPly={goToPly}
      />

      {/* Horizontal Move Scrubber */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.movesStrip}
      >
        {game.moves.map((m) => {
          const active = currentPly === m.ply && !exploreState;
          return (
            <Pressable
              key={m.id}
              onPress={() => goToPly(m.ply)}
              style={[styles.movePill, active && styles.movePillActive]}
            >
              <Text style={styles.movePillNum}>
                {m.turn === "w" ? `${m.moveNumber}.` : `${m.moveNumber}...`}
              </Text>
              <Text style={styles.movePillSan}>{m.san}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* PGN Import Modal */}
      <Modal visible={showPgnModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Load PGN or Preset Game</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.presetRow}
            >
              {PRESET_GAMES.map((preset) => (
                <Pressable
                  key={preset.id}
                  onPress={() => setPgnDraft(preset.pgn)}
                  style={styles.presetChip}
                >
                  <Text style={styles.presetTitle}>{preset.title}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              multiline
              value={pgnDraft}
              onChangeText={setPgnDraft}
              style={styles.pgnInput}
              placeholder="Paste PGN..."
              placeholderTextColor="#7c7974"
            />
            <View style={styles.modalFooter}>
              <Pressable
                style={styles.toolBtn}
                onPress={() => setShowPgnModal(false)}
              >
                <Text style={styles.toolBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.pgnBtn}
                onPress={() => {
                  setPgnInput(pgnDraft);
                  setCurrentPly(0);
                  setExploreState(null);
                  setLiveAnalysis(null);
                  setShowPgnModal(false);
                }}
              >
                <Text style={styles.pgnBtnText}>Load Review</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#16130f",
  },
  content: {
    padding: 14,
    gap: 10,
    paddingBottom: 32,
  },
  toolbar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  toolbarLeft: {
    flexDirection: "row",
    gap: 8,
  },
  toolBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  toolBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e5e5e5",
    textTransform: "capitalize",
  },
  evalBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#2d2b28",
    borderWidth: 1,
    borderColor: "rgba(129,182,76,0.45)",
  },
  evalBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#a8dc73",
  },
  pgnBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#81b64c",
  },
  pgnBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ffffff",
  },
  playerStrip: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  playerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  playerDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
  },
  whiteDot: {
    backgroundColor: "#ebecd0",
  },
  blackDot: {
    backgroundColor: "#24221f",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  playerName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#ffffff",
  },
  matAdv: {
    fontSize: 11,
    fontWeight: "800",
    color: "#e7c07a",
  },
  clockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#262421",
    color: "#e5e5e5",
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  commentCard: {
    borderRadius: 10,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    padding: 12,
    gap: 4,
  },
  commentHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  commentTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#ffffff",
  },
  clsBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  clsBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#ffffff",
  },
  commentEval: {
    fontSize: 12,
    fontWeight: "800",
    color: "#a8dc73",
  },
  commentBody: {
    fontSize: 12,
    color: "#c4c1bc",
    lineHeight: 17,
  },
  engineLine: {
    marginTop: 4,
    fontSize: 11,
    color: "#e7c07a",
  },
  controlsRow: {
    flexDirection: "row",
    gap: 8,
  },
  navBtn: {
    width: 44,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
  },
  navBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  primaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: 8,
    backgroundColor: "#81b64c",
    justifyContent: "center",
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  movesStrip: {
    gap: 6,
    paddingVertical: 4,
  },
  movePill: {
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  movePillActive: {
    backgroundColor: "rgba(129,182,76,0.22)",
    borderColor: "#81b64c",
  },
  movePillNum: {
    fontSize: 11,
    color: "#9e9c99",
  },
  movePillSan: {
    fontSize: 12,
    fontWeight: "800",
    color: "#ffffff",
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 16,
    backgroundColor: "rgba(0,0,0,0.75)",
  },
  modalCard: {
    borderRadius: 16,
    backgroundColor: "#262421",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 16,
    gap: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffffff",
  },
  presetRow: {
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#1a1815",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  presetTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#e7c07a",
  },
  pgnInput: {
    height: 180,
    borderRadius: 10,
    backgroundColor: "#16130f",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    padding: 12,
    color: "#ffffff",
    fontSize: 12,
    textAlignVertical: "top",
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
});
