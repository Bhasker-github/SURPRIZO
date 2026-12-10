export type EnterpriseRoleKey =
  | "super_admin"
  | "admin"
  | "network_admin"
  | "manager"
  | "venue_partner"
  | "customer"
  | "read_only";

export type EnterprisePermission =
  | "enterprise:read"
  | "users:read"
  | "users:write"
  | "roles:read"
  | "roles:write"
  | "network:read"
  | "network:write"
  | "audit:read"
  | "tickets:read"
  | "tickets:write"
  | "settings:read"
  | "settings:write";

export const ENTERPRISE_ROLE_LABELS: Record<EnterpriseRoleKey, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  network_admin: "Network Admin",
  manager: "Manager",
  venue_partner: "Venue Partner",
  customer: "Customer",
  read_only: "Read-Only",
};

export const ENTERPRISE_ROLE_PERMISSIONS: Record<EnterpriseRoleKey, EnterprisePermission[]> = {
  super_admin: [
    "enterprise:read",
    "users:read",
    "users:write",
    "roles:read",
    "roles:write",
    "network:read",
    "network:write",
    "audit:read",
    "tickets:read",
    "tickets:write",
    "settings:read",
    "settings:write",
  ],
  admin: [
    "enterprise:read",
    "users:read",
    "users:write",
    "roles:read",
    "network:read",
    "audit:read",
    "tickets:read",
    "tickets:write",
    "settings:read",
  ],
  network_admin: [
    "enterprise:read",
    "network:read",
    "network:write",
    "audit:read",
    "tickets:read",
    "tickets:write",
  ],
  manager: [
    "enterprise:read",
    "users:read",
    "tickets:read",
    "tickets:write",
  ],
  venue_partner: ["network:read", "tickets:read", "tickets:write"],
  customer: ["tickets:read", "tickets:write"],
  read_only: ["enterprise:read", "users:read", "network:read", "audit:read", "tickets:read"],
};

export function hasEnterprisePermission(
  role: EnterpriseRoleKey,
  permission: EnterprisePermission
): boolean {
  return ENTERPRISE_ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
