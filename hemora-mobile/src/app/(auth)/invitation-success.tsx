import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth-client";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

export default function InvitationSuccessScreen() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();

  return (
    <Screen>
      <Card style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons name="checkmark-circle" size={52} color={Colors.success} />
        </View>
        <Text style={[Typography.title, styles.center]}>You're All Set</Text>
        <Text style={styles.body}>
          Your invitation has been confirmed. You can now access HEMORA to coordinate blood
          inventory, campaigns, and patient care.
        </Text>
        <View style={styles.actions}>
          <Button
            title={isAuthenticated ? "Go to Home" : "Sign In"}
            onPress={() =>
              router.replace(isAuthenticated ? "/(home)" : "/(auth)/sign-in")
            }
          />
          {!isAuthenticated ? (
            <Button
              title="Back to Welcome"
              variant="ghost"
              onPress={() => router.replace("/(auth)/welcome")}
            />
          ) : null}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.xxl,
    marginTop: Spacing.xl,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: Radius.full,
    backgroundColor: Colors.successBg,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { textAlign: "center" },
  body: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: "center",
    maxWidth: 300,
  },
  actions: {
    alignSelf: "stretch",
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
});
