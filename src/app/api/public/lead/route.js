import { NextResponse } from "next/server";
import { uid } from "@/lib/admin-defaults";
import {
  fetchSupabaseState,
  isSupabaseConfigured,
  saveSupabaseState,
} from "@/lib/supabase-server";

export async function POST(request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase not configured" },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const db = await fetchSupabaseState();

    const newLead = {
      id: uid("lead"),
      name: String(body.name || "Website Visitor").trim(),
      email: String(body.email || "").trim(),
      phone: String(body.phone || "").trim(),
      service: String(body.service || "General Inquiry").trim(),
      message: String(body.message || "").trim(),
      source: String(body.source || "Website Form").trim(),
      status: "New",
      priority: "Medium",
      assignedTo: "Unassigned",
      notes: "",
      createdAt: new Date().toISOString(),
    };

    const nextLeads = [newLead, ...(db.leads || [])];
    const nextActivity = [
      {
        id: uid("act"),
        actor: newLead.name,
        type: "Lead",
        message: `New inquiry from ${newLead.name} (${newLead.service}) via ${newLead.source}.`,
        createdAt: new Date().toISOString(),
      },
      ...(db.activity || []),
    ].slice(0, 120);

    await saveSupabaseState(
      { ...db, leads: nextLeads, activity: nextActivity },
      ["leads", "activity"]
    );

    return NextResponse.json({ ok: true, lead: newLead });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save lead" },
      { status: 500 }
    );
  }
}

