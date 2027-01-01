import React from "react";
import { Pressable } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { Colors, Spacing } from "@/constants/theme";

function SearchHeaderButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push("/(home)/search")}
      hitSlop={10}
      style={{ marginRight: Spacing.lg }}
      accessibilityLabel="Search HEMORA"
    >
      <Ionicons name="search-outline" size={22} color={Colors.primary} />
    </Pressable>
  );
}

export default function HomeLayout() {
  const { isAuthenticated } = useAuth();

  const unreadQuery = useQuery({
    queryKey: ["unread-count"],
    queryFn: () => hemoraFetch<{ count: number }>("/api/hemora/notifications/unread-count"),
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  const unreadCount = unreadQuery.data?.count ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.surface },
        headerTitleStyle: { fontWeight: "700", color: Colors.text },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: { backgroundColor: Colors.surface, borderTopColor: Colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          headerTitle: "HEMORA",
          headerRight: () => <SearchHeaderButton />,
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: "Map",
          headerTitle: "Zambia Blood Network",
          headerRight: () => <SearchHeaderButton />,
          tabBarIcon: ({ color, size }) => <Ionicons name="map" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="campaigns"
        options={{
          title: "Campaigns",
          headerRight: () => <SearchHeaderButton />,
          tabBarIcon: ({ color, size }) => <Ionicons name="megaphone" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
          tabBarIcon: ({ color, size }) => <Ionicons name="notifications" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          href: null,
          title: "Search",
        }}
      />
      <Tabs.Screen
        name="invitations"
        options={{
          href: null,
          title: "My Invitations",
        }}
      />
      <Tabs.Screen
        name="admin"
        options={{
          href: null,
          headerShown: false,
        }}
      />
    </Tabs>
  );
}
