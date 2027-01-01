import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  BLOOD_GROUP_LABELS,
  Colors,
  Radius,
  Shadows,
  Spacing,
  type Tone,
  Typography,
} from "@/constants/theme";

const TONE_PALETTE: Record<Tone, { bg: string; fg: string; border: string; solid: string }> = {
  primary: {
    bg: Colors.primaryLight,
    fg: Colors.primary,
    border: Colors.primaryBorder,
    solid: Colors.primary,
  },
  success: {
    bg: Colors.successBg,
    fg: Colors.success,
    border: Colors.successBorder,
    solid: Colors.success,
  },
  warning: {
    bg: Colors.warningBg,
    fg: Colors.warning,
    border: Colors.warningBorder,
    solid: Colors.warning,
  },
  danger: {
    bg: Colors.dangerBg,
    fg: Colors.danger,
    border: Colors.dangerBorder,
    solid: Colors.danger,
  },
  info: {
    bg: Colors.infoBg,
    fg: Colors.info,
    border: Colors.infoBorder,
    solid: Colors.info,
  },
  neutral: {
    bg: Colors.surfaceAlt,
    fg: Colors.textSecondary,
    border: Colors.border,
    solid: Colors.textSecondary,
  },
};

export function Screen({
  children,
  scroll = true,
  refreshControl,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement<any>;
}) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom", "left", "right"]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  elevated = false,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  elevated?: boolean;
}) {
  return (
    <View style={[styles.card, elevated ? Shadows.elevated : Shadows.card, style]}>
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  loading = false,
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  const bg =
    variant === "primary"
      ? Colors.primary
      : variant === "danger"
        ? Colors.danger
        : variant === "secondary"
          ? Colors.primaryLight
          : "transparent";
  const fg =
    variant === "primary" || variant === "danger"
      ? Colors.white
      : Colors.primary;

  const height = size === "sm" ? 38 : size === "lg" ? 50 : 46;
  const fontSize = size === "sm" ? 13 : 15;
  const iconSize = size === "sm" ? 15 : 18;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          height,
          opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.99 : 1 }],
        },
        variant === "ghost" && styles.buttonGhost,
        variant === "secondary" && styles.buttonSecondary,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <View style={styles.buttonContent}>
          {icon ? <Ionicons name={icon} size={iconSize} color={fg} /> : null}
          <Text style={[styles.buttonText, { color: fg, fontSize }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Input({
  label,
  error,
  helperText,
  ...props
}: TextInputProps & { label: string; error?: string; helperText?: string }) {
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={Colors.textMuted}
        {...props}
        style={[styles.input, error && styles.inputError, props.style]}
      />
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

export function Badge({
  label,
  tone = "neutral",
  dot = false,
}: {
  label: string;
  tone?: Tone;
  dot?: boolean;
}) {
  const palette = TONE_PALETTE[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      {dot ? <View style={[styles.badgeDot, { backgroundColor: palette.solid }]} /> : null}
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = "primary",
  subtitle,
}: {
  label: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: "primary" | "success" | "warning" | "danger" | "info";
  subtitle?: string;
}) {
  const palette = TONE_PALETTE[tone];

  return (
    <Card style={styles.statCard}>
      <View style={styles.statHeader}>
        <View style={[styles.statIconWrap, { backgroundColor: palette.bg }]}>
          <Ionicons name={icon} size={18} color={palette.fg} />
        </View>
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
      {subtitle ? (
        <Text style={styles.statSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </Card>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderLeft}>
        <Text style={Typography.heading}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          style={({ pressed }) => [styles.sectionActionBtn, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Text style={styles.sectionAction}>{actionLabel}</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon = "document-text-outline",
  title,
  subtitle,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
}) {
  return (
    <Card style={styles.emptyCard}>
      <View style={styles.emptyIconWrap}>
        <Ionicons name={icon} size={28} color={Colors.textMuted} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
    </Card>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Card style={styles.errorBanner}>
      <Ionicons name="alert-circle" size={20} color={Colors.danger} />
      <Text style={styles.errorBannerText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} style={styles.retryPill}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      ) : null}
    </Card>
  );
}

export function LoadingView({ label = "Loading..." }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <View style={styles.loadingBubble}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
      <Text style={styles.loadingText}>{label}</Text>
    </View>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = "primary",
  height = 7,
  style,
}: {
  value: number;
  max?: number;
  tone?: "primary" | "success" | "warning" | "danger" | "info";
  height?: number;
  style?: ViewStyle;
}) {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const palette = TONE_PALETTE[tone];

  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }, style]}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${pct}%`,
            backgroundColor: palette.solid,
            borderRadius: height / 2,
          },
        ]}
      />
    </View>
  );
}

export function QuickActionCard({
  title,
  subtitle,
  icon,
  tone = "primary",
  badge,
  onPress,
  style,
}: {
  title: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: "primary" | "success" | "warning" | "danger" | "info";
  badge?: string | number;
  onPress: () => void;
  style?: ViewStyle;
}) {
  const palette = TONE_PALETTE[tone];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.quickAction,
        Shadows.card,
        { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
        style,
      ]}
    >
      <View style={styles.quickActionTop}>
        <View style={[styles.quickActionIcon, { backgroundColor: palette.bg }]}>
          <Ionicons name={icon} size={20} color={palette.fg} />
        </View>
        {badge !== undefined && badge !== null ? (
          <View style={[styles.quickActionBadge, { backgroundColor: palette.bg }]}>
            <Text style={[styles.quickActionBadgeText, { color: palette.fg }]}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.quickActionTitle} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.quickActionSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function BloodGroupPill({
  bloodGroup,
  size = "md",
  inverted = false,
  style,
}: {
  bloodGroup?: string | null;
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
  style?: ViewStyle;
}) {
  const label = bloodGroup ? BLOOD_GROUP_LABELS[bloodGroup] || bloodGroup : "ALL";
  const fontSize = size === "sm" ? 11 : size === "lg" ? 14 : 12;
  const iconSize = size === "sm" ? 11 : size === "lg" ? 14 : 12;
  const padH = size === "sm" ? 8 : size === "lg" ? 12 : 10;
  const padV = size === "sm" ? 3 : size === "lg" ? 6 : 4;

  return (
    <View
      style={[
        styles.bloodPill,
        {
          paddingHorizontal: padH,
          paddingVertical: padV,
          backgroundColor: inverted ? "rgba(255,255,255,0.2)" : Colors.primaryLight,
          borderColor: inverted ? "rgba(255,255,255,0.35)" : Colors.primaryBorder,
        },
        style,
      ]}
    >
      <Ionicons name="water" size={iconSize} color={inverted ? Colors.white : Colors.primary} />
      <Text
        style={[
          styles.bloodPillText,
          { fontSize, color: inverted ? Colors.white : Colors.primary },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scrollContent: {
    padding: Spacing.lg,
    gap: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
  },
  button: {
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Spacing.lg,
  },
  buttonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.xs + 2,
  },
  buttonSecondary: {
    borderWidth: 1,
    borderColor: Colors.primaryBorder,
  },
  buttonGhost: {
    borderWidth: 1,
    borderColor: Colors.primary,
  },
  buttonText: { fontWeight: "600", letterSpacing: 0.1 },
  inputGroup: { gap: Spacing.xs },
  inputLabel: { fontSize: 13, fontWeight: "600", color: Colors.textSecondary },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    color: Colors.text,
    fontSize: 14,
  },
  inputError: { borderColor: Colors.danger, backgroundColor: Colors.dangerBg },
  errorText: { fontSize: 12, color: Colors.danger, fontWeight: "500" },
  helperText: { fontSize: 12, color: Colors.textMuted },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: Spacing.sm + 1,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: "700", letterSpacing: 0.2 },
  statCard: {
    flex: 1,
    minWidth: 135,
    gap: 4,
    padding: Spacing.md + 2,
  },
  statHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    fontSize: 23,
    fontWeight: "700",
    color: Colors.text,
    letterSpacing: -0.4,
    fontVariant: ["tabular-nums"],
  },
  statLabel: { fontSize: 12, fontWeight: "600", color: Colors.textSecondary },
  statSubtitle: { fontSize: 11, color: Colors.textMuted },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: Spacing.xs,
  },
  sectionHeaderLeft: { flex: 1 },
  sectionSubtitle: { fontSize: 12, color: Colors.textMuted, marginTop: 1 },
  sectionActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  sectionAction: { fontSize: 13, fontWeight: "600", color: Colors.primary },
  emptyCard: {
    alignItems: "center",
    paddingVertical: Spacing.xl,
    gap: Spacing.xs + 2,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: Colors.textSecondary },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: "center",
    paddingHorizontal: Spacing.md,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    backgroundColor: Colors.dangerBg,
    borderColor: Colors.dangerBorder,
    paddingVertical: Spacing.md,
  },
  errorBannerText: { flex: 1, fontSize: 13, color: Colors.danger, fontWeight: "500" },
  retryPill: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.dangerBorder,
  },
  retryText: { fontSize: 12, fontWeight: "700", color: Colors.primary },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
    padding: Spacing.xxl,
    backgroundColor: Colors.background,
  },
  loadingBubble: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    ...Shadows.card,
  },
  loadingText: { fontSize: 13, fontWeight: "500", color: Colors.textMuted },
  progressTrack: {
    width: "100%",
    backgroundColor: Colors.surfaceMuted,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
  },
  quickAction: {
    flex: 1,
    minWidth: "46%",
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  quickActionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  quickActionIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActionBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  quickActionBadgeText: { fontSize: 11, fontWeight: "700" },
  quickActionTitle: { fontSize: 14, fontWeight: "700", color: Colors.text },
  quickActionSubtitle: { fontSize: 11, color: Colors.textMuted },
  bloodPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  bloodPillText: { fontWeight: "700", letterSpacing: 0.2 },
});
