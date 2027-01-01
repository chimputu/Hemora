import React, { useMemo } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  BloodGroupPill,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  ProgressBar,
  Screen,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import {
  ALL_BLOOD_GROUPS,
  type BloodInventoryItem,
  type Campaign,
} from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  Colors,
  Radius,
  Shadows,
  Spacing,
} from "@/constants/theme";

function formatShortDate(iso?: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function DonorDashboard() {
  const { user } = useAuth();
  const router = useRouter();

  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: () => hemoraFetch<BloodInventoryItem[]>("/api/hemora/inventory"),
  });

  const campaignsQuery = useQuery({
    queryKey: ["campaigns"],
    queryFn: () => hemoraFetch<Campaign[]>("/api/hemora/campaigns"),
  });

  const refreshing = inventoryQuery.isRefetching || campaignsQuery.isRefetching;
  const onRefresh = () => {
    inventoryQuery.refetch();
    campaignsQuery.refetch();
  };

  const stockByGroup = useMemo(() => {
    const map = new Map<string, { units: number; minThreshold: number }>();
    for (const bg of ALL_BLOOD_GROUPS) {
      map.set(bg, { units: 0, minThreshold: 0 });
    }
    for (const item of inventoryQuery.data ?? []) {
      const current = map.get(item.bloodGroup) ?? { units: 0, minThreshold: 0 };
      map.set(item.bloodGroup, {
        units: current.units + item.units,
        minThreshold: current.minThreshold + item.minThreshold,
      });
    }
    return ALL_BLOOD_GROUPS.map((bg) => {
      const entry = map.get(bg) ?? { units: 0, minThreshold: 0 };
      const target = Math.max(entry.minThreshold, 20);
      const ratio = entry.units / target;
      const tone: "danger" | "warning" | "success" =
        entry.units === 0 || ratio < 0.5
          ? "danger"
          : ratio < 1
            ? "warning"
            : "success";
      return { bloodGroup: bg, ...entry, target, tone };
    });
  }, [inventoryQuery.data]);

  if (inventoryQuery.isLoading && campaignsQuery.isLoading) {
    return <LoadingView label="Loading donor dashboard..." />;
  }

  const totalUnits = (inventoryQuery.data ?? []).reduce((s, i) => s + i.units, 0);
  const lowGroupsCount = stockByGroup.filter((g) => g.tone === "danger" || g.tone === "warning").length;
  const activeCampaigns = (campaignsQuery.data ?? []).filter((c) => c.status === "ACTIVE");
  const firstName = user?.name?.split(" ")[0] || "Donor";

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={Colors.primary}
        />
      }
    >
      {/* Hero Greeting Card */}
      <View style={[styles.heroCard, Shadows.hero]}>
        <View style={styles.heroCircleLg} />
        <View style={styles.heroCircleSm} />
        <View style={styles.heroTopRow}>
          <BloodGroupPill bloodGroup={user?.bloodGroup} size="md" inverted />
          <Badge
            label={user?.eligible ? "Eligible" : "Deferred"}
            tone={user?.eligible ? "success" : "warning"}
            dot
          />
        </View>
        <Text style={styles.heroGreeting}>Hello, {firstName}</Text>
        <Text style={styles.heroSubtitle}>
          {user?.eligible
            ? "Your donation can save up to three lives. Find a nearby blood drive today."
            : "Thank you for being part of Hemora. We will notify you when you are eligible again."}
        </Text>
      </View>

      {inventoryQuery.error ? (
        <ErrorBanner
          message={inventoryQuery.error.message}
          onRetry={() => inventoryQuery.refetch()}
        />
      ) : null}

      <View style={styles.statsRow}>
        <StatCard
          label="Blood Units"
          value={totalUnits}
          icon="water"
          tone="primary"
          subtitle={lowGroupsCount > 0 ? `${lowGroupsCount} groups low` : "Healthy supply"}
        />
        <StatCard
          label="Active Drives"
          value={activeCampaigns.length}
          icon="calendar"
          tone="info"
          subtitle="Open for donors"
        />
      </View>

      <Pressable
        onPress={() => router.push("/(home)/invitations" as any)}
        style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}
      >
        <Card style={styles.inviteShortcut}>
          <View style={styles.inviteIconWrap}>
            <Ionicons name="mail-unread-outline" size={20} color={Colors.primary} />
          </View>
          <View style={styles.inviteTextWrap}>
            <Text style={styles.inviteTitle}>My Invitations</Text>
            <Text style={styles.inviteSubtitle}>
              Accept or decline blood drive invitations
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
        </Card>
      </Pressable>

      {/* Blood Availability Strip */}
      <SectionHeader
        title="Blood Availability"
        subtitle="Live inventory by blood group"
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.stockScroll}
      >
        {stockByGroup.map((group) => (
          <Card key={group.bloodGroup} style={styles.stockCard}>
            <View style={styles.stockCardHeader}>
              <Text style={styles.stockGroupText}>
                {BLOOD_GROUP_LABELS[group.bloodGroup]}
              </Text>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor:
                      group.tone === "danger"
                        ? Colors.danger
                        : group.tone === "warning"
                          ? Colors.warning
                          : Colors.success,
                  },
                ]}
              />
            </View>
            <Text style={styles.stockUnits}>
              {group.units}
              <Text style={styles.stockUnitsLabel}> units</Text>
            </Text>
            <ProgressBar
              value={group.units}
              max={group.target}
              tone={group.tone}
              height={6}
            />
            <Text style={styles.stockHint}>
              {group.tone === "danger"
                ? "Critical need"
                : group.tone === "warning"
                  ? "Low stock"
                  : "Stable"}
            </Text>
          </Card>
        ))}
      </ScrollView>

      {/* Active Blood Drives */}
      <SectionHeader
        title="Active Blood Drives"
        subtitle="Tap a drive to view details and RSVP"
        actionLabel="See all"
        onAction={() => router.push("/(home)/campaigns")}
      />

      {activeCampaigns.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="No active campaigns"
          subtitle="Check back soon for upcoming blood donation drives."
        />
      ) : (
        activeCampaigns.slice(0, 5).map((campaign) => {
          const startDate = formatShortDate(campaign.startDate);
          return (
            <Pressable
              key={campaign.id}
              onPress={() => router.push(`/campaigns/${campaign.id}`)}
              style={({ pressed }) => [{ opacity: pressed ? 0.92 : 1 }]}
            >
              <Card style={styles.campaignCard}>
                {campaign.imageUrl ? (
                  <Image
                    source={{ uri: campaign.imageUrl }}
                    style={styles.campaignImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.campaignPlaceholder}>
                    <Ionicons name="heart-circle" size={32} color={Colors.primary} />
                    <Text style={styles.placeholderText}>Hemora Blood Drive</Text>
                  </View>
                )}

                <View style={styles.campaignBody}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.campaignTitle} numberOfLines={1}>
                      {campaign.title}
                    </Text>
                    <BloodGroupPill bloodGroup={campaign.bloodGroup} size="sm" />
                  </View>

                  <View style={styles.metaRow}>
                    <Ionicons name="location-outline" size={14} color={Colors.textMuted} />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {campaign.locationName || campaign.location || "Location TBA"}
                    </Text>
                  </View>

                  <View style={styles.campaignFooter}>
                    <View style={styles.metaRow}>
                      <Ionicons name="flag-outline" size={14} color={Colors.primary} />
                      <Text style={styles.targetText}>
                        Target: {campaign.targetUnits} units
                      </Text>
                    </View>
                    {startDate ? (
                      <Badge label={startDate} tone="info" />
                    ) : (
                      <Badge label="Active" tone="success" dot />
                    )}
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.sm,
    overflow: "hidden",
    position: "relative",
  },
  heroCircleLg: {
    position: "absolute",
    right: -32,
    top: -32,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  heroCircleSm: {
    position: "absolute",
    right: 48,
    bottom: -36,
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  heroGreeting: {
    fontSize: 26,
    fontWeight: "700",
    color: Colors.white,
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: "rgba(255,255,255,0.9)",
    lineHeight: 19,
  },
  statsRow: { flexDirection: "row", gap: Spacing.md },
  inviteShortcut: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md + 2,
  },
  inviteIconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  inviteTextWrap: { flex: 1, gap: 1 },
  inviteTitle: { fontSize: 15, fontWeight: "700", color: Colors.text },
  inviteSubtitle: { fontSize: 12, color: Colors.textMuted },
  stockScroll: {
    gap: Spacing.sm,
    paddingVertical: 2,
    paddingRight: Spacing.sm,
  },
  stockCard: {
    width: 112,
    padding: Spacing.md,
    gap: 6,
  },
  stockCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stockGroupText: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stockUnits: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
    fontVariant: ["tabular-nums"],
  },
  stockUnitsLabel: {
    fontSize: 11,
    fontWeight: "500",
    color: Colors.textMuted,
  },
  stockHint: {
    fontSize: 11,
    fontWeight: "500",
    color: Colors.textMuted,
  },
  campaignCard: {
    padding: 0,
    overflow: "hidden",
  },
  campaignImage: {
    width: "100%",
    height: 130,
    backgroundColor: Colors.surfaceMuted,
  },
  campaignPlaceholder: {
    width: "100%",
    height: 84,
    backgroundColor: Colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.primaryBorder,
  },
  placeholderText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.primary,
  },
  campaignBody: {
    padding: Spacing.lg,
    gap: Spacing.xs + 2,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  campaignTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.text,
    flex: 1,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metaText: {
    fontSize: 13,
    color: Colors.textSecondary,
    flex: 1,
  },
  campaignFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  targetText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
});
