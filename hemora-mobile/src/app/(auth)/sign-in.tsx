import React, { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { z } from "zod";
import { Button, Card, Input, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth-client";
import { Colors, Radius, Spacing, Typography } from "@/constants/theme";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export default function SignInScreen() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError(null);
    const parsed = schema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    setLoading(true);
    try {
      await signIn(parsed.data.email, parsed.data.password, rememberMe);
      router.replace("/(home)");
    } catch (err: any) {
      setError(err?.message || "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Text style={Typography.title}>Welcome back</Text>
      <Text style={styles.subtitle}>Sign in with your HEMORA account</Text>

      <Card style={styles.form}>
        <Input
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@hemora.zm"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Password</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter your password"
              placeholderTextColor={Colors.textMuted}
              secureTextEntry={!showPassword}
              autoComplete="password"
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

        <View style={styles.rememberRow}>
          <Text style={styles.rememberLabel}>Keep me signed in</Text>
          <Switch
            value={rememberMe}
            onValueChange={setRememberMe}
            trackColor={{ true: Colors.primary, false: Colors.border }}
          />
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={Colors.danger} />
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : null}

        <Button title="Sign In" onPress={handleSubmit} loading={loading} />

        <Pressable onPress={() => router.push("/(auth)/forgot-password")}>
          <Text style={styles.link}>Forgot password?</Text>
        </Pressable>
      </Card>

      <Pressable onPress={() => router.push("/(auth)/sign-up")}>
        <Text style={styles.footerLink}>
          New donor? <Text style={styles.linkBold}>Create an account</Text>
        </Text>
      </Pressable>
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
  rememberRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rememberLabel: { fontSize: 14, color: Colors.textSecondary },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dangerBg,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  error: { color: Colors.danger, fontSize: 13, flex: 1 },
  link: { color: Colors.primary, fontSize: 13, fontWeight: "600", textAlign: "center" },
  footerLink: {
    textAlign: "center",
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  linkBold: { color: Colors.primary, fontWeight: "700" },
});
