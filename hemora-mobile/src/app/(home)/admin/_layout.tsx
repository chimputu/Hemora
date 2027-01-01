import React from "react";
import { Stack } from "expo-router";
import { Colors } from "@/constants/theme";

export default function AdminLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: Colors.surface },
        headerTitleStyle: { fontWeight: "700", color: Colors.text },
        headerTintColor: Colors.primary,
        contentStyle: { backgroundColor: Colors.background },
      }}
    >
      <Stack.Screen
        name="inventory"
        options={{ title: "Blood Inventory" }}
      />
      <Stack.Screen
        name="forecast"
        options={{ title: "AI Demand Forecast" }}
      />
      <Stack.Screen
        name="campaigns"
        options={{ title: "Manage Campaigns" }}
      />
      <Stack.Screen
        name="facilities"
        options={{ title: "Facilities" }}
      />
      <Stack.Screen
        name="users"
        options={{ title: "User Management" }}
      />
      <Stack.Screen
        name="system"
        options={{ title: "System Stats" }}
      />
    </Stack>
  );
}
