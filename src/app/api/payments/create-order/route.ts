import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { amountInr, bookingReference } = body;

    if (!amountInr || amountInr <= 0) {
      return NextResponse.json({ error: "Invalid INR amount" }, { status: 400 });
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
