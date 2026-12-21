import { NextResponse } from "next/server";
import { clearServerSessionCookie } from "@/lib/supabase-server";

export async function POST() {
  await clearServerSessionCookie();
  return NextResponse.json({ ok: true });
}

