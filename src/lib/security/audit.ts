import { NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "FAILED_LOGIN"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "PERMISSION_CHANGE"
  | "CONFIG_CHANGE"
  | "SECURITY_EVENT"
  | "DATA_ACCESS";

export function extractRequestContext(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const ipAddress = forwarded ? forwarded.split(",")[0].trim() : "0.0.0.0";
  const userAgent = req.headers.get("user-agent") || "Unknown";
  const isMobile = /mobile|android|iphone|ipad/i.test(userAgent);
  const deviceDetails = isMobile ? "Mobile / Tablet" : "Desktop / Workstation";
  return { ipAddress, userAgent, deviceDetails };
}

export async function writeAuditLog(params: {
  req: NextRequest;
  userId?: string | null;
  actorEmail?: string | null;
  action: AuditAction;
  moduleName: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
}) {
  try {
    const { ipAddress, userAgent, deviceDetails } = extractRequestContext(params.req);
    const supabase = await createServerSupabaseClient();

    await supabase.from("audit_logs").insert({
      user_id: params.userId ?? null,
      actor_email: params.actorEmail ?? null,
      action: params.action,
      module_name: params.moduleName,
      ip_address: ipAddress,
      device_details: deviceDetails,
      browser_info: userAgent,
      old_value: params.oldValue ?? null,
      new_value: params.newValue ?? null,
    });
  } catch {
    // Non-blocking if audit_logs migration hasn't been applied yet
  }
}
