import React, { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import {
  ALL_BLOOD_GROUPS,
  type BloodGroup,
  type Campaign,
} from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  Colors,
  Radius,
  Spacing,
  Typography,
} from "@/constants/theme";

type NotificationType = "info" | "urgent" | "emergency";
const NOTIFICATION_TYPES: NotificationType[] = ["info", "urgent", "emergency"];

interface PickedImage {
  uri: string;
  name: string;
  type: string;
}

export default function CampaignsAdminScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canCreate = hasPermission(user?.role, "campaign", "create");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "ALL">("ALL");
  const [targetUnits, setTargetUnits] = useState("20");
  const [locationName, setLocationName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notificationType, setNotificationType] = useState<NotificationType>("info");
  const [pickedImage, setPickedImage] = useState<PickedImage | null>(null);
  const [showForm, setShowForm] = useState(true);

  const campaignsQuery = useQuery({
    queryKey: ["campaigns"],
    queryFn: () => hemoraFetch<Campaign[]>("/api/hemora/campaigns"),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const trimmedTitle = title.trim();
      const parsedUnits = Number(targetUnits);
      const safeUnits = Number.isFinite(parsedUnits) && parsedUnits > 0 ? Math.floor(parsedUnits) : 10;

      if (pickedImage) {
        const formData = new FormData();
        formData.append("title", trimmedTitle);
        if (description.trim()) formData.append("description", description.trim());
        if (bloodGroup !== "ALL") formData.append("bloodGroup", bloodGroup);
        formData.append("targetUnits", String(safeUnits));
        if (locationName.trim()) formData.append("locationName", locationName.trim());
        if (contactName.trim()) formData.append("contactName", contactName.trim());
        if (contactPhone.trim()) formData.append("contactPhone", contactPhone.trim());
        formData.append("notificationType", notificationType);
        formData.append("image", {
          uri: pickedImage.uri,
          name: pickedImage.name,
          type: pickedImage.type,
        } as any);

        return hemoraFetch<Campaign>("/api/hemora/campaigns", {
          method: "POST",
          body: formData,
        });
      }

      return hemoraFetch<Campaign>("/api/hemora/campaigns", {
        method: "POST",
        body: {
          title: trimmedTitle,
          description: description.trim() || undefined,
          bloodGroup: bloodGroup === "ALL" ? undefined : bloodGroup,
          targetUnits: safeUnits,
          locationName: locationName.trim() || undefined,
          contactName: contactName.trim() || undefined,
          contactPhone: contactPhone.trim() || undefined,
          notificationType,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counts"] });
      queryClient.invalidateQueries({ queryKey: ["stats"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      setTitle("");
      setDescription("");
      setBloodGroup("ALL");
      setTargetUnits("20");
      setLocationName("");
      setContactName("");
      setContactPhone("");
      setNotificationType("info");
      setPickedImage(null);
      Alert.alert("Campaign Launched", "Your blood drive campaign is now active.");
    },
    onError: (err: any) => {
      Alert.alert("Create Failed", err?.message || "Could not create campaign.");
    },
  });

  const handlePickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission Needed",
        "Please grant photo library access to attach a campaign banner image."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      const asset = result.assets[0];
      const fileName = asset.fileName || `campaign-${Date.now()}.jpg`;
      const mimeType = asset.mimeType || "image/jpeg";
      setPickedImage({
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      });
    }
  };

  const handleSubmit = () => {
    if (!title.trim()) {
      Alert.alert("Title Required", "Please enter a campaign title.");
      return;
    }
    createMutation.mutate();
  };

  if (campaignsQuery.isLoading) {
    return <LoadingView label="Loading campaigns..." />;
  }

  const campaigns = campaignsQuery.data ?? [];

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={campaignsQuery.isRefetching}
          onRefresh={() => campaignsQuery.refetch()}
          tintColor={Colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.title}>Campaigns</Text>
          <Text style={styles.subtitle}>Create & manage donor drives</Text>
        </View>
        {canCreate ? (
          <Button
            title={showForm ? "Hide Form" : "+ New Drive"}
            variant={showForm ? "ghost" : "primary"}
            onPress={() => setShowForm((v) => !v)}
            style={styles.toggleBtn}
          />
        ) : null}
      </View>

      {campaignsQuery.error ? (
        <ErrorBanner
          message={campaignsQuery.error.message}
          onRetry={() => campaignsQuery.refetch()}
        />
      ) : null}

      {canCreate && showForm ? (
        <Card style={styles.formCard}>
          <Text style={Typography.subheading}>Create Campaign</Text>

          <Input
            label="Title *"
            placeholder="e.g. Lusaka Central Emergency Drive"
            value={title}
            onChangeText={setTitle}
          />

          <Input
            label="Description"
            placeholder="Details about the blood drive..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
            style={styles.textArea}
          />

          <Text style={styles.chipLabel}>Blood Group (Optional)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <Pressable
              onPress={() => setBloodGroup("ALL")}
              style={[styles.chip, bloodGroup === "ALL" && styles.chipActive]}
            >
              <Text style={[styles.chipText, bloodGroup === "ALL" && styles.chipTextActive]}>
                All Groups
              </Text>
            </Pressable>
            {ALL_BLOOD_GROUPS.map((bg) => (
              <Pressable
                key={bg}
                onPress={() => setBloodGroup(bg)}
                style={[styles.chip, bloodGroup === bg && styles.chipActive]}
              >
                <Text style={[styles.chipText, bloodGroup === bg && styles.chipTextActive]}>
                  {BLOOD_GROUP_LABELS[bg]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.twoCol}>
            <View style={styles.flex}>
              <Input
                label="Target Units"
                keyboardType="number-pad"
                placeholder="20"
                value={targetUnits}
                onChangeText={setTargetUnits}
              />
            </View>
            <View style={styles.flex}>
              <Input
                label="Location Name"
                placeholder="e.g. UTH Main Hall"
                value={locationName}
                onChangeText={setLocationName}
              />
            </View>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.flex}>
              <Input
                label="Contact Name"
                placeholder="Coordinator name"
                value={contactName}
                onChangeText={setContactName}
              />
            </View>
            <View style={styles.flex}>
              <Input
                label="Contact Phone"
                keyboardType="phone-pad"
                placeholder="+260..."
                value={contactPhone}
                onChangeText={setContactPhone}
              />
            </View>
          </View>

          <Text style={styles.chipLabel}>Notification Priority</Text>
          <View style={styles.priorityRow}>
            {NOTIFICATION_TYPES.map((nt) => {
              const active = notificationType === nt;
              const activeBg =
                nt === "emergency"
                  ? Colors.danger
                  : nt === "urgent"
                    ? Colors.warning
                    : Colors.info;
              return (
                <Pressable
                  key={nt}
                  onPress={() => setNotificationType(nt)}
                  style={[
                    styles.priorityChip,
                    active && { backgroundColor: activeBg, borderColor: activeBg },
                  ]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {nt.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.imageSection}>
            <Text style={styles.chipLabel}>Banner Image (Optional)</Text>
            {pickedImage ? (
              <View style={styles.previewWrap}>
                <Image source={{ uri: pickedImage.uri }} style={styles.previewImage} />
                <Pressable
                  onPress={() => setPickedImage(null)}
                  style={styles.removeImageBtn}
                >
                  <Ionicons name="close-circle" size={24} color={Colors.white} />
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={handlePickImage} style={styles.imagePickerBtn}>
                <Ionicons name="image-outline" size={20} color={Colors.primary} />
                <Text style={styles.imagePickerText}>Pick Campaign Image</Text>
              </Pressable>
            )}
          </View>

          <Button
            title="Launch Campaign"
            onPress={handleSubmit}
            loading={createMutation.isPending}
          />
        </Card>
      ) : null}

      <SectionHeader title={`Existing Campaigns (${campaigns.length})`} />

      {campaigns.length === 0 ? (
        <EmptyState
          icon="megaphone-outline"
          title="No campaigns yet"
          subtitle="Create your first blood drive campaign above."
        />
      ) : (
        campaigns.map((c) => {
          const priorityTone =
            c.notificationType === "emergency"
              ? "danger"
              : c.notificationType === "urgent"
                ? "warning"
                : "info";
          return (
            <Pressable key={c.id} onPress={() => router.push(`/campaigns/${c.id}`)}>
              <Card style={styles.campaignCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.campaignTitle} numberOfLines={1}>
                    {c.title}
                  </Text>
                  <Badge
                    label={c.status}
                    tone={c.status === "ACTIVE" ? "success" : "neutral"}
                  />
                </View>

                {c.description ? (
                  <Text style={styles.campaignDesc} numberOfLines={2}>
                    {c.description}
                  </Text>
                ) : null}

                <View style={styles.metaRow}>
                  <Badge
                    label={c.bloodGroup ? BLOOD_GROUP_LABELS[c.bloodGroup] : "ALL"}
                    tone="primary"
                  />
                  {c.notificationType ? (
                    <Badge label={c.notificationType.toUpperCase()} tone={priorityTone} />
                  ) : null}
                  <Text style={styles.metaText} numberOfLines={1}>
                    {c.locationName || c.location || "Location TBA"} • {c.targetUnits} units
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  headerText: { flex: 1 },
  subtitle: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  toggleBtn: { height: 38, paddingHorizontal: Spacing.md },
  formCard: { gap: Spacing.sm },
  textArea: { height: 80, paddingTop: Spacing.sm, textAlignVertical: "top" },
  twoCol: { flexDirection: "row", gap: Spacing.sm },
  flex: { flex: 1 },
  chipLabel: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary, marginTop: 2 },
  chipRow: { gap: Spacing.xs, paddingVertical: 4 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  priorityRow: { flexDirection: "row", gap: Spacing.sm },
  priorityChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: "center",
  },
  imageSection: { gap: Spacing.xs },
  imagePickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.primaryLight,
  },
  imagePickerText: { fontSize: 13, fontWeight: "600", color: Colors.primary },
  previewWrap: { position: "relative", borderRadius: Radius.md, overflow: "hidden" },
  previewImage: { width: "100%", height: 150, borderRadius: Radius.md },
  removeImageBtn: {
    position: "absolute",
    top: Spacing.xs,
    right: Spacing.xs,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: Radius.full,
  },
  campaignCard: { gap: Spacing.xs },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: Spacing.sm },
  campaignTitle: { fontSize: 15, fontWeight: "700", color: Colors.text, flex: 1 },
  campaignDesc: { fontSize: 13, color: Colors.textSecondary },
  metaRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, marginTop: 4, flexWrap: "wrap" },
  metaText: { fontSize: 12, color: Colors.textMuted, flex: 1 },
});
