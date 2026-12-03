import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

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

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || !("bookingId" in body) || typeof body.bookingId !== "string") {
      return NextResponse.json({ error: "A booking ID is required." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in before starting payment." }, { status: 401 });
    }

    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("id, booking_reference, total_amount_inr, status")
      .eq("id", body.bookingId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (bookingError) {
      console.error("Unable to load payment booking:", bookingError);
      return NextResponse.json({ error: "Unable to verify this booking." }, { status: 500 });
    }
    if (!booking || booking.status !== "Payment Pending") {
      return NextResponse.json({ error: "This booking is not approved for payment." }, { status: 409 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: booking.total_amount_inr * 100,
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
      p_amount_inr: booking.total_amount_inr,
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
