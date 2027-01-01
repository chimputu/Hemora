import type { UserRole } from "@/types/api";

export const statement = {
  inventory: ["read", "update", "dispatch"],
  requisition: ["create", "read", "approve", "reject"],
  transfusion: ["create", "read"],
  forecast: ["view", "trigger"],
  campaign: ["create", "read"],
  facility: ["create", "read"],
  user: ["create", "list", "set-role", "ban", "delete"],
} as const;

type Statements = typeof statement;
type PermissionKey = keyof Statements;
type PermissionValue<T extends PermissionKey> = Statements[T][number];

const ROLE_PERMISSIONS: Record<
  UserRole,
  Record<PermissionKey, readonly PermissionValue<PermissionKey>[]>
> = {
  DONOR: {
    inventory: ["read"],
    requisition: ["read"],
    transfusion: [],
    forecast: [],
    campaign: ["read"],
    facility: ["read"],
    user: [],
  },
  NURSE: {
    inventory: ["read"],
    requisition: ["create", "read"],
    transfusion: ["create", "read"],
    forecast: [],
    campaign: [],
    facility: ["read"],
    user: [],
  },
  DOCTOR: {
    inventory: ["read"],
    requisition: ["create", "read", "approve"],
    transfusion: ["read"],
    forecast: [],
    campaign: [],
    facility: ["read"],
    user: [],
  },
  MANAGER: {
    inventory: ["read", "update", "dispatch"],
    requisition: ["read", "approve", "reject"],
    transfusion: [],
    forecast: ["view", "trigger"],
    campaign: ["create", "read"],
    facility: ["create", "read"],
    user: [],
  },
  ADMIN: {
    inventory: ["read", "update", "dispatch"],
    requisition: ["create", "read", "approve", "reject"],
    transfusion: ["create", "read"],
    forecast: ["view", "trigger"],
    campaign: ["create", "read"],
    facility: ["create", "read"],
    user: ["create", "list", "set-role", "ban", "delete"],
  },
};

export function hasPermission(
  role: UserRole | undefined | null,
  resource: PermissionKey,
  action: PermissionValue<PermissionKey>
): boolean {
  if (!role) return false;
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return perms[resource].includes(action);
}
