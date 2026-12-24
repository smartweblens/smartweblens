import { NextResponse } from "next/server";
import {
  isReachConfigured,
  syncContactToReach,
} from "@/lib/hostinger-reach";

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body?.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (!isReachConfigured()) {
      return NextResponse.json(
        { ok: false, error: "Newsletter service is not configured yet." },
        { status: 503 }
      );
    }

    const res = await syncContactToReach({
      email,
      note: "Blog Newsletter Subscriber",
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: "Could not subscribe right now. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      alreadySubscribed: Boolean(res.alreadyExists),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Subscription failed." },
      { status: 500 }
    );
  }
}
