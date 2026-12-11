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
      const amount = paymentEntity?.amount as number | undefined;
      const currency = paymentEntity?.currency as string | undefined;

      if (orderId && paymentId) {
        const { data: existingPayment, error: lookupError } = await supabase
          .from("payments")
          .select("id, booking_id, amount_inr, status")
          .eq("razorpay_order_id", orderId)
          .maybeSingle();
        if (lookupError) throw lookupError;

        if (!existingPayment) {
          return NextResponse.json({ error: "Payment record not found." }, { status: 404 });
        }

        if (currency !== "INR" || amount !== existingPayment.amount_inr * 100) {
          console.error("Webhook amount or currency mismatch:", { orderId, amount, currency, expectedInr: existingPayment.amount_inr });
          return NextResponse.json({ error: "Payment amount or currency mismatch." }, { status: 400 });
        }

        if (existingPayment.status !== "captured") {
          const { error: paymentError } = await supabase
            .from("payments")
            .update({ razorpay_payment_id: paymentId, status: "captured" })
            .eq("id", existingPayment.id);
          if (paymentError) throw paymentError;
        }

        if (existingPayment.booking_id) {
          const { error: bookingError } = await supabase
            .from("bookings")
            .update({ status: "Confirmed" })
            .eq("id", existingPayment.booking_id)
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
