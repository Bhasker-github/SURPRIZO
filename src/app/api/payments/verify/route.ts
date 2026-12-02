import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      demoMode,
    } = await req.json();

    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (demoMode || !keySecret || keySecret.includes("your_razorpay_key_secret")) {
      return NextResponse.json({
        verified: true,
        demoMode: true,
        status: "Awaiting Venue Confirmation",
        message:
          "Test-mode payment recorded. Booking remains 'Awaiting Venue Confirmation' until a real venue partner confirms.",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const isAuthentic = expectedSignature === razorpay_signature;

    if (!isAuthentic) {
      return NextResponse.json(
        { verified: false, error: "Invalid payment signature" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      verified: true,
      demoMode: false,
      status: "Awaiting Venue Confirmation",
    });
  } catch (error) {
    console.error("Razorpay verify error:", error);
    return NextResponse.json(
      { error: "Payment verification failed" },
      { status: 500 }
    );
  }
}
