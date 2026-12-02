import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { amountInr, bookingReference } = body;

    if (
      typeof amountInr !== "number" ||
      !Number.isInteger(amountInr) ||
      amountInr <= 0 ||
      typeof bookingReference !== "string" ||
      bookingReference.length < 1 ||
      bookingReference.length > 64
    ) {
      return NextResponse.json({ error: "Invalid INR amount" }, { status: 400 });
    }

    let supabase: Awaited<ReturnType<typeof createServerSupabaseClient>> | null = null;
    if (isSupabaseConfigured()) {
      supabase = await createServerSupabaseClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        return NextResponse.json({ error: "Please sign in before starting checkout." }, { status: 401 });
      }
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret || keyId.includes("your_key_id")) {
      return NextResponse.json({
        demoMode: true,
        orderId: `order_demo_${Date.now()}`,
        amount: amountInr * 100,
        currency: "INR",
        receipt: bookingReference || `rcpt_${Date.now()}`,
        message: "Razorpay credentials not configured. Running in Test Demo Mode.",
      });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: Math.round(amountInr * 100),
      currency: "INR",
      receipt: bookingReference || `rcpt_${Date.now()}`,
    });

    if (supabase) {
      const { error } = await supabase.rpc("record_user_activity", {
        p_event_type: "checkout_started",
        p_booking_reference: bookingReference,
        p_amount_inr: amountInr,
      });

      if (error) {
        console.error("Unable to record checkout activity:", error);
        return NextResponse.json(
          { error: "Checkout activity could not be recorded." },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      demoMode: false,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
    });
  } catch (error) {
    console.error("Razorpay create-order error:", error);
    return NextResponse.json(
      { error: "Failed to create Razorpay order" },
      { status: 500 }
    );
  }
}
