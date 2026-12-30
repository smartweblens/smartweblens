"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCheck,
  Download,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Printer,
  Save,
  Send,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  currentMonthISO,
  exportToCSV,
  formatDate,
  todayISO,
  updateAdminDB,
} from "@/lib/admin-store";
import { downloadElementAsPdf, generateElementPdfBase64 } from "@/lib/pdf-export";
import { isHrOrAdminUser } from "@/lib/chat-utils";
import SalarySlipSheet, {
  PAYMENT_MODES,
  PAYROLL_BASES,
  ScaledPayslipFrame,
  computePayslipBreakdown,
  formatSlipMonth,
  getDaysInMonth,
  getFinancialYearStartMonth,
  getMissingPayrollFields,
  getPayrollDivisor,
} from "./SalarySlipSheet";

const STATUSES = ["Present", "Absent", "Half-Day", "Leave"];

export function AttendanceTab({ db, session, notify }) {
  const isSuperAdmin =
    session?.userType === "admin" ||
    (isHrOrAdminUser(session, db) &&
      Array.isArray(session?.permissions) &&
      session.permissions.includes("attendance"));
  const userId = session?.id;
  const today = todayISO();
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(currentMonthISO());

  const allPeople = useMemo(
    () => [
      ...(db.employees || []).map((e) => ({
        id: e.id,
        name: e.name,
        code: e.empCode,
        kind: "Employee",
        role: e.designation,
      })),
      ...(db.interns || []).map((i) => ({
        id: i.id,
        name: i.name,
        code: i.internCode,
        kind: "Intern",
        role: i.track,
      })),
    ],
    [db.employees, db.interns]
  );

  // Non-super-admin users can only view their own attendance
  const people = useMemo(
    () => (isSuperAdmin ? allPeople : allPeople.filter((p) => p.id === userId)),
    [isSuperAdmin, allPeople, userId]
  );

  const dayMap = db.attendance?.[date] || {};

  const getNowHHMM = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const formatHHMM = (val) => {
    if (!val || val === "-" || val === "—") return "—";
    const m = String(val).match(/^(\d{2}):(\d{2})$/);
    if (!m) return val;
    const h = Number(m[1]);
    const ampm = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 || 12;
    return `${String(h12).padStart(2, "0")}:${m[2]} ${ampm}`;
  };

  const mark = (personId, status) => {
    // Strictly Admin-only: employees & interns cannot mark or edit attendance
    if (!isSuperAdmin) return;
    const nowTime = getNowHHMM();
    updateAdminDB((prev) => {
      const prevDay = prev.attendance?.[date] || {};
      const existing = prevDay[personId] || {};
      return {
        ...prev,
        attendance: {
          ...(prev.attendance || {}),
          [date]: {
            ...prevDay,
            [personId]: {
              ...existing,
              status,
              checkIn:
                existing.checkIn && existing.checkIn !== "-"
                  ? existing.checkIn
                  : status === "Present" || status === "Half-Day"
                  ? nowTime
                  : "-",
              checkOut: existing.checkOut || "-",
            },
          },
        },
      };
    });
    notify(`Attendance marked: ${status}`);
  };

  const updateTime = (personId, field, value) => {
    if (!isSuperAdmin) return;
    updateAdminDB((prev) => {
      const prevDay = prev.attendance?.[date] || {};
      const existing = prevDay[personId] || { status: "Present", checkIn: "-", checkOut: "-" };
      return {
        ...prev,
        attendance: {
          ...(prev.attendance || {}),
          [date]: {
            ...prevDay,
            [personId]: {
              ...existing,
              [field]: value || "-",
            },
          },
        },
      };
    });
  };

  const stampCheckOut = (personId) => {
    if (!isSuperAdmin) return;
    const now = getNowHHMM();
    updateTime(personId, "checkOut", now);
    notify(`Check-out saved: ${formatHHMM(now)}`);
  };

  const markAllPresent = () => {
    if (!isSuperAdmin) return;
    const nowTime = getNowHHMM();
    updateAdminDB(
      (prev) => {
        const nextDay = { ...(prev.attendance?.[date] || {}) };
        allPeople.forEach((p) => {
          const existing = nextDay[p.id] || {};
          nextDay[p.id] = {
            status: "Present",
            checkIn: existing.checkIn && existing.checkIn !== "-" ? existing.checkIn : nowTime,
            checkOut: existing.checkOut || "-",
          };
        });
        return { ...prev, attendance: { ...(prev.attendance || {}), [date]: nextDay } };
      },
      { actor: session?.name, type: "Attendance", message: `Marked all staff present for ${date}.` }
    );
    notify("All members marked Present!");
  };

  const exportDay = () => {
    if (!isSuperAdmin) {
      const myRows = Object.entries(db.attendance || {})
        .filter(([d]) => d.startsWith(month))
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([d, map]) => ({
          Date: d,
          Name: session?.name || "",
          Status: map[session?.id]?.status || "Unmarked",
          CheckIn: formatHHMM(map[session?.id]?.checkIn),
          CheckOut: formatHHMM(map[session?.id]?.checkOut),
        }));
      exportToCSV(`my-attendance-${month}.csv`, myRows);
      return;
    }
    exportToCSV(
      `attendance-${date}.csv`,
      allPeople.map((p) => ({
        Date: date,
        Code: p.code,
        Name: p.name,
        Type: p.kind,
        Status: dayMap[p.id]?.status || "Unmarked",
        CheckIn: formatHHMM(dayMap[p.id]?.checkIn),
        CheckOut: formatHHMM(dayMap[p.id]?.checkOut),
      }))
    );
  };

  // Monthly history for non-super-admin (strictly own record)
  const myHistory = useMemo(() => {
    if (isSuperAdmin || !userId) return [];
    return Object.entries(db.attendance || {})
      .filter(([d, map]) => d.startsWith(month) && map?.[userId])
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([d, map]) => ({
        date: d,
        status: map[userId]?.status || "Unmarked",
        checkIn: map[userId]?.checkIn || "—",
        checkOut: map[userId]?.checkOut || "—",
      }));
  }, [isSuperAdmin, db.attendance, month, userId]);

  const counts = isSuperAdmin
    ? {
        Present: allPeople.filter((p) => dayMap[p.id]?.status === "Present").length,
        Absent: allPeople.filter((p) => dayMap[p.id]?.status === "Absent").length,
        Leave: allPeople.filter(
          (p) => dayMap[p.id]?.status === "Leave" || dayMap[p.id]?.status === "Half-Day"
        ).length,
      }
    : {
        Present: myHistory.filter((h) => h.status === "Present").length,
        Absent: myHistory.filter((h) => h.status === "Absent").length,
        Leave: myHistory.filter((h) => h.status === "Leave" || h.status === "Half-Day").length,
      };

  const myTodayStatus = dayMap[session?.id]?.status || "Unmarked";

  return (
    <div>
      <div className="swld-kpi-grid">
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">
              {isSuperAdmin ? "Total Staff & Interns" : "My Status (" + formatDate(date) + ")"}
            </div>
            <div className="swld-kpi-value" style={{ fontSize: isSuperAdmin ? 26 : 21 }}>
              {isSuperAdmin ? allPeople.length : myTodayStatus}
            </div>
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">{isSuperAdmin ? "Present" : `Present (${month})`}</div>
            <div className="swld-kpi-value" style={{ color: "var(--d-success)" }}>{counts.Present}</div>
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">{isSuperAdmin ? "Absent" : `Absent (${month})`}</div>
            <div className="swld-kpi-value" style={{ color: "var(--d-danger)" }}>{counts.Absent}</div>
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">{isSuperAdmin ? "Leave / Half-Day" : `Leave / Half-Day (${month})`}</div>
            <div className="swld-kpi-value" style={{ color: "var(--d-warn)" }}>{counts.Leave}</div>
          </div>
        </div>
      </div>

      <div className="swld-card" style={{ marginBottom: isSuperAdmin ? 0 : 18 }}>
        <div className="swld-card-head">
          <div>
            <div className="swld-card-title">
              {isSuperAdmin ? "Daily Attendance Tracker" : "My Attendance"}
            </div>
            <div className="swld-card-sub">
              {isSuperAdmin
                ? `Date: ${formatDate(date)} · Payroll Rule: Present = 1d · Half-Day = 0.5 LOP · Leave = ${db.settings?.leaveIsPaid !== false ? "Paid Leave" : "LOP"} · Absent = 1.0 LOP`
                : `Read-only · Attendance is marked only by Admin (${formatDate(date)})`}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="date"
              className="swld-input"
              style={{ width: 165 }}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={exportDay}>
              <Download size={14} /> {isSuperAdmin ? "CSV" : "My CSV"}
            </button>
            {isSuperAdmin && (
              <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={markAllPresent}>
                <CheckCheck size={14} /> Mark All Present
              </button>
            )}
          </div>
        </div>

        <div className="swld-table-wrap">
          <table className="swld-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Type / Role</th>
                <th>Check-In</th>
                <th>Check-Out</th>
                <th>{isSuperAdmin ? "Mark Attendance" : "Status (Read-Only)"}</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => {
                const rec = dayMap[p.id] || {};
                const st = rec.status || "";
                const inVal = /^\d{2}:\d{2}$/.test(rec.checkIn || "") ? rec.checkIn : "";
                const outVal = /^\d{2}:\d{2}$/.test(rec.checkOut || "") ? rec.checkOut : "";
                return (
                  <tr key={p.id}>
                    <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, whiteSpace: "nowrap" }}>{p.code}</td>
                    <td style={{ fontWeight: 700, color: "var(--d-heading)" }}>{p.name}</td>
                    <td>
                      <span className={`swld-badge ${p.kind === "Intern" ? "swld-badge-info" : "swld-badge-teal"}`}>
                        {p.kind}
                      </span>{" "}
                      <span style={{ fontSize: 12, color: "var(--d-muted)" }}>{p.role}</span>
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
                      {isSuperAdmin ? (
                        <input
                          type="time"
                          className="swld-input"
                          style={{ width: 112, padding: "5px 7px", fontSize: 12 }}
                          value={inVal}
                          onChange={(e) => updateTime(p.id, "checkIn", e.target.value)}
                          title="Edit Check-In Time"
                        />
                      ) : (
                        formatHHMM(rec.checkIn)
                      )}
                    </td>
                    <td style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
                      {isSuperAdmin ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <input
                            type="time"
                            className="swld-input"
                            style={{ width: 112, padding: "5px 7px", fontSize: 12 }}
                            value={outVal}
                            onChange={(e) => updateTime(p.id, "checkOut", e.target.value)}
                            title="Edit Check-Out Time"
                          />
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            style={{ padding: "5px 8px", fontSize: 11 }}
                            onClick={() => stampCheckOut(p.id)}
                            title="Stamp current time as Check-Out"
                          >
                            Out
                          </button>
                        </div>
                      ) : (
                        formatHHMM(rec.checkOut)
                      )}
                    </td>
                    <td>
                      {isSuperAdmin ? (
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {STATUSES.map((s) => (
                            <button
                              key={s}
                              type="button"
                              className={`swld-btn swld-btn-sm ${
                                st === s ? "swld-btn-primary" : "swld-btn-ghost"
                              }`}
                              onClick={() => mark(p.id, s)}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span
                          className={`swld-badge ${
                            st === "Present"
                              ? "swld-badge-success"
                              : st === "Absent"
                              ? "swld-badge-danger"
                              : st
                              ? "swld-badge-warn"
                              : "swld-badge-neutral"
                          }`}
                        >
                          {st || "Unmarked"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Personal monthly attendance log for non-super-admin */}
      {!isSuperAdmin && (
        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">My Monthly Attendance History</div>
              <div className="swld-card-sub">Only your personal records are visible here.</div>
            </div>
            <input
              type="month"
              className="swld-input"
              style={{ width: 170 }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
          {myHistory.length === 0 ? (
            <div style={{ padding: 20, textAlign: "center", color: "var(--d-subtle)", fontSize: 13 }}>
              No attendance records found for {month}.
            </div>
          ) : (
            <div className="swld-table-wrap">
              <table className="swld-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check-In</th>
                    <th>Check-Out</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myHistory.map((h) => (
                    <tr key={h.date}>
                      <td style={{ fontWeight: 700, color: "var(--d-heading)" }}>{formatDate(h.date)}</td>
                      <td>{formatHHMM(h.checkIn)}</td>
                      <td>{formatHHMM(h.checkOut)}</td>
                      <td>
                        <span
                          className={`swld-badge ${
                            h.status === "Present"
                              ? "swld-badge-success"
                              : h.status === "Absent"
                              ? "swld-badge-danger"
                              : "swld-badge-warn"
                          }`}
                        >
                          {h.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const buildSelectableMonths = (anchorMonth, salaryRecords = [], personId = "") => {
  const set = new Set();
  const m = String(anchorMonth || currentMonthISO()).match(/^(\d{4})-(\d{2})$/);
  const baseYear = m ? Number(m[1]) : new Date().getFullYear();
  const baseMon = m ? Number(m[2]) : new Date().getMonth() + 1;
  for (let i = 0; i < 12; i++) {
    const d = new Date(baseYear, baseMon - 1 - i, 1);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    set.add(iso);
  }
  for (const r of salaryRecords || []) {
    if (r?.month && (!personId || r.personId === personId)) {
      set.add(r.month);
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
};

export function SalaryTab({ db, session, notify }) {
  const canManagePayroll =
    session?.userType === "admin" ||
    (isHrOrAdminUser(session, db) &&
      Array.isArray(session?.permissions) &&
      session.permissions.includes("salary"));

  const [month, setMonth] = useState(currentMonthISO());
  const [slipPerson, setSlipPerson] = useState(null);
  const [slipDraft, setSlipDraft] = useState(null);
  const [slipLockedPaid, setSlipLockedPaid] = useState(false);
  const [validationErrors, setValidationErrors] = useState([]);
  const [confirmPayTarget, setConfirmPayTarget] = useState(null); // { person, draft, source: "table"|"modal" }
  const [showEditor, setShowEditor] = useState(true);
  const [maskAccount, setMaskAccount] = useState(true);
  const [showYtd, setShowYtd] = useState(true);
  const [downloadingSlip, setDownloadingSlip] = useState(false);
  const slipRef = useRef(null);

  // Email Single / Multi-Month Payslips state
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailPersonId, setEmailPersonId] = useState("");
  const [emailMonths, setEmailMonths] = useState([]);
  const [emailTo, setEmailTo] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailMaskAccount, setEmailMaskAccount] = useState(true);
  const [emailShowYtd, setEmailShowYtd] = useState(true);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailProgress, setEmailProgress] = useState("");
  const [renderQueueItem, setRenderQueueItem] = useState(null);
  const offscreenSlipRef = useRef(null);

  const allPeople = useMemo(
    () => [
      ...(db.employees || []).map((e) => ({
        id: e.id,
        name: e.name,
        email: e.email || "",
        code: e.empCode,
        kind: "Employee",
        role: e.designation,
        department: e.department || "Engineering",
        joinDate: e.joinDate || "",
        base: Number(e.salary || 0),
        defaultBasic: e.defaultBasic ?? "",
        defaultHra: e.defaultHra ?? "",
        defaultSpecialAllowance: e.defaultSpecialAllowance ?? "",
        defaultConveyance: e.defaultConveyance ?? "",
        defaultEpf: e.defaultEpf ?? "",
        defaultEsi: e.defaultEsi ?? "",
        defaultProfessionalTax: e.defaultProfessionalTax ?? "",
        defaultTds: e.defaultTds ?? "",
        defaultEmployerPf: e.defaultEmployerPf ?? "",
        defaultEmployerEsi: e.defaultEmployerEsi ?? "",
        payMode: e.payMode || PAYMENT_MODES[0],
        bankName: e.bankName || "",
        bankAccountNo: e.bankAccountNo || "",
        ifscCode: e.ifscCode || "",
        panNumber: e.panNumber || "",
        uanNumber: e.uanNumber || "",
        pfNumber: e.pfNumber || "",
        esiNumber: e.esiNumber || "",
        workLocation: e.workLocation || "Patna, Bihar",
      })),
      ...(db.interns || []).map((i) => ({
        id: i.id,
        name: i.name,
        email: i.email || "",
        code: i.internCode,
        kind: "Intern",
        role: i.track || "Intern",
        department: i.department || "Engineering",
        joinDate: i.startDate || "",
        stipendType: i.stipendType || (Number(i.stipend || 0) > 0 ? "Paid" : "Unpaid"),
        base: Number(i.stipend || 0),
        defaultBasic: i.defaultBasic ?? "",
        defaultHra: i.defaultHra ?? "",
        defaultSpecialAllowance: i.defaultSpecialAllowance ?? "",
        defaultConveyance: i.defaultConveyance ?? "",
        defaultEpf: i.defaultEpf ?? "",
        defaultEsi: i.defaultEsi ?? "",
        defaultProfessionalTax: i.defaultProfessionalTax ?? "",
        defaultTds: i.defaultTds ?? "",
        defaultEmployerPf: i.defaultEmployerPf ?? "",
        defaultEmployerEsi: i.defaultEmployerEsi ?? "",
        payMode: i.payMode || PAYMENT_MODES[0],
        bankName: i.bankName || "",
        bankAccountNo: i.bankAccountNo || "",
        ifscCode: i.ifscCode || "",
        panNumber: i.panNumber || "",
        uanNumber: i.uanNumber || "",
        pfNumber: i.pfNumber || "",
        esiNumber: i.esiNumber || "",
        workLocation: i.workLocation || "Patna, Bihar",
      })),
    ],
    [db.employees, db.interns]
  );

  const people = useMemo(
    () =>
      canManagePayroll
        ? allPeople
        : allPeople.filter((p) => p.id === session?.id),
    [canManagePayroll, allPeople, session?.id]
  );

  const getRecord = (person) => {
    const existing = (db.salaryRecords || []).find(
      (r) => r.month === month && r.personId === person.id
    );
    return (
      existing || {
        month,
        personId: person.id,
        bonus: 0,
        deduction: 0,
        status: "Pending",
        paidOn: "",
      }
    );
  };

  const saveRecord = (person, patch, profilePatch = null, logMessage = null) => {
    if (!canManagePayroll) return;
    updateAdminDB(
      (prev) => {
        const records = [...(prev.salaryRecords || [])];
        const idx = records.findIndex(
          (r) => r.month === month && r.personId === person.id
        );
        if (idx >= 0) {
          records[idx] = { ...records[idx], ...patch };
        } else {
          records.push({
            month,
            personId: person.id,
            bonus: 0,
            deduction: 0,
            status: "Pending",
            paidOn: "",
            ...patch,
          });
        }
        const nextState = { ...prev, salaryRecords: records };
        if (profilePatch) {
          const listKey = person.kind === "Intern" ? "interns" : "employees";
          nextState[listKey] = (prev[listKey] || []).map((item) =>
            item.id === person.id ? { ...item, ...profilePatch } : item
          );
        }
        return nextState;
      },
      logMessage
        ? {
            actor: session?.name,
            type: "Payroll",
            message: logMessage,
          }
        : patch.status === "Paid"
        ? {
            actor: session?.name,
            type: "Payroll",
            message: `Marked ${month} salary/stipend Paid for ${person.name}.`,
          }
        : null
    );
  };

  const openSlipModal = (row, prefillErrors = []) => {
    const rec = row.rec || {};
    const calc = row.calc;
    const isLocked = rec.status === "Paid";
    setSlipPerson(row);
    setSlipLockedPaid(isLocked);
    setValidationErrors(prefillErrors);
    setSlipDraft({
      month,
      personId: row.id,
      refNo: calc.refNo,
      basic: calc.earnings.basic,
      hra: calc.earnings.hra,
      specialAllowance: calc.earnings.specialAllowance,
      conveyance: calc.earnings.conveyance,
      bonus: calc.earnings.bonus,
      arrears: calc.earnings.arrears,
      epf: calc.deductions.epf,
      esi: calc.deductions.esi,
      professionalTax: calc.deductions.professionalTax,
      tds: calc.deductions.tds,
      lopDays: calc.lopDays,
      lopDeduction: calc.deductions.lopDeduction,
      lopManualOverride: Boolean(rec.lopManualOverride),
      payrollBasis: calc.payrollBasis,
      leaveIsPaid: calc.leaveIsPaid,
      deduction: calc.deductions.otherDeduction,
      employerPf: calc.employer.pf,
      employerEsi: calc.employer.esi,
      paidDays: calc.paidDays,
      payMode: calc.payMode,
      transactionRef: calc.transactionRef,
      bankName: calc.bankName,
      bankAccountNo: calc.bankAccountNo,
      ifscCode: calc.ifscCode,
      panNumber: calc.panNumber,
      uanNumber: calc.uanNumber,
      pfNumber: calc.pfNumber,
      esiNumber: calc.esiNumber,
      workLocation: calc.workLocation,
      remarks: calc.remarks,
      status: rec.status || "Pending",
      paidOn: rec.paidOn || "",
    });
    setShowEditor(canManagePayroll);
  };

  const buildCleanSlipPatch = (draft) => {
    const toNum = (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };
    return {
      ...draft,
      basic: toNum(draft.basic),
      hra: toNum(draft.hra),
      specialAllowance: toNum(draft.specialAllowance),
      conveyance: toNum(draft.conveyance),
      bonus: toNum(draft.bonus),
      arrears: toNum(draft.arrears),
      epf: toNum(draft.epf),
      esi: toNum(draft.esi),
      professionalTax: toNum(draft.professionalTax),
      tds: toNum(draft.tds),
      lopDays: toNum(draft.lopDays),
      lopDeduction: toNum(draft.lopDeduction),
      deduction: toNum(draft.deduction),
      employerPf: toNum(draft.employerPf),
      employerEsi: toNum(draft.employerEsi),
      paidDays: Math.min(getDaysInMonth(month), toNum(draft.paidDays)),
      ifscCode: String(draft.ifscCode || "").toUpperCase().trim(),
      panNumber: String(draft.panNumber || "").toUpperCase().trim(),
    };
  };

  const buildProfileSyncPatch = (cleanPatch) => ({
    defaultBasic: cleanPatch.basic,
    defaultHra: cleanPatch.hra,
    defaultSpecialAllowance: cleanPatch.specialAllowance,
    defaultConveyance: cleanPatch.conveyance,
    defaultEpf: cleanPatch.epf,
    defaultEsi: cleanPatch.esi,
    defaultProfessionalTax: cleanPatch.professionalTax,
    defaultTds: cleanPatch.tds,
    defaultEmployerPf: cleanPatch.employerPf,
    defaultEmployerEsi: cleanPatch.employerEsi,
    payMode: cleanPatch.payMode,
    bankName: cleanPatch.bankName,
    bankAccountNo: cleanPatch.bankAccountNo,
    ifscCode: cleanPatch.ifscCode,
    panNumber: cleanPatch.panNumber,
    uanNumber: cleanPatch.uanNumber,
    pfNumber: cleanPatch.pfNumber,
    esiNumber: cleanPatch.esiNumber,
    workLocation: cleanPatch.workLocation,
  });

  const saveSlipDetails = () => {
    if (!slipPerson || !slipDraft) return;
    if (slipLockedPaid) {
      notify("This payroll record is Paid and locked. Financial details cannot be changed.");
      return;
    }

    const cleanPatch = buildCleanSlipPatch(slipDraft);
    // If trying to mark Paid inside modal, verify every mandatory field first!
    if (cleanPatch.status === "Paid") {
      const check = getMissingPayrollFields(slipPerson, cleanPatch);
      if (!check.isReady) {
        setValidationErrors(check.missing);
        setShowEditor(true);
        notify(`Fill required fields before marking Paid: ${check.missing.map((m) => m.label).join(", ")}`);
        return;
      }
      setValidationErrors([]);
      setConfirmPayTarget({ person: slipPerson, draft: cleanPatch, source: "modal" });
      return;
    }

    setValidationErrors([]);
    saveRecord(
      slipPerson,
      { ...cleanPatch, status: "Pending" },
      buildProfileSyncPatch(cleanPatch),
      `Updated payslip breakdown (${month}) for ${slipPerson.name}.`
    );
    notify(`Salary slip saved for ${slipPerson.name} & profile defaults synced!`);
  };

  const requestMarkPaidFromTable = (row) => {
    if (row.rec.status === "Paid") return;
    const check = getMissingPayrollFields(row, row.rec);
    if (!check.isReady) {
      openSlipModal(row, check.missing);
      notify(`Complete required payroll fields first: ${check.missing.map((m) => m.label).join(", ")}`);
      return;
    }
    const cleanPatch = buildCleanSlipPatch({
      month,
      personId: row.id,
      refNo: row.calc.refNo,
      basic: row.calc.earnings.basic,
      hra: row.calc.earnings.hra,
      specialAllowance: row.calc.earnings.specialAllowance,
      conveyance: row.calc.earnings.conveyance,
      bonus: row.calc.earnings.bonus,
      arrears: row.calc.earnings.arrears,
      epf: row.calc.deductions.epf,
      esi: row.calc.deductions.esi,
      professionalTax: row.calc.deductions.professionalTax,
      tds: row.calc.deductions.tds,
      lopDays: row.calc.lopDays,
      lopDeduction: row.calc.deductions.lopDeduction,
      deduction: row.calc.deductions.otherDeduction,
      employerPf: row.calc.employer.pf,
      employerEsi: row.calc.employer.esi,
      paidDays: row.calc.paidDays,
      payMode: row.calc.payMode,
      transactionRef: row.calc.transactionRef,
      bankName: row.calc.bankName,
      bankAccountNo: row.calc.bankAccountNo,
      ifscCode: row.calc.ifscCode,
      panNumber: row.calc.panNumber,
      uanNumber: row.calc.uanNumber,
      pfNumber: row.calc.pfNumber,
      esiNumber: row.calc.esiNumber,
      workLocation: row.calc.workLocation,
      remarks: row.calc.remarks,
      status: "Paid",
      paidOn: row.rec.paidOn || todayISO(),
    });
    setConfirmPayTarget({ person: row, draft: cleanPatch, source: "table" });
  };

  const confirmMarkPaidNow = () => {
    if (!confirmPayTarget) return;
    const { person, draft, source } = confirmPayTarget;
    const finalPatch = {
      ...draft,
      status: "Paid",
      paidOn: draft.paidOn || todayISO(),
    };
    saveRecord(
      person,
      finalPatch,
      buildProfileSyncPatch(finalPatch),
      `Marked ${month} salary/stipend Paid & locked for ${person.name}.`
    );
    if (source === "modal" && slipPerson?.id === person.id) {
      setSlipDraft(finalPatch);
      setSlipLockedPaid(true);
    }
    setConfirmPayTarget(null);
    setValidationErrors([]);
    notify(`${person.name} marked Paid & permanently locked for ${formatSlipMonth(month)}.`);
  };

  const openEmailModal = (personObj = null, defaultMonthsList = null) => {
    const targetPerson = personObj || people[0];
    if (!targetPerson) {
      notify("No employees or interns available to email.");
      return;
    }
    setEmailPersonId(targetPerson.id);
    setEmailTo(targetPerson.email || "");
    setEmailMonths(defaultMonthsList || [month]);
    setEmailMessage("");
    setEmailProgress("");
    setEmailModalOpen(true);
  };

  const emailPerson = useMemo(
    () => allPeople.find((p) => p.id === emailPersonId) || null,
    [allPeople, emailPersonId]
  );

  const selectableMonths = useMemo(
    () => buildSelectableMonths(month, db.salaryRecords, emailPersonId),
    [month, db.salaryRecords, emailPersonId]
  );

  const toggleEmailMonth = (mIso) => {
    setEmailMonths((prev) =>
      prev.includes(mIso) ? prev.filter((x) => x !== mIso) : [...prev, mIso].sort((a, b) => a.localeCompare(b))
    );
  };

  const handleSendPayslipsEmail = async (e) => {
    e.preventDefault();
    if (!emailPerson) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTo.trim())) {
      notify("Please enter a valid recipient email address.");
      return;
    }
    if (emailMonths.length === 0) {
      notify("Please select at least one month to send.");
      return;
    }
    if (emailMonths.length > 12) {
      notify("Maximum 12 monthly payslips can be emailed together.");
      return;
    }

    const sortedMonths = [...emailMonths].sort((a, b) => a.localeCompare(b));
    setSendingEmail(true);
    const items = [];

    try {
      for (let i = 0; i < sortedMonths.length; i++) {
        const mIso = sortedMonths[i];
        setEmailProgress(`Generating PDF ${i + 1} of ${sortedMonths.length} (${formatSlipMonth(mIso)})...`);
        const rec =
          (db.salaryRecords || []).find(
            (r) => r.month === mIso && r.personId === emailPerson.id
          ) || {
            month: mIso,
            personId: emailPerson.id,
            bonus: 0,
            deduction: 0,
            status: "Pending",
            paidOn: "",
          };
        const calc = computePayslipBreakdown(
          emailPerson,
          rec,
          db.attendance,
          db.salaryRecords,
          mIso,
          db.settings
        );

        setRenderQueueItem({ person: emailPerson, record: rec, month: mIso });
        // Allow React to mount the offscreen sheet and load logo/QR cleanly
        await new Promise((res) =>
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(res, 140)))
        );

        const { base64, filename } = await generateElementPdfBase64(offscreenSlipRef.current, {
          filename: `SmartWebLens-Payslip-${emailPerson.name}-${mIso}.pdf`,
          orientation: "portrait",
          marginMm: 0,
          captureWidth: 794,
          captureHeight: 1123,
          pixelRatio: 1.8,
          imageFormat: "jpeg",
          jpegQuality: 0.9,
        });

        items.push({
          month: mIso,
          monthLabel: formatSlipMonth(mIso),
          refNo: calc.refNo,
          grossEarnings: calc.earnings.total,
          totalDeductions: calc.deductions.total,
          netPay: calc.netPay,
          status: calc.status,
          filename,
          pdfBase64: base64,
        });
      }

      setRenderQueueItem(null);
      setEmailProgress(`Sending email with ${items.length} PDF attachment(s)...`);

      const res = await fetch("/api/admin/send-payslip-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          to: emailTo.trim(),
          personId: emailPerson.id,
          recipientName: emailPerson.name,
          employeeCode: emailPerson.code,
          role: emailPerson.role,
          message: emailMessage.trim(),
          items,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Failed to send payslip email.");
      }

      const sentAt = data.sentAt || new Date().toISOString();
      updateAdminDB((prev) => {
        const records = [...(prev.salaryRecords || [])];
        for (const mIso of sortedMonths) {
          const idx = records.findIndex(
            (r) => r.month === mIso && r.personId === emailPerson.id
          );
          if (idx >= 0) {
            records[idx] = { ...records[idx], emailedTo: emailTo.trim(), lastEmailedAt: sentAt };
          } else {
            records.push({
              month: mIso,
              personId: emailPerson.id,
              bonus: 0,
              deduction: 0,
              status: "Pending",
              paidOn: "",
              emailedTo: emailTo.trim(),
              lastEmailedAt: sentAt,
            });
          }
        }
        return { ...prev, salaryRecords: records };
      });

      setEmailModalOpen(false);
      notify(`Emailed ${items.length} payslip(s) to ${emailTo.trim()}!`);
    } catch (err) {
      notify(err?.message || "Failed to send payslip email.");
    } finally {
      setRenderQueueItem(null);
      setSendingEmail(false);
      setEmailProgress("");
    }
  };

  const applyAutoPf = () => {
    if (!slipDraft) return;
    const basicVal = Number(slipDraft.basic) || 0;
    const pfCap = Math.round(Math.min(basicVal, 15000) * 0.12);
    setSlipDraft((prev) => ({ ...prev, epf: pfCap, employerPf: pfCap }));
  };

  const syncSlipFromAttendance = () => {
    if (!slipPerson || !slipDraft) return;
    const calc = computePayslipBreakdown(
      slipPerson,
      { ...slipDraft, lopManualOverride: false },
      db.attendance,
      db.salaryRecords,
      month,
      db.settings
    );
    setSlipDraft((prev) => ({
      ...prev,
      lopManualOverride: false,
      lopDays: calc.autoLopDays,
      lopDeduction: calc.autoLopDeduction,
      paidDays: calc.autoPaidDays,
    }));
    notify(`Synced from attendance: ${calc.autoLopDays} LOP day(s) = ₹${calc.autoLopDeduction.toLocaleString("en-IN")}`);
  };

  const applyAutoLop = () => {
    if (!slipDraft) return;
    const totalDays = getDaysInMonth(month);
    const basis = slipDraft.payrollBasis || db.settings?.payrollBasis || "calendar";
    const divisor = getPayrollDivisor(basis, totalDays);
    const lop = Math.max(0, Number(slipDraft.lopDays) || 0);
    const fixedMonthly =
      (Number(slipDraft.basic) || 0) +
      (Number(slipDraft.hra) || 0) +
      (Number(slipDraft.specialAllowance) || 0) +
      (Number(slipDraft.conveyance) || 0);
    const lopAmt = Math.min(fixedMonthly, Math.round((fixedMonthly / divisor) * lop));
    setSlipDraft((prev) => ({
      ...prev,
      lopDeduction: lopAmt,
      paidDays: Math.max(0, totalDays - lop),
      lopManualOverride: true,
    }));
  };

  const handleDownloadSlip = async () => {
    if (!slipPerson) return;
    setDownloadingSlip(true);
    try {
      const savedName = await downloadElementAsPdf(slipRef.current, {
        filename: `SmartWebLens-Payslip-${slipPerson.name}-${month}.pdf`,
        orientation: "portrait",
        marginMm: 0,
        captureWidth: 794,
        captureHeight: 1123,
        pixelRatio: 2.2,
      });
      notify(`Downloaded ${savedName}`);
    } catch (err) {
      notify(err?.message || "Failed to generate Salary Slip PDF");
    } finally {
      setDownloadingSlip(false);
    }
  };

  const rows = people.map((p) => {
    const rec = getRecord(p);
    const calc = computePayslipBreakdown(p, rec, db.attendance, db.salaryRecords, month, db.settings);
    return {
      ...p,
      rec,
      calc,
      net: calc.netPay,
      presentDays: calc.attendance.presentEffective,
    };
  });

  const totalPayroll = rows.reduce((a, r) => a + r.net, 0);
  const totalPaid = rows
    .filter((r) => r.rec.status === "Paid")
    .reduce((a, r) => a + r.net, 0);

  const exportPayroll = () => {
    exportToCSV(
      `payroll-${month}.csv`,
      rows.map((r) => ({
        Month: month,
        PayslipRef: r.calc.refNo,
        Code: r.code,
        Name: r.name,
        Type: r.kind,
        Department: r.department,
        PaidDays: r.calc.paidDays,
        PresentDays: r.presentDays,
        LOPDays: r.calc.lopDays,
        Basic: r.calc.earnings.basic,
        HRA: r.calc.earnings.hra,
        SpecialAllowance: r.calc.earnings.specialAllowance,
        Bonus: r.calc.earnings.bonus,
        GrossEarnings: r.calc.earnings.total,
        EPF: r.calc.deductions.epf,
        ESI: r.calc.deductions.esi,
        ProfessionalTax: r.calc.deductions.professionalTax,
        TDS: r.calc.deductions.tds,
        LOPDeduction: r.calc.deductions.lopDeduction,
        OtherDeduction: r.calc.deductions.otherDeduction,
        TotalDeductions: r.calc.deductions.total,
        NetPayable: r.net,
        PAN: r.calc.panNumber,
        UAN: r.calc.uanNumber,
        Bank: r.calc.bankName,
        AccountNo: r.calc.bankAccountNo,
        IFSC: r.calc.ifscCode,
        Status: r.rec.status,
        PaidOn: r.rec.paidOn || "",
      }))
    );
  };

  return (
    <div>
      <div className="swld-kpi-grid">
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">{canManagePayroll ? "Total Monthly Payroll" : "My Net Payable"}</div>
            <div className="swld-kpi-value">₹{totalPayroll.toLocaleString("en-IN")}</div>
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Disbursed (Paid)</div>
            <div className="swld-kpi-value" style={{ color: "var(--d-success)" }}>
              ₹{totalPaid.toLocaleString("en-IN")}
            </div>
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Pending Balance</div>
            <div className="swld-kpi-value" style={{ color: "var(--d-warn)" }}>
              ₹{(totalPayroll - totalPaid).toLocaleString("en-IN")}
            </div>
          </div>
        </div>
      </div>

      <div className="swld-card">
        <div className="swld-card-head">
          <div>
            <div className="swld-card-title">
              {canManagePayroll ? "Salary & Stipend Payroll" : "My Payslips"}
            </div>
            <div className="swld-card-sub">
              {canManagePayroll
                ? "Configure earnings/deductions (PF, ESI, PT, TDS, LOP), mark paid, and export corporate A4 payslips."
                : `Read-only payroll summary for ${formatSlipMonth(month)}.`}
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="month"
              className="swld-input"
              style={{ width: 170 }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
            {canManagePayroll && (
              <button
                type="button"
                className="swld-btn swld-btn-primary swld-btn-sm"
                onClick={() => openEmailModal(null, [month])}
                title="Email single or multiple monthly payslips"
              >
                <Mail size={14} /> Email Multi-Month Slips
              </button>
            )}
            <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={exportPayroll}>
              <Download size={14} /> Export CSV
            </button>
          </div>
        </div>

        <div className="swld-table-wrap">
          <table className="swld-table">
            <thead>
              <tr>
                <th>Staff / Intern</th>
                <th>Present / Paid</th>
                <th>Gross (₹)</th>
                <th>Bonus (₹)</th>
                <th>Deductions (₹)</th>
                <th>Net Payable</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isPaid = r.rec.status === "Paid";
                const pCheck = getMissingPayrollFields(r, r.rec);
                return (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{r.name}</div>
                    <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                      {r.code} · {r.kind}
                    </div>
                    {canManagePayroll && !isPaid && pCheck.requiredApplicable && !pCheck.isReady && (
                      <div style={{ fontSize: 10, color: "#b45309", fontWeight: 600, marginTop: 2 }}>
                        Missing: {pCheck.missing.slice(0, 3).map((m) => m.label).join(", ")}
                        {pCheck.missing.length > 3 ? ` +${pCheck.missing.length - 3}` : ""}
                      </div>
                    )}
                    {r.rec.emailedTo && (
                      <div style={{ fontSize: 10, color: "var(--d-teal-text)", marginTop: 2 }}>
                        Emailed to {r.rec.emailedTo}
                      </div>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>
                    <div>
                      {r.presentDays}d / <strong>{r.calc.paidDays}d</strong>
                    </div>
                    <div style={{ fontSize: 10, color: "var(--d-subtle)", marginTop: 2 }}>
                      {r.calc.attendance.present}P · {r.calc.attendance.halfDay}HD · {r.calc.attendance.leave}L · {r.calc.attendance.absent}A
                    </div>
                    {r.calc.lopDays > 0 && (
                      <div style={{ fontSize: 10, color: "var(--d-danger)", fontWeight: 700, marginTop: 1 }}>
                        LOP: {r.calc.lopDays}d (-₹{r.calc.deductions.lopDeduction.toLocaleString("en-IN")})
                      </div>
                    )}
                  </td>
                  <td>₹{r.calc.earnings.total.toLocaleString("en-IN")}</td>
                  <td>
                    {canManagePayroll && !isPaid ? (
                      <input
                        type="number"
                        className="swld-input"
                        style={{ width: 92, padding: "6px 8px" }}
                        value={r.rec.bonus ?? 0}
                        onChange={(e) => saveRecord(r, { bonus: Number(e.target.value) })}
                      />
                    ) : (
                      `₹${Number(r.calc.earnings.bonus || 0).toLocaleString("en-IN")}`
                    )}
                  </td>
                  <td style={{ color: r.calc.deductions.total > 0 ? "var(--d-danger)" : "var(--d-muted)", fontWeight: 600 }}>
                    {r.calc.deductions.total > 0
                      ? `-₹${r.calc.deductions.total.toLocaleString("en-IN")}`
                      : "₹0"}
                  </td>
                  <td style={{ fontWeight: 800, color: "var(--d-teal-text)" }}>
                    ₹{r.net.toLocaleString("en-IN")}
                  </td>
                  <td>
                    <span className={`swld-badge ${isPaid ? "swld-badge-success" : "swld-badge-warn"}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      {isPaid && <Lock size={10} />} {r.rec.status}
                    </span>
                    {isPaid && r.rec.paidOn && (
                      <div style={{ fontSize: 10, color: "var(--d-subtle)", marginTop: 2 }}>
                        {formatDate(r.rec.paidOn)}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="swld-row-actions">
                      {canManagePayroll && !isPaid && (
                        <button
                          type="button"
                          className="swld-btn swld-btn-primary swld-btn-sm"
                          onClick={() => requestMarkPaidFromTable(r)}
                          title={pCheck.isReady ? "Mark as Paid (permanent lock)" : "Complete required payroll fields first"}
                        >
                          Mark Paid
                        </button>
                      )}
                      {canManagePayroll && (
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => openEmailModal(r, [month])}
                          title="Email payslip PDF(s)"
                        >
                          <Mail size={13} /> Email
                        </button>
                      )}
                      <button
                        type="button"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        onClick={() => openSlipModal(r)}
                        title="Open corporate A4 Salary Slip"
                      >
                        <Printer size={13} /> Slip
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Corporate A4 Printable Salary Slip Modal */}
      {slipPerson && slipDraft && (
        <div className="swld-modal-backdrop" onClick={() => setSlipPerson(null)}>
          <div
            className="swld-modal"
            style={{ maxWidth: showEditor && canManagePayroll ? 1280 : 880, width: "96vw" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="swld-modal-head" style={{ flexWrap: "wrap", gap: 10 }}>
              <div>
                <div className="swld-modal-title">
                  {slipPerson.kind === "Intern" ? "Stipend Slip" : "Salary Slip"} — {slipPerson.name} ({formatSlipMonth(month)})
                </div>
                <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                  Ref: {slipDraft.refNo} · A4 Corporate Format with Statutory Details &amp; QR Verification
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                {canManagePayroll && (
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={() => setShowEditor((v) => !v)}
                  >
                    <SlidersHorizontal size={13} /> {showEditor ? "Hide Editor" : "Edit Breakdown"}
                  </button>
                )}
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  onClick={() => setMaskAccount((v) => !v)}
                >
                  {maskAccount ? <Eye size={13} /> : <EyeOff size={13} />} {maskAccount ? "Show A/C" : "Mask A/C"}
                </button>
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  onClick={() => setShowYtd((v) => !v)}
                >
                  {showYtd ? "Hide YTD" : "Show YTD"}
                </button>
                {canManagePayroll && !slipLockedPaid && (
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={saveSlipDetails}
                  >
                    <Save size={14} /> {slipDraft.status === "Paid" ? "Mark Paid & Lock" : "Save Slip"}
                  </button>
                )}
                {canManagePayroll && (
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={() => openEmailModal(slipPerson, [month])}
                  >
                    <Mail size={14} /> Email Slip
                  </button>
                )}
                <button
                  type="button"
                  disabled={downloadingSlip}
                  className="swld-btn swld-btn-primary swld-btn-sm"
                  onClick={handleDownloadSlip}
                >
                  <Download size={14} /> {downloadingSlip ? "Generating PDF..." : "Download A4 PDF"}
                </button>
                <button type="button" className="swld-icon-btn" onClick={() => setSlipPerson(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: showEditor && canManagePayroll ? "minmax(330px, 390px) 1fr" : "1fr",
                gap: 20,
                alignItems: "start",
              }}
            >
              {/* Left Editor Panel */}
              {showEditor && canManagePayroll && (
                <div
                  style={{
                    background: "var(--d-soft)",
                    border: "1px solid var(--d-border)",
                    borderRadius: 14,
                    padding: 16,
                    maxHeight: "76vh",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: 14,
                  }}
                >
                  {slipLockedPaid && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        padding: "10px 12px",
                        borderRadius: 10,
                        background: "#ecfdf5",
                        border: "1px solid #a7f3d0",
                        color: "#065f46",
                        fontSize: 12,
                        fontWeight: 600,
                        lineHeight: 1.45,
                      }}
                    >
                      <Lock size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                      <span>
                        Paid &amp; Locked{slipDraft.paidOn ? ` on ${formatDate(slipDraft.paidOn)}` : ""}. This salary record cannot be reverted to Pending/Unpaid or financially modified.
                      </span>
                    </div>
                  )}

                  {!slipLockedPaid && validationErrors.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        padding: "10px 12px",
                        borderRadius: 10,
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        color: "#991b1b",
                        fontSize: 12,
                        lineHeight: 1.45,
                      }}
                    >
                      <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                      <div>
                        <strong>Complete required fields before marking Paid:</strong>
                        <div style={{ marginTop: 3 }}>
                          {validationErrors.map((e) => e.label).join(", ")}
                        </div>
                      </div>
                    </div>
                  )}

                  <fieldset
                    disabled={slipLockedPaid}
                    style={{
                      border: "none",
                      margin: 0,
                      padding: 0,
                      display: "flex",
                      flexDirection: "column",
                      gap: 14,
                      opacity: slipLockedPaid ? 0.78 : 1,
                    }}
                  >
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "var(--d-heading)", marginBottom: 8 }}>
                      Earnings Components (₹)
                    </div>
                    <div className="swld-form-grid">
                      <div className="swld-field">
                        <label className="swld-label">{slipPerson.kind === "Intern" ? "Stipend *" : "Basic *"}</label>
                        <input type="number" min="0" className="swld-input" style={validationErrors.some((e) => e.key === "basic") ? { borderColor: "#dc2626" } : undefined} value={slipDraft.basic} onChange={(e) => setSlipDraft({ ...slipDraft, basic: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">HRA</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.hra} onChange={(e) => setSlipDraft({ ...slipDraft, hra: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Special Allow.</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.specialAllowance} onChange={(e) => setSlipDraft({ ...slipDraft, specialAllowance: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Conveyance</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.conveyance} onChange={(e) => setSlipDraft({ ...slipDraft, conveyance: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Bonus / Incentive</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.bonus} onChange={(e) => setSlipDraft({ ...slipDraft, bonus: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Arrears / Reimb.</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.arrears} onChange={(e) => setSlipDraft({ ...slipDraft, arrears: e.target.value })} />
                      </div>
                    </div>
                  </div>

                  <div style={{ paddingTop: 10, borderTop: "1px solid var(--d-border)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: "var(--d-heading)" }}>Deductions (₹)</span>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "3px 8px", fontSize: 10.5 }} onClick={applyAutoPf}>
                          Auto 12% PF
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "3px 8px", fontSize: 10.5 }} onClick={syncSlipFromAttendance} title="Reset LOP to live attendance calculation">
                          Sync Attendance
                        </button>
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ padding: "3px 8px", fontSize: 10.5 }} onClick={applyAutoLop}>
                          Calc LOP
                        </button>
                      </div>
                    </div>
                    {(() => {
                      const liveCalc = computePayslipBreakdown(slipPerson, slipDraft, db.attendance, db.salaryRecords, month, db.settings);
                      return (
                        <div style={{ marginBottom: 10, padding: "8px 10px", borderRadius: 9, border: "1px solid var(--d-border)", background: "var(--d-card)", fontSize: 11, lineHeight: 1.5 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 700, color: "var(--d-heading)" }}>
                            <span>
                              Live: {liveCalc.attendance.present}P · {liveCalc.attendance.halfDay}HD · {liveCalc.attendance.leave}L ({liveCalc.leaveIsPaid ? "Paid" : "LOP"}) · {liveCalc.attendance.absent}A
                            </span>
                            <span className={`swld-badge ${liveCalc.lopManualOverride ? "swld-badge-warn" : "swld-badge-success"}`} style={{ fontSize: 9.5, padding: "1px 6px" }}>
                              {liveCalc.lopManualOverride ? "Manual" : "Auto"}
                            </span>
                          </div>
                          <div style={{ color: "var(--d-muted)", marginTop: 2 }}>
                            {liveCalc.basisLabel} · ₹{Math.round(liveCalc.perDayRate).toLocaleString("en-IN")}/day · Auto LOP: <strong>{liveCalc.autoLopDays}d (-₹{liveCalc.autoLopDeduction.toLocaleString("en-IN")})</strong>
                            {liveCalc.unmarkedDays > 0 ? ` · ${liveCalc.unmarkedDays} unmarked/off` : ""}
                          </div>
                          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 7, flexWrap: "wrap" }}>
                            <select
                              className="swld-select"
                              style={{ width: "auto", padding: "4px 8px", fontSize: 11 }}
                              value={slipDraft.payrollBasis || db.settings?.payrollBasis || "calendar"}
                              onChange={(e) => {
                                const nextBasis = e.target.value;
                                const nextDraft = { ...slipDraft, payrollBasis: nextBasis };
                                if (!nextDraft.lopManualOverride) {
                                  const nc = computePayslipBreakdown(slipPerson, nextDraft, db.attendance, db.salaryRecords, month, db.settings);
                                  nextDraft.lopDays = nc.autoLopDays;
                                  nextDraft.lopDeduction = nc.autoLopDeduction;
                                  nextDraft.paidDays = nc.autoPaidDays;
                                }
                                setSlipDraft(nextDraft);
                              }}
                            >
                              {PAYROLL_BASES.map((b) => (
                                <option key={b.id} value={b.id}>{b.label}</option>
                              ))}
                            </select>
                            <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                              <input
                                type="checkbox"
                                checked={slipDraft.leaveIsPaid !== undefined ? Boolean(slipDraft.leaveIsPaid) : db.settings?.leaveIsPaid !== false}
                                onChange={(e) => {
                                  const nextDraft = { ...slipDraft, leaveIsPaid: e.target.checked };
                                  if (!nextDraft.lopManualOverride) {
                                    const nc = computePayslipBreakdown(slipPerson, nextDraft, db.attendance, db.salaryRecords, month, db.settings);
                                    nextDraft.lopDays = nc.autoLopDays;
                                    nextDraft.lopDeduction = nc.autoLopDeduction;
                                    nextDraft.paidDays = nc.autoPaidDays;
                                  }
                                  setSlipDraft(nextDraft);
                                }}
                              />
                              <span>Leave = Paid</span>
                            </label>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="swld-form-grid">
                      <div className="swld-field">
                        <label className="swld-label">Employee PF</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.epf} onChange={(e) => setSlipDraft({ ...slipDraft, epf: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Employee ESI</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.esi} onChange={(e) => setSlipDraft({ ...slipDraft, esi: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Prof. Tax (PT)</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.professionalTax} onChange={(e) => setSlipDraft({ ...slipDraft, professionalTax: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">TDS (Income Tax)</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.tds} onChange={(e) => setSlipDraft({ ...slipDraft, tds: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">LOP Days</label>
                        <input type="number" min="0" step="0.5" className="swld-input" value={slipDraft.lopDays} onChange={(e) => setSlipDraft({ ...slipDraft, lopDays: e.target.value, lopManualOverride: true })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">LOP Amount (₹)</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.lopDeduction} onChange={(e) => setSlipDraft({ ...slipDraft, lopDeduction: e.target.value, lopManualOverride: true })} />
                      </div>
                      <div className="swld-field swld-col-span-2">
                        <label className="swld-label">Other Deduction / Advance (₹)</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.deduction} onChange={(e) => setSlipDraft({ ...slipDraft, deduction: e.target.value })} />
                      </div>
                    </div>
                  </div>

                  <div style={{ paddingTop: 10, borderTop: "1px solid var(--d-border)" }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "var(--d-heading)", marginBottom: 8 }}>
                      Employer Contribution (CTC Note)
                    </div>
                    <div className="swld-form-grid">
                      <div className="swld-field">
                        <label className="swld-label">Employer PF</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.employerPf} onChange={(e) => setSlipDraft({ ...slipDraft, employerPf: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Employer ESI</label>
                        <input type="number" min="0" className="swld-input" value={slipDraft.employerEsi} onChange={(e) => setSlipDraft({ ...slipDraft, employerEsi: e.target.value })} />
                      </div>
                    </div>
                  </div>

                  <div style={{ paddingTop: 10, borderTop: "1px solid var(--d-border)" }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "var(--d-heading)", marginBottom: 8 }}>
                      Attendance &amp; Payment
                    </div>
                    <div className="swld-form-grid">
                      <div className="swld-field">
                        <label className="swld-label">Paid Days</label>
                        <input type="number" min="0" max={getDaysInMonth(month)} step="0.5" className="swld-input" value={slipDraft.paidDays} onChange={(e) => setSlipDraft({ ...slipDraft, paidDays: e.target.value, lopManualOverride: true })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Status</label>
                        <select className="swld-select" disabled={slipLockedPaid} value={slipDraft.status} onChange={(e) => setSlipDraft({ ...slipDraft, status: e.target.value })}>
                          {!slipLockedPaid && <option value="Pending">Pending</option>}
                          <option value="Paid">{slipLockedPaid ? "Paid (Locked)" : "Paid"}</option>
                        </select>
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Payment Date</label>
                        <input type="date" className="swld-input" value={slipDraft.paidOn || ""} onChange={(e) => setSlipDraft({ ...slipDraft, paidOn: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Payment Mode *</label>
                        <select className="swld-select" style={validationErrors.some((e) => e.key === "payMode") ? { borderColor: "#dc2626" } : undefined} value={slipDraft.payMode} onChange={(e) => setSlipDraft({ ...slipDraft, payMode: e.target.value })}>
                          {PAYMENT_MODES.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>
                      <div className="swld-field swld-col-span-2">
                        <label className="swld-label">Transaction / UTR Reference</label>
                        <input className="swld-input" placeholder="e.g. UTR1234567890" value={slipDraft.transactionRef || ""} onChange={(e) => setSlipDraft({ ...slipDraft, transactionRef: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                      </div>
                    </div>
                  </div>

                  <div style={{ paddingTop: 10, borderTop: "1px solid var(--d-border)" }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: "var(--d-heading)", marginBottom: 4 }}>
                      Bank &amp; Statutory IDs
                    </div>
                    <div style={{ fontSize: 10.5, color: "var(--d-muted)", marginBottom: 8 }}>
                      Saving also syncs these IDs onto the employee/intern profile for future months.
                    </div>
                    <div className="swld-form-grid">
                      <div className="swld-field">
                        <label className="swld-label">Bank Name *</label>
                        <input className="swld-input" style={validationErrors.some((e) => e.key === "bankName") ? { borderColor: "#dc2626" } : undefined} placeholder="e.g. HDFC Bank" value={slipDraft.bankName || ""} onChange={(e) => setSlipDraft({ ...slipDraft, bankName: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Account Number *</label>
                        <input className="swld-input" placeholder="Account no." value={slipDraft.bankAccountNo || ""} onChange={(e) => setSlipDraft({ ...slipDraft, bankAccountNo: e.target.value })} style={{ fontFamily: "ui-monospace, monospace", ...(validationErrors.some((e) => e.key === "bankAccountNo") ? { borderColor: "#dc2626" } : {}) }} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">IFSC Code *</label>
                        <input className="swld-input" placeholder="e.g. HDFC0001234" value={slipDraft.ifscCode || ""} onChange={(e) => setSlipDraft({ ...slipDraft, ifscCode: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace", ...(validationErrors.some((e) => e.key === "ifscCode") ? { borderColor: "#dc2626" } : {}) }} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">Work Location *</label>
                        <input className="swld-input" style={validationErrors.some((e) => e.key === "workLocation") ? { borderColor: "#dc2626" } : undefined} placeholder="Patna, Bihar" value={slipDraft.workLocation || ""} onChange={(e) => setSlipDraft({ ...slipDraft, workLocation: e.target.value })} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">PAN Number {slipPerson.kind !== "Intern" ? "*" : "(optional)"}</label>
                        <input className="swld-input" placeholder="ABCDE1234F" value={slipDraft.panNumber || ""} onChange={(e) => setSlipDraft({ ...slipDraft, panNumber: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace", ...(validationErrors.some((e) => e.key === "panNumber") ? { borderColor: "#dc2626" } : {}) }} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">UAN (EPF)</label>
                        <input className="swld-input" placeholder="12-digit UAN" value={slipDraft.uanNumber || ""} onChange={(e) => setSlipDraft({ ...slipDraft, uanNumber: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">PF Member ID</label>
                        <input className="swld-input" placeholder="Optional" value={slipDraft.pfNumber || ""} onChange={(e) => setSlipDraft({ ...slipDraft, pfNumber: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                      </div>
                      <div className="swld-field">
                        <label className="swld-label">ESI / IP Number</label>
                        <input className="swld-input" placeholder="Optional" value={slipDraft.esiNumber || ""} onChange={(e) => setSlipDraft({ ...slipDraft, esiNumber: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                      </div>
                      <div className="swld-field swld-col-span-2">
                        <label className="swld-label">Remarks / HR Note</label>
                        <textarea className="swld-textarea" style={{ minHeight: 58 }} placeholder="Optional note shown on the slip..." value={slipDraft.remarks || ""} onChange={(e) => setSlipDraft({ ...slipDraft, remarks: e.target.value })} />
                      </div>
                    </div>
                  </div>

                  </fieldset>

                  {!slipLockedPaid && (
                    <button type="button" className="swld-btn swld-btn-primary" onClick={saveSlipDetails}>
                      <Save size={14} /> {slipDraft.status === "Paid" ? "Mark Paid & Lock Record" : "Save Slip Details"}
                    </button>
                  )}
                </div>
              )}

              {/* Right Live A4 Preview */}
              <div style={{ maxHeight: "76vh", overflowY: "auto", padding: "2px 4px 12px" }}>
                <div className="swld-print-area" ref={slipRef}>
                  <ScaledPayslipFrame>
                    <SalarySlipSheet
                      person={slipPerson}
                      record={slipDraft}
                      attendance={db.attendance}
                      salaryRecords={db.salaryRecords}
                      month={month}
                      settings={db.settings}
                      maskAccount={maskAccount}
                      showYtd={showYtd}
                    />
                  </ScaledPayslipFrame>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Irreversible Mark Paid Modal */}
      {confirmPayTarget && (
        <div className="swld-modal-backdrop" onClick={() => setConfirmPayTarget(null)}>
          <div className="swld-modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Lock size={17} /> Confirm Mark as Paid
              </div>
              <button type="button" className="swld-icon-btn" onClick={() => setConfirmPayTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div style={{ fontSize: 13.5, color: "var(--d-text)", lineHeight: 1.6 }}>
              You are about to mark <strong>{formatSlipMonth(month)}</strong> salary/stipend as <strong>Paid</strong> for{" "}
              <strong>{confirmPayTarget.person.name}</strong> ({confirmPayTarget.person.code}).
            </div>
            <div
              style={{
                marginTop: 12,
                padding: "10px 12px",
                borderRadius: 10,
                background: "#fffbeb",
                border: "1px solid #fde68a",
                color: "#92400e",
                fontSize: 12.5,
                lineHeight: 1.5,
              }}
            >
              <strong>Important:</strong> Once marked Paid, this record is permanently locked and <strong>cannot be reverted to Pending/Unpaid</strong> or financially altered.
            </div>
            <div className="swld-modal-foot" style={{ marginTop: 18 }}>
              <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setConfirmPayTarget(null)}>
                Cancel
              </button>
              <button type="button" className="swld-btn swld-btn-primary" onClick={confirmMarkPaidNow}>
                <Lock size={14} /> Confirm Paid &amp; Lock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Email Single / Multi-Month Payslips Modal */}
      {emailModalOpen && (
        <div className="swld-modal-backdrop" onClick={() => !sendingEmail && setEmailModalOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div>
                <div className="swld-modal-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Mail size={17} /> Email Salary Slip(s)
                </div>
                <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                  Send a single month or multiple monthly payslip PDFs together in one email.
                </div>
              </div>
              <button
                type="button"
                disabled={sendingEmail}
                className="swld-icon-btn"
                onClick={() => setEmailModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendPayslipsEmail} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div className="swld-form-grid">
                <div className="swld-field">
                  <label className="swld-label">Employee / Intern *</label>
                  <select
                    className="swld-select"
                    disabled={sendingEmail}
                    value={emailPersonId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setEmailPersonId(nextId);
                      const p = allPeople.find((x) => x.id === nextId);
                      setEmailTo(p?.email || "");
                    }}
                  >
                    {allPeople.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.kind} · {p.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Recipient Email *</label>
                  <input
                    className="swld-input"
                    type="email"
                    required
                    disabled={sendingEmail}
                    placeholder="name@example.com"
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                  <label className="swld-label" style={{ margin: 0 }}>
                    Select Month(s) to Attach ({emailMonths.length} selected · max 12)
                  </label>
                  <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "3px 8px", fontSize: 10.5 }}
                      onClick={() => setEmailMonths([month])}
                    >
                      Current
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "3px 8px", fontSize: 10.5 }}
                      onClick={() => setEmailMonths(selectableMonths.slice(0, 3))}
                    >
                      Last 3M
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "3px 8px", fontSize: 10.5 }}
                      onClick={() => setEmailMonths(selectableMonths.slice(0, 6))}
                    >
                      Last 6M
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "3px 8px", fontSize: 10.5 }}
                      onClick={() => {
                        const fyStart = getFinancialYearStartMonth(month);
                        setEmailMonths(selectableMonths.filter((m) => m >= fyStart && m <= month));
                      }}
                    >
                      Current FY
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "3px 8px", fontSize: 10.5 }}
                      onClick={() => {
                        const paidMonths = selectableMonths.filter((m) =>
                          (db.salaryRecords || []).some(
                            (r) => r.personId === emailPersonId && r.month === m && r.status === "Paid"
                          )
                        );
                        setEmailMonths(paidMonths);
                      }}
                    >
                      Paid Only
                    </button>
                    <button
                      type="button"
                      disabled={sendingEmail}
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "3px 8px", fontSize: 10.5 }}
                      onClick={() => setEmailMonths([])}
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))",
                    gap: 8,
                    maxHeight: 205,
                    overflowY: "auto",
                    padding: 10,
                    borderRadius: 10,
                    border: "1px solid var(--d-border)",
                    background: "var(--d-soft)",
                  }}
                >
                  {selectableMonths.map((mIso) => {
                    const checked = emailMonths.includes(mIso);
                    const rec = (db.salaryRecords || []).find(
                      (r) => r.personId === emailPersonId && r.month === mIso
                    );
                    const isPaid = rec?.status === "Paid";
                    return (
                      <label
                        key={mIso}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          padding: "7px 9px",
                          borderRadius: 8,
                          border: `1px solid ${checked ? "var(--d-heading)" : "var(--d-border)"}`,
                          background: checked ? "var(--d-card)" : "transparent",
                          cursor: sendingEmail ? "not-allowed" : "pointer",
                          fontSize: 12,
                          fontWeight: checked ? 700 : 500,
                        }}
                      >
                        <input
                          type="checkbox"
                          disabled={sendingEmail}
                          checked={checked}
                          onChange={() => toggleEmailMonth(mIso)}
                        />
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {formatSlipMonth(mIso)}
                          </div>
                          <div style={{ fontSize: 10, color: isPaid ? "#047857" : "var(--d-subtle)", fontWeight: 700 }}>
                            {isPaid ? "Paid" : "Pending"}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12.5 }}>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    disabled={sendingEmail}
                    checked={emailMaskAccount}
                    onChange={(e) => setEmailMaskAccount(e.target.checked)}
                  />
                  <span>Mask bank account number in PDF</span>
                </label>
                <label style={{ display: "inline-flex", alignItems: "center", gap: 7, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    disabled={sendingEmail}
                    checked={emailShowYtd}
                    onChange={(e) => setEmailShowYtd(e.target.checked)}
                  />
                  <span>Include YTD summary column</span>
                </label>
              </div>

              <div className="swld-field">
                <label className="swld-label">Optional HR Message</label>
                <textarea
                  className="swld-textarea"
                  disabled={sendingEmail}
                  style={{ minHeight: 68 }}
                  placeholder="Add a note to include in the email body..."
                  value={emailMessage}
                  onChange={(e) => setEmailMessage(e.target.value)}
                />
              </div>

              {emailProgress && (
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: 9,
                    background: "var(--d-teal-soft)",
                    color: "var(--d-teal-text)",
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  {emailProgress}
                </div>
              )}

              <div className="swld-modal-foot">
                <button
                  type="button"
                  disabled={sendingEmail}
                  className="swld-btn swld-btn-ghost"
                  onClick={() => setEmailModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingEmail || emailMonths.length === 0}
                  className="swld-btn swld-btn-primary"
                >
                  <Send size={14} />{" "}
                  {sendingEmail
                    ? "Sending..."
                    : `Send ${emailMonths.length} Payslip${emailMonths.length === 1 ? "" : "s"}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hidden offscreen A4 render stage for multi-month PDF generation */}
      {renderQueueItem && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            left: "-99999px",
            top: 0,
            width: 794,
            height: 1123,
            pointerEvents: "none",
            overflow: "hidden",
            zIndex: -1,
            background: "#ffffff",
          }}
        >
          <div ref={offscreenSlipRef}>
            <SalarySlipSheet
              person={renderQueueItem.person}
              record={renderQueueItem.record}
              attendance={db.attendance}
              salaryRecords={db.salaryRecords}
              month={renderQueueItem.month}
              settings={db.settings}
              maskAccount={emailMaskAccount}
              showYtd={emailShowYtd}
            />
          </div>
        </div>
      )}
    </div>
  );
}

