import React from "react";
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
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
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import type { CampaignStatus, InvitationStatus } from "@/types/api";
import { Colors, Spacing, Typography } from "@/constants/theme";

interface CampaignInvitation {
  id: string;
  status: InvitationStatus;
  sentAt: string;
  respondedAt: string | null;
  campaign: {
    id: string;
    title: string;
    status: CampaignStatus;
    startDate: string | null;
    endDate: string | null;
    location: string | null;
  };
}

interface MeResponse {
  id: string;
  campaignInvitations?: CampaignInvitation[];
}

function invitationTone(status: InvitationStatus) {
  if (status === "ACCEPTED") return "success" as const;
  if (status === "PENDING") return "warning" as const;
  if (status === "DECLINED") return "danger" as const;
  return "neutral" as const;
}

export default function InvitationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["my-profile"],
    queryFn: () => hemoraFetch<MeResponse>("/api/hemora/me"),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["my-profile"] });
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["unread-count"] });
  };

  const respondMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "ACCEPTED" | "DECLINED" }) =>
      hemoraFetch(`/api/hemora/invitations/${id}/respond`, {
        method: "PATCH",
        body: { status },
      }),
    onSuccess: (_data, vars) => {
      invalidateAll();
      Alert.alert(
        vars.status === "ACCEPTED" ? "Donation Confirmed" : "Invitation Declined",
        vars.status === "ACCEPTED"
          ? "Thank you for confirming your participation in this blood drive."
          : "You have declined this campaign invitation."
      );
    },
    onError: (err: any) => Alert.alert("Error", err?.message || "Could not update invitation"),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      hemoraFetch(`/api/hemora/invitations/${id}/cancel`, { method: "PATCH" }),
    onSuccess: () => {
      invalidateAll();
      Alert.alert("Cancelled", "Your pending invitation has been cancelled.");
    },
    onError: (err: any) => Alert.alert("Error", err?.message || "Could not cancel invitation"),
  });

  function confirmCancel(inv: CampaignInvitation) {
    Alert.alert(
      "Cancel Invitation",
      `Cancel your pending invitation for "${inv.campaign.title}"?`,
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Cancel Invitation",
          style: "destructive",
          onPress: () => cancelMutation.mutate(inv.id),
        },
      ]
    );
  }

  if (query.isLoading) return <LoadingView label="Loading invitations..." />;

  const invitations = query.data?.campaignInvitations ?? [];
  const busy = respondMutation.isPending || cancelMutation.isPending;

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
      {query.error ? (
        <ErrorBanner message={query.error.message} onRetry={() => query.refetch()} />
      ) : null}

      {invitations.length === 0 ? (
        <EmptyState
          icon="mail-open-outline"
          title="No invitations yet"
          subtitle="When you are invited to or join a blood drive, it will appear here."
        />
      ) : (
        invitations.map((inv) => (
          <Card key={inv.id} style={styles.card}>
            <Pressable
              onPress={() => router.push(`/campaigns/${inv.campaign.id}`)}
              style={styles.headerPress}
            >
              <View style={styles.rowBetween}>
                <Text style={Typography.subheading} numberOfLines={2}>
                  {inv.campaign.title}
                </Text>
                <Badge label={inv.status} tone={invitationTone(inv.status)} />
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={Colors.textMuted} />
                <Text style={styles.meta}>{inv.campaign.location || "Location TBA"}</Text>
              </View>
              {inv.campaign.startDate ? (
                <View style={styles.metaRow}>
                  <Ionicons name="calendar-outline" size={14} color={Colors.textMuted} />
                  <Text style={styles.meta}>
                    {new Date(inv.campaign.startDate).toLocaleDateString()}
                    {inv.campaign.endDate
                      ? ` – ${new Date(inv.campaign.endDate).toLocaleDateString()}`
                      : ""}
                  </Text>
                </View>
              ) : null}
              <Text style={styles.timestamp}>
                Sent {new Date(inv.sentAt).toLocaleString()}
                {inv.respondedAt
                  ? ` • Responded ${new Date(inv.respondedAt).toLocaleDateString()}`
                  : ""}
              </Text>
            </Pressable>

            {inv.status === "PENDING" ? (
              <View style={styles.actions}>
                <Button
                  title="Accept"
                  onPress={() => respondMutation.mutate({ id: inv.id, status: "ACCEPTED" })}
                  loading={respondMutation.isPending}
                  disabled={busy}
                  style={styles.actionBtn}
                />
                <Button
                  title="Decline"
                  variant="secondary"
                  onPress={() => respondMutation.mutate({ id: inv.id, status: "DECLINED" })}
                  disabled={busy}
                  style={styles.actionBtn}
                />
                <Button
                  title="Cancel"
                  variant="ghost"
                  onPress={() => confirmCancel(inv)}
                  loading={cancelMutation.isPending}
                  disabled={busy}
                  style={styles.cancelBtn}
                />
              </View>
            ) : null}
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.sm },
  headerPress: { gap: 6 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: Spacing.sm,
  },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  meta: { fontSize: 13, color: Colors.textSecondary, flex: 1 },
  timestamp: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  actions: {
    flexDirection: "row",
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceAlt,
  },
  actionBtn: { flex: 1 },
  cancelBtn: { paddingHorizontal: Spacing.md },
});
