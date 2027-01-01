import React from "react";
import { Alert, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  Screen,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import type { BloodGroup, ForecastItem } from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  Colors,
  Radius,
  Spacing,
  Typography,
} from "@/constants/theme";

interface ModelInfo {
  model_type?: string;
  split_strategy?: string;
  mae?: number | null;
  rmse?: number | null;
  r2?: number | null;
  note?: string;
  [key: string]: unknown;
}

interface AutoMobilizeResponse {
  campaign?: { id: string; title: string };
  invitedCount: number;
  pushSentCount?: number;
}

function formatMetric(val: number | null | undefined, digits = 2): string {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
  return Number(val).toFixed(digits);
}

export default function ForecastAdminScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canCreateCampaign = hasPermission(user?.role, "campaign", "create");

  const forecastQuery = useQuery({
    queryKey: ["forecast-all"],
    queryFn: () =>
      hemoraFetch<ForecastItem[]>("/api/hemora/forecast/all", {
        method: "POST",
      }),
  });

  const modelInfoQuery = useQuery({
    queryKey: ["forecast-model-info"],
    queryFn: () => hemoraFetch<ModelInfo>("/api/hemora/forecast/model-info"),
  });

  const rerunMutation = useMutation({
    mutationFn: () =>
      hemoraFetch<ForecastItem[]>("/api/hemora/forecast/all", {
        method: "POST",
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(["forecast-all"], data);
      queryClient.invalidateQueries({ queryKey: ["forecast-model-info"] });
    },
  });

  const mobilizeMutation = useMutation({
    mutationFn: (payload: {
      bloodGroup: BloodGroup;
      deficit: number;
      targetUnits: number;
    }) =>
      hemoraFetch<AutoMobilizeResponse>("/api/hemora/campaigns/auto-mobilize", {
        method: "POST",
        body: payload,
      }),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counts"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["forecast-all"] });
      const label = BLOOD_GROUP_LABELS[variables.bloodGroup] || variables.bloodGroup;
      Alert.alert(
        "Donors Mobilized",
        `Urgent ${label} drive created. Invited ${data.invitedCount} eligible donor${data.invitedCount === 1 ? "" : "s"}.`
      );
    },
    onError: (err: any) =>
      Alert.alert(
        "Mobilization Failed",
        err?.message || "Could not launch auto-mobilization campaign."
      ),
  });

  const confirmMobilize = (item: ForecastItem) => {
    const label = BLOOD_GROUP_LABELS[item.bloodGroup] || item.bloodGroup;
    const targetUnits = Math.max(10, item.deficit + 5);
    Alert.alert(
      `Mobilize ${label} Donors`,
      `Create an urgent ${label} blood drive targeting ${targetUnits} units (deficit: ${item.deficit}) and invite all eligible matching donors?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mobilize Donors",
          style: "default",
          onPress: () =>
            mobilizeMutation.mutate({
              bloodGroup: item.bloodGroup,
              deficit: item.deficit,
              targetUnits,
            }),
        },
      ]
    );
  };

  const onRefresh = () => {
    forecastQuery.refetch();
    modelInfoQuery.refetch();
  };

  if (forecastQuery.isLoading && modelInfoQuery.isLoading) {
    return <LoadingView label="Running 7-day demand forecast..." />;
  }

  const forecasts = forecastQuery.data ?? [];
  const modelInfo = modelInfoQuery.data;
  const engineName = forecasts[0]?.engine || modelInfo?.model_type || "Unknown";
  const isMlEngine =
    engineName.endsWith("-FastAPI") && !engineName.toLowerCase().includes("fallback");

  const deficitGroups = forecasts.filter((f) => f.mobilizationRequired);
  const totalDeficit = forecasts.reduce((sum, f) => sum + f.deficit, 0);
  const totalPredicted = forecasts.reduce((sum, f) => sum + f.predictedDemand, 0);

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={forecastQuery.isRefetching || modelInfoQuery.isRefetching}
          onRefresh={onRefresh}
          tintColor={Colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.title}>7-Day Forecast</Text>
          <Text style={styles.subtitle}>AI demand vs current stock</Text>
        </View>
        <Badge
          label={isMlEngine ? engineName : "Heuristic Fallback"}
          tone={isMlEngine ? "success" : "warning"}
        />
      </View>

      {forecastQuery.error ? (
        <ErrorBanner
          message={forecastQuery.error.message}
          onRetry={() => forecastQuery.refetch()}
        />
      ) : null}

      {modelInfoQuery.error ? (
        <ErrorBanner
          message={modelInfoQuery.error.message}
          onRetry={() => modelInfoQuery.refetch()}
        />
      ) : null}

      <Card style={styles.modelCard}>
        <View style={styles.rowBetween}>
          <View style={styles.modelTitleRow}>
            <Ionicons
              name={isMlEngine ? "sparkles" : "analytics"}
              size={18}
              color={isMlEngine ? Colors.info : Colors.warning}
            />
            <Text style={Typography.subheading}>Model Performance</Text>
          </View>
          <Badge
            label={isMlEngine ? "LIVE AI" : "OFFLINE FALLBACK"}
            tone={isMlEngine ? "info" : "warning"}
          />
        </View>

        <Text style={styles.modelType}>
          Engine: {modelInfo?.model_type || engineName}
        </Text>
        {modelInfo?.split_strategy ? (
          <Text style={styles.splitStrategy}>
            Split: {modelInfo.split_strategy}
          </Text>
        ) : null}

        <View style={styles.metricsRow}>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>MAE</Text>
            <Text style={styles.metricValue}>{formatMetric(modelInfo?.mae)}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>RMSE</Text>
            <Text style={styles.metricValue}>{formatMetric(modelInfo?.rmse)}</Text>
          </View>
          <View style={styles.metricBox}>
            <Text style={styles.metricLabel}>R²</Text>
            <Text style={styles.metricValue}>{formatMetric(modelInfo?.r2, 3)}</Text>
          </View>
        </View>

        {modelInfo?.note ? (
          <Text style={styles.modelNote}>{modelInfo.note}</Text>
        ) : null}
      </Card>

      <View style={styles.statsRow}>
        <StatCard
          label="Predicted (7d)"
          value={totalPredicted}
          icon="trending-up"
          tone="info"
        />
        <StatCard
          label="Total Deficit"
          value={totalDeficit}
          icon="alert-circle"
          tone={totalDeficit > 0 ? "danger" : "success"}
        />
        <StatCard
          label="Groups Needed"
          value={deficitGroups.length}
          icon="water"
          tone={deficitGroups.length > 0 ? "warning" : "success"}
        />
      </View>

      <Button
        title="Re-run Forecast"
        onPress={() => rerunMutation.mutate()}
        loading={rerunMutation.isPending}
      />

      {rerunMutation.error ? (
        <ErrorBanner
          message={
            rerunMutation.error instanceof Error
              ? rerunMutation.error.message
              : "Failed to re-run forecast"
          }
        />
      ) : null}

      <SectionHeader title="All Blood Groups" />

      {forecasts.length === 0 ? (
        <EmptyState
          icon="analytics-outline"
          title="No forecast data"
          subtitle="Tap Re-run Forecast to generate 7-day demand predictions."
        />
      ) : (
        forecasts.map((item) => {
          const maxVal = Math.max(item.availableUnits, item.predictedDemand, 1);
          const availPct = Math.min(100, (item.availableUnits / maxVal) * 100);
          const demandPct = Math.min(100, (item.predictedDemand / maxVal) * 100);

          return (
            <Card key={item.bloodGroup} style={styles.groupCard}>
              <View style={styles.rowBetween}>
                <View style={styles.groupLeft}>
                  <View style={styles.bloodBadge}>
                    <Text style={styles.bloodBadgeText}>
                      {BLOOD_GROUP_LABELS[item.bloodGroup]}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.groupTitle}>
                      {item.mobilizationRequired
                        ? `Deficit: ${item.deficit} units`
                        : "Adequately Stocked"}
                    </Text>
                    <Text style={styles.groupMeta}>
                      Available {item.availableUnits} • Demand {item.predictedDemand}
                    </Text>
                  </View>
                </View>

                <Badge
                  label={item.mobilizationRequired ? "MOBILIZE" : "HEALTHY"}
                  tone={item.mobilizationRequired ? "danger" : "success"}
                />
              </View>

              <View style={styles.compareBars}>
                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Avail</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${availPct}%`,
                          backgroundColor: item.mobilizationRequired
                            ? Colors.warning
                            : Colors.success,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.compareVal}>{item.availableUnits}</Text>
                </View>

                <View style={styles.compareRow}>
                  <Text style={styles.compareLabel}>Need</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          width: `${demandPct}%`,
                          backgroundColor: Colors.primary,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.compareVal}>{item.predictedDemand}</Text>
                </View>
              </View>

              {item.mobilizationRequired && canCreateCampaign ? (
                <Button
                  title="Mobilize Donors"
                  variant="danger"
                  onPress={() => confirmMobilize(item)}
                  loading={
                    mobilizeMutation.isPending &&
                    mobilizeMutation.variables?.bloodGroup === item.bloodGroup
                  }
                  style={styles.mobilizeBtn}
                />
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
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  modelCard: { gap: Spacing.sm },
  modelTitleRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  modelType: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  splitStrategy: { fontSize: 12, color: Colors.textMuted, marginTop: -4 },
  metricsRow: { flexDirection: "row", gap: Spacing.sm },
  metricBox: {
    flex: 1,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    alignItems: "center",
  },
  metricLabel: { fontSize: 11, fontWeight: "600", color: Colors.textMuted },
  metricValue: { fontSize: 17, fontWeight: "800", color: Colors.text, marginTop: 2 },
  modelNote: { fontSize: 12, color: Colors.warning, lineHeight: 17 },
  statsRow: { flexDirection: "row", gap: Spacing.sm },
  groupCard: { gap: Spacing.sm },
  mobilizeBtn: { height: 38, marginTop: Spacing.xs },
  groupLeft: { flexDirection: "row", alignItems: "center", gap: Spacing.md, flex: 1 },
  bloodBadge: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  bloodBadgeText: { fontSize: 15, fontWeight: "800", color: Colors.primary },
  groupTitle: { fontSize: 14, fontWeight: "700", color: Colors.text },
  groupMeta: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  compareBars: { gap: 6 },
  compareRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  compareLabel: { width: 36, fontSize: 11, fontWeight: "600", color: Colors.textMuted },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    overflow: "hidden",
  },
  barFill: { height: "100%", borderRadius: Radius.full },
  compareVal: { width: 28, fontSize: 12, fontWeight: "700", color: Colors.text, textAlign: "right" },
});
