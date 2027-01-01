import React, { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";
import { Button, Card, Input, Screen } from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { Colors, Spacing, Typography } from "@/constants/theme";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError(null);
    setMessage(null);
    if (!email.trim()) {
      setError("Please enter your email address");
      return;
    }

    setLoading(true);
    try {
      const res = await hemoraFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        auth: false,
        body: { email: email.trim() },
      });
      setMessage(res.message);
    } catch (err: any) {
      setError(err?.message || "Failed to send reset link");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Text style={Typography.title}>Reset your password</Text>
      <Text style={styles.subtitle}>
        Enter the email linked to your account and we will send a reset token.
      </Text>

      <Card style={styles.form}>
        <Input
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@hemora.zm"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {message ? <Text style={styles.success}>{message}</Text> : null}
        <Button title="Send Reset Link" onPress={handleSubmit} loading={loading} />
        <Button
          title="I already have a token"
          variant="ghost"
          onPress={() => router.push("/(auth)/reset-password")}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 14, color: Colors.textSecondary },
  form: { gap: Spacing.md, marginTop: Spacing.sm },
  error: { color: Colors.danger, fontSize: 13 },
  success: { color: Colors.success, fontSize: 13 },
});
