import React from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  Screen,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import type { NotificationItem } from "@/types/api";
import { Colors, Radius, Spacing } from "@/constants/theme";

interface NotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}

function getNotificationMeta(type: string): {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
} {
  const normalized = type.toUpperCase();
  if (normalized.includes("CAMPAIGN")) {
    return { icon: "megaphone-outline", color: Colors.primary, bg: Colors.primaryLight };
  }
  if (normalized.includes("REQUISITION")) {
    return { icon: "medkit-outline", color: Colors.warning, bg: Colors.warningBg };
  }
  return { icon: "information-circle-outline", color: Colors.info, bg: Colors.infoBg };
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["notifications"],
    queryFn: () => hemoraFetch<NotificationsResponse>("/api/hemora/notifications"),
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      hemoraFetch(`/api/hemora/notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: () => hemoraFetch("/api/hemora/notifications/read-all", { method: "PATCH" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });

  if (query.isLoading) return <LoadingView label="Loading notifications..." />;

  const notifications = query.data?.notifications ?? [];
  const unreadCount = query.data?.unreadCount ?? 0;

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

      {unreadCount > 0 ? (
        <Button
          title={`Mark all read (${unreadCount})`}
          variant="secondary"
          onPress={() => markAllRead.mutate()}
          loading={markAllRead.isPending}
        />
      ) : null}

      {notifications.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="You're all caught up"
          subtitle="Campaign alerts and requisition updates appear here."
        />
      ) : (
        notifications.map((n) => {
          const meta = getNotificationMeta(n.type);
          const isCampaignLink = Boolean(n.relatedId && n.type.toUpperCase().includes("CAMPAIGN"));

          return (
            <Pressable
              key={n.id}
              onPress={() => {
                if (!n.isRead) markRead.mutate(n.id);
                if (n.relatedId && (isCampaignLink || !n.type.toUpperCase().includes("REQUISITION"))) {
                  router.push(`/campaigns/${n.relatedId}`);
                }
              }}
            >
              <Card style={!n.isRead ? styles.unread : undefined}>
                <View style={styles.row}>
                  <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
                    <Ionicons name={meta.icon} size={20} color={meta.color} />
                  </View>
                  <View style={styles.content}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.title, !n.isRead && styles.titleUnread]} numberOfLines={2}>
                        {n.title}
                      </Text>
                      {!n.isRead ? <View style={styles.dot} /> : null}
                    </View>
                    <Text style={styles.message}>{n.message}</Text>
                    <View style={styles.footer}>
                      <Text style={styles.time}>
                        {new Date(n.createdAt).toLocaleString()}
                      </Text>
                      {n.relatedId && (isCampaignLink || !n.type.toUpperCase().includes("REQUISITION")) ? (
                        <Text style={styles.linkHint}>View campaign →</Text>
                      ) : null}
                    </View>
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
  unread: {
    borderColor: Colors.primary,
    borderLeftWidth: 4,
    backgroundColor: Colors.primaryLight,
  },
  row: { flexDirection: "row", alignItems: "flex-start", gap: Spacing.md },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { flex: 1, gap: 4 },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: Spacing.sm,
  },
  title: { fontSize: 14, fontWeight: "600", color: Colors.text, flex: 1 },
  titleUnread: { fontWeight: "700" },
  dot: {
    width: 9,
    height: 9,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    marginTop: 4,
  },
  message: { fontSize: 13, color: Colors.textSecondary, lineHeight: 18 },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  time: { fontSize: 11, color: Colors.textMuted },
  linkHint: { fontSize: 11, fontWeight: "700", color: Colors.primary },
});
