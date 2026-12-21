import { NextResponse } from "next/server";
import { getServerSession, isSupabaseConfigured } from "@/lib/supabase-server";

export async function GET() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return NextResponse.json({ configured: false, session: null });
  }
  const session = await getServerSession();
  return NextResponse.json({ configured: true, session: session || null });
}

