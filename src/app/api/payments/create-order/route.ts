import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const createOrderSchema = z.object({
  bookingId: z.string().uuid(),
}).strict();

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "Payments are unavailable until Supabase is configured." }, { status: 503 });
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret || keyId.includes("your_key_id") || keySecret.includes("your_razorpay_key_secret")) {
      return NextResponse.json({ error: "Online payment is not configured. No payment has been taken." }, { status: 503 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }
    const parsedBody = createOrderSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "A valid booking ID is required." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in before starting payment." }, { status: 401 });
    }

    const { data: withinRateLimit, error: rateLimitError } = await supabase.rpc(
      "consume_payment_order_rate_limit"
    );
    if (rateLimitError) {
      console.error("Unable to apply payment order rate limit:", rateLimitError);
      return NextResponse.json({ error: "Unable to securely start checkout. Please try again." }, { status: 500 });
    }
    if (!withinRateLimit) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Please try again later." },
        { status: 429 }
      );
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, booking_reference, screen_id, campaign_duration_seconds, base_amount_inr, gst_amount_inr, total_amount_inr, status")
      .eq("id", parsedBody.data.bookingId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (bookingError) {
      console.error("Unable to load payment booking:", bookingError);
      return NextResponse.json({ error: "Unable to verify this booking." }, { status: 500 });
    }
    if (!booking || booking.status !== "Payment Pending") {
      return NextResponse.json({ error: "This booking is not approved for payment." }, { status: 409 });
    }

    const { data: screen, error: screenError } = await supabase
      .from("screens")
      .select("base_price_inr, max_duration_seconds")
      .eq("id", booking.screen_id)
      .maybeSingle();
    if (screenError) {
      console.error("Unable to load payment screen pricing:", screenError);
      return NextResponse.json({ error: "Unable to verify the screen price." }, { status: 500 });
    }
    if (!screen || booking.campaign_duration_seconds > screen.max_duration_seconds) {
      return NextResponse.json({ error: "This screen is no longer available for the selected duration." }, { status: 409 });
    }

    const durationMultipliers: Record<number, number> = { 30: 0.75, 60: 1, 120: 1.5 };
    const durationMultiplier = durationMultipliers[booking.campaign_duration_seconds];
    if (!durationMultiplier) {
      return NextResponse.json({ error: "This booking has an unsupported duration or price." }, { status: 409 });
    }
    const baseAmountInr = Math.round(screen.base_price_inr * durationMultiplier);
    if (!Number.isSafeInteger(baseAmountInr) || baseAmountInr <= 0) {
      return NextResponse.json({ error: "This booking has an unsupported duration or price." }, { status: 409 });
    }
    const gstAmountInr = Math.round(baseAmountInr * 0.18);
    const totalAmountInr = baseAmountInr + gstAmountInr;
    if (!Number.isSafeInteger(gstAmountInr) || !Number.isSafeInteger(totalAmountInr) || totalAmountInr <= 0) {
      return NextResponse.json({ error: "This booking has an unsupported duration or price." }, { status: 409 });
    }
    if (
      booking.base_amount_inr !== baseAmountInr ||
      booking.gst_amount_inr !== gstAmountInr ||
      booking.total_amount_inr !== totalAmountInr
    ) {
      return NextResponse.json(
        { error: "Screen pricing has changed. Please submit a new booking request." },
        { status: 409 }
      );
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: totalAmountInr * 100,
      currency: "INR",
      receipt: booking.booking_reference.slice(0, 40),
    });

    const { data: payment, error: paymentError } = await supabase.rpc("record_razorpay_order", {
      p_booking_id: booking.id,
      p_razorpay_order_id: order.id,
    });
    if (paymentError || !payment) {
      console.error("Unable to persist Razorpay order:", paymentError);
      return NextResponse.json({ error: "Payment order could not be securely linked to the booking." }, { status: 500 });
    }

    const { error: activityError } = await supabase.rpc("record_user_activity", {
      p_event_type: "checkout_started",
      p_booking_reference: booking.booking_reference,
      p_amount_inr: totalAmountInr,
    });
    if (activityError) {
      console.error("Unable to record checkout activity:", activityError);
      return NextResponse.json({ error: "Checkout activity could not be recorded." }, { status: 500 });
    }

    return NextResponse.json({
      paymentId: payment.id,
      orderId: order.id,
      keyId,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
    });
  } catch (error) {
    console.error("Razorpay create-order error:", error);
    return NextResponse.json({ error: "Failed to create a secure payment order." }, { status: 500 });
  }
}
