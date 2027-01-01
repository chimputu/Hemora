import React, { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  ALL_ROLES,
  type BloodGroup,
  type UserRole,
  type UserSummary,
} from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  Colors,
  Radius,
  Spacing,
  Typography,
} from "@/constants/theme";

const ROLE_TONE: Record<UserRole, "primary" | "info" | "success" | "warning" | "neutral"> = {
  ADMIN: "primary",
  MANAGER: "warning",
  DOCTOR: "info",
  NURSE: "success",
  DONOR: "neutral",
};

export default function UsersAdminScreen() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const canList = hasPermission(currentUser?.role, "user", "list");
  const canCreate = hasPermission(currentUser?.role, "user", "create");
  const canSetRole = hasPermission(currentUser?.role, "user", "set-role");
  const canDelete = hasPermission(currentUser?.role, "user", "delete");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole>("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Create user form state
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("DONOR");
  const [newBloodGroup, setNewBloodGroup] = useState<BloodGroup | "NONE">("NONE");

  const usersQuery = useQuery({
    queryKey: ["users"],
    queryFn: () => hemoraFetch<UserSummary[]>("/api/hemora/users"),
    enabled: canList,
  });

  const invalidateUserQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["users"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-counts"] });
    queryClient.invalidateQueries({ queryKey: ["stats"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      hemoraFetch<UserSummary>("/api/hemora/users", {
        method: "POST",
        body: {
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword || undefined,
          role: newRole,
          bloodGroup: newBloodGroup === "NONE" ? undefined : newBloodGroup,
        },
      }),
    onSuccess: () => {
      invalidateUserQueries();
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("DONOR");
      setNewBloodGroup("NONE");
      setShowForm(false);
      Alert.alert("User Created", "The new user account has been added.");
    },
    onError: (err: any) =>
      Alert.alert("Create Failed", err?.message || "Could not create user."),
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) =>
      hemoraFetch<UserSummary>(`/api/hemora/users/${id}`, {
        method: "PUT",
        body: { role },
      }),
    onSuccess: () => {
      invalidateUserQueries();
      setEditingUserId(null);
    },
    onError: (err: any) =>
      Alert.alert("Role Update Failed", err?.message || "Could not update user role."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      hemoraFetch(`/api/hemora/users/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      invalidateUserQueries();
      Alert.alert("Deleted", "User account removed.");
    },
    onError: (err: any) =>
      Alert.alert("Delete Failed", err?.message || "Could not delete user."),
  });

  const users = usersQuery.data ?? [];

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  if (!canList) {
    return (
      <Screen>
        <EmptyState
          icon="lock-closed-outline"
          title="Admin Access Required"
          subtitle="You do not have permission to view or manage user accounts."
        />
      </Screen>
    );
  }

  const handleCreateUser = () => {
    if (!newName.trim() || !newEmail.trim()) {
      Alert.alert("Missing Fields", "Name and email are required.");
      return;
    }
    createMutation.mutate();
  };

  const confirmDelete = (target: UserSummary) => {
    if (target.id === currentUser?.id) {
      Alert.alert("Not Allowed", "You cannot delete your own account.");
      return;
    }
    Alert.alert(
      "Delete User",
      `Are you sure you want to permanently delete ${target.name} (${target.email})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => deleteMutation.mutate(target.id),
        },
      ]
    );
  };

  if (usersQuery.isLoading) {
    return <LoadingView label="Loading users..." />;
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={usersQuery.isRefetching}
          onRefresh={() => usersQuery.refetch()}
          tintColor={Colors.primary}
        />
      }
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={Typography.title}>Users</Text>
          <Text style={styles.subtitle}>Roles, accounts & access</Text>
        </View>
        {canCreate ? (
          <Button
            title={showForm ? "Close" : "+ New User"}
            variant={showForm ? "ghost" : "primary"}
            onPress={() => setShowForm((v) => !v)}
            style={styles.headerBtn}
          />
        ) : null}
      </View>

      {usersQuery.error ? (
        <ErrorBanner
          message={usersQuery.error.message}
          onRetry={() => usersQuery.refetch()}
        />
      ) : null}

      {canCreate && showForm ? (
        <Card style={styles.formCard}>
          <Text style={Typography.subheading}>Create New User</Text>

          <Input
            label="Full Name *"
            placeholder="e.g. Dr. Chanda Mulenga"
            value={newName}
            onChangeText={setNewName}
          />
          <Input
            label="Email *"
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="user@hemora.org"
            value={newEmail}
            onChangeText={setNewEmail}
          />
          <Input
            label="Password (Optional)"
            secureTextEntry
            placeholder="Temporary password"
            value={newPassword}
            onChangeText={setNewPassword}
          />

          <Text style={styles.chipLabel}>Role</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {ALL_ROLES.map((r) => (
              <Pressable
                key={r}
                onPress={() => setNewRole(r)}
                style={[styles.chip, newRole === r && styles.chipActive]}
              >
                <Text style={[styles.chipText, newRole === r && styles.chipTextActive]}>
                  {r}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.chipLabel}>Blood Group (Optional)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <Pressable
              onPress={() => setNewBloodGroup("NONE")}
              style={[styles.chip, newBloodGroup === "NONE" && styles.chipActive]}
            >
              <Text style={[styles.chipText, newBloodGroup === "NONE" && styles.chipTextActive]}>
                None
              </Text>
            </Pressable>
            {ALL_BLOOD_GROUPS.map((bg) => (
              <Pressable
                key={bg}
                onPress={() => setNewBloodGroup(bg)}
                style={[styles.chip, newBloodGroup === bg && styles.chipActive]}
              >
                <Text style={[styles.chipText, newBloodGroup === bg && styles.chipTextActive]}>
                  {BLOOD_GROUP_LABELS[bg]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <Button
            title="Create User"
            onPress={handleCreateUser}
            loading={createMutation.isPending}
          />
        </Card>
      ) : null}

      <Input
        label="Search Users"
        placeholder="Search by name or email..."
        autoCapitalize="none"
        value={search}
        onChangeText={setSearch}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Pressable
          onPress={() => setRoleFilter("ALL")}
          style={[styles.chip, roleFilter === "ALL" && styles.chipActive]}
        >
          <Text style={[styles.chipText, roleFilter === "ALL" && styles.chipTextActive]}>
            All ({users.length})
          </Text>
        </Pressable>
        {ALL_ROLES.map((r) => (
          <Pressable
            key={r}
            onPress={() => setRoleFilter(r)}
            style={[styles.chip, roleFilter === r && styles.chipActive]}
          >
            <Text style={[styles.chipText, roleFilter === r && styles.chipTextActive]}>
              {r}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <SectionHeader
        title={`Accounts (${filteredUsers.length})`}
        actionLabel={search || roleFilter !== "ALL" ? "Reset" : undefined}
        onAction={() => {
          setSearch("");
          setRoleFilter("ALL");
        }}
      />

      {filteredUsers.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No matching users"
          subtitle="Try adjusting your search query or role filter."
        />
      ) : (
        filteredUsers.map((u) => {
          const isSelf = u.id === currentUser?.id;
          const isEditingRole = editingUserId === u.id;
          const isUpdatingThis =
            roleMutation.isPending && roleMutation.variables?.id === u.id;
          const isDeletingThis =
            deleteMutation.isPending && deleteMutation.variables === u.id;

          return (
            <Card key={u.id} style={styles.userCard}>
              <View style={styles.rowBetween}>
                <View style={styles.userInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.userName} numberOfLines={1}>
                      {u.name}
                    </Text>
                    {isSelf ? <Badge label="YOU" tone="info" /> : null}
                  </View>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {u.email}
                  </Text>
                </View>

                <Badge label={u.role} tone={ROLE_TONE[u.role]} />
              </View>

              <View style={styles.metaRow}>
                {u.bloodGroup ? (
                  <Badge label={BLOOD_GROUP_LABELS[u.bloodGroup]} tone="primary" />
                ) : null}
                {u.location ? (
                  <Text style={styles.metaText}>{u.location}</Text>
                ) : null}
              </View>

              {!isSelf && (canSetRole || canDelete) ? (
                <View style={styles.actionsRow}>
                  {canSetRole ? (
                    <Pressable
                      onPress={() =>
                        setEditingUserId(isEditingRole ? null : u.id)
                      }
                      style={styles.actionBtn}
                    >
                      <Ionicons
                        name="shield-checkmark-outline"
                        size={15}
                        color={Colors.info}
                      />
                      <Text style={[styles.actionText, { color: Colors.info }]}>
                        {isEditingRole ? "Close Roles" : "Change Role"}
                      </Text>
                    </Pressable>
                  ) : null}

                  {canDelete ? (
                    <Pressable
                      disabled={isDeletingThis}
                      onPress={() => confirmDelete(u)}
                      style={[
                        styles.actionBtn,
                        styles.deleteBtn,
                        isDeletingThis && { opacity: 0.5 },
                      ]}
                    >
                      <Ionicons name="trash-outline" size={15} color={Colors.danger} />
                      <Text style={[styles.actionText, { color: Colors.danger }]}>
                        {isDeletingThis ? "Deleting..." : "Delete"}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}

              {!isSelf && isEditingRole && canSetRole ? (
                <View style={styles.rolePickerWrap}>
                  <Text style={styles.chipLabel}>Select New Role</Text>
                  <View style={styles.rolePickerRow}>
                    {ALL_ROLES.map((r) => {
                      const active = u.role === r;
                      return (
                        <Pressable
                          key={r}
                          disabled={isUpdatingThis || active}
                          onPress={() => roleMutation.mutate({ id: u.id, role: r })}
                          style={[
                            styles.rolePill,
                            active && styles.rolePillActive,
                            isUpdatingThis && { opacity: 0.5 },
                          ]}
                        >
                          <Text
                            style={[
                              styles.rolePillText,
                              active && styles.chipTextActive,
                            ]}
                          >
                            {r}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </Card>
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
  headerBtn: { height: 38, paddingHorizontal: Spacing.md },
  formCard: { gap: Spacing.sm },
  chipLabel: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary, marginTop: 2 },
  chipRow: { gap: Spacing.xs, paddingVertical: 4 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  userCard: { gap: Spacing.xs },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: Spacing.sm,
  },
  userInfo: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs },
  userName: { fontSize: 15, fontWeight: "700", color: Colors.text, flexShrink: 1 },
  userEmail: { fontSize: 12, color: Colors.textMuted },
  metaRow: { flexDirection: "row", alignItems: "center", gap: Spacing.xs, marginTop: 2 },
  metaText: { fontSize: 12, color: Colors.textSecondary },
  actionsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 7,
    borderRadius: Radius.md,
    backgroundColor: Colors.infoBg,
  },
  deleteBtn: { backgroundColor: Colors.dangerBg },
  actionText: { fontSize: 12, fontWeight: "700" },
  rolePickerWrap: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: Spacing.xs,
  },
  rolePickerRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs },
  rolePill: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rolePillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  rolePillText: { fontSize: 11, fontWeight: "700", color: Colors.textSecondary },
});
