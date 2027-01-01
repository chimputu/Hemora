import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { z } from "zod";
import { Button, Card, Input, Screen } from "@/components/ui";
import { useAuth } from "@/lib/auth-client";
import { ALL_BLOOD_GROUPS, type BloodGroup } from "@/types/api";
import { BLOOD_GROUP_LABELS, Colors, Radius, Spacing, Typography } from "@/constants/theme";

const schema = z.object({
  name: z.string().min(2, "Full name is required"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phoneNumber: z.string().optional(),
  location: z.string().optional(),
  age: z
    .string()
    .optional()
    .refine(
      (v) => !v || (/^\d+$/.test(v) && Number(v) >= 16 && Number(v) <= 100),
      "Age must be between 16 and 100"
    ),
});

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("O_POS");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [location, setLocation] = useState("");
  const [age, setAge] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    setError(null);
    const parsed = schema.safeParse({
      name: name.trim(),
      email: email.trim(),
      password,
      phoneNumber: phoneNumber.trim() || undefined,
      location: location.trim() || undefined,
      age: age.trim() || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    setLoading(true);
    try {
      await signUp({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        bloodGroup,
        phoneNumber: parsed.data.phoneNumber,
        location: parsed.data.location,
        age: parsed.data.age ? Number(parsed.data.age) : undefined,
      });
      router.replace("/(home)");
    } catch (err: any) {
      setError(err?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Text style={Typography.title}>Join HEMORA</Text>
      <Text style={styles.subtitle}>Register as a blood donor</Text>

      <Card style={styles.form}>
        <Input label="Full Name" value={name} onChangeText={setName} placeholder="Jane Banda" />
        <Input
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              style={styles.passwordInput}
              value={password}
              onChangeText={setPassword}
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

        <View style={styles.groupBlock}>
          <Text style={styles.label}>Blood Group</Text>
          <View style={styles.chipRow}>
            {ALL_BLOOD_GROUPS.map((bg) => {
              const selected = bg === bloodGroup;
              return (
                <Pressable
                  key={bg}
                  onPress={() => setBloodGroup(bg)}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {BLOOD_GROUP_LABELS[bg]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Input
          label="Phone Number (optional)"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          placeholder="+260 97 ..."
          keyboardType="phone-pad"
        />
        <Input
          label="Location (optional)"
          value={location}
          onChangeText={setLocation}
          placeholder="Lusaka, Kabwe, Ndola..."
        />
        <Input
          label="Age (optional)"
          value={age}
          onChangeText={setAge}
          placeholder="e.g. 24"
          keyboardType="number-pad"
        />

        {error ? (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={Colors.danger} />
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : null}

        <Button title="Create Account" onPress={handleSubmit} loading={loading} />
      </Card>

      <Pressable onPress={() => router.push("/(auth)/sign-in")}>
        <Text style={styles.footerLink}>
          Already have an account? <Text style={styles.linkBold}>Sign in</Text>
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontSize: 14, color: Colors.textSecondary, marginTop: -Spacing.xs },
  form: { gap: Spacing.md, marginTop: Spacing.sm },
  inputGroup: { gap: Spacing.xs },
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
  groupBlock: { gap: Spacing.xs },
  label: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  chipTextSelected: { color: Colors.white },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    backgroundColor: Colors.dangerBg,
    padding: Spacing.sm,
    borderRadius: Radius.md,
  },
  error: { color: Colors.danger, fontSize: 13, flex: 1 },
  footerLink: {
    textAlign: "center",
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  linkBold: { color: Colors.primary, fontWeight: "700" },
});
