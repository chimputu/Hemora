export type UserRole = "DONOR" | "NURSE" | "DOCTOR" | "MANAGER" | "ADMIN";

export type BloodGroup =
  | "A_POS"
  | "A_NEG"
  | "B_POS"
  | "B_NEG"
  | "AB_POS"
  | "AB_NEG"
  | "O_POS"
  | "O_NEG";

export type BloodComponent = "WHOLE_BLOOD" | "Packed_RBC" | "PLASMA" | "PLATELETS";
export type Urgency = "ROUTINE" | "URGENT" | "EMERGENCY";
export type RequisitionStatus = "PENDING" | "APPROVED" | "DISPATCHED" | "REJECTED";
export type CampaignStatus = "DRAFT" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type InvitationStatus = "PENDING" | "ACCEPTED" | "DECLINED" | "EXPIRED";

export const ALL_BLOOD_GROUPS: BloodGroup[] = [
  "A_POS",
  "A_NEG",
  "B_POS",
  "B_NEG",
  "AB_POS",
  "AB_NEG",
  "O_POS",
  "O_NEG",
];

export const ALL_COMPONENTS: BloodComponent[] = [
  "WHOLE_BLOOD",
  "Packed_RBC",
  "PLASMA",
  "PLATELETS",
];

export const ALL_ROLES: UserRole[] = ["DONOR", "NURSE", "DOCTOR", "MANAGER", "ADMIN"];

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  bloodGroup: BloodGroup | null;
  phone: string | null;
  whatsappNumber: string | null;
  phoneNumber: string | null;
  location: string | null;
  age: number | null;
  avatarUrl?: string | null;
  image?: string | null;
  eligible: boolean;
  facilityId: string | null;
  emailVerified: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  user: UserSummary;
  access_token: string;
  refresh_token: string;
}

export interface BloodInventoryItem {
  id: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  minThreshold: number;
  expiresAt: string | null;
  updatedAt: string;
}

export interface Facility {
  id: string;
  name: string;
  type: string;
  address: string | null;
  phone: string | null;
  latitude?: number | null;
  longitude?: number | null;
  createdAt: string;
  _count?: { users: number; requisitions?: number };
  users?: Array<{
    id: string;
    name: string;
    email: string;
    role: UserRole;
    bloodGroup: BloodGroup | null;
    phone: string | null;
  }>;
  requisitions?: Requisition[];
}

export interface Requisition {
  id: string;
  requesterId: string;
  patientName: string | null;
  patientRef: string | null;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsNeeded: number;
  urgency: Urgency;
  status: RequisitionStatus;
  clinicalNote: string | null;
  facilityId: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  requester?: { name: string; role: UserRole; facilityId?: string | null };
  facility?: Facility | null;
}

export interface Campaign {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  locationName: string | null;
  bloodGroup: BloodGroup | null;
  targetUnits: number;
  status: CampaignStatus;
  startDate: string | null;
  endDate: string | null;
  imageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  contactName: string | null;
  contactPhone: string | null;
  contactWhatsApp: string | null;
  services: string[];
  availableItems: string[];
  notificationType: string;
  createdAt: string;
  _count?: { invitations: number };
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  relatedId: string | null;
  createdAt: string;
}

export interface ForecastItem {
  bloodGroup: BloodGroup;
  availableUnits: number;
  predictedDemand: number;
  deficit: number;
  mobilizationRequired: boolean;
  engine: string;
}

export interface DashboardCounts {
  totalCampaigns: number;
  activeCampaigns: number;
  totalDonors: number;
  totalRequisitions: number;
  urgentRequisitions: number;
  totalInventory: number;
  totalFacilities: number;
  totalUsers: number;
  totalNurses: number;
  totalDoctors: number;
  totalManagers: number;
}

export interface SystemStats {
  totalUsers: number;
  usersByRole: Record<string, number>;
  totalFacilities: number;
  totalBloodUnits: number;
  lowStockCount: number;
  requisitionsByStatus: Record<string, number>;
  totalCampaigns: number;
  donationTrend: number[];
  totalDonationsThisWeek: number;
  totalDonationsPrevWeek: number;
  trendPercentChange: number;
}

export interface TransfusionLog {
  id: string;
  administeredBy: string;
  patientRef: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsUsed: number;
  vitalsStable: boolean;
  notes: string | null;
  createdAt: string;
  staff?: {
    id: string;
    name: string;
    role: UserRole;
  } | null;
}
