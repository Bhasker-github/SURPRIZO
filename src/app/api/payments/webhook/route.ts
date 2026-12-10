import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createServiceSupabaseClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export async function POST(request: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "Webhook unavailable until Supabase is configured." }, { status: 503 });
    }

    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || webhookSecret.includes("your_razorpay_webhook_secret")) {
      return NextResponse.json({ error: "Webhook secret is not configured." }, { status: 503 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    if (!signature) {
      return NextResponse.json({ error: "Missing webhook signature." }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const supplied = Buffer.from(signature, "hex");
    const expected = Buffer.from(expectedSignature, "hex");
    if (
      !/^[a-f\d]{64}$/i.test(signature) ||
      supplied.length !== expected.length ||
      !crypto.timingSafeEqual(supplied, expected)
    ) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
    }

    let event: { event?: string; payload?: Record<string, { entity?: Record<string, unknown> }> };
    try {
      event = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
    }

    const supabase = createServiceSupabaseClient();
    const eventType = event.event;

    if (eventType === "payment.captured") {
      const paymentEntity = event.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id as string | undefined;
      const paymentId = paymentEntity?.id as string | undefined;
      if (orderId && paymentId) {
        const { data: payment, error: paymentError } = await supabase
          .from("payments")
          .update({ razorpay_payment_id: paymentId, status: "captured" })
          .eq("razorpay_order_id", orderId)
          .select("booking_id")
          .maybeSingle();
        if (paymentError) throw paymentError;
        if (payment?.booking_id) {
          const { error: bookingError } = await supabase
            .from("bookings")
            .update({ status: "Confirmed" })
            .eq("id", payment.booking_id)
            .eq("status", "Payment Pending");
          if (bookingError) throw bookingError;
        }
      }
    } else if (eventType === "payment.failed") {
      const paymentEntity = event.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id as string | undefined;
      if (orderId) {
        const { error: paymentError } = await supabase
          .from("payments")
          .update({ status: "failed" })
          .eq("razorpay_order_id", orderId);
        if (paymentError) throw paymentError;
      }
    } else if (eventType === "refund.processed") {
      const refundEntity = event.payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id as string | undefined;
      if (paymentId) {
        const { error: paymentError } = await supabase
          .from("payments")
          .update({ status: "refunded" })
          .eq("razorpay_payment_id", paymentId);
        if (paymentError) throw paymentError;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Razorpay webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
