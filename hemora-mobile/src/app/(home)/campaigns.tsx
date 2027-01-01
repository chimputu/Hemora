import React, { useMemo, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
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
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import type { Campaign } from "@/types/api";
import { BLOOD_GROUP_LABELS, Colors, Radius, Spacing } from "@/constants/theme";

const STATUS_FILTERS = ["ALL", "ACTIVE", "COMPLETED", "DRAFT"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

function statusTone(status: Campaign["status"]) {
  if (status === "ACTIVE") return "success" as const;
  if (status === "COMPLETED") return "info" as const;
  if (status === "DRAFT") return "warning" as const;
  return "neutral" as const;
}

export default function CampaignsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const canCreate = hasPermission(user?.role, "campaign", "create");

  const query = useQuery({
    queryKey: ["campaigns"],
    queryFn: () => hemoraFetch<Campaign[]>("/api/hemora/campaigns"),
  });

  const filtered = useMemo(() => {
    const list = query.data ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((c) => {
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description?.toLowerCase().includes(q) ?? false) ||
        (c.locationName?.toLowerCase().includes(q) ?? false) ||
        (c.location?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [query.data, search, statusFilter]);

  if (query.isLoading) return <LoadingView label="Loading campaigns..." />;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          tintColor={Colors.primary}
        />
      }
    >
      {canCreate ? (
        <Button
          title="+ New Campaign"
          onPress={() => router.push("/(home)/admin/campaigns" as any)}
        />
      ) : null}

      <Input
        label="Search Campaigns"
        value={search}
        onChangeText={setSearch}
        placeholder="Search by title or location..."
        autoCapitalize="none"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {STATUS_FILTERS.map((st) => {
          const active = statusFilter === st;
          return (
            <Pressable
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{st}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {query.error ? (
        <ErrorBanner message={query.error.message} onRetry={() => query.refetch()} />
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon="megaphone-outline"
          title={search || statusFilter !== "ALL" ? "No matching campaigns" : "No campaigns available"}
          subtitle={
            search || statusFilter !== "ALL"
              ? "Try adjusting your search or status filter."
              : "Blood drives will appear here once posted."
          }
        />
      ) : (
        filtered.map((c) => (
          <Pressable key={c.id} onPress={() => router.push(`/campaigns/${c.id}`)}>
            <Card style={styles.card}>
              <View style={styles.cardRow}>
                {c.imageUrl ? (
                  <Image source={{ uri: c.imageUrl }} style={styles.thumbnail} />
                ) : (
                  <View style={styles.thumbnailPlaceholder}>
                    <Ionicons name="megaphone-outline" size={24} color={Colors.primary} />
                  </View>
                )}
                <View style={styles.cardContent}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.title} numberOfLines={1}>
                      {c.title}
                    </Text>
                    <Badge label={c.status} tone={statusTone(c.status)} />
                  </View>
                  {c.description ? (
                    <Text style={styles.desc} numberOfLines={2}>
                      {c.description}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.metaRow}>
                <Badge
                  label={c.bloodGroup ? BLOOD_GROUP_LABELS[c.bloodGroup] : "ALL GROUPS"}
                  tone="primary"
                />
                <View style={styles.metaTextWrap}>
                  <Ionicons name="location-outline" size={13} color={Colors.textMuted} />
                  <Text style={styles.meta} numberOfLines={1}>
                    {c.locationName || c.location || "Location TBA"}
                  </Text>
                </View>
                <Text style={styles.target}>Target {c.targetUnits}</Text>
              </View>
            </Card>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: { gap: Spacing.sm, paddingVertical: 2 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: Colors.white,
  },
  card: { gap: Spacing.sm },
  cardRow: { flexDirection: "row", gap: Spacing.md, alignItems: "flex-start" },
  thumbnail: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
  },
  thumbnailPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  cardContent: { flex: 1, gap: 4 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  title: { fontSize: 15, fontWeight: "700", color: Colors.text, flex: 1 },
  desc: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    paddingTop: 2,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceAlt,
  },
  metaTextWrap: { flexDirection: "row", alignItems: "center", gap: 3, flex: 1 },
  meta: { fontSize: 12, color: Colors.textMuted, flex: 1 },
  target: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
});
