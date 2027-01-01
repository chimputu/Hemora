import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Button, Card, Input, Screen } from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ token?: string; email?: string }>();
  const { user, isAuthenticated, refreshUser } = useAuth();
  const router = useRouter();

  const [token, setToken] = useState(params.token ?? "");
  const [email, setEmail] = useState(params.email ?? user?.email ?? "");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleVerify() {
    setError(null);
    setMessage(null);
    if (!token.trim()) {
      setError("Please paste your verification token.");
      return;
    }

    setVerifyLoading(true);
    try {
      await hemoraFetch<{ success: boolean }>("/api/auth/verify-email", {
        method: "POST",
        auth: false,
        body: { token: token.trim() },
      });
      if (isAuthenticated) {
        await refreshUser().catch(() => {});
      }
      setVerified(true);
    } catch (err: any) {
      setError(err?.message || "Verification failed. Please check your token.");
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleResend() {
    setError(null);
    setMessage(null);
    const trimmedEmail = email.trim();
    if (!isAuthenticated && !trimmedEmail) {
      setError("Enter your email address to resend the verification link.");
      return;
    }

    setResendLoading(true);
    try {
      const res = await hemoraFetch<{ message: string }>("/api/auth/resend-verification", {
        method: "POST",
        auth: isAuthenticated,
        body: trimmedEmail ? { email: trimmedEmail } : {},
      });
      setMessage(
        res?.message || "If an unverified account exists, a verification link was sent."
      );
    } catch (err: any) {
      setError(err?.message || "Could not resend verification email.");
    } finally {
      setResendLoading(false);
    }
  }

  return (
    <Screen>
      <Text style={Typography.title}>Verify your email</Text>
      <Text style={styles.subtitle}>
        Paste the verification token sent to your inbox to confirm your HEMORA account.
      </Text>

      <Card style={styles.card}>
        {verified ? (
          <View style={styles.successState}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={44} color={Colors.success} />
            </View>
            <Text style={Typography.heading}>Email Verified</Text>
            <Text style={styles.successBody}>
              Your email address has been confirmed. You are all set to continue using HEMORA.
            </Text>
            <Button
              title={isAuthenticated ? "Return to App" : "Go to Sign In"}
              onPress={() =>
                router.replace(isAuthenticated ? "/(home)/settings" : "/(auth)/sign-in")
              }
              style={styles.fullWidth}
            />
          </View>
        ) : (
          <>
            <Input
              label="Verification Token"
              value={token}
              onChangeText={setToken}
              placeholder="Paste verification token"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={Colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            {message ? (
              <View style={styles.infoBox}>
                <Ionicons name="mail-outline" size={16} color={Colors.success} />
                <Text style={styles.infoText}>{message}</Text>
              </View>
            ) : null}

            <Button
              title="Verify Email"
              onPress={handleVerify}
              loading={verifyLoading}
            />
          </>
        )}
      </Card>

      {!verified ? (
        <Card style={styles.card}>
          <Text style={Typography.subheading}>Didn't receive a token?</Text>
          <Input
            label="Account Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@hemora.zm"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Button
            title="Resend Verification Email"
            variant="secondary"
            onPress={handleResend}
            loading={resendLoading}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 14, color: Colors.textSecondary, marginTop: -Spacing.xs },
  card: { gap: Spacing.md, marginTop: Spacing.xs },
  successState: { alignItems: "center", gap: Spacing.sm, paddingVertical: Spacing.sm },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    backgroundColor: Colors.successBg,
    alignItems: "center",
    justifyContent: "center",
  },
  successBody: { fontSize: 14, color: Colors.textSecondary, textAlign: "center", lineHeight: 20 },
  fullWidth: { alignSelf: "stretch", marginTop: Spacing.xs },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dangerBg,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  errorText: { fontSize: 13, color: Colors.danger, flex: 1 },
  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.successBg,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  infoText: { fontSize: 13, color: Colors.success, flex: 1 },
});
