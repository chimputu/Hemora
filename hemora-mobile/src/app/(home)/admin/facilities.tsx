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
import { useRouter } from "expo-router";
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
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import type { Facility } from "@/types/api";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

const FACILITY_TYPES = [
  "Hospital",
  "Clinic",
  "Blood Bank",
  "Health Center",
  "Mobile Unit",
] as const;

type FacilityType = (typeof FACILITY_TYPES)[number];

export default function FacilitiesAdminScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canCreate = hasPermission(user?.role, "facility", "create");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | FacilityType>("ALL");
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [type, setType] = useState<FacilityType>("Hospital");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  const facilitiesQuery = useQuery({
    queryKey: ["facilities"],
    queryFn: () => hemoraFetch<Facility[]>("/api/hemora/facilities"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      hemoraFetch<Facility>("/api/hemora/facilities", {
        method: "POST",
        body: {
          name: name.trim(),
          type,
          address: address.trim() || undefined,
          phone: phone.trim() || undefined,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["facilities"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counts"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      setName("");
      setType("Hospital");
      setAddress("");
      setPhone("");
      setShowForm(false);
      Alert.alert("Facility Added", "The new facility is now available.");
    },
    onError: (err: any) =>
      Alert.alert("Create Failed", err?.message || "Could not create facility."),
  });

  const facilities = facilitiesQuery.data ?? [];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return facilities.filter((f) => {
      if (typeFilter !== "ALL" && f.type !== typeFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.type.toLowerCase().includes(q) ||
        (f.address ?? "").toLowerCase().includes(q)
      );
    });
  }, [facilities, search, typeFilter]);

  const handleCreate = () => {
    if (!name.trim()) {
      Alert.alert("Name Required", "Please enter the facility name.");
      return;
    }
    createMutation.mutate();
  };

  if (facilitiesQuery.isLoading) {
    return <LoadingView label="Loading facilities..." />;
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={facilitiesQuery.isRefetching}
          onRefresh={() => facilitiesQuery.refetch()}
          tintColor={Colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.title}>Facilities</Text>
          <Text style={styles.subtitle}>Hospitals, clinics & blood banks</Text>
        </View>
        {canCreate ? (
          <Button
            title={showForm ? "Close" : "+ Add"}
            variant={showForm ? "ghost" : "primary"}
            onPress={() => setShowForm((v) => !v)}
            style={styles.headerBtn}
          />
        ) : null}
      </View>

      {facilitiesQuery.error ? (
        <ErrorBanner
          message={facilitiesQuery.error.message}
          onRetry={() => facilitiesQuery.refetch()}
        />
      ) : null}

      {canCreate && showForm ? (
        <Card style={styles.formCard}>
          <Text style={Typography.subheading}>Register New Facility</Text>

          <Input
            label="Facility Name *"
            placeholder="e.g. University Teaching Hospital"
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.chipLabel}>Facility Type *</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {FACILITY_TYPES.map((ft) => (
              <Pressable
                key={ft}
                onPress={() => setType(ft)}
                style={[styles.chip, type === ft && styles.chipActive]}
              >
                <Text style={[styles.chipText, type === ft && styles.chipTextActive]}>
                  {ft}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Input
            label="Address"
            placeholder="Street, city"
            value={address}
            onChangeText={setAddress}
          />

          <Input
            label="Phone"
            keyboardType="phone-pad"
            placeholder="+260..."
            value={phone}
            onChangeText={setPhone}
          />

          <Button
            title="Create Facility"
            onPress={handleCreate}
            loading={createMutation.isPending}
          />
        </Card>
      ) : null}

      <Input
        label="Search Facilities"
        placeholder="Search by name, type, or address..."
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          onPress={() => setTypeFilter("ALL")}
          style={[styles.chip, typeFilter === "ALL" && styles.chipActive]}
        >
          <Text style={[styles.chipText, typeFilter === "ALL" && styles.chipTextActive]}>
            All
          </Text>
        </Pressable>
        {FACILITY_TYPES.map((ft) => (
          <Pressable
            key={ft}
            onPress={() => setTypeFilter(ft)}
            style={[styles.chip, typeFilter === ft && styles.chipActive]}
          >
            <Text style={[styles.chipText, typeFilter === ft && styles.chipTextActive]}>
              {ft}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <SectionHeader
        title={`Facilities (${filtered.length})`}
        actionLabel={search || typeFilter !== "ALL" ? "Reset" : undefined}
        onAction={() => {
          setSearch("");
          setTypeFilter("ALL");
        }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          icon="business-outline"
          title="No facilities found"
          subtitle="Try clearing your search or add a new facility."
        />
      ) : (
        filtered.map((facility) => (
          <Pressable
            key={facility.id}
            onPress={() => router.push(`/facilities/${facility.id}`)}
          >
            <Card style={styles.facilityCard}>
              <View style={styles.rowBetween}>
                <View style={styles.iconBox}>
                  <Ionicons name="business" size={20} color={Colors.primary} />
                </View>
                <View style={styles.info}>
                  <Text style={styles.name} numberOfLines={1}>
                    {facility.name}
                  </Text>
                  {facility.address ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {facility.address}
                    </Text>
                  ) : null}
                  {facility.phone ? (
                    <Text style={styles.meta}>{facility.phone}</Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
              </View>

              <View style={styles.footerRow}>
                <Badge label={facility.type} tone="info" />
                <Text style={styles.staffCount}>
                  {facility._count?.users ?? 0} staff member
                  {(facility._count?.users ?? 0) === 1 ? "" : "s"}
                </Text>
              </View>
            </Card>
          </Pressable>
        ))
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
  formCard: { gap: Spacing.sm },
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
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  facilityCard: { gap: Spacing.sm },
  rowBetween: { flexDirection: "row", alignItems: "center", gap: Spacing.md },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "700", color: Colors.text },
  meta: { fontSize: 12, color: Colors.textMuted },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.xs,
  },
  staffCount: { fontSize: 12, color: Colors.textSecondary, fontWeight: "500" },
});
