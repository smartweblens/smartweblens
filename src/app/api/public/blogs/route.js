import { NextResponse } from "next/server";
import { fetchSupabaseState, isSupabaseConfigured } from "@/lib/supabase-server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, configured: false, blogs: [] });
  }

  try {
    const db = await fetchSupabaseState();
    const published = (db.blogs || []).filter((b) => b.status === "Published");
    return NextResponse.json({ ok: true, configured: true, blogs: published });
  } catch {
    return NextResponse.json({ ok: true, configured: true, blogs: [] });
  }
}

