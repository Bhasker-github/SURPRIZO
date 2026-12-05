import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import Razorpay from "razorpay";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1).max(128),
  razorpay_payment_id: z.string().min(1).max(128),
  razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i),
}).strict();

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "Payment verification is unavailable until Supabase is configured." }, { status: 503 });
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret || keyId.includes("your_key_id") || keySecret.includes("your_razorpay_key_secret")) {
      return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }
    const parsedBody = verifyPaymentSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "Incomplete payment verification details." }, { status: 400 });
    }

    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = parsedBody.data;
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const suppliedSignature = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    if (
      suppliedSignature.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(suppliedSignature, expectedBuffer)
    ) {
      return NextResponse.json({ error: "Invalid payment signature." }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to verify this payment." }, { status: 401 });
    }
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("id, amount_inr")
      .eq("razorpay_order_id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (paymentError) {
      console.error("Unable to load payment record:", paymentError);
      return NextResponse.json({ error: "Unable to verify the payment record." }, { status: 500 });
    }
    if (!payment) {
      return NextResponse.json({ error: "Payment record was not found." }, { status: 404 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const gatewayPayment = await razorpay.payments.fetch(paymentId);
    if (
      gatewayPayment.order_id !== orderId ||
      gatewayPayment.amount !== payment.amount_inr * 100 ||
      gatewayPayment.status !== "captured"
    ) {
      return NextResponse.json(
        { error: "The gateway has not confirmed a captured payment for this booking." },
        { status: 409 }
      );
    }

    const { data: verifiedPayment, error: verifyError } = await supabase.rpc("confirm_razorpay_payment", {
      p_payment_id: payment.id,
      p_razorpay_payment_id: paymentId,
      p_razorpay_signature: signature,
    });
    if (verifyError || !verifiedPayment) {
      console.error("Unable to persist verified payment:", verifyError);
      return NextResponse.json({ error: "Verified payment could not be recorded." }, { status: 500 });
    }

    const { data: booking, error: bookingStatusError } = await supabase
      .from("bookings")
      .select("status")
      .eq("id", verifiedPayment.booking_id)
      .eq("user_id", user.id)
      .single();
    if (bookingStatusError) {
      console.error("Unable to load verified booking status:", bookingStatusError);
      return NextResponse.json({ error: "Payment was verified, but the booking status could not be loaded." }, { status: 500 });
    }

    return NextResponse.json({
      verified: true,
      paymentStatus: verifiedPayment.status,
      bookingStatus: booking.status,
    });
  } catch (error) {
    console.error("Razorpay verify error:", error);
    return NextResponse.json({ error: "Payment verification failed." }, { status: 500 });
  }
}
