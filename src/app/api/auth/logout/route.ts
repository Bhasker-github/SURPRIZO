import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/security/audit";

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const sessionHash = req.cookies.get("surprizo_session_id")?.value;
  if (sessionHash) {
    try {
      await supabase
        .from("user_sessions")
        .update({ is_active: false })
        .eq("session_token_hash", sessionHash);
    } catch {
      // Non-blocking
    }
  }

  if (user) {
    await writeAuditLog({
      req,
      userId: user.id,
      actorEmail: user.email,
      action: "LOGOUT",
      moduleName: "Authentication",
    });
  }

  await supabase.auth.signOut();

  const response = NextResponse.json({ signedOut: true });
  response.cookies.delete("surprizo_session_id");
  return response;
}
