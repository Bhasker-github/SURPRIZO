import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/security/audit";

const createTicketSchema = z.object({
  category: z.enum(["booking", "media", "venue_network", "security", "general"]),
  priority: z.enum(["critical", "high", "medium", "low"]).default("medium"),
  subject: z.string().min(3).max(160),
  description: z.string().min(5).max(2000),
});

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load support tickets:", error);
    return NextResponse.json({ error: "Unable to load support tickets." }, { status: 500 });
  }
  return NextResponse.json({ tickets: data || [] });
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = createTicketSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid support ticket details." }, { status: 400 });
  }

  const ticketNumber = `TKT-${Date.now().toString().slice(-6)}`;
  const { data, error } = await supabase
    .from("support_tickets")
    .insert({
      ticket_number: ticketNumber,
      requester_id: user.id,
      ...parsed.data,
    })
    .select()
    .single();

  if (error) {
    console.error("Unable to create support ticket:", error);
    return NextResponse.json({ error: "Unable to create support ticket." }, { status: 500 });
  }

  await writeAuditLog({
    req,
    userId: user.id,
    actorEmail: user.email,
    action: "CREATE",
    moduleName: "Support Helpdesk",
    newValue: { ticketNumber, category: parsed.data.category },
  });

  return NextResponse.json({ ticket: data }, { status: 201 });
}
