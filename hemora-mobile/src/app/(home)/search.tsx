import React, { useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import type { Campaign, Facility, Requisition, UserSummary } from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  Colors,
  COMPONENT_LABELS,
  Radius,
  Spacing,
} from "@/constants/theme";

interface SearchResults {
  campaigns?: Campaign[];
  facilities?: Facility[];
  requisitions?: Array<
    Pick<
      Requisition,
      | "id"
      | "bloodGroup"
      | "component"
      | "unitsNeeded"
      | "urgency"
      | "status"
      | "patientName"
      | "patientRef"
      | "createdAt"
    > & { facility?: { id: string; name: string } | null }
  >;
  users?: Array<
    Pick<UserSummary, "id" | "name" | "email" | "role" | "bloodGroup" | "phone" | "location" | "eligible"> & {
      facility?: { id: string; name: string; type: string; address: string | null } | null;
    }
  >;
}

type FilterType = "all" | "campaign" | "facility" | "requisition" | "user";

export default function SearchScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const canSearchUsers = user?.role === "ADMIN" || user?.role === "MANAGER";

  const [queryText, setQueryText] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeType, setActiveType] = useState<FilterType>("all");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(queryText.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [queryText]);

  const filterOptions: Array<{ key: FilterType; label: string }> = [
    { key: "all", label: "All" },
    { key: "campaign", label: "Campaign" },
    { key: "facility", label: "Facility" },
    { key: "requisition", label: "Requisition" },
    ...(canSearchUsers ? [{ key: "user" as const, label: "User" }] : []),
  ];

  const searchQuery = useQuery({
    queryKey: ["global-search", debouncedQuery, activeType],
    queryFn: () => {
      const params = new URLSearchParams();
      params.set("q", debouncedQuery);
      if (activeType !== "all") {
        params.set("type", activeType);
      }
      return hemoraFetch<SearchResults>(`/api/hemora/search?${params.toString()}`);
    },
    enabled: debouncedQuery.length > 0,
  });

  const data = searchQuery.data;
  const campaigns = data?.campaigns ?? [];
  const facilities = data?.facilities ?? [];
  const requisitions = data?.requisitions ?? [];
  const users = canSearchUsers ? data?.users ?? [] : [];
  const totalCount =
    campaigns.length + facilities.length + requisitions.length + users.length;

  return (
    <Screen
      refreshControl={
        debouncedQuery.length > 0 ? (
          <RefreshControl
            refreshing={searchQuery.isRefetching}
            onRefresh={() => searchQuery.refetch()}
            tintColor={Colors.primary}
          />
        ) : undefined
      }
    >
      <Input
        label="Search HEMORA"
        value={queryText}
        onChangeText={setQueryText}
        placeholder="Search campaigns, hospitals, blood group (O+)..."
        autoCapitalize="none"
        returnKeyType="search"
        onSubmitEditing={() => setDebouncedQuery(queryText.trim())}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {filterOptions.map((opt) => {
          const selected = activeType === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setActiveType(opt.key)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {searchQuery.error ? (
        <ErrorBanner
          message={searchQuery.error.message}
          onRetry={() => searchQuery.refetch()}
        />
      ) : null}

      {debouncedQuery.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="Search across HEMORA"
          subtitle="Find blood drives, facilities, requisitions by blood group or urgency, and more."
        />
      ) : searchQuery.isLoading ? (
        <LoadingView label="Searching..." />
      ) : totalCount === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No results found"
          subtitle={`Nothing matched "${debouncedQuery}". Try a different keyword or filter.`}
        />
      ) : (
        <View style={styles.resultsWrap}>
          {campaigns.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={`Campaigns (${campaigns.length})`} />
              {campaigns.map((c) => (
                <Pressable key={c.id} onPress={() => router.push(`/campaigns/${c.id}`)}>
                  <Card style={styles.resultCard}>
                    <View style={styles.rowBetween}>
                      <View style={styles.iconRow}>
                        <Ionicons name="megaphone-outline" size={16} color={Colors.primary} />
                        <Text style={styles.title} numberOfLines={1}>
                          {c.title}
                        </Text>
                      </View>
                      <Badge
                        label={c.status}
                        tone={c.status === "ACTIVE" ? "success" : "neutral"}
                      />
                    </View>
                    <Text style={styles.meta} numberOfLines={1}>
                      {c.locationName || c.location || "Location TBA"} • Target {c.targetUnits} units
                    </Text>
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : null}

          {facilities.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={`Facilities (${facilities.length})`} />
              {facilities.map((f) => (
                <Pressable key={f.id} onPress={() => router.push(`/facilities/${f.id}`)}>
                  <Card style={styles.resultCard}>
                    <View style={styles.rowBetween}>
                      <View style={styles.iconRow}>
                        <Ionicons name="business-outline" size={16} color={Colors.info} />
                        <Text style={styles.title} numberOfLines={1}>
                          {f.name}
                        </Text>
                      </View>
                      <Badge label={f.type} tone="info" />
                    </View>
                    <Text style={styles.meta} numberOfLines={1}>
                      {f.address || "Address not specified"}
                      {f.phone ? ` • ${f.phone}` : ""}
                    </Text>
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : null}

          {requisitions.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={`Requisitions (${requisitions.length})`} />
              {requisitions.map((r) => (
                <Card key={r.id} style={styles.resultCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.title}>
                      {BLOOD_GROUP_LABELS[r.bloodGroup]} • {COMPONENT_LABELS[r.component] ?? r.component} ({r.unitsNeeded}u)
                    </Text>
                    <Badge
                      label={r.urgency}
                      tone={
                        r.urgency === "EMERGENCY"
                          ? "danger"
                          : r.urgency === "URGENT"
                            ? "warning"
                            : "neutral"
                      }
                    />
                  </View>
                  <View style={styles.rowBetween}>
                    <Text style={styles.meta} numberOfLines={1}>
                      {r.patientName || r.patientRef || "Patient unspecified"}
                      {r.facility?.name ? ` • ${r.facility.name}` : ""}
                    </Text>
                    <Badge
                      label={r.status}
                      tone={
                        r.status === "APPROVED" || r.status === "DISPATCHED"
                          ? "success"
                          : r.status === "REJECTED"
                            ? "danger"
                            : "warning"
                      }
                    />
                  </View>
                </Card>
              ))}
            </View>
          ) : null}

          {canSearchUsers && users.length > 0 ? (
            <View style={styles.section}>
              <SectionHeader title={`Users (${users.length})`} />
              {users.map((u) => (
                <Card key={u.id} style={styles.resultCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.title} numberOfLines={1}>
                      {u.name}
                    </Text>
                    <Badge label={u.role} tone="primary" />
                  </View>
                  <Text style={styles.meta} numberOfLines={1}>
                    {u.email}
                    {u.bloodGroup ? ` • ${BLOOD_GROUP_LABELS[u.bloodGroup]}` : ""}
                    {u.facility?.name ? ` • ${u.facility.name}` : ""}
                  </Text>
                </Card>
              ))}
            </View>
          ) : null}
        </View>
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
  chipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: "700", color: Colors.textSecondary },
  chipTextSelected: { color: Colors.white },
  resultsWrap: { gap: Spacing.md },
  section: { gap: Spacing.sm },
  resultCard: { gap: 6 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  iconRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, flex: 1 },
  title: { fontSize: 14, fontWeight: "700", color: Colors.text, flex: 1 },
  meta: { fontSize: 12, color: Colors.textMuted, flex: 1 },
});
