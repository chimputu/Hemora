import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import {
  ALL_BLOOD_GROUPS,
  ALL_COMPONENTS,
  type BloodComponent,
  type BloodGroup,
  type BloodInventoryItem,
} from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  COMPONENT_LABELS,
  Colors,
  Radius,
  Spacing,
  Typography,
} from "@/constants/theme";

type FilterBloodGroup = "ALL" | BloodGroup;
type FilterComponent = "ALL" | BloodComponent;

export default function InventoryAdminScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canUpdate = hasPermission(user?.role, "inventory", "update");

  const [selectedGroup, setSelectedGroup] = useState<FilterBloodGroup>("ALL");
  const [selectedComponent, setSelectedComponent] = useState<FilterComponent>("ALL");

  // Inline "Add / Set Stock" form state
  const [showForm, setShowForm] = useState(false);
  const [formGroup, setFormGroup] = useState<BloodGroup>("O_POS");
  const [formComponent, setFormComponent] = useState<BloodComponent>("WHOLE_BLOOD");
  const [formUnits, setFormUnits] = useState("");
  const [formThreshold, setFormThreshold] = useState("10");

  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: () => hemoraFetch<BloodInventoryItem[]>("/api/hemora/inventory"),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["inventory"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-counts"] });
    queryClient.invalidateQueries({ queryKey: ["stats"] });
    queryClient.invalidateQueries({ queryKey: ["forecast-all"] });
  };

  const adjustMutation = useMutation({
    mutationFn: ({
      bloodGroup,
      component,
      delta,
    }: {
      bloodGroup: BloodGroup;
      component: BloodComponent;
      delta: number;
    }) =>
      hemoraFetch<BloodInventoryItem>(`/api/hemora/inventory/${bloodGroup}`, {
        method: "PATCH",
        body: { component, delta },
      }),
    onSuccess: () => invalidateAll(),
    onError: (err: any) =>
      Alert.alert("Update Failed", err?.message || "Could not adjust stock."),
  });

  const upsertMutation = useMutation({
    mutationFn: (payload: {
      bloodGroup: BloodGroup;
      component: BloodComponent;
      units: number;
      minThreshold: number;
    }) =>
      hemoraFetch<BloodInventoryItem>("/api/hemora/inventory", {
        method: "POST",
        body: payload,
      }),
    onSuccess: () => {
      invalidateAll();
      setFormUnits("");
      setFormThreshold("10");
      setShowForm(false);
      Alert.alert("Saved", "Inventory record updated successfully.");
    },
    onError: (err: any) =>
      Alert.alert("Save Failed", err?.message || "Could not save inventory record."),
  });

  const items = inventoryQuery.data ?? [];

  const summary = useMemo(() => {
    const totalUnits = items.reduce((sum, i) => sum + i.units, 0);
    const lowStockCount = items.filter((i) => i.units < i.minThreshold).length;
    const criticalCount = items.filter((i) => i.units === 0).length;
    return { totalUnits, lowStockCount, criticalCount };
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedGroup !== "ALL" && item.bloodGroup !== selectedGroup) return false;
      if (selectedComponent !== "ALL" && item.component !== selectedComponent) return false;
      return true;
    });
  }, [items, selectedGroup, selectedComponent]);

  const handleSaveStock = () => {
    const parsedUnits = Number(formUnits);
    const parsedThreshold = formThreshold.trim() === "" ? 10 : Number(formThreshold);

    if (!Number.isFinite(parsedUnits) || parsedUnits < 0 || formUnits.trim() === "") {
      Alert.alert("Invalid Units", "Please enter a non-negative number of units.");
      return;
    }
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 0) {
      Alert.alert("Invalid Threshold", "Minimum threshold must be a non-negative number.");
      return;
    }

    upsertMutation.mutate({
      bloodGroup: formGroup,
      component: formComponent,
      units: Math.floor(parsedUnits),
      minThreshold: Math.floor(parsedThreshold),
    });
  };

  if (inventoryQuery.isLoading) {
    return <LoadingView label="Loading blood inventory..." />;
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={inventoryQuery.isRefetching}
          onRefresh={() => inventoryQuery.refetch()}
          tintColor={Colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.title}>Inventory</Text>
          <Text style={styles.subtitle}>
            {canUpdate ? "Tap quick buttons to adjust stock" : "Read-only stock overview"}
          </Text>
        </View>
        {canUpdate ? (
          <Button
            title={showForm ? "Close" : "+ Set Stock"}
            variant={showForm ? "ghost" : "primary"}
            onPress={() => setShowForm((v) => !v)}
            style={styles.headerBtn}
          />
        ) : null}
      </View>

      {inventoryQuery.error ? (
        <ErrorBanner
          message={inventoryQuery.error.message}
          onRetry={() => inventoryQuery.refetch()}
        />
      ) : null}

      <View style={styles.statsRow}>
        <StatCard label="Total Units" value={summary.totalUnits} icon="water" tone="primary" />
        <StatCard
          label="Low Stock"
          value={summary.lowStockCount}
          icon="alert-circle"
          tone={summary.lowStockCount > 0 ? "warning" : "success"}
        />
        <StatCard
          label="Out of Stock"
          value={summary.criticalCount}
          icon="close-circle"
          tone={summary.criticalCount > 0 ? "danger" : "success"}
        />
      </View>

      {canUpdate && showForm ? (
        <Card style={styles.formCard}>
          <Text style={Typography.subheading}>Add / Set Stock Record</Text>

          <Text style={styles.chipLabel}>Blood Group</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {ALL_BLOOD_GROUPS.map((bg) => (
              <Pressable
                key={bg}
                onPress={() => setFormGroup(bg)}
                style={[styles.chip, formGroup === bg && styles.chipActive]}
              >
                <Text style={[styles.chipText, formGroup === bg && styles.chipTextActive]}>
                  {BLOOD_GROUP_LABELS[bg]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.chipLabel}>Component</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {ALL_COMPONENTS.map((comp) => (
              <Pressable
                key={comp}
                onPress={() => setFormComponent(comp)}
                style={[styles.chip, formComponent === comp && styles.chipActive]}
              >
                <Text style={[styles.chipText, formComponent === comp && styles.chipTextActive]}>
                  {COMPONENT_LABELS[comp]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.formInputsRow}>
            <View style={styles.flex}>
              <Input
                label="Units"
                keyboardType="number-pad"
                placeholder="e.g. 25"
                value={formUnits}
                onChangeText={setFormUnits}
              />
            </View>
            <View style={styles.flex}>
              <Input
                label="Min Threshold"
                keyboardType="number-pad"
                placeholder="10"
                value={formThreshold}
                onChangeText={setFormThreshold}
              />
            </View>
          </View>

          <Button
            title="Save Stock Record"
            onPress={handleSaveStock}
            loading={upsertMutation.isPending}
          />
        </Card>
      ) : null}

      <View style={styles.filterSection}>
        <Text style={styles.chipLabel}>Filter by Blood Group</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setSelectedGroup("ALL")}
            style={[styles.chip, selectedGroup === "ALL" && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedGroup === "ALL" && styles.chipTextActive]}>
              All
            </Text>
          </Pressable>
          {ALL_BLOOD_GROUPS.map((bg) => (
            <Pressable
              key={bg}
              onPress={() => setSelectedGroup(bg)}
              style={[styles.chip, selectedGroup === bg && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedGroup === bg && styles.chipTextActive]}>
                {BLOOD_GROUP_LABELS[bg]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.chipLabel}>Filter by Component</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Pressable
            onPress={() => setSelectedComponent("ALL")}
            style={[styles.chip, selectedComponent === "ALL" && styles.chipActive]}
          >
            <Text style={[styles.chipText, selectedComponent === "ALL" && styles.chipTextActive]}>
              All
            </Text>
          </Pressable>
          {ALL_COMPONENTS.map((comp) => (
            <Pressable
              key={comp}
              onPress={() => setSelectedComponent(comp)}
              style={[styles.chip, selectedComponent === comp && styles.chipActive]}
            >
              <Text style={[styles.chipText, selectedComponent === comp && styles.chipTextActive]}>
                {COMPONENT_LABELS[comp]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <SectionHeader
        title={`Stock Lines (${filteredItems.length})`}
        actionLabel={
          selectedGroup !== "ALL" || selectedComponent !== "ALL" ? "Clear Filters" : undefined
        }
        onAction={() => {
          setSelectedGroup("ALL");
          setSelectedComponent("ALL");
        }}
      />

      {filteredItems.length === 0 ? (
        <EmptyState
          icon="water-outline"
          title="No stock lines found"
          subtitle={
            canUpdate
              ? "Try adjusting filters or add a new stock record above."
              : "No inventory records match the selected filters."
          }
        />
      ) : (
        filteredItems.map((item) => {
          const isOut = item.units === 0;
          const isLow = !isOut && item.units < item.minThreshold;
          const threshold = Math.max(item.minThreshold, 1);
          const ratio = Math.min(1, item.units / (threshold * 2));
          const barColor = isOut
            ? Colors.danger
            : isLow
              ? Colors.warning
              : Colors.success;
          const isMutatingThis =
            adjustMutation.isPending &&
            adjustMutation.variables?.bloodGroup === item.bloodGroup &&
            adjustMutation.variables?.component === item.component;

          return (
            <Card key={item.id} style={styles.stockCard}>
              <View style={styles.stockTopRow}>
                <View style={styles.bloodBadge}>
                  <Text style={styles.bloodBadgeText}>
                    {BLOOD_GROUP_LABELS[item.bloodGroup]}
                  </Text>
                </View>
                <View style={styles.stockInfo}>
                  <Text style={styles.componentTitle}>
                    {COMPONENT_LABELS[item.component] || item.component}
                  </Text>
                  <Text style={styles.stockMeta}>
                    Min threshold: {item.minThreshold} units
                  </Text>
                </View>
                <View style={styles.stockRight}>
                  <Text style={styles.unitsValue}>{item.units}</Text>
                  <Badge
                    label={isOut ? "OUT" : isLow ? "LOW" : "OK"}
                    tone={isOut ? "danger" : isLow ? "warning" : "success"}
                  />
                </View>
              </View>

              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.max(ratio * 100, item.units > 0 ? 6 : 0)}%`, backgroundColor: barColor },
                  ]}
                />
                <View style={styles.thresholdMarker} />
              </View>
              <View style={styles.barLegend}>
                <Text style={styles.barLegendText}>0</Text>
                <Text style={styles.barLegendText}>Target {item.minThreshold}</Text>
                <Text style={styles.barLegendText}>{item.minThreshold * 2}+</Text>
              </View>

              {canUpdate ? (
                <View style={styles.adjustRow}>
                  <Pressable
                    disabled={isMutatingThis || item.units === 0}
                    onPress={() =>
                      adjustMutation.mutate({
                        bloodGroup: item.bloodGroup,
                        component: item.component,
                        delta: -1,
                      })
                    }
                    style={({ pressed }) => [
                      styles.adjustBtn,
                      styles.adjustBtnMinus,
                      (isMutatingThis || item.units === 0) && styles.adjustBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="remove" size={16} color={Colors.danger} />
                    <Text style={[styles.adjustBtnText, { color: Colors.danger }]}>1</Text>
                  </Pressable>

                  <Pressable
                    disabled={isMutatingThis}
                    onPress={() =>
                      adjustMutation.mutate({
                        bloodGroup: item.bloodGroup,
                        component: item.component,
                        delta: 1,
                      })
                    }
                    style={({ pressed }) => [
                      styles.adjustBtn,
                      styles.adjustBtnPlus,
                      isMutatingThis && styles.adjustBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="add" size={16} color={Colors.success} />
                    <Text style={[styles.adjustBtnText, { color: Colors.success }]}>1</Text>
                  </Pressable>

                  <Pressable
                    disabled={isMutatingThis}
                    onPress={() =>
                      adjustMutation.mutate({
                        bloodGroup: item.bloodGroup,
                        component: item.component,
                        delta: 5,
                      })
                    }
                    style={({ pressed }) => [
                      styles.adjustBtn,
                      styles.adjustBtnPlus5,
                      isMutatingThis && styles.adjustBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons name="add" size={16} color={Colors.primary} />
                    <Text style={[styles.adjustBtnText, { color: Colors.primary }]}>5</Text>
                  </Pressable>
                </View>
              ) : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  headerText: { flex: 1 },
  subtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  headerBtn: { height: 38, paddingHorizontal: Spacing.md },
  statsRow: { flexDirection: "row", gap: Spacing.sm },
  formCard: { gap: Spacing.sm },
  formInputsRow: { flexDirection: "row", gap: Spacing.md },
  flex: { flex: 1 },
  filterSection: { gap: Spacing.xs },
  chipLabel: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary, marginTop: 2 },
  chipRow: { gap: Spacing.xs, paddingVertical: 4 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  stockCard: { gap: Spacing.sm },
  stockTopRow: { flexDirection: "row", alignItems: "center", gap: Spacing.md },
  bloodBadge: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  bloodBadgeText: { fontSize: 16, fontWeight: "800", color: Colors.primary },
  stockInfo: { flex: 1, gap: 2 },
  componentTitle: { fontSize: 15, fontWeight: "700", color: Colors.text },
  stockMeta: { fontSize: 12, color: Colors.textMuted },
  stockRight: { alignItems: "flex-end", gap: 4 },
  unitsValue: { fontSize: 20, fontWeight: "800", color: Colors.text },
  barTrack: {
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    overflow: "hidden",
    position: "relative",
  },
  barFill: { height: "100%", borderRadius: Radius.full },
  thresholdMarker: {
    position: "absolute",
    left: "50%",
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: Colors.text,
    opacity: 0.35,
  },
  barLegend: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -4,
  },
  barLegendText: { fontSize: 10, color: Colors.textMuted },
  adjustRow: { flexDirection: "row", gap: Spacing.sm, marginTop: 2 },
  adjustBtn: {
    flex: 1,
    height: 36,
    borderRadius: Radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderWidth: 1,
  },
  adjustBtnMinus: { backgroundColor: Colors.dangerBg, borderColor: Colors.danger + "40" },
  adjustBtnPlus: { backgroundColor: Colors.successBg, borderColor: Colors.success + "40" },
  adjustBtnPlus5: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary + "40" },
  adjustBtnDisabled: { opacity: 0.45 },
  adjustBtnText: { fontSize: 13, fontWeight: "700" },
  pressed: { opacity: 0.75 },
});
