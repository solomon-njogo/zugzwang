import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { GameFilterQuery } from "@zugzwang/contracts";

interface FilterModalProps {
  visible: boolean;
  filters: GameFilterQuery;
  availableOpenings: string[];
  onClose: () => void;
  onApply: (next: GameFilterQuery) => void;
}

const TIME_CLASSES: NonNullable<GameFilterQuery["timeClass"]>[] = [
  "bullet",
  "blitz",
  "rapid",
  "daily",
];

const OUTCOMES: NonNullable<GameFilterQuery["outcome"]>[] = [
  "win",
  "loss",
  "draw",
];

export function FilterModal({
  visible,
  filters,
  availableOpenings,
  onClose,
  onApply,
}: FilterModalProps) {
  const [draft, setDraft] = useState<GameFilterQuery>(filters);

  useEffect(() => {
    if (visible) {
      setDraft(filters);
    }
  }, [visible, filters]);

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Filter Stored Games</Text>
            <Pressable
              onPress={() => {
                setDraft({});
                onApply({});
                onClose();
              }}
            >
              <Text style={styles.clearLink}>Clear all</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody}>
            <Text style={styles.sectionLabel}>Time Control</Text>
            <View style={styles.chipRow}>
              <Pressable
                style={[
                  styles.chip,
                  !draft.timeClass && styles.chipActive,
                ]}
                onPress={() => setDraft((d) => ({ ...d, timeClass: undefined }))}
              >
                <Text style={styles.chipText}>All</Text>
              </Pressable>
              {TIME_CLASSES.map((tc) => (
                <Pressable
                  key={tc}
                  style={[
                    styles.chip,
                    draft.timeClass === tc && styles.chipActive,
                  ]}
                  onPress={() => setDraft((d) => ({ ...d, timeClass: tc }))}
                >
                  <Text style={styles.chipText}>{tc.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Color</Text>
            <View style={styles.chipRow}>
              {[
                { val: undefined, label: "Both" },
                { val: "w" as const, label: "White" },
                { val: "b" as const, label: "Black" },
              ].map((item) => (
                <Pressable
                  key={item.label}
                  style={[
                    styles.chip,
                    draft.color === item.val && styles.chipActive,
                  ]}
                  onPress={() => setDraft((d) => ({ ...d, color: item.val }))}
                >
                  <Text style={styles.chipText}>{item.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Result</Text>
            <View style={styles.chipRow}>
              <Pressable
                style={[styles.chip, !draft.outcome && styles.chipActive]}
                onPress={() => setDraft((d) => ({ ...d, outcome: undefined }))}
              >
                <Text style={styles.chipText}>All</Text>
              </Pressable>
              {OUTCOMES.map((o) => (
                <Pressable
                  key={o}
                  style={[
                    styles.chip,
                    draft.outcome === o && styles.chipActive,
                  ]}
                  onPress={() => setDraft((d) => ({ ...d, outcome: o }))}
                >
                  <Text style={styles.chipText}>{o.toUpperCase()}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Rating Range</Text>
            <View style={styles.ratingRow}>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                placeholder="Min rating"
                placeholderTextColor="#7c7974"
                value={draft.minRating !== undefined ? String(draft.minRating) : ""}
                onChangeText={(txt) =>
                  setDraft((d) => ({
                    ...d,
                    minRating: txt.trim() ? Number(txt) : undefined,
                  }))
                }
              />
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                placeholder="Max rating"
                placeholderTextColor="#7c7974"
                value={draft.maxRating !== undefined ? String(draft.maxRating) : ""}
                onChangeText={(txt) =>
                  setDraft((d) => ({
                    ...d,
                    maxRating: txt.trim() ? Number(txt) : undefined,
                  }))
                }
              />
            </View>

            {availableOpenings.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Opening</Text>
                <View style={styles.chipRow}>
                  <Pressable
                    style={[styles.chip, !draft.opening && styles.chipActive]}
                    onPress={() =>
                      setDraft((d) => ({ ...d, opening: undefined }))
                    }
                  >
                    <Text style={styles.chipText}>All Openings</Text>
                  </Pressable>
                  {availableOpenings.map((op) => (
                    <Pressable
                      key={op}
                      style={[
                        styles.chip,
                        draft.opening === op && styles.chipActive,
                      ]}
                      onPress={() => setDraft((d) => ({ ...d, opening: op }))}
                    >
                      <Text style={styles.chipText}>{op}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={styles.applyBtn}
              onPress={() => {
                onApply(draft);
                onClose();
              }}
            >
              <Text style={styles.applyText}>Apply Filters</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.7)",
  },
  sheet: {
    maxHeight: "82%",
    backgroundColor: "#262421",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#ffffff",
  },
  clearLink: {
    fontSize: 13,
    fontWeight: "700",
    color: "#e7c07a",
  },
  sheetBody: {
    padding: 16,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#e7c07a",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 6,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#1a1815",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  chipActive: {
    backgroundColor: "rgba(129,182,76,0.22)",
    borderColor: "#81b64c",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
  ratingRow: {
    flexDirection: "row",
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: "#1a1815",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: "#ffffff",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#383633",
    alignItems: "center",
  },
  cancelText: {
    color: "#dad8d6",
    fontWeight: "700",
    fontSize: 13,
  },
  applyBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: "#81b64c",
    alignItems: "center",
  },
  applyText: {
    color: "#ffffff",
    fontWeight: "800",
    fontSize: 13,
  },
});
