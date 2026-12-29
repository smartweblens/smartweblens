import { NextResponse } from "next/server";
import { ALL_MODULE_IDS } from "@/lib/admin-defaults";
import {
  fetchSupabaseState,
  isSupabaseConfigured,
  saveSupabaseState,
  setServerSessionCookie,
  verifyPassword,
} from "@/lib/supabase-server";

export async function POST(request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: "Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (and Vercel).",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const idClean = String(body.identifier || "").trim().toLowerCase();
    const password = String(body.password || "");
    const allowedTypes = Array.isArray(body.allowedTypes)
      ? body.allowedTypes
      : ["admin", "employee", "intern"];
    const canType = (t) => allowedTypes.includes(t);

    if (!idClean || !password) {
      return NextResponse.json(
        { ok: false, configured: true, error: "Please enter Login ID and password." },
        { status: 400 }
      );
    }

    const db = await fetchSupabaseState();

    // 1. Check Super Admin
    const { adminEmail, adminPassword, adminName } = db.settings || {};
    if (
      canType("admin") &&
      (idClean === String(adminEmail || "").toLowerCase() ||
        idClean === "admin" ||
        idClean === "superadmin" ||
        idClean === "admin@swl.in") &&
      verifyPassword(password, adminPassword)
    ) {
      const session = {
        id: "super_admin",
        name: adminName || "Super Admin",
        email: adminEmail,
        loginId: adminEmail,
        role: "Super Admin",
        userType: "admin",
        permissions: ALL_MODULE_IDS,
        loggedInAt: new Date().toISOString(),
      };
      await setServerSessionCookie(session);
      const nextActivity = [
        {
          id: `act_${Date.now().toString(36)}`,
          actor: session.name,
          type: "Auth",
          message: `${session.name} logged into Admin Console.`,
          createdAt: new Date().toISOString(),
        },
        ...(db.activity || []),
      ].slice(0, 120);
      await saveSupabaseState({ ...db, activity: nextActivity }, ["activity"]);
      return NextResponse.json({ ok: true, configured: true, session });
    }

    // 2. Check Employees
    const emp = (db.employees || []).find(
      (e) =>
        String(e.email || "").toLowerCase() === idClean ||
        String(e.loginId || "").toLowerCase() === idClean ||
        String(e.empCode || "").toLowerCase() === idClean
    );
    if (emp) {
      if (!canType("employee")) {
        return NextResponse.json(
          { ok: false, configured: true, error: "Employees please use the Team Login portal (/login)." },
          { status: 403 }
        );
      }
      if (emp.status === "Pending Verification") {
        return NextResponse.json(
          { ok: false, configured: true, error: "Your onboarding is pending Admin approval." },
          { status: 403 }
        );
      }
      if (emp.status === "Suspended") {
        const reason = String(emp.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Suspended",
            reason,
            error: reason
              ? `Your account has been suspended. Reason: ${reason}`
              : "Your account has been suspended. Please contact the administrator.",
          },
          { status: 403 }
        );
      }
      if (emp.status === "Blocked") {
        const reason = String(emp.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Blocked",
            reason,
            error: reason
              ? `Your account has been blocked. Reason: ${reason}`
              : "Your account has been blocked. Please contact the administrator.",
          },
          { status: 403 }
        );
      }
      if (emp.status === "Blacklisted") {
        const reason = String(emp.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Blacklisted",
            reason,
            error: reason
              ? `Your account has been blacklisted. Reason: ${reason}`
              : "Your account has been blacklisted. Please contact the administrator.",
          },
          { status: 403 }
        );
      }
      if (emp.status === "Ex-Employee") {
        const reason = String(emp.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Ex-Employee",
            reason,
            error: reason
              ? `This account is marked as Ex-Employee. Reason: ${reason}`
              : "This account is marked as Ex-Employee and login access has been deactivated.",
          },
          { status: 403 }
        );
      }
      if (emp.status !== "Active") {
        return NextResponse.json(
          { ok: false, configured: true, error: "This employee account is currently inactive." },
          { status: 403 }
        );
      }
      if (verifyPassword(password, emp.password)) {
        const session = {
          id: emp.id,
          name: emp.name,
          email: emp.email,
          loginId: emp.loginId,
          role: emp.designation || "Employee",
          userType: "employee",
          permissions: emp.permissions?.length ? emp.permissions : ["overview"],
          loggedInAt: new Date().toISOString(),
        };
        await setServerSessionCookie(session);
        const nextActivity = [
          {
            id: `act_${Date.now().toString(36)}`,
            actor: session.name,
            type: "Auth",
            message: `Employee ${session.name} (${emp.empCode}) logged in.`,
            createdAt: new Date().toISOString(),
          },
          ...(db.activity || []),
        ].slice(0, 120);
        await saveSupabaseState({ ...db, activity: nextActivity }, ["activity"]);
        return NextResponse.json({ ok: true, configured: true, session });
      }
    }

    // 3. Check Interns
    const intern = (db.interns || []).find(
      (i) =>
        String(i.email || "").toLowerCase() === idClean ||
        String(i.loginId || "").toLowerCase() === idClean ||
        String(i.internCode || "").toLowerCase() === idClean
    );
    if (intern) {
      if (!canType("intern")) {
        return NextResponse.json(
          { ok: false, configured: true, error: "Interns please use the Team Login portal (/login)." },
          { status: 403 }
        );
      }
      if (intern.status === "Pending Verification") {
        return NextResponse.json(
          { ok: false, configured: true, error: "Your internship onboarding is pending Admin approval." },
          { status: 403 }
        );
      }
      if (intern.status === "Suspended") {
        const reason = String(intern.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Suspended",
            reason,
            error: reason
              ? `Your account has been suspended. Reason: ${reason}`
              : "Your account has been suspended. Please contact the administrator.",
          },
          { status: 403 }
        );
      }
      if (intern.status === "Blocked") {
        const reason = String(intern.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Blocked",
            reason,
            error: reason
              ? `Your account has been blocked. Reason: ${reason}`
              : "Your account has been blocked. Please contact the administrator.",
          },
          { status: 403 }
        );
      }
      if (intern.status === "Blacklisted") {
        const reason = String(intern.statusReason || "").trim();
        return NextResponse.json(
          {
            ok: false,
            configured: true,
            status: "Blacklisted",
            reason,
            error: reason
              ? `Your account has been blacklisted. Reason: ${reason}`
              : "Your account has been blacklisted. Please contact the administrator.",
          },
          { status: 403 }
        );
      }
      if (intern.status === "Dropped" || intern.status === "Inactive") {
        return NextResponse.json(
          { ok: false, configured: true, error: "This intern account has been deactivated." },
          { status: 403 }
        );
      }
      if (verifyPassword(password, intern.password)) {
        const session = {
          id: intern.id,
          name: intern.name,
          email: intern.email,
          loginId: intern.loginId,
          role: `Intern · ${intern.track}`,
          userType: "intern",
          permissions: intern.permissions?.length ? intern.permissions : ["overview"],
          loggedInAt: new Date().toISOString(),
        };
        await setServerSessionCookie(session);
        const nextActivity = [
          {
            id: `act_${Date.now().toString(36)}`,
            actor: session.name,
            type: "Auth",
            message: `Intern ${session.name} (${intern.internCode}) logged in.`,
            createdAt: new Date().toISOString(),
          },
          ...(db.activity || []),
        ].slice(0, 120);
        await saveSupabaseState({ ...db, activity: nextActivity }, ["activity"]);
        return NextResponse.json({ ok: true, configured: true, session });
      }
    }

    return NextResponse.json(
      { ok: false, configured: true, error: "Invalid ID / Email or password. Please check and try again." },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, configured: true, error: err?.message || "Authentication failed." },
      { status: 500 }
    );
  }
}

