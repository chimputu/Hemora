import React from "react";
import { Alert, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  BloodGroupPill,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  ProgressBar,
  QuickActionCard,
  Screen,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import type {
  BloodInventoryItem,
  DashboardCounts,
  ForecastItem,
  Requisition,
} from "@/types/api";
import {
  COMPONENT_LABELS,
  Colors,
  getStatusTone,
  getUrgencyTone,
  Radius,
  Shadows,
  Spacing,
} from "@/constants/theme";

export function ManagerDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const canListUsers = hasPermission(user?.role, "user", "list");

  const countsQuery = useQuery({
    queryKey: ["dashboard-counts"],
    queryFn: () => hemoraFetch<DashboardCounts>("/api/hemora/dashboard-counts"),
  });

  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: () => hemoraFetch<BloodInventoryItem[]>("/api/hemora/inventory"),
  });

  const requisitionsQuery = useQuery({
    queryKey: ["requisitions"],
    queryFn: () => hemoraFetch<Requisition[]>("/api/hemora/requisitions"),
  });

  const forecastQuery = useQuery({
    queryKey: ["forecast-all"],
    queryFn: () =>
      hemoraFetch<ForecastItem[]>("/api/hemora/forecast/all", {
        method: "POST",
      }),
  });

  const distributeMutation = useMutation({
    mutationFn: (id: string) =>
      hemoraFetch(`/api/hemora/requisitions/${id}/distribute`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requisitions"] });
      queryClient.invalidateQueries({ queryKey: ["inventory"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counts"] });
      queryClient.invalidateQueries({ queryKey: ["forecast-all"] });
    },
    onError: (err: any) =>
      Alert.alert("Dispatch Failed", err?.message || "Could not dispatch blood"),
  });

  const onRefresh = () => {
    countsQuery.refetch();
    inventoryQuery.refetch();
    requisitionsQuery.refetch();
    forecastQuery.refetch();
  };

  if (countsQuery.isLoading && inventoryQuery.isLoading) {
    return <LoadingView label="Loading operations dashboard..." />;
  }

  const counts = countsQuery.data;
  const lowStock = (inventoryQuery.data ?? []).filter((i) => i.units < i.minThreshold);
  const openReqs = (requisitionsQuery.data ?? []).filter(
    (r) => r.status === "PENDING" || r.status === "APPROVED"
  );
  const deficits = (forecastQuery.data ?? []).filter((f) => f.mobilizationRequired);
  const hasAlerts = deficits.length > 0 || lowStock.length > 0;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={
            countsQuery.isRefetching ||
            inventoryQuery.isRefetching ||
            requisitionsQuery.isRefetching ||
            forecastQuery.isRefetching
          }
          onRefresh={onRefresh}
          tintColor={Colors.primary}
        />
      }
    >
      {/* Executive Summary Header */}
      <View style={[styles.execHeader, Shadows.hero]}>
        <View style={styles.execCircle} />
        <View style={styles.execTopRow}>
          <Badge
            label={hasAlerts ? `${deficits.length} AI Alerts` : "All Systems Normal"}
            tone={hasAlerts ? "danger" : "success"}
            dot
          />
          {user?.role ? <Badge label={user.role} tone="info" /> : null}
        </View>
        <Text style={styles.execTitle}>Operations Command</Text>
        <Text style={styles.execSubtitle}>
          {user?.name || "Operations Manager"} • {openReqs.length} open requisitions •{" "}
          {lowStock.length} low-stock lines
        </Text>
      </View>

      {countsQuery.error ? (
        <ErrorBanner
          message={countsQuery.error.message}
          onRetry={() => countsQuery.refetch()}
        />
      ) : null}

      {/* 2x2 KPI Grid */}
      <View style={styles.statsRow}>
        <StatCard
          label="Blood Units"
          value={counts?.totalInventory ?? 0}
          icon="water"
          tone="primary"
          subtitle="Total in storage"
        />
        <StatCard
          label="Active Drives"
          value={counts?.activeCampaigns ?? 0}
          icon="megaphone"
          tone="info"
          subtitle="Live campaigns"
        />
      </View>
      <View style={styles.statsRow}>
        <StatCard
          label="Urgent Reqs"
          value={counts?.urgentRequisitions ?? 0}
          icon="alert-circle"
          tone="danger"
          subtitle="Needs attention"
        />
        <StatCard
          label="Donors"
          value={counts?.totalDonors ?? 0}
          icon="people"
          tone="success"
          subtitle="Registered pool"
        />
      </View>

      {/* Quick Actions Grid */}
      <SectionHeader
        title="Quick Actions"
        subtitle="Jump directly to operations tools"
      />
      <View style={styles.actionsGrid}>
        <QuickActionCard
          title="Inventory"
          subtitle="Stock & thresholds"
          icon="cube-outline"
          tone="primary"
          badge={lowStock.length > 0 ? lowStock.length : undefined}
          onPress={() => router.push("/(home)/admin/inventory" as any)}
        />
        <QuickActionCard
          title="AI Forecast"
          subtitle="7-day demand outlook"
          icon="analytics-outline"
          tone="info"
          badge={deficits.length > 0 ? deficits.length : undefined}
          onPress={() => router.push("/(home)/admin/forecast" as any)}
        />
        <QuickActionCard
          title="New Drive"
          subtitle="Launch campaign"
          icon="megaphone-outline"
          tone="success"
          onPress={() => router.push("/(home)/admin/campaigns" as any)}
        />
        <QuickActionCard
          title="Facilities"
          subtitle="Hospitals & clinics"
          icon="business-outline"
          tone="warning"
          badge={counts?.totalFacilities}
          onPress={() => router.push("/(home)/admin/facilities" as any)}
        />
        {canListUsers ? (
          <QuickActionCard
            title="Users"
            subtitle="Roles & access"
            icon="shield-checkmark-outline"
            tone="primary"
            badge={counts?.totalUsers}
            onPress={() => router.push("/(home)/admin/users" as any)}
          />
        ) : null}
        <QuickActionCard
          title="System Stats"
          subtitle="Trends & health"
          icon="analytics"
          tone="info"
          onPress={() => router.push("/(home)/admin/system" as any)}
        />
      </View>

      {/* 7-Day AI Deficit Alerts */}
      <SectionHeader
        title="AI Deficit Alerts (7-day)"
        subtitle="Predicted shortages needing mobilization"
        actionLabel="View forecast"
        onAction={() => router.push("/(home)/admin/forecast" as any)}
      />
      {deficits.length === 0 ? (
        <Card style={styles.okCard}>
          <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
          <Text style={styles.okText}>No predicted blood group deficits right now.</Text>
        </Card>
      ) : (
        <Card style={styles.alertList}>
          {deficits.map((f, idx) => (
            <View
              key={f.bloodGroup}
              style={[
                styles.deficitItem,
                idx > 0 && styles.dividerTop,
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={styles.rowLeft}>
                  <BloodGroupPill bloodGroup={f.bloodGroup} size="sm" />
                  <Text style={styles.meta}>
                    Avail {f.availableUnits} / Need {f.predictedDemand}
                  </Text>
                </View>
                <Badge label={`-${f.deficit} units`} tone="danger" />
              </View>
              <ProgressBar
                value={f.availableUnits}
                max={Math.max(f.predictedDemand, 1)}
                tone="danger"
                height={6}
              />
            </View>
          ))}
        </Card>
      )}

      {/* Low Stock Inventory */}
      <SectionHeader
        title="Low Stock Inventory"
        subtitle="Lines currently below minimum threshold"
        actionLabel="Manage"
        onAction={() => router.push("/(home)/admin/inventory" as any)}
      />
      {lowStock.length === 0 ? (
        <Card style={styles.okCard}>
          <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
          <Text style={styles.okText}>All inventory lines are above minimum threshold.</Text>
        </Card>
      ) : (
        <Card style={styles.alertList}>
          {lowStock.slice(0, 6).map((item, idx) => {
            const ratio = item.minThreshold > 0 ? item.units / item.minThreshold : 0;
            const barTone = ratio <= 0.35 ? "danger" : "warning";
            return (
              <View
                key={item.id}
                style={[styles.deficitItem, idx > 0 && styles.dividerTop]}
              >
                <View style={styles.rowBetween}>
                  <View style={styles.rowLeft}>
                    <BloodGroupPill bloodGroup={item.bloodGroup} size="sm" />
                    <Text style={styles.bold}>{COMPONENT_LABELS[item.component]}</Text>
                  </View>
                  <Badge
                    label={`${item.units} / ${item.minThreshold}`}
                    tone={barTone}
                  />
                </View>
                <ProgressBar
                  value={item.units}
                  max={Math.max(item.minThreshold, 1)}
                  tone={barTone}
                  height={6}
                />
              </View>
            );
          })}
        </Card>
      )}

      {/* Requisition Dispatch Queue */}
      <SectionHeader
        title="Dispatch Queue"
        subtitle="Pending and approved requisitions ready to fulfill"
      />
      {openReqs.length === 0 ? (
        <EmptyState
          icon="checkmark-done-circle-outline"
          title="Queue is clear"
          subtitle="No pending or approved requisitions right now."
        />
      ) : (
        openReqs.slice(0, 10).map((req) => (
          <Card key={req.id} style={styles.reqCard}>
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <BloodGroupPill bloodGroup={req.bloodGroup} size="sm" />
                <Text style={styles.bold}>{req.unitsNeeded} units</Text>
              </View>
              <Badge label={req.status} tone={getStatusTone(req.status)} dot />
            </View>
            <View style={styles.reqMetaRow}>
              <Badge label={req.urgency} tone={getUrgencyTone(req.urgency)} />
              <Text style={styles.meta} numberOfLines={1}>
                {COMPONENT_LABELS[req.component]}
                {req.facility?.name ? ` • ${req.facility.name}` : ""}
              </Text>
            </View>
            <Button
              title="Dispatch Blood"
              icon="paper-plane-outline"
              size="sm"
              onPress={() => distributeMutation.mutate(req.id)}
              loading={
                distributeMutation.isPending && distributeMutation.variables === req.id
              }
              style={styles.dispatchBtn}
            />
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  execHeader: {
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.xs + 2,
    overflow: "hidden",
    position: "relative",
  },
  execCircle: {
    position: "absolute",
    right: -28,
    top: -36,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  execTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  execTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.white,
    letterSpacing: -0.3,
  },
  execSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.88)",
  },
  statsRow: { flexDirection: "row", gap: Spacing.md },
  actionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
  },
  alertList: { gap: Spacing.md },
  deficitItem: { gap: Spacing.xs + 2 },
  dividerTop: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    flex: 1,
  },
  bold: { fontSize: 14, fontWeight: "700", color: Colors.text },
  meta: { fontSize: 12, color: Colors.textMuted, flex: 1 },
  okCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.successBg,
    borderColor: Colors.successBorder,
  },
  okText: { fontSize: 13, color: Colors.success, fontWeight: "600", flex: 1 },
  reqCard: { gap: Spacing.sm },
  reqMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  dispatchBtn: { marginTop: 2 },
});
