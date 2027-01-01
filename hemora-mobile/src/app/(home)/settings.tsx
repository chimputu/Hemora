import React, { useState } from "react";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useMutation } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { Badge, Button, Card, Input, Screen } from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { BLOOD_GROUP_LABELS, Colors, Radius, Spacing, Typography } from "@/constants/theme";

const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export default function SettingsScreen() {
  const { user, signOut, refreshUser } = useAuth();
  const router = useRouter();

  const [whatsappNumber, setWhatsappNumber] = useState(user?.whatsappNumber ?? "");
  const [location, setLocation] = useState(user?.location ?? "");
  const [age, setAge] = useState(user?.age ? String(user.age) : "");
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [ageError, setAgeError] = useState<string | undefined>();

  function validateForm(): boolean {
    let valid = true;
    const trimmedPhone = whatsappNumber.trim();
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setPhoneError("Enter a valid phone number (e.g. +260 97 1234567)");
      valid = false;
    } else {
      setPhoneError(undefined);
    }

    const trimmedAge = age.trim();
    if (trimmedAge && (!/^\d+$/.test(trimmedAge) || Number(trimmedAge) < 16 || Number(trimmedAge) > 100)) {
      setAgeError("Age must be a number between 16 and 100");
      valid = false;
    } else {
      setAgeError(undefined);
    }

    return valid;
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (avatarUri) {
        const formData = new FormData();
        formData.append("whatsappNumber", whatsappNumber.trim());
        formData.append("location", location.trim());
        if (age.trim()) formData.append("age", age.trim());
        formData.append("avatar", {
          uri: avatarUri,
          name: "avatar.jpg",
          type: "image/jpeg",
        } as any);
        return hemoraFetch("/api/hemora/users/profile", {
          method: "PUT",
          body: formData,
          timeoutMs: 30_000,
        });
      }

      return hemoraFetch("/api/hemora/users/profile", {
        method: "PUT",
        body: {
          whatsappNumber: whatsappNumber.trim(),
          location: location.trim(),
          ...(age.trim() ? { age: age.trim() } : {}),
        },
      });
    },
    onSuccess: async () => {
      setAvatarUri(null);
      await refreshUser();
      Alert.alert("Saved", "Your profile has been updated.");
    },
    onError: (err: any) => Alert.alert("Update Failed", err?.message || "Could not update profile"),
  });

  function handleSave() {
    if (!validateForm()) return;
    saveMutation.mutate();
  }

  function handleSignOut() {
    Alert.alert("Sign Out", "Are you sure you want to sign out of HEMORA?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: () => signOut() },
    ]);
  }

  async function pickAvatar() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission required", "Allow photo access to change your avatar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setAvatarUri(result.assets[0].uri);
    }
  }

  const displayAvatar = avatarUri || user?.avatarUrl || user?.image || null;

  return (
    <Screen>
      <Card style={styles.profileCard}>
        <Pressable onPress={pickAvatar} style={styles.avatarWrap}>
          <View style={styles.avatarFrame}>
            {displayAvatar ? (
              <Image source={{ uri: displayAvatar }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Ionicons name="person" size={32} color={Colors.primary} />
              </View>
            )}
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={12} color={Colors.white} />
            </View>
          </View>
          <Text style={styles.changePhoto}>
            {avatarUri ? "Photo selected" : "Change Photo"}
          </Text>
        </Pressable>

        <View style={styles.profileInfo}>
          <Text style={Typography.heading} numberOfLines={1}>
            {user?.name || "HEMORA User"}
          </Text>
          <Text style={styles.email} numberOfLines={1}>
            {user?.email}
          </Text>
          <View style={styles.badges}>
            <Badge label={user?.role ?? "USER"} tone="primary" />
            {user?.bloodGroup ? (
              <Badge label={BLOOD_GROUP_LABELS[user.bloodGroup]} tone="info" />
            ) : null}
            <Badge
              label={user?.emailVerified ? "Verified" : "Unverified"}
              tone={user?.emailVerified ? "success" : "warning"}
            />
          </View>
        </View>
      </Card>

      {avatarUri ? (
        <Card style={styles.avatarNotice}>
          <Ionicons name="image-outline" size={18} color={Colors.info} />
          <Text style={styles.avatarNoticeText}>
            New avatar ready. Tap Save Changes to upload.
          </Text>
          <Pressable onPress={() => setAvatarUri(null)}>
            <Text style={styles.discardText}>Discard</Text>
          </Pressable>
        </Card>
      ) : null}

      {!user?.emailVerified ? (
        <Card style={styles.verifyBanner}>
          <View style={styles.verifyRow}>
            <Ionicons name="mail-unread-outline" size={20} color={Colors.warning} />
            <View style={styles.verifyCopy}>
              <Text style={styles.verifyTitle}>Email not verified</Text>
              <Text style={styles.verifyDesc}>
                Verify your email address to secure your account and receive alerts.
              </Text>
            </View>
          </View>
          <Button
            title="Verify Email Now"
            variant="secondary"
            onPress={() => router.push("/(auth)/verify-email")}
          />
        </Card>
      ) : null}

      <Card style={styles.form}>
        <Text style={Typography.subheading}>Update Profile</Text>
        <Input
          label="WhatsApp Number"
          value={whatsappNumber}
          onChangeText={(text) => {
            setWhatsappNumber(text);
            if (phoneError) setPhoneError(undefined);
          }}
          placeholder="+260 97 ..."
          keyboardType="phone-pad"
          error={phoneError}
        />
        <Input
          label="Location"
          value={location}
          onChangeText={setLocation}
          placeholder="Lusaka, Zambia"
        />
        <Input
          label="Age"
          value={age}
          onChangeText={(text) => {
            setAge(text);
            if (ageError) setAgeError(undefined);
          }}
          placeholder="e.g. 24"
          keyboardType="number-pad"
          error={ageError}
        />
        <Button
          title="Save Changes"
          onPress={handleSave}
          loading={saveMutation.isPending}
        />
      </Card>

      <Card style={styles.accountSummary}>
        <Text style={Typography.subheading}>Account Summary</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Eligibility</Text>
          <Badge
            label={user?.eligible ? "Eligible Donor" : "Not Eligible"}
            tone={user?.eligible ? "success" : "neutral"}
          />
        </View>
        {user?.facilityId ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Assigned Facility</Text>
            <Pressable onPress={() => router.push(`/facilities/${user.facilityId}`)}>
              <Text style={styles.facilityLink}>View Facility →</Text>
            </Pressable>
          </View>
        ) : null}
        {user?.createdAt ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Member Since</Text>
            <Text style={styles.summaryValue}>
              {new Date(user.createdAt).toLocaleDateString()}
            </Text>
          </View>
        ) : null}
      </Card>

      <Button title="Sign Out" variant="danger" onPress={handleSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: "row", alignItems: "center", gap: Spacing.lg },
  avatarWrap: { alignItems: "center", gap: 4 },
  avatarFrame: { position: "relative" },
  avatar: { width: 68, height: 68, borderRadius: Radius.full },
  avatarPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  changePhoto: { fontSize: 11, fontWeight: "600", color: Colors.primary },
  profileInfo: { flex: 1, gap: 4 },
  email: { fontSize: 13, color: Colors.textSecondary },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs, marginTop: 2 },
  avatarNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.infoBg,
    borderColor: Colors.info,
    padding: Spacing.md,
  },
  avatarNoticeText: { flex: 1, fontSize: 12, color: Colors.info, fontWeight: "600" },
  discardText: { fontSize: 12, color: Colors.danger, fontWeight: "700" },
  verifyBanner: {
    gap: Spacing.sm,
    backgroundColor: Colors.warningBg,
    borderColor: Colors.warning,
  },
  verifyRow: { flexDirection: "row", alignItems: "flex-start", gap: Spacing.sm },
  verifyCopy: { flex: 1, gap: 2 },
  verifyTitle: { fontSize: 14, fontWeight: "700", color: Colors.warning },
  verifyDesc: { fontSize: 12, color: Colors.textSecondary, lineHeight: 17 },
  form: { gap: Spacing.md },
  accountSummary: { gap: Spacing.sm },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
  },
  summaryLabel: { fontSize: 13, color: Colors.textSecondary },
  summaryValue: { fontSize: 13, fontWeight: "600", color: Colors.text },
  facilityLink: { fontSize: 13, fontWeight: "700", color: Colors.primary },
});
