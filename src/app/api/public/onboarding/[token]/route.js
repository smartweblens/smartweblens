import { NextResponse } from "next/server";
import {
  formatPersonCode,
  inferDepartmentFromRole,
  todayISO,
  uid,
} from "@/lib/admin-defaults";
import {
  fetchSupabaseState,
  isSupabaseConfigured,
  saveSupabaseState,
} from "@/lib/supabase-server";

const MAX_IMAGE_DATA_URL_LEN = 650000; // ~480KB binary cap for base64 image

const findLinkStatus = (links, token) => {
  const clean = String(token || "").trim();
  if (!clean) return { state: "invalid" };
  const idx = (links || []).findIndex((l) => l.token === clean);
  if (idx === -1) return { state: "invalid" };
  const link = links[idx];
  if (link.used) return { state: "used", link, idx };
  if (link.expiresAt && Date.now() > new Date(link.expiresAt).getTime()) {
    return { state: "expired", link, idx };
  }
  return { state: "valid", link, idx };
};

const getNextPersonSeq = (list = [], isIntern = false) => {
  const base = isIntern ? 260 : 1;
  const maxExisting = list.reduce((max, item) => {
    const code = String((isIntern ? item.internCode : item.empCode) || "");
    const m = code.match(/(\d+)$/);
    const n = m ? Number(m[1]) : 0;
    return n > max ? n : max;
  }, base - 1);
  return maxExisting + 1;
};

const makeUniqueLoginId = (name, email, existingList = []) => {
  const baseFromEmail = String(email || "").split("@")[0].replace(/[^a-z0-9.]/gi, "").toLowerCase();
  const baseFromName = String(name || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
  const base = `${baseFromName || baseFromEmail || "user"}.swl`;
  const used = new Set(existingList.map((p) => String(p.loginId || "").toLowerCase()));
  if (!used.has(base)) return base;
  let counter = 2;
  while (used.has(`${base}${counter}`)) counter += 1;
  return `${base}${counter}`;
};

const validateImageDataUrl = (dataUrl, label = "Image") => {
  if (!dataUrl) return null;
  if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(dataUrl)) {
    return `Invalid ${label} format. Please upload PNG, JPG, or WEBP.`;
  }
  if (dataUrl.length > MAX_IMAGE_DATA_URL_LEN) {
    return `${label} is too large. Please upload a smaller image.`;
  }
  return null;
};

export async function GET(_request, { params }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, reason: "unconfigured", error: "Service unavailable." },
      { status: 503 }
    );
  }

  try {
    const { token } = await params;
    const db = await fetchSupabaseState();
    const check = findLinkStatus(db.onboardingLinks, token);

    if (check.state !== "valid") {
      return NextResponse.json(
        { ok: false, reason: check.state },
        { status: check.state === "invalid" ? 404 : 410 }
      );
    }

    return NextResponse.json({
      ok: true,
      kind: check.link.kind || "client",
      expiresAt: check.link.expiresAt,
      label: check.link.label || "",
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to verify link." },
      { status: 500 }
    );
  }
}

export async function POST(request, { params }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Service unavailable." },
      { status: 503 }
    );
  }

  try {
    const { token } = await params;
    const body = await request.json();

    const db = await fetchSupabaseState();
    const check = findLinkStatus(db.onboardingLinks, token);

    if (check.state !== "valid") {
      return NextResponse.json(
        {
          ok: false,
          reason: check.state,
          error:
            check.state === "used"
              ? "This onboarding link has already been submitted."
              : check.state === "expired"
              ? "This onboarding link has expired."
              : "Invalid onboarding link.",
        },
        { status: check.state === "invalid" ? 404 : 410 }
      );
    }

    const kind = check.link.kind || "client";
    const nowIso = new Date().toISOString();

    // ── EMPLOYEE / INTERN ONBOARDING ──
    if (kind === "employee" || kind === "intern") {
      const isIntern = kind === "intern";
      const name = String(body?.name || "").trim();
      const email = String(body?.email || "").trim().toLowerCase();
      const phone = String(body?.phone || "").trim();
      const bloodGroup = String(body?.bloodGroup || "O+").trim().toUpperCase();
      const dob = String(body?.dob || "").trim();
      const address = String(body?.address || "").trim();
      const emergencyContact = String(body?.emergencyContact || "").trim();
      const resumeLink = String(body?.resumeLink || "").trim();
      const photo = String(body?.photo || "").trim();
      const joinDate = String(body?.joinDate || todayISO()).trim() || todayISO();

      if (!name || !email || !phone) {
        return NextResponse.json(
          { ok: false, error: "Please fill Name, Email, and Phone number." },
          { status: 400 }
        );
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json(
          { ok: false, error: "Please enter a valid email address." },
          { status: 400 }
        );
      }

      const photoErr = validateImageDataUrl(photo, "Profile photo");
      if (photoErr) {
        return NextResponse.json({ ok: false, error: photoErr }, { status: 400 });
      }

      const listKey = isIntern ? "interns" : "employees";
      const existingList = db[listKey] || [];
      const seq = getNextPersonSeq(existingList, isIntern);
      const code = formatPersonCode(isIntern ? "intern" : "employee", joinDate, seq);
      const recordId = uid(isIntern ? "int" : "emp");
      const allPeople = [...(db.employees || []), ...(db.interns || [])];
      const loginId = makeUniqueLoginId(name, email, allPeople);

      const newPerson = isIntern
        ? {
            id: recordId,
            internCode: code,
            name,
            email,
            loginId,
            password: "", // Admin sets password on approval
            phone,
            photo,
            bloodGroup,
            dob,
            address,
            emergencyContact,
            resumeLink,
            college: String(body?.college || "").trim(),
            track: String(body?.track || "Full Stack Developer Intern (MERN)").trim(),
            department:
              String(body?.department || "").trim() ||
              inferDepartmentFromRole(body?.track || ""),
            mentor: db.employees?.[0]?.name || "Super Admin",
            stipend: 0,
            startDate: joinDate,
            endDate: "",
            progress: 0,
            status: "Active",
            pendingApproval: false,
            permissions: ["overview"],
            onboardingToken: check.link.token,
            createdAt: nowIso,
          }
        : {
            id: recordId,
            empCode: code,
            name,
            email,
            loginId,
            password: "", // Admin sets password
            phone,
            photo,
            bloodGroup,
            dob,
            address,
            emergencyContact,
            resumeLink,
            designation: String(body?.designation || "Web Developer").trim(),
            department: String(body?.department || "Engineering").trim(),
            salary: 0,
            joinDate,
            status: "Active",
            pendingApproval: false,
            permissions: ["overview"],
            onboardingToken: check.link.token,
            createdAt: nowIso,
          };

      const nextList = [newPerson, ...existingList];
      const nextLinks = (db.onboardingLinks || []).map((l, i) =>
        i === check.idx
          ? {
              ...l,
              used: true,
              usedAt: nowIso,
              submittedRecordId: recordId,
              submittedCompany: name,
            }
          : l
      );
      const nextActivity = [
        {
          id: uid("act"),
          actor: name,
          type: isIntern ? "Intern" : "Employee",
          message: `New ${isIntern ? "intern" : "employee"} onboarding submitted by ${name} (${code}). Account activated.`,
          createdAt: nowIso,
        },
        ...(db.activity || []),
      ].slice(0, 120);

      await saveSupabaseState(
        {
          ...db,
          [listKey]: nextList,
          onboardingLinks: nextLinks,
          activity: nextActivity,
        },
        [listKey, "onboardingLinks", "activity"]
      );

      return NextResponse.json({ ok: true });
    }

    // ── CLIENT ONBOARDING ──
    const companyName = String(body?.companyName || "").trim();
    const contactName = String(body?.contactName || "").trim();
    const contactPhone = String(body?.contactPhone || "").trim();
    const contactEmail = String(body?.contactEmail || "").trim().toLowerCase();
    const website = String(body?.website || "").trim();
    const gstNumber = String(body?.gstNumber || "").trim().toUpperCase();
    const address = String(body?.address || "").trim();
    const projectType = String(body?.projectType || "Business Website").trim();
    const brandAssetLink = String(body?.brandAssetLink || "").trim();
    const logoDataUrl = String(body?.logoDataUrl || "").trim();

    if (!companyName || !contactName || !contactPhone || !contactEmail) {
      return NextResponse.json(
        { ok: false, error: "Please fill all required fields." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const logoErr = validateImageDataUrl(logoDataUrl, "Logo image");
    if (logoErr) {
      return NextResponse.json({ ok: false, error: logoErr }, { status: 400 });
    }

    const clientRecordId = uid("cl");

    const newClient = {
      id: clientRecordId,
      clientId: "PENDING",
      companyName,
      contactName,
      contactPhone,
      contactEmail,
      website,
      gstNumber,
      address,
      projectName: check.link.label || "",
      projectType,
      startDate: todayISO(),
      completionDate: "",
      status: "Pending Verification",
      githubUrl: "",
      driveUrl: brandAssetLink,
      invoiceUrl: "",
      logoDataUrl,
      tags: ["#NewClient"],
      notes: "Submitted via Client Onboarding Form.",
      onboardingToken: check.link.token,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextLinks = (db.onboardingLinks || []).map((l, i) =>
      i === check.idx
        ? {
            ...l,
            used: true,
            usedAt: nowIso,
            submittedClientId: clientRecordId,
            submittedCompany: companyName,
          }
        : l
    );

    const nextClients = [newClient, ...(db.clients || [])];
    const nextActivity = [
      {
        id: uid("act"),
        actor: contactName,
        type: "Client",
        message: `New client onboarding submitted by ${companyName} (${contactName}). Pending approval.`,
        createdAt: nowIso,
      },
      ...(db.activity || []),
    ].slice(0, 120);

    await saveSupabaseState(
      {
        ...db,
        clients: nextClients,
        onboardingLinks: nextLinks,
        activity: nextActivity,
      },
      ["clients", "onboardingLinks", "activity"]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Submission failed. Please try again." },
      { status: 500 }
    );
  }
}
