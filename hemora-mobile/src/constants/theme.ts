export const Colors = {
  primary: "#A71930",
  primaryDark: "#7D1224",
  primaryLight: "#FBE9EC",
  primarySoft: "#FCECEF",
  primaryBorder: "#F3C6CE",
  heroDark: "#681020",
  heroAccent: "#C8233F",
  background: "#F4F6F9",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F3F6",
  surfaceMuted: "#EEF1F5",
  surfaceElevated: "#FFFFFF",
  border: "#E5E7EB",
  borderSubtle: "#ECEFF3",
  borderStrong: "#D1D5DB",
  text: "#111827",
  textSecondary: "#4B5563",
  textMuted: "#6B7280",
  textInverse: "#FFFFFF",
  overlay: "rgba(17, 24, 39, 0.45)",
  success: "#15803D",
  successBg: "#DCFCE7",
  successBorder: "#BBF7D0",
  warning: "#B45309",
  warningBg: "#FEF3C7",
  warningBorder: "#FDE68A",
  danger: "#B91C1C",
  dangerBg: "#FEE2E2",
  dangerBorder: "#FECACA",
  info: "#1D4ED8",
  infoBg: "#DBEAFE",
  infoBorder: "#BFDBFE",
  white: "#FFFFFF",
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const Radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  full: 999,
} as const;

export const Shadows = {
  card: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 5,
  },
  hero: {
    shadowColor: "#7D1224",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 6,
  },
} as const;

export const Typography = {
  title: { fontSize: 24, fontWeight: "700" as const, color: Colors.text, letterSpacing: -0.3 },
  heading: { fontSize: 18, fontWeight: "700" as const, color: Colors.text, letterSpacing: -0.2 },
  subheading: { fontSize: 15, fontWeight: "600" as const, color: Colors.text },
  body: { fontSize: 14, fontWeight: "400" as const, color: Colors.text, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: "500" as const, color: Colors.textMuted },
};

export type Tone = "primary" | "success" | "warning" | "danger" | "info" | "neutral";

export function getUrgencyTone(urgency?: string | null): Tone {
  switch ((urgency ?? "").toUpperCase()) {
    case "EMERGENCY":
      return "danger";
    case "URGENT":
      return "warning";
    case "ROUTINE":
      return "info";
    default:
      return "neutral";
  }
}

export function getStatusTone(status?: string | null): Tone {
  switch ((status ?? "").toUpperCase()) {
    case "APPROVED":
    case "DISPATCHED":
    case "ACTIVE":
    case "COMPLETED":
    case "ACCEPTED":
      return "success";
    case "REJECTED":
    case "CANCELLED":
    case "EXPIRED":
    case "DECLINED":
      return "danger";
    case "PENDING":
    case "DRAFT":
      return "warning";
    default:
      return "neutral";
  }
}

export const BLOOD_GROUP_LABELS: Record<string, string> = {
  A_POS: "A+",
  A_NEG: "A-",
  B_POS: "B+",
  B_NEG: "B-",
  AB_POS: "AB+",
  AB_NEG: "AB-",
  O_POS: "O+",
  O_NEG: "O-",
};

export const COMPONENT_LABELS: Record<string, string> = {
  WHOLE_BLOOD: "Whole Blood",
  Packed_RBC: "Packed RBC",
  PLASMA: "Plasma",
  PLATELETS: "Platelets",
};
