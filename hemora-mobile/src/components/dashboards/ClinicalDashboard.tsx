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
  BloodGroupPill,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingView,
  Screen,
  SectionHeader,
  StatCard,
} from "@/components/ui";
import { hemoraFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-client";
import { hasPermission } from "@/lib/permissions";
import {
  ALL_BLOOD_GROUPS,
  ALL_COMPONENTS,
  type BloodComponent,
  type BloodGroup,
  type BloodInventoryItem,
  type Requisition,
  type RequisitionStatus,
  type TransfusionLog,
  type Urgency,
} from "@/types/api";
import {
  BLOOD_GROUP_LABELS,
  COMPONENT_LABELS,
  Colors,
  getStatusTone,
  getUrgencyTone,
  Radius,
  Spacing,
  Typography,
} from "@/constants/theme";

type StatusFilter = "ALL" | RequisitionStatus;

const FILTER_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "DISPATCHED", label: "Dispatched" },
  { key: "REJECTED", label: "Rejected" },
];

export function ClinicalDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canApprove = hasPermission(user?.role, "requisition", "approve");
  const canReadTransfusions = hasPermission(user?.role, "transfusion", "read");
  const canCreateTransfusion = hasPermission(user?.role, "transfusion", "create");

  const [showForm, setShowForm] = useState(false);
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("O_POS");
  const [component, setComponent] = useState<BloodComponent>("WHOLE_BLOOD");
  const [unitsNeeded, setUnitsNeeded] = useState("2");
  const [urgency, setUrgency] = useState<Urgency>("ROUTINE");
  const [patientName, setPatientName] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [showTransfusionForm, setShowTransfusionForm] = useState(false);
  const [txPatientRef, setTxPatientRef] = useState("");
  const [txBloodGroup, setTxBloodGroup] = useState<BloodGroup>("O_POS");
  const [txComponent, setTxComponent] = useState<BloodComponent>("WHOLE_BLOOD");
  const [txUnitsUsed, setTxUnitsUsed] = useState("1");
  const [txVitalsStable, setTxVitalsStable] = useState(true);
  const [txNotes, setTxNotes] = useState("");

  const inventoryQuery = useQuery({
    queryKey: ["inventory"],
    queryFn: () => hemoraFetch<BloodInventoryItem[]>("/api/hemora/inventory"),
  });

  const requisitionsQuery = useQuery({
    queryKey: ["requisitions"],
    queryFn: () => hemoraFetch<Requisition[]>("/api/hemora/requisitions"),
  });

  const transfusionsQuery = useQuery({
    queryKey: ["transfusions"],
    queryFn: () => hemoraFetch<TransfusionLog[]>("/api/hemora/transfusions"),
    enabled: canReadTransfusions,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const parsedUnits = Number(unitsNeeded);
      if (!Number.isFinite(parsedUnits) || parsedUnits <= 0) {
        throw new Error("Please enter a valid number of units greater than 0.");
      }
      return hemoraFetch<Requisition>("/api/hemora/requisitions", {
        method: "POST",
        body: {
          bloodGroup,
          component,
          unitsNeeded: parsedUnits,
          urgency,
          patientName: patientName.trim() || undefined,
          facilityId: user?.facilityId || undefined,
        },
      });
    },
    onSuccess: () => {
      setShowForm(false);
      setPatientName("");
      setUnitsNeeded("2");
      setUrgency("ROUTINE");
      setComponent("WHOLE_BLOOD");
      queryClient.invalidateQueries({ queryKey: ["requisitions"] });
    },
    onError: (err: any) => Alert.alert("Error", err?.message || "Failed to create requisition"),
  });

  const transfusionMutation = useMutation({
    mutationFn: () => {
      const trimmedRef = txPatientRef.trim();
      if (!trimmedRef) {
        throw new Error("Patient reference is required.");
      }
      const parsedUnits = Number(txUnitsUsed);
      if (!Number.isInteger(parsedUnits) || parsedUnits <= 0) {
        throw new Error("Units used must be a positive whole number.");
      }
      return hemoraFetch<TransfusionLog>("/api/hemora/transfusions", {
        method: "POST",
        body: {
          patientRef: trimmedRef,
          bloodGroup: txBloodGroup,
          component: txComponent,
          unitsUsed: parsedUnits,
          vitalsStable: txVitalsStable,
          notes: txNotes.trim() || undefined,
        },
      });
    },
    onSuccess: () => {
      setShowTransfusionForm(false);
      setTxPatientRef("");
      setTxBloodGroup("O_POS");
      setTxComponent("WHOLE_BLOOD");
      setTxUnitsUsed("1");
      setTxVitalsStable(true);
      setTxNotes("");
      queryClient.invalidateQueries({ queryKey: ["transfusions"] });
    },
    onError: (err: any) => Alert.alert("Error", err?.message || "Failed to log transfusion"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "APPROVED" | "REJECTED" }) =>
      hemoraFetch(`/api/hemora/requisitions/${id}/status`, {
        method: "PATCH",
        body: { status },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["requisitions"] }),
    onError: (err: any) => Alert.alert("Error", err?.message || "Failed to update requisition"),
  });

  const onRefresh = () => {
    inventoryQuery.refetch();
    requisitionsQuery.refetch();
    if (canReadTransfusions) {
      transfusionsQuery.refetch();
    }
  };

  const stockStrip = useMemo(() => {
    const map = new Map<string, { units: number; minThreshold: number }>();
    for (const bg of ALL_BLOOD_GROUPS) {
      map.set(bg, { units: 0, minThreshold: 0 });
    }
    for (const item of inventoryQuery.data ?? []) {
      const current = map.get(item.bloodGroup) ?? { units: 0, minThreshold: 0 };
      map.set(item.bloodGroup, {
        units: current.units + item.units,
        minThreshold: current.minThreshold + item.minThreshold,
      });
    }
    return ALL_BLOOD_GROUPS.map((bg) => {
      const entry = map.get(bg) ?? { units: 0, minThreshold: 0 };
      const isCritical = entry.units === 0;
      const isLow = !isCritical && entry.minThreshold > 0 && entry.units < entry.minThreshold;
      return { bloodGroup: bg, ...entry, isCritical, isLow };
    });
  }, [inventoryQuery.data]);

  const requisitions = requisitionsQuery.data ?? [];
  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      ALL: requisitions.length,
      PENDING: 0,
      APPROVED: 0,
      DISPATCHED: 0,
      REJECTED: 0,
    };
    for (const req of requisitions) {
      map[req.status] = (map[req.status] ?? 0) + 1;
    }
    return map;
  }, [requisitions]);

  const filteredRequisitions = useMemo(() => {
    if (statusFilter === "ALL") return requisitions;
    return requisitions.filter((r) => r.status === statusFilter);
  }, [requisitions, statusFilter]);

  if (inventoryQuery.isLoading && requisitionsQuery.isLoading) {
    return <LoadingView label="Loading clinical dashboard..." />;
  }

  const urgentPending = requisitions.filter(
    (r) => r.status === "PENDING" && (r.urgency === "URGENT" || r.urgency === "EMERGENCY")
  ).length;
  const totalUnits = (inventoryQuery.data ?? []).reduce((s, i) => s + i.units, 0);

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={
            inventoryQuery.isRefetching ||
            requisitionsQuery.isRefetching ||
            transfusionsQuery.isRefetching
          }
          onRefresh={onRefresh}
          tintColor={Colors.primary}
        />
      }
    >
      {/* Clinical Desk Header */}
      <Card style={styles.headerCard}>
        <View style={styles.rowBetween}>
          <View style={styles.headerInfo}>
            <View style={styles.headerTitleRow}>
              <Text style={Typography.title}>Clinical Desk</Text>
              {user?.role ? <Badge label={user.role} tone="info" /> : null}
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {user?.name || "Clinician"}
            </Text>
          </View>
          <Button
            title={showForm ? "Close" : "Request"}
            icon={showForm ? "close" : "add-circle-outline"}
            size="sm"
            variant={showForm ? "ghost" : "primary"}
            onPress={() => setShowForm((v) => !v)}
          />
        </View>
      </Card>

      {requisitionsQuery.error ? (
        <ErrorBanner
          message={requisitionsQuery.error.message}
          onRetry={() => requisitionsQuery.refetch()}
        />
      ) : null}

      <View style={styles.statsRow}>
        <StatCard
          label="Available Units"
          value={totalUnits}
          icon="water"
          tone="primary"
          subtitle="Across all groups"
        />
        <StatCard
          label="Pending Requests"
          value={counts.PENDING}
          icon="time"
          tone={urgentPending > 0 ? "danger" : "warning"}
          subtitle={urgentPending > 0 ? `${urgentPending} urgent/emergency` : "Routine queue"}
        />
      </View>

      {/* Stock Summary Strip */}
      <View style={styles.stripSection}>
        <Text style={styles.stripLabel}>Stock Snapshot</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stockStrip}
        >
          {stockStrip.map((item) => (
            <View
              key={item.bloodGroup}
              style={[
                styles.stockPill,
                item.isCritical
                  ? styles.stockPillCritical
                  : item.isLow
                    ? styles.stockPillLow
                    : styles.stockPillOk,
              ]}
            >
              <Text style={styles.stockPillGroup}>{BLOOD_GROUP_LABELS[item.bloodGroup]}</Text>
              <Text
                style={[
                  styles.stockPillUnits,
                  {
                    color: item.isCritical
                      ? Colors.danger
                      : item.isLow
                        ? Colors.warning
                        : Colors.success,
                  },
                ]}
              >
                {item.units}
              </Text>
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Quick Request Form */}
      {showForm ? (
        <Card elevated style={styles.form}>
          <View style={styles.rowBetween}>
            <Text style={Typography.subheading}>New Blood Requisition</Text>
            <Badge label="Clinical" tone="primary" />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Blood Group</Text>
            <View style={styles.chipRow}>
              {ALL_BLOOD_GROUPS.map((bg) => (
                <Pressable
                  key={bg}
                  onPress={() => setBloodGroup(bg)}
                  style={[styles.chip, bg === bloodGroup && styles.chipActive]}
                >
                  <Text style={[styles.chipText, bg === bloodGroup && styles.chipTextActive]}>
                    {BLOOD_GROUP_LABELS[bg]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Component</Text>
            <View style={styles.chipRow}>
              {ALL_COMPONENTS.map((comp) => (
                <Pressable
                  key={comp}
                  onPress={() => setComponent(comp)}
                  style={[styles.chip, comp === component && styles.chipActive]}
                >
                  <Text style={[styles.chipText, comp === component && styles.chipTextActive]}>
                    {COMPONENT_LABELS[comp]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Urgency</Text>
            <View style={styles.chipRow}>
              {(["ROUTINE", "URGENT", "EMERGENCY"] as Urgency[]).map((u) => {
                const active = u === urgency;
                const activeStyle =
                  u === "EMERGENCY"
                    ? styles.chipDangerActive
                    : u === "URGENT"
                      ? styles.chipWarningActive
                      : styles.chipInfoActive;
                return (
                  <Pressable
                    key={u}
                    onPress={() => setUrgency(u)}
                    style={[styles.chip, active && activeStyle]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {u}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Input
            label="Units Needed"
            value={unitsNeeded}
            onChangeText={setUnitsNeeded}
            keyboardType="number-pad"
            placeholder="e.g. 2"
          />
          <Input
            label="Patient Name (optional)"
            value={patientName}
            onChangeText={setPatientName}
            placeholder="Ward / Patient name"
          />
          <Button
            title="Submit Requisition"
            icon="paper-plane-outline"
            onPress={() => createMutation.mutate()}
            loading={createMutation.isPending}
          />
        </Card>
      ) : null}

      {/* Requisitions & Filter Chips */}
      <SectionHeader
        title="Requisitions"
        subtitle={
          canApprove
            ? "Review and approve pending ward requests"
            : "Track status of your blood requests"
        }
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {FILTER_OPTIONS.map((opt) => {
          const active = statusFilter === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => setStatusFilter(opt.key)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {opt.label} ({counts[opt.key]})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filteredRequisitions.length === 0 ? (
        <EmptyState
          icon="medkit-outline"
          title={statusFilter === "ALL" ? "No requisitions yet" : `No ${statusFilter.toLowerCase()} requests`}
          subtitle={
            statusFilter === "ALL"
              ? "Tap Request above to submit a blood requisition."
              : "Try another status filter to view more requests."
          }
        />
      ) : (
        filteredRequisitions.slice(0, 20).map((req) => {
          const isUpdating =
            statusMutation.isPending && statusMutation.variables?.id === req.id;
          return (
            <Card key={req.id} style={styles.reqCard}>
              <View style={styles.rowBetween}>
                <View style={styles.reqHeaderLeft}>
                  <BloodGroupPill bloodGroup={req.bloodGroup} size="sm" />
                  <Text style={styles.reqUnits}>{req.unitsNeeded} units</Text>
                </View>
                <Badge label={req.status} tone={getStatusTone(req.status)} dot />
              </View>

              <View style={styles.reqMetaRow}>
                <Badge label={req.urgency} tone={getUrgencyTone(req.urgency)} />
                <Text style={styles.componentText}>{COMPONENT_LABELS[req.component]}</Text>
              </View>

              {(req.patientName || req.facility?.name) ? (
                <View style={styles.detailRow}>
                  <Ionicons name="person-outline" size={13} color={Colors.textMuted} />
                  <Text style={styles.meta} numberOfLines={1}>
                    {[req.patientName, req.facility?.name].filter(Boolean).join(" • ")}
                  </Text>
                </View>
              ) : null}

              {canApprove && req.status === "PENDING" ? (
                <View style={styles.actionRow}>
                  <Button
                    title="Approve"
                    icon="checkmark-circle-outline"
                    size="sm"
                    onPress={() => statusMutation.mutate({ id: req.id, status: "APPROVED" })}
                    loading={isUpdating && statusMutation.variables?.status === "APPROVED"}
                    disabled={isUpdating}
                    style={styles.actionBtn}
                  />
                  <Button
                    title="Reject"
                    icon="close-circle-outline"
                    size="sm"
                    variant="danger"
                    onPress={() => statusMutation.mutate({ id: req.id, status: "REJECTED" })}
                    loading={isUpdating && statusMutation.variables?.status === "REJECTED"}
                    disabled={isUpdating}
                    style={styles.actionBtn}
                  />
                </View>
              ) : null}
            </Card>
          );
        })
      )}

      {canReadTransfusions ? (
        <>
          <SectionHeader
            title="Transfusion Logs"
            subtitle="Recent administered units and vitals status"
            actionLabel={
              canCreateTransfusion
                ? showTransfusionForm
                  ? "Close"
                  : "+ Log Transfusion"
                : undefined
            }
            onAction={
              canCreateTransfusion
                ? () => setShowTransfusionForm((v) => !v)
                : undefined
            }
          />

          {canCreateTransfusion && showTransfusionForm ? (
            <Card elevated style={styles.form}>
              <View style={styles.rowBetween}>
                <Text style={Typography.subheading}>Log Transfusion</Text>
                <Badge label="Recorded" tone="success" />
              </View>

              <Input
                label="Patient Reference"
                value={txPatientRef}
                onChangeText={setTxPatientRef}
                placeholder="e.g. PAT-2026-0412"
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Blood Group</Text>
                <View style={styles.chipRow}>
                  {ALL_BLOOD_GROUPS.map((bg) => (
                    <Pressable
                      key={bg}
                      onPress={() => setTxBloodGroup(bg)}
                      style={[styles.chip, bg === txBloodGroup && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          bg === txBloodGroup && styles.chipTextActive,
                        ]}
                      >
                        {BLOOD_GROUP_LABELS[bg]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Component</Text>
                <View style={styles.chipRow}>
                  {ALL_COMPONENTS.map((comp) => (
                    <Pressable
                      key={comp}
                      onPress={() => setTxComponent(comp)}
                      style={[styles.chip, comp === txComponent && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          comp === txComponent && styles.chipTextActive,
                        ]}
                      >
                        {COMPONENT_LABELS[comp]}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <Input
                label="Units Used"
                value={txUnitsUsed}
                onChangeText={setTxUnitsUsed}
                keyboardType="number-pad"
                placeholder="e.g. 1"
              />

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Post-Transfusion Vitals</Text>
                <View style={styles.chipRow}>
                  <Pressable
                    onPress={() => setTxVitalsStable(true)}
                    style={[
                      styles.chip,
                      txVitalsStable && {
                        backgroundColor: Colors.success,
                        borderColor: Colors.success,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        txVitalsStable && styles.chipTextActive,
                      ]}
                    >
                      Stable
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setTxVitalsStable(false)}
                    style={[
                      styles.chip,
                      !txVitalsStable && styles.chipDangerActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        !txVitalsStable && styles.chipTextActive,
                      ]}
                    >
                      Unstable / Reaction
                    </Text>
                  </Pressable>
                </View>
              </View>

              <Input
                label="Clinical Notes (optional)"
                value={txNotes}
                onChangeText={setTxNotes}
                placeholder="Observations or adverse reaction notes"
                multiline
              />

              <Button
                title="Save Transfusion Log"
                icon="checkmark-done-outline"
                onPress={() => transfusionMutation.mutate()}
                loading={transfusionMutation.isPending}
              />
            </Card>
          ) : null}

          {transfusionsQuery.error ? (
            <ErrorBanner
              message={transfusionsQuery.error.message}
              onRetry={() => transfusionsQuery.refetch()}
            />
          ) : (transfusionsQuery.data ?? []).length === 0 ? (
            <EmptyState
              icon="pulse-outline"
              title="No transfusion logs yet"
              subtitle={
                canCreateTransfusion
                  ? "Tap + Log Transfusion to record an administered unit."
                  : "Transfusion records will appear here once logged."
              }
            />
          ) : (
            (transfusionsQuery.data ?? []).slice(0, 15).map((log) => (
              <Card key={log.id} style={styles.reqCard}>
                <View style={styles.rowBetween}>
                  <View style={styles.reqHeaderLeft}>
                    <BloodGroupPill bloodGroup={log.bloodGroup} size="sm" />
                    <Text style={styles.reqUnits}>
                      {log.unitsUsed} {log.unitsUsed === 1 ? "unit" : "units"}
                    </Text>
                  </View>
                  <Badge
                    label={log.vitalsStable ? "Vitals Stable" : "Unstable"}
                    tone={log.vitalsStable ? "success" : "danger"}
                    dot
                  />
                </View>

                <View style={styles.reqMetaRow}>
                  <Badge label={COMPONENT_LABELS[log.component] || log.component} tone="info" />
                  <Text style={styles.componentText} numberOfLines={1}>
                    Ref: {log.patientRef}
                  </Text>
                </View>

                {log.notes ? (
                  <Text style={styles.meta} numberOfLines={2}>
                    {log.notes}
                  </Text>
                ) : null}

                <View style={styles.detailRow}>
                  <Ionicons name="medkit-outline" size={13} color={Colors.textMuted} />
                  <Text style={styles.meta} numberOfLines={1}>
                    {log.staff?.name ? `${log.staff.name} (${log.staff.role})` : "Clinical staff"}
                    {log.createdAt
                      ? ` • ${new Date(log.createdAt).toLocaleDateString()}`
                      : ""}
                  </Text>
                </View>
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    padding: Spacing.lg,
  },
  headerInfo: { flex: 1, gap: 2 },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    flexWrap: "wrap",
  },
  subtitle: { fontSize: 13, color: Colors.textSecondary },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: Spacing.sm,
  },
  statsRow: { flexDirection: "row", gap: Spacing.md },
  stripSection: { gap: Spacing.xs },
  stripLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  stockStrip: {
    gap: Spacing.sm,
    paddingVertical: 2,
  },
  stockPill: {
    minWidth: 66,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: "center",
    gap: 2,
    backgroundColor: Colors.surface,
  },
  stockPillOk: { borderColor: Colors.successBorder, backgroundColor: Colors.surface },
  stockPillLow: { borderColor: Colors.warningBorder, backgroundColor: Colors.warningBg },
  stockPillCritical: { borderColor: Colors.dangerBorder, backgroundColor: Colors.dangerBg },
  stockPillGroup: { fontSize: 12, fontWeight: "700", color: Colors.text },
  stockPillUnits: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  form: { gap: Spacing.md },
  fieldGroup: { gap: Spacing.xs + 2 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: Spacing.xs + 2 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipDangerActive: { backgroundColor: Colors.danger, borderColor: Colors.danger },
  chipWarningActive: { backgroundColor: Colors.warning, borderColor: Colors.warning },
  chipInfoActive: { backgroundColor: Colors.info, borderColor: Colors.info },
  chipText: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  filterRow: {
    gap: Spacing.xs + 2,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  filterChipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: Colors.primary,
    fontWeight: "700",
  },
  reqCard: { gap: Spacing.sm },
  reqHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  reqUnits: {
    fontSize: 15,
    fontWeight: "700",
    color: Colors.text,
  },
  reqMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  componentText: {
    fontSize: 13,
    fontWeight: "500",
    color: Colors.textSecondary,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  meta: { fontSize: 12, color: Colors.textMuted, flex: 1 },
  actionRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginTop: 2,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
  },
  actionBtn: { flex: 1 },
});
