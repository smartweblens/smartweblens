"use client";

import React, { useMemo, useRef, useState } from "react";
import { CheckCheck, Download, Printer, X } from "lucide-react";
import {
  currentMonthISO,
  exportToCSV,
  formatDate,
  todayISO,
  updateAdminDB,
} from "@/lib/admin-store";
import { downloadElementAsPdf } from "@/lib/pdf-export";
import { isHrOrAdminUser } from "@/lib/chat-utils";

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
                ? `Date: ${formatDate(date)}`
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

export function SalaryTab({ db, session, notify }) {
  const [month, setMonth] = useState(currentMonthISO());
  const [slip, setSlip] = useState(null);
  const [downloadingSlip, setDownloadingSlip] = useState(false);
  const slipRef = useRef(null);

  const handleDownloadSlip = async () => {
    if (!slip) return;
    setDownloadingSlip(true);
    try {
      const savedName = await downloadElementAsPdf(slipRef.current, {
        filename: `SmartWebLens-SalarySlip-${slip.name}-${month}.pdf`,
        orientation: "portrait",
        marginMm: 10,
      });
      notify(`Downloaded ${savedName}`);
    } catch (err) {
      notify(err?.message || "Failed to generate Salary Slip PDF");
    } finally {
      setDownloadingSlip(false);
    }
  };

  const people = useMemo(
    () => [
      ...(db.employees || []).map((e) => ({
        id: e.id,
        name: e.name,
        code: e.empCode,
        kind: "Employee",
        role: e.designation,
        base: Number(e.salary || 0),
      })),
      ...(db.interns || []).map((i) => ({
        id: i.id,
        name: i.name,
        code: i.internCode,
        kind: "Intern",
        role: `${i.track} Intern`,
        base: Number(i.stipend || 0),
      })),
    ],
    [db.employees, db.interns]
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

  const countMonthPresent = (personId) => {
    let total = 0;
    Object.entries(db.attendance || {}).forEach(([d, map]) => {
      if (d.startsWith(month)) {
        const st = map[personId]?.status;
        if (st === "Present") total += 1;
        else if (st === "Half-Day") total += 0.5;
      }
    });
    return total;
  };

  const saveRecord = (person, patch) => {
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
        return { ...prev, salaryRecords: records };
      },
      patch.status === "Paid"
        ? {
            actor: session?.name,
            type: "Payroll",
            message: `Marked ${month} salary/stipend Paid for ${person.name}.`,
          }
        : null
    );
  };

  const rows = people.map((p) => {
    const rec = getRecord(p);
    const net = p.base + Number(rec.bonus || 0) - Number(rec.deduction || 0);
    return { ...p, rec, net, presentDays: countMonthPresent(p.id) };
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
        Code: r.code,
        Name: r.name,
        Type: r.kind,
        Base: r.base,
        Bonus: r.rec.bonus,
        Deduction: r.rec.deduction,
        NetPayable: r.net,
        Status: r.rec.status,
      }))
    );
  };

  return (
    <div>
      <div className="swld-kpi-grid">
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Total Monthly Payroll</div>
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
            <div className="swld-card-title">Salary & Stipend Payroll</div>
            <div className="swld-card-sub">Edit bonus/deductions, mark paid, and print official salary slips.</div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input
              type="month"
              className="swld-input"
              style={{ width: 170 }}
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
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
                <th>Present Days</th>
                <th>Base (₹)</th>
                <th>Bonus (₹)</th>
                <th>Deduction (₹)</th>
                <th>Net Payable</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{r.name}</div>
                    <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                      {r.code} · {r.kind}
                    </div>
                  </td>
                  <td>{r.presentDays} d</td>
                  <td>₹{r.base.toLocaleString("en-IN")}</td>
                  <td>
                    <input
                      type="number"
                      className="swld-input"
                      style={{ width: 92, padding: "6px 8px" }}
                      value={r.rec.bonus}
                      onChange={(e) => saveRecord(r, { bonus: Number(e.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="swld-input"
                      style={{ width: 92, padding: "6px 8px" }}
                      value={r.rec.deduction}
                      onChange={(e) => saveRecord(r, { deduction: Number(e.target.value) })}
                    />
                  </td>
                  <td style={{ fontWeight: 800, color: "var(--d-teal-text)" }}>
                    ₹{r.net.toLocaleString("en-IN")}
                  </td>
                  <td>
                    <span className={`swld-badge ${r.rec.status === "Paid" ? "swld-badge-success" : "swld-badge-warn"}`}>
                      {r.rec.status}
                    </span>
                  </td>
                  <td>
                    <div className="swld-row-actions">
                      <button
                        type="button"
                        className="swld-btn swld-btn-primary swld-btn-sm"
                        onClick={() => {
                          const next = r.rec.status === "Paid" ? "Pending" : "Paid";
                          saveRecord(r, { status: next, paidOn: next === "Paid" ? todayISO() : "" });
                          notify(`${r.name} marked ${next}`);
                        }}
                      >
                        {r.rec.status === "Paid" ? "Mark Pending" : "Mark Paid"}
                      </button>
                      <button
                        type="button"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        onClick={() => setSlip(r)}
                        title="Printable Salary Slip"
                      >
                        <Printer size={13} /> Slip
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Salary Slip Modal */}
      {slip && (
        <div className="swld-modal-backdrop" onClick={() => setSlip(null)}>
          <div className="swld-modal" onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">Salary Slip — {month}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  disabled={downloadingSlip}
                  className="swld-btn swld-btn-primary swld-btn-sm"
                  onClick={handleDownloadSlip}
                >
                  <Download size={14} /> {downloadingSlip ? "Generating..." : "Download PDF"}
                </button>
                <button type="button" className="swld-icon-btn" onClick={() => setSlip(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="swld-doc-preview swld-print-area" ref={slipRef} style={{ padding: 28 }}>
              <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px solid #075b62", paddingBottom: 12, marginBottom: 18 }}>
                <div>
                  <img src="/swl2.PNG?v=3" alt="SmartWebLens" style={{ height: 34, marginBottom: 4 }} />
                  <div style={{ fontSize: 11.5, color: "#536174" }}>{db.settings?.address}</div>
                </div>
                <div style={{ textAlign: "right", fontSize: 12 }}>
                  <div style={{ fontWeight: 800, color: "#075b62", fontSize: 15 }}>PAY SLIP</div>
                  <div>Month: <strong>{month}</strong></div>
                  <div>Status: <strong>{slip.rec.status}</strong></div>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12.5, marginBottom: 16 }}>
                <div><strong>Name:</strong> {slip.name}</div>
                <div><strong>ID Code:</strong> {slip.code}</div>
                <div><strong>Role:</strong> {slip.role}</div>
                <div><strong>Present Days:</strong> {slip.presentDays}</div>
              </div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ background: "#f0f9f8" }}>
                    <th style={{ padding: 9, border: "1px solid #cbd5e1", textAlign: "left" }}>Component</th>
                    <th style={{ padding: 9, border: "1px solid #cbd5e1", textAlign: "right" }}>Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>Basic {slip.kind === "Intern" ? "Stipend" : "Salary"}</td>
                    <td style={{ padding: 9, border: "1px solid #cbd5e1", textAlign: "right" }}>{slip.base.toLocaleString("en-IN")}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>Bonus / Incentives</td>
                    <td style={{ padding: 9, border: "1px solid #cbd5e1", textAlign: "right" }}>{Number(slip.rec.bonus || 0).toLocaleString("en-IN")}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: 9, border: "1px solid #cbd5e1" }}>Deductions</td>
                    <td style={{ padding: 9, border: "1px solid #cbd5e1", textAlign: "right", color: "#dc2626" }}>-{Number(slip.rec.deduction || 0).toLocaleString("en-IN")}</td>
                  </tr>
                  <tr style={{ background: "#e6f7f5", fontWeight: 800 }}>
                    <td style={{ padding: 10, border: "1px solid #cbd5e1" }}>Net Payable</td>
                    <td style={{ padding: 10, border: "1px solid #cbd5e1", textAlign: "right", color: "#075b62", fontSize: 15 }}>
                      ₹{slip.net.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div style={{ marginTop: 28, display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 11.5, color: "#64748b" }}>
                <span>Computer-generated salary slip</span>
                <div style={{ textAlign: "right" }}>
                  {db.settings?.signatorySignature && (
                    <img
                      src={db.settings.signatorySignature}
                      alt={db.settings?.signatoryName || "Signature"}
                      className="swld-sig-img"
                      style={{ marginLeft: "auto", marginBottom: 4 }}
                    />
                  )}
                  <div style={{ borderTop: "1px solid #94a3b8", paddingTop: 4, fontWeight: 700, color: "#075b62" }}>
                    {db.settings?.signatoryName}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

