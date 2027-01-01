import React from "react";
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, ErrorBanner, LoadingView, Screen } from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import type { Campaign } from "@/types/api";
import { BLOOD_GROUP_LABELS, Colors, Radius, Spacing, Typography } from "@/constants/theme";

export default function CampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const canDelete = hasPermission(user?.role, "campaign", "create");

  const query = useQuery({
    queryKey: ["campaign", id],
    queryFn: () => hemoraFetch<Campaign>(`/api/hemora/campaigns/${id}`),
    enabled: !!id,
  });

  const joinMutation = useMutation({
    mutationFn: () => hemoraFetch(`/api/hemora/campaigns/${id}/join`, { method: "POST" }),
    onSuccess: (res: any) => {
      Alert.alert(
        res?.alreadyInvited ? "Already Registered" : "Registered",
        res?.alreadyInvited
          ? "You already have a pending invitation for this campaign."
          : "You have registered for this blood drive."
      );
      queryClient.invalidateQueries({ queryKey: ["campaign", id] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err: any) => Alert.alert("Error", err?.message || "Could not join campaign"),
  });

  const deleteMutation = useMutation({
    mutationFn: () => hemoraFetch(`/api/hemora/campaigns/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      router.back();
    },
    onError: (err: any) => Alert.alert("Error", err?.message || "Could not delete campaign"),
  });

  if (query.isLoading) return <LoadingView label="Loading campaign..." />;
  if (query.error || !query.data) {
    return (
      <Screen>
        <ErrorBanner
          message={query.error?.message || "Campaign not found"}
          onRetry={() => query.refetch()}
        />
      </Screen>
    );
  }

  const c = query.data;
  const hasContact = Boolean(c.contactName || c.contactPhone || c.contactWhatsApp);

  return (
    <Screen>
      {c.imageUrl ? (
        <Image source={{ uri: c.imageUrl }} style={styles.banner} />
      ) : (
        <View style={styles.bannerPlaceholder}>
          <Ionicons name="megaphone" size={44} color={Colors.primary} />
        </View>
      )}

      <Card style={styles.card}>
        <View style={styles.row}>
          <Badge
            label={c.status}
            tone={
              c.status === "ACTIVE"
                ? "success"
                : c.status === "COMPLETED"
                  ? "info"
                  : c.status === "DRAFT"
                    ? "warning"
                    : "neutral"
            }
          />
          <Badge
            label={c.bloodGroup ? BLOOD_GROUP_LABELS[c.bloodGroup] : "ALL GROUPS"}
            tone="primary"
          />
          {c.notificationType && c.notificationType !== "info" ? (
            <Badge
              label={c.notificationType.toUpperCase()}
              tone={c.notificationType === "emergency" ? "danger" : "warning"}
            />
          ) : null}
        </View>

        <Text style={Typography.title}>{c.title}</Text>
        {c.description ? <Text style={styles.body}>{c.description}</Text> : null}

        <View style={styles.divider} />

        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color={Colors.primary} />
          <Text style={styles.infoText}>
            {c.locationName || c.location || "Location TBA"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="water-outline" size={16} color={Colors.primary} />
          <Text style={styles.infoText}>Target: {c.targetUnits} units</Text>
        </View>
        {c.startDate || c.endDate ? (
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={16} color={Colors.primary} />
            <Text style={styles.infoText}>
              {c.startDate ? new Date(c.startDate).toLocaleDateString() : "TBA"}
              {c.endDate ? ` – ${new Date(c.endDate).toLocaleDateString()}` : ""}
            </Text>
          </View>
        ) : null}
      </Card>

      {hasContact ? (
        <Card style={styles.card}>
          <Text style={Typography.subheading}>Contact Information</Text>
          {c.contactName ? (
            <View style={styles.infoRow}>
              <Ionicons name="person-outline" size={16} color={Colors.textMuted} />
              <Text style={styles.infoText}>{c.contactName}</Text>
            </View>
          ) : null}
          {c.contactPhone ? (
            <Pressable
              style={styles.infoRow}
              onPress={() => Linking.openURL(`tel:${c.contactPhone}`)}
            >
              <Ionicons name="call-outline" size={16} color={Colors.primary} />
              <Text style={styles.linkText}>{c.contactPhone}</Text>
            </Pressable>
          ) : null}
          {c.contactWhatsApp ? (
            <Pressable
              style={styles.infoRow}
              onPress={() =>
                Linking.openURL(`https://wa.me/${c.contactWhatsApp!.replace(/[^\d]/g, "")}`)
              }
            >
              <Ionicons name="logo-whatsapp" size={16} color={Colors.success} />
              <Text style={[styles.linkText, { color: Colors.success }]}>
                {c.contactWhatsApp}
              </Text>
            </Pressable>
          ) : null}
        </Card>
      ) : null}

      {c.services && c.services.length > 0 ? (
        <Card style={styles.card}>
          <Text style={Typography.subheading}>Services</Text>
          <View style={styles.chipRow}>
            {c.services.map((service) => (
              <Badge key={service} label={service} tone="info" />
            ))}
          </View>
        </Card>
      ) : null}

      {c.availableItems && c.availableItems.length > 0 ? (
        <Card style={styles.card}>
          <Text style={Typography.subheading}>Available Items</Text>
          <View style={styles.chipRow}>
            {c.availableItems.map((item) => (
              <Badge key={item} label={item} tone="neutral" />
            ))}
          </View>
        </Card>
      ) : null}

      {user?.role === "DONOR" && c.status === "ACTIVE" ? (
        <Button
          title="Join Blood Drive"
          onPress={() => joinMutation.mutate()}
          loading={joinMutation.isPending}
        />
      ) : null}

      {canDelete ? (
        <Button
          title="Delete Campaign"
          variant="danger"
          onPress={() =>
            Alert.alert("Delete Campaign", "Are you sure you want to delete this campaign?", [
              { text: "Cancel", style: "cancel" },
              { text: "Delete", style: "destructive", onPress: () => deleteMutation.mutate() },
            ])
          }
          loading={deleteMutation.isPending}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: {
    width: "100%",
    height: 190,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceAlt,
  },
  bannerPlaceholder: {
    width: "100%",
    height: 140,
    borderRadius: Radius.lg,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { gap: Spacing.sm },
  row: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
  body: { fontSize: 14, color: Colors.textSecondary, lineHeight: 20 },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 2 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: Spacing.sm },
  infoText: { fontSize: 13, color: Colors.textSecondary, flex: 1 },
  linkText: { fontSize: 13, fontWeight: "600", color: Colors.primary, flex: 1 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
});
