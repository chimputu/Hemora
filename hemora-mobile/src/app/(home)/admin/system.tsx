import React, { useMemo } from "react";
import { RefreshControl, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  Card,
  ErrorBanner,
  LoadingView,
  Screen,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { ALL_ROLES, type RequisitionStatus, type SystemStats, type UserRole } from "@/types/api";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

const ROLE_COLORS: Record<UserRole, string> = {
  ADMIN: Colors.primary,
  MANAGER: Colors.warning,
  DOCTOR: Colors.info,
  NURSE: Colors.success,
  DONOR: Colors.textSecondary,
};

const ROLE_TONES: Record<UserRole, "primary" | "warning" | "info" | "success" | "neutral"> = {
  ADMIN: "primary",
  MANAGER: "warning",
  DOCTOR: "info",
  NURSE: "success",
  DONOR: "neutral",
};

const REQ_STATUSES: RequisitionStatus[] = ["PENDING", "APPROVED", "DISPATCHED", "REJECTED"];

const REQ_STATUS_META: Record<
  RequisitionStatus,
  { color: string; tone: "warning" | "info" | "success" | "danger"; icon: keyof typeof Ionicons.glyphMap }
> = {
  PENDING: { color: Colors.warning, tone: "warning", icon: "time-outline" },
  APPROVED: { color: Colors.info, tone: "info", icon: "checkmark-circle-outline" },
  DISPATCHED: { color: Colors.success, tone: "success", icon: "paper-plane-outline" },
  REJECTED: { color: Colors.danger, tone: "danger", icon: "close-circle-outline" },
};

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getLast7DayLabels(): string[] {
  const now = new Date();
  const labels: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    labels.push(DAY_LABELS[d.getDay()]);
  }
  return labels;
}

export default function SystemStatsScreen() {
  const statsQuery = useQuery({
    queryKey: ["stats"],
    queryFn: () => hemoraFetch<SystemStats>("/api/hemora/stats"),
  });

  const dayLabels = useMemo(() => getLast7DayLabels(), []);

  if (statsQuery.isLoading) {
    return <LoadingView label="Loading system analytics..." />;
  }

  const stats = statsQuery.data;
  const trend = stats?.donationTrend ?? [0, 0, 0, 0, 0, 0, 0];
  const maxTrend = Math.max(...trend, 1);
  const pctChange = stats?.trendPercentChange ?? 0;
  const trendPositive = pctChange >= 0;

  const totalUsers = stats?.totalUsers ?? 0;
  const totalReqs = REQ_STATUSES.reduce(
    (sum, st) => sum + (stats?.requisitionsByStatus?.[st] ?? 0),
    0
  );
  const lowStockCount = stats?.lowStockCount ?? 0;
  const isHealthy = lowStockCount === 0;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={statsQuery.isRefetching}
          onRefresh={() => statsQuery.refetch()}
          tintColor={Colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.title}>System Stats</Text>
          <Text style={styles.subtitle}>Real-time platform health & activity</Text>
        </View>
        <Badge
          label={isHealthy ? "HEALTHY" : `${lowStockCount} LOW`}
          tone={isHealthy ? "success" : "warning"}
        />
      </View>

      {statsQuery.error ? (
        <ErrorBanner
          message={statsQuery.error.message}
          onRetry={() => statsQuery.refetch()}
        />
      ) : null}

      {/* KPI Stat Grid */}
      <View style={styles.statsGrid}>
        <View style={styles.statsRow}>
          <StatCard
            label="Total Users"
            value={totalUsers}
            icon="people"
            tone="primary"
          />
          <StatCard
            label="Facilities"
            value={stats?.totalFacilities ?? 0}
            icon="business"
            tone="info"
          />
        </View>
        <View style={styles.statsRow}>
          <StatCard
            label="Blood Units"
            value={stats?.totalBloodUnits ?? 0}
            icon="water"
            tone="success"
          />
          <StatCard
            label="Campaigns"
            value={stats?.totalCampaigns ?? 0}
            icon="megaphone"
            tone="warning"
          />
        </View>
      </View>

      {/* Low Stock / Health Status Summary */}
      <Card
        style={{
          ...styles.healthCard,
          borderColor: isHealthy ? Colors.success : Colors.warning,
          backgroundColor: isHealthy ? Colors.successBg : Colors.warningBg,
        }}
      >
        <Ionicons
          name={isHealthy ? "shield-checkmark" : "warning"}
          size={24}
          color={isHealthy ? Colors.success : Colors.warning}
        />
        <View style={styles.healthTextWrap}>
          <Text
            style={[
              styles.healthTitle,
              { color: isHealthy ? Colors.success : Colors.warning },
            ]}
          >
            {isHealthy
              ? "All Inventory Lines Healthy"
              : `${lowStockCount} Inventory Line${lowStockCount === 1 ? "" : "s"} Below Threshold`}
          </Text>
          <Text style={styles.healthSubtitle}>
            {isHealthy
              ? "Every blood group and component meets its minimum safety threshold."
              : "Review Inventory to restock low lines or trigger a targeted blood drive."}
          </Text>
        </View>
      </Card>

      {/* 7-Day Donation Trend Bar Chart */}
      <SectionHeader title="7-Day Donation Trend" />
      <Card style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.chartTotal}>
              {stats?.totalDonationsThisWeek ?? 0} accepted
            </Text>
            <Text style={styles.chartSub}>
              vs {stats?.totalDonationsPrevWeek ?? 0} previous 7 days
            </Text>
          </View>
          <Badge
            label={`${trendPositive ? "+" : ""}${pctChange}%`}
            tone={trendPositive ? "success" : "danger"}
          />
        </View>

        <View style={styles.barsContainer}>
          {trend.slice(0, 7).map((value, idx) => {
            const barPct = Math.max((value / maxTrend) * 100, value > 0 ? 10 : 4);
            const isToday = idx === 6;
            return (
              <View key={idx} style={styles.barColumn}>
                <Text style={styles.barValue}>{value}</Text>
                <View style={styles.barTrackVertical}>
                  <View
                    style={[
                      styles.barFillVertical,
                      {
                        height: `${barPct}%`,
                        backgroundColor:
                          value === 0
                            ? Colors.border
                            : isToday
                              ? Colors.primary
                              : Colors.info,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[styles.barDayLabel, isToday && styles.barDayLabelToday]}
                >
                  {isToday ? "Today" : dayLabels[idx] || ""}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      {/* Users by Role Breakdown */}
      <SectionHeader title="Users by Role" />
      <Card style={styles.breakdownCard}>
        {ALL_ROLES.map((role) => {
          const count = stats?.usersByRole?.[role] ?? 0;
          const pct = totalUsers > 0 ? Math.round((count / totalUsers) * 100) : 0;
          return (
            <View key={role} style={styles.breakdownItem}>
              <View style={styles.breakdownTop}>
                <Badge label={role} tone={ROLE_TONES[role]} />
                <Text style={styles.breakdownMeta}>
                  {count} ({pct}%)
                </Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(pct, count > 0 ? 3 : 0)}%`,
                      backgroundColor: ROLE_COLORS[role],
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
      </Card>

      {/* Requisitions by Status Breakdown */}
      <SectionHeader title={`Requisitions by Status (${totalReqs})`} />
      <View style={styles.reqGrid}>
        {REQ_STATUSES.map((status) => {
          const count = stats?.requisitionsByStatus?.[status] ?? 0;
          const pct = totalReqs > 0 ? Math.round((count / totalReqs) * 100) : 0;
          const meta = REQ_STATUS_META[status];
          return (
            <Card key={status} style={styles.reqStatusCard}>
              <View style={styles.reqStatusHeader}>
                <Ionicons name={meta.icon} size={18} color={meta.color} />
                <Badge label={status} tone={meta.tone} />
              </View>
              <Text style={styles.reqCount}>{count}</Text>
              <Text style={styles.reqPct}>{pct}% of total</Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(pct, count > 0 ? 4 : 0)}%`,
                      backgroundColor: meta.color,
                    },
                  ]}
                />
              </View>
            </Card>
          );
        })}
      </View>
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
  statsGrid: { gap: Spacing.sm },
  statsRow: { flexDirection: "row", gap: Spacing.sm },
  healthCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    borderWidth: 1,
  },
  healthTextWrap: { flex: 1, gap: 2 },
  healthTitle: { fontSize: 14, fontWeight: "700" },
  healthSubtitle: { fontSize: 12, color: Colors.textSecondary, lineHeight: 17 },
  chartCard: { gap: Spacing.md },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chartTotal: { fontSize: 20, fontWeight: "800", color: Colors.text },
  chartSub: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
  barsContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: Spacing.xs,
    paddingTop: Spacing.sm,
  },
  barColumn: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  barValue: {
    fontSize: 11,
    fontWeight: "700",
    color: Colors.textSecondary,
  },
  barTrackVertical: {
    width: "100%",
    maxWidth: 32,
    height: 110,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceAlt,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFillVertical: {
    width: "100%",
    borderRadius: Radius.sm,
  },
  barDayLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: Colors.textMuted,
  },
  barDayLabelToday: {
    color: Colors.primary,
    fontWeight: "700",
  },
  breakdownCard: { gap: Spacing.md },
  breakdownItem: { gap: 6 },
  breakdownTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  breakdownMeta: { fontSize: 13, fontWeight: "700", color: Colors.text },
  progressTrack: {
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: Radius.full,
  },
  reqGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  reqStatusCard: {
    width: "48%",
    flexGrow: 1,
    gap: Spacing.xs,
    padding: Spacing.md,
  },
  reqStatusHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  reqCount: {
    fontSize: 22,
    fontWeight: "800",
    color: Colors.text,
    marginTop: 2,
  },
  reqPct: {
    fontSize: 11,
    color: Colors.textMuted,
  },
});
