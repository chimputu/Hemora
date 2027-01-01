import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, Screen } from "@/components/ui";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

export default function StaffInvitationScreen() {
  const params = useLocalSearchParams<{ email?: string; role?: string }>();
  const router = useRouter();

  const hasPreview = Boolean(params.email || params.role);

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.iconCircle}>
          <Ionicons name="shield-checkmark" size={40} color={Colors.primary} />
        </View>
        <Text style={[Typography.title, styles.center]}>Staff Account Access</Text>
        <Text style={styles.subtitle}>
          Clinical and operational accounts (NURSE, DOCTOR, MANAGER) are securely provisioned by a
          HEMORA administrator.
        </Text>
      </View>

      {hasPreview ? (
        <Card style={styles.previewCard}>
          <Text style={Typography.subheading}>Invitation Details</Text>
          {params.email ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Email</Text>
              <Text style={styles.detailValue}>{params.email}</Text>
            </View>
          ) : null}
          {params.role ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Assigned Role</Text>
              <Badge label={params.role.toUpperCase()} tone="primary" />
            </View>
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.infoCard}>
        <View style={styles.infoRow}>
          <Ionicons name="lock-closed-outline" size={20} color={Colors.info} />
          <Text style={styles.infoText}>
            Self-service role elevation is disabled to protect patient and blood inventory data.
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="mail-outline" size={20} color={Colors.info} />
          <Text style={styles.infoText}>
            Once your administrator creates your account, sign in with your credentials or verify
            your email token to get started.
          </Text>
        </View>
      </Card>

      <View style={styles.actions}>
        <Button title="Go to Sign In" onPress={() => router.replace("/(auth)/sign-in")} />
        <Button
          title="Verify Email Token"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: "/(auth)/verify-email",
              params: params.email ? { email: params.email } : undefined,
            })
          }
        />
        <Button
          title="Back to Welcome"
          variant="ghost"
          onPress={() => router.replace("/(auth)/welcome")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: "center", gap: Spacing.sm, paddingVertical: Spacing.lg },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xs,
  },
  center: { textAlign: "center" },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
    textAlign: "center",
    maxWidth: 320,
  },
  previewCard: { gap: Spacing.sm },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  detailLabel: { fontSize: 13, color: Colors.textMuted },
  detailValue: { fontSize: 13, fontWeight: "600", color: Colors.text },
  infoCard: {
    gap: Spacing.md,
    backgroundColor: Colors.infoBg,
    borderColor: Colors.info,
  },
  infoRow: { flexDirection: "row", alignItems: "flex-start", gap: Spacing.sm },
  infoText: { flex: 1, fontSize: 13, lineHeight: 19, color: Colors.textSecondary },
  actions: { gap: Spacing.sm, marginTop: Spacing.sm },
});
