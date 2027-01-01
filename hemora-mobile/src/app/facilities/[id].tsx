import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import { BLOOD_GROUP_LABELS, Colors, Radius, Spacing, Typography } from "@/constants/theme";

const FACILITY_TYPES = [
  "Hospital",
  "Clinic",
  "Blood Bank",
  "Health Center",
  "Mobile Unit",
] as const;

export default function FacilityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const canManage = hasPermission(user?.role, "facility", "create");

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<string>("Hospital");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["facility", id],
    queryFn: () => hemoraFetch<Facility>(`/api/hemora/facilities/${id}`),
    enabled: !!id,
  });

  useEffect(() => {
    if (query.data) {
      setName(query.data.name);
      setType(query.data.type);
      setAddress(query.data.address ?? "");
      setPhone(query.data.phone ?? "");
    }
  }, [query.data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      hemoraFetch<Facility>(`/api/hemora/facilities/${id}`, {
        method: "PUT",
        body: {
          name: name.trim(),
          type,
          address: address.trim() || null,
          phone: phone.trim() || null,
        },
      }),
    onSuccess: () => {
      setEditing(false);
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ["facility", id] });
      queryClient.invalidateQueries({ queryKey: ["facilities"] });
      Alert.alert("Updated", "Facility details have been saved.");
    },
    onError: (err: any) => Alert.alert("Update Failed", err?.message || "Could not update facility"),
  });

  const deleteMutation = useMutation({
    mutationFn: () => hemoraFetch(`/api/hemora/facilities/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["facilities"] });
      router.back();
    },
    onError: (err: any) => Alert.alert("Delete Failed", err?.message || "Could not delete facility"),
  });

  function handleSave() {
    setFormError(null);
    if (!name.trim()) {
      setFormError("Facility name is required.");
      return;
    }
    updateMutation.mutate();
  }

  function handleDelete() {
    Alert.alert(
      "Delete Facility",
      "Are you sure you want to delete this facility? Linked staff and requisitions will be unlinked.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate() },
      ]
    );
  }

  if (query.isLoading) return <LoadingView label="Loading facility..." />;
  if (query.error || !query.data) {
    return (
      <Screen>
        <ErrorBanner
          message={query.error?.message || "Facility not found"}
          onRetry={() => query.refetch()}
        />
      </Screen>
    );
  }

  const f = query.data;

  return (
    <Screen>
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Badge label={f.type} tone="info" />
          {canManage ? (
            <Pressable onPress={() => setEditing((prev) => !prev)}>
              <Text style={styles.editToggle}>{editing ? "Cancel" : "Edit"}</Text>
            </Pressable>
          ) : null}
        </View>
        <Text style={Typography.title}>{f.name}</Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={16} color={Colors.textMuted} />
          <Text style={styles.meta}>{f.address || "Address not specified"}</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="call-outline" size={16} color={Colors.textMuted} />
          <Text style={styles.meta}>{f.phone || "Phone not specified"}</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statNum}>{f._count?.users ?? f.users?.length ?? 0}</Text>
            <Text style={styles.statLbl}>Staff</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statNum}>{f._count?.requisitions ?? f.requisitions?.length ?? 0}</Text>
            <Text style={styles.statLbl}>Requisitions</Text>
          </View>
        </View>
      </Card>

      {canManage && editing ? (
        <Card style={styles.card}>
          <Text style={Typography.subheading}>Edit Facility</Text>
          <Input
            label="Facility Name"
            value={name}
            onChangeText={setName}
            placeholder="e.g. University Teaching Hospital"
          />
          <View style={styles.typeGroup}>
            <Text style={styles.label}>Facility Type</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {FACILITY_TYPES.map((t) => {
                const selected = type === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setType(t)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          <Input
            label="Address"
            value={address}
            onChangeText={setAddress}
            placeholder="Street, city..."
          />
          <Input
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="+260 ..."
            keyboardType="phone-pad"
          />
          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
          <Button
            title="Save Changes"
            onPress={handleSave}
            loading={updateMutation.isPending}
          />
        </Card>
      ) : null}

      <SectionHeader title="Assigned Staff" />
      {f.users && f.users.length > 0 ? (
        f.users.map((member) => (
          <Card key={member.id} style={styles.item}>
            <View style={styles.rowBetween}>
              <Text style={styles.bold}>{member.name}</Text>
              <Badge label={member.role} tone="primary" />
            </View>
            <Text style={styles.meta}>{member.email}</Text>
            {member.bloodGroup || member.phone ? (
              <Text style={styles.meta}>
                {member.bloodGroup ? BLOOD_GROUP_LABELS[member.bloodGroup] : ""}
                {member.bloodGroup && member.phone ? " • " : ""}
                {member.phone ?? ""}
              </Text>
            ) : null}
          </Card>
        ))
      ) : (
        <EmptyState
          icon="people-outline"
          title="No staff assigned"
          subtitle="Staff linked to this facility will appear here."
        />
      )}

      <SectionHeader title="Recent Requisitions" />
      {f.requisitions && f.requisitions.length > 0 ? (
        f.requisitions.map((r) => (
          <Card key={r.id} style={styles.item}>
            <View style={styles.rowBetween}>
              <Text style={styles.bold}>
                {BLOOD_GROUP_LABELS[r.bloodGroup]} • {r.unitsNeeded} units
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
            <Text style={styles.meta}>
              Urgency: {r.urgency}
              {r.requester?.name ? ` • Requested by ${r.requester.name}` : ""}
            </Text>
          </Card>
        ))
      ) : (
        <EmptyState
          icon="medkit-outline"
          title="No requisitions yet"
          subtitle="Blood requests from this facility will appear here."
        />
      )}

      {canManage ? (
        <Button
          title="Delete Facility"
          variant="danger"
          onPress={handleDelete}
          loading={deleteMutation.isPending}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  editToggle: { fontSize: 13, fontWeight: "700", color: Colors.primary },
  metaRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  meta: { fontSize: 13, color: Colors.textMuted, flex: 1 },
  statsRow: { flexDirection: "row", gap: Spacing.sm, marginTop: Spacing.xs },
  statPill: {
    flex: 1,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    alignItems: "center",
  },
  statNum: { fontSize: 18, fontWeight: "700", color: Colors.text },
  statLbl: { fontSize: 11, color: Colors.textMuted, fontWeight: "600" },
  typeGroup: { gap: Spacing.xs },
  label: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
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
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  chipTextSelected: { color: Colors.white },
  errorText: { fontSize: 12, color: Colors.danger },
  item: { gap: 4 },
  bold: { fontSize: 14, fontWeight: "700", color: Colors.text },
});
