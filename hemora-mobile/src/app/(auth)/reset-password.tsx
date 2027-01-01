import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, Input, Screen } from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const [token, setToken] = useState(params.token ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError(null);
    if (!token.trim() || newPassword.length < 8) {
      setError("Token and a password of at least 8 characters are required");
      return;
    }

    setLoading(true);
    try {
      await hemoraFetch("/api/auth/reset-password", {
        method: "POST",
        auth: false,
        body: { token: token.trim(), new_password: newPassword },
      });
      setDone(true);
    } catch (err: any) {
      setError(err?.message || "Failed to reset password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Text style={Typography.title}>Set new password</Text>
      <Text style={styles.subtitle}>
        Enter the reset token from your email and choose a strong new password.
      </Text>
      <Card style={styles.form}>
        {done ? (
          <>
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={20} color={Colors.success} />
              <Text style={styles.success}>
                Password updated successfully. You can now sign in.
              </Text>
            </View>
            <Button title="Back to Sign In" onPress={() => router.replace("/(auth)/sign-in")} />
          </>
        ) : (
          <>
            <Input
              label="Reset Token"
              value={token}
              onChangeText={setToken}
              placeholder="Paste reset token"
              autoCapitalize="none"
            />
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>New Password</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  style={styles.passwordInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Minimum 8 characters"
                  placeholderTextColor={Colors.textMuted}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                  style={styles.eyeButton}
                  accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={20}
                    color={Colors.textMuted}
                  />
                </Pressable>
              </View>
            </View>
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={Colors.danger} />
                <Text style={styles.error}>{error}</Text>
              </View>
            ) : null}
            <Button title="Update Password" onPress={handleSubmit} loading={loading} />
          </>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 14, color: Colors.textSecondary, marginTop: -Spacing.xs },
  form: { gap: Spacing.md, marginTop: Spacing.sm },
  inputGroup: { gap: Spacing.xs },
  inputLabel: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs,
  },
  passwordInput: {
    flex: 1,
    height: "100%",
    color: Colors.text,
    fontSize: 14,
  },
  eyeButton: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dangerBg,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  error: { color: Colors.danger, fontSize: 13, flex: 1 },
  successBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.successBg,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  success: { color: Colors.success, fontSize: 14, flex: 1 },
});
