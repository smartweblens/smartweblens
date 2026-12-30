"use client";

import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { formatDate } from "@/lib/admin-store";

const A4_W = 794;
const A4_H = 1123;

export const PAYMENT_MODES = [
  "Bank Transfer (NEFT / IMPS)",
  "UPI Transfer",
  "Direct Deposit",
  "Cheque",
  "Cash",
];

export const PAYROLL_BASES = [
  { id: "calendar", label: "Calendar Days", short: "Calendar" },
  { id: "fixed30", label: "Fixed 30 Days", short: "30-Day" },
  { id: "working26", label: "26 Working Days", short: "26-Day" },
];

export function getPayrollDivisor(basis = "calendar", totalDays = 30) {
  if (basis === "fixed30") return 30;
  if (basis === "working26") return 26;
  return totalDays || 30;
}

export function getPayrollBasisLabel(basis = "calendar", totalDays = 30) {
  if (basis === "fixed30") return "Fixed 30 Days";
  if (basis === "working26") return "26 Working Days";
  return `Calendar Days (${totalDays})`;
}

export const formatMoney = (num) => {
  const n = Math.round(Number(num) || 0);
  return n.toLocaleString("en-IN");
};

export const formatINR = (num) => {
  const n = Number(num) || 0;
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export const formatINRWhole = (num) => {
  const n = Math.round(Number(num) || 0);
  return `₹${n.toLocaleString("en-IN")}`;
};

export function getDaysInMonth(monthIso) {
  const m = String(monthIso || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return 30;
  return new Date(Number(m[1]), Number(m[2]), 0).getDate();
}

export function formatSlipMonth(monthIso) {
  const m = String(monthIso || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(monthIso || "");
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function maskAccountNo(acct, reveal = false) {
  const clean = String(acct || "").trim();
  if (!clean) return "—";
  if (reveal || clean.length <= 4) return clean;
  return `${"X".repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

// Indian numbering system amount-in-words (Crore, Lakh, Thousand, Hundred)
export function amountInWordsINR(amount) {
  const n = Math.max(0, Math.round(Number(amount || 0)));
  if (n === 0) return "Rupees Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (x) =>
    x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ""}`;

  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const r = x % 100;
    return `${h ? `${ones[h]} Hundred${r ? " " : ""}` : ""}${r ? twoDigits(r) : ""}`;
  };

  let rem = n;
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rem) parts.push(threeDigits(rem));

  return `Rupees ${parts.join(" ")} Only`;
}

// Return Indian FY months (April → selected month) for accurate YTD calculations
export function getFinancialYearStartMonth(monthIso) {
  const m = String(monthIso || "").match(/^(\d{4})-(\d{2})$/);
  if (!m) return `${new Date().getFullYear()}-04`;
  const year = Number(m[1]);
  const mon = Number(m[2]);
  const fyStartYear = mon >= 4 ? year : year - 1;
  return `${fyStartYear}-04`;
}

export function getFinancialYearLabel(monthIso) {
  const start = getFinancialYearStartMonth(monthIso);
  const sy = Number(start.slice(0, 4));
  return `FY ${sy}–${String(sy + 1).slice(-2)}`;
}

export function buildPayslipRef(person, monthIso) {
  const codeTail = String(person?.code || person?.id || "001")
    .split(/[/\-_]/)
    .filter(Boolean)
    .pop();
  const ym = String(monthIso || "").replace("-", "");
  return `SWL/PAY/${ym || "2026"}/${String(codeTail || "001").toUpperCase()}`;
}

const numOrNull = (v) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function countAttendanceBreakdown(attendance = {}, monthIso = "", personId = "") {
  let present = 0;
  let halfDay = 0;
  let leave = 0;
  let absent = 0;
  Object.entries(attendance || {}).forEach(([d, map]) => {
    if (!d.startsWith(monthIso)) return;
    const st = map?.[personId]?.status;
    if (st === "Present") present += 1;
    else if (st === "Half-Day") halfDay += 1;
    else if (st === "Leave") leave += 1;
    else if (st === "Absent") absent += 1;
  });
  return {
    present,
    halfDay,
    leave,
    absent,
    presentEffective: present + halfDay * 0.5,
  };
}

// Validate all mandatory fields before allowing a payroll record to be marked Paid
export function getMissingPayrollFields(person = {}, record = {}) {
  const isIntern = person.kind === "Intern" || Boolean(person.internCode);
  const stipendType = person.stipendType || (isIntern && !(Number(person.stipend ?? person.base ?? 0) > 0) ? "Unpaid" : "Paid");
  if (isIntern && stipendType === "Unpaid") {
    return { missing: [], isReady: true, requiredApplicable: false };
  }

  const pickVal = (key, fallback = "") => {
    const rv = record?.[key];
    if (rv !== undefined && rv !== null && String(rv).trim() !== "") return rv;
    return person?.[key] ?? fallback;
  };

  const basicRaw =
    numOrNull(record?.basic) ??
    numOrNull(person?.defaultBasic) ??
    numOrNull(person?.base ?? person?.salary ?? person?.stipend) ??
    0;

  const missing = [];
  if (!(basicRaw > 0)) {
    missing.push({ key: "basic", label: isIntern ? "Stipend Amount" : "Basic Salary" });
  }
  if (!String(pickVal("payMode", "")).trim() && !isIntern) {
    // Allow default payment mode only if explicitly set; for profile check, flag if empty
  }
  if (!String(pickVal("bankName", "")).trim()) {
    missing.push({ key: "bankName", label: "Bank Name" });
  }
  if (!String(pickVal("bankAccountNo", "")).trim()) {
    missing.push({ key: "bankAccountNo", label: "Account Number" });
  }
  if (!String(pickVal("ifscCode", "")).trim()) {
    missing.push({ key: "ifscCode", label: "IFSC Code" });
  }
  if (!isIntern && !String(pickVal("panNumber", "")).trim()) {
    missing.push({ key: "panNumber", label: "PAN Number" });
  }
  if (!String(pickVal("workLocation", "")).trim()) {
    missing.push({ key: "workLocation", label: "Work Location" });
  }
  if (!String(pickVal("payMode", PAYMENT_MODES[0])).trim()) {
    missing.push({ key: "payMode", label: "Payment Mode" });
  }

  return {
    missing,
    isReady: missing.length === 0,
    requiredApplicable: true,
  };
}

// Compute consistent earnings, deductions, attendance & YTD for both Payroll table & A4 Slip
export function computePayslipBreakdown(person, record = {}, attendance = {}, salaryRecords = [], monthIso = "", settings = {}) {
  const isIntern = person.kind === "Intern";
  const base = Math.max(0, Number(person.base || 0));
  const totalDays = getDaysInMonth(monthIso);
  const att = countAttendanceBreakdown(attendance, monthIso, person.id);

  // Default component split (prefers saved post-onboarding profile defaults, then 50/25/25 IT corporate split)
  const fallbackBasic = isIntern ? base : Math.round(base * 0.5);
  const fallbackHra = isIntern ? 0 : Math.round(base * 0.25);
  const fallbackSpecial = isIntern ? 0 : Math.max(0, Math.round(base - fallbackBasic - fallbackHra));

  const defaultBasic = numOrNull(person.defaultBasic) ?? fallbackBasic;
  const defaultHra = numOrNull(person.defaultHra) ?? fallbackHra;
  const defaultSpecial = numOrNull(person.defaultSpecialAllowance) ?? fallbackSpecial;
  const defaultConveyance = numOrNull(person.defaultConveyance) ?? 0;

  const defaultEpf = numOrNull(person.defaultEpf) ?? 0;
  const defaultEsi = numOrNull(person.defaultEsi) ?? 0;
  const defaultPt = numOrNull(person.defaultProfessionalTax) ?? 0;
  const defaultTds = numOrNull(person.defaultTds) ?? 0;
  const defaultEmployerPf = numOrNull(person.defaultEmployerPf) ?? 0;
  const defaultEmployerEsi = numOrNull(person.defaultEmployerEsi) ?? 0;

  const basic = numOrNull(record.basic) ?? defaultBasic;
  const hra = numOrNull(record.hra) ?? defaultHra;
  const specialAllowance = numOrNull(record.specialAllowance) ?? defaultSpecial;
  const conveyance = numOrNull(record.conveyance) ?? defaultConveyance;
  const bonus = Math.max(0, Number(record.bonus || 0));
  const arrears = numOrNull(record.arrears) ?? 0;

  const fixedMonthlyGross = basic + hra + specialAllowance + conveyance;
  const grossEarnings = fixedMonthlyGross + bonus + arrears;

  // Attendance-based LOP policy (Indian IT Standard: Present = 1, Half-Day = 0.5 LOP, Leave = Paid by default, Absent = 1 LOP)
  const payrollBasis = record.payrollBasis || settings?.payrollBasis || "calendar";
  const leaveIsPaid =
    record.leaveIsPaid !== undefined
      ? Boolean(record.leaveIsPaid)
      : settings?.leaveIsPaid !== false;
  const divisor = getPayrollDivisor(payrollBasis, totalDays);
  const perDayRate = divisor > 0 ? fixedMonthlyGross / divisor : 0;

  const autoLopDays =
    att.absent * 1 +
    att.halfDay * 0.5 +
    (leaveIsPaid ? 0 : att.leave * 1);
  const autoLopDeduction = Math.min(
    fixedMonthlyGross,
    Math.round(perDayRate * autoLopDays)
  );
  const autoPaidDays = Math.max(0, totalDays - autoLopDays);
  const totalMarkedDays = att.present + att.halfDay + att.leave + att.absent;
  const unmarkedDays = Math.max(0, totalDays - totalMarkedDays);

  const isLockedPaid = record.status === "Paid";
  const useManualLop = Boolean(record.lopManualOverride) || (isLockedPaid && numOrNull(record.lopDeduction) !== null);

  const lopDays = useManualLop ? (numOrNull(record.lopDays) ?? autoLopDays) : autoLopDays;
  const lopDeduction = useManualLop
    ? (numOrNull(record.lopDeduction) ?? 0)
    : autoLopDeduction;

  const epf = numOrNull(record.epf) ?? defaultEpf;
  const esi = numOrNull(record.esi) ?? defaultEsi;
  const professionalTax = numOrNull(record.professionalTax) ?? defaultPt;
  const tds = numOrNull(record.tds) ?? defaultTds;
  const otherDeduction = Math.max(0, Number(record.deduction || 0));

  const totalDeductions = epf + esi + professionalTax + tds + lopDeduction + otherDeduction;
  const netPay = Math.max(0, grossEarnings - totalDeductions);

  const employerPf = numOrNull(record.employerPf) ?? defaultEmployerPf;
  const employerEsi = numOrNull(record.employerEsi) ?? defaultEmployerEsi;

  const paidDays = useManualLop
    ? (numOrNull(record.paidDays) !== null
        ? Math.min(totalDays, Number(record.paidDays))
        : Math.max(0, totalDays - lopDays))
    : autoPaidDays;

  // Compute Indian FY Year-to-Date totals (April → current monthIso)
  const fyStart = getFinancialYearStartMonth(monthIso);
  const ytdTotals = {
    basic: 0,
    hra: 0,
    specialAllowance: 0,
    conveyance: 0,
    bonus: 0,
    arrears: 0,
    grossEarnings: 0,
    epf: 0,
    esi: 0,
    professionalTax: 0,
    tds: 0,
    lopDeduction: 0,
    otherDeduction: 0,
    totalDeductions: 0,
    netPay: 0,
  };

  const prevFyRecords = (salaryRecords || []).filter(
    (r) =>
      r.personId === person.id &&
      r.month &&
      r.month >= fyStart &&
      r.month < monthIso
  );

  for (const r of prevFyRecords) {
    const rb = numOrNull(r.basic) ?? defaultBasic;
    const rh = numOrNull(r.hra) ?? defaultHra;
    const rs = numOrNull(r.specialAllowance) ?? defaultSpecial;
    const rc = numOrNull(r.conveyance) ?? defaultConveyance;
    const rbon = Math.max(0, Number(r.bonus || 0));
    const rarr = numOrNull(r.arrears) ?? 0;
    const rgross = rb + rh + rs + rc + rbon + rarr;

    const repf = numOrNull(r.epf) ?? defaultEpf;
    const resi = numOrNull(r.esi) ?? defaultEsi;
    const rpt = numOrNull(r.professionalTax) ?? defaultPt;
    const rtds = numOrNull(r.tds) ?? defaultTds;
    const rlop = r.lopManualOverride || (r.status === "Paid" && numOrNull(r.lopDeduction) !== null)
      ? (numOrNull(r.lopDeduction) ?? 0)
      : (() => {
          const rDays = getDaysInMonth(r.month);
          const rBasis = r.payrollBasis || settings?.payrollBasis || "calendar";
          const rLeavePaid = r.leaveIsPaid !== undefined ? Boolean(r.leaveIsPaid) : settings?.leaveIsPaid !== false;
          const rDiv = getPayrollDivisor(rBasis, rDays);
          const rAtt = countAttendanceBreakdown(attendance, r.month, person.id);
          const rLopDays = rAtt.absent * 1 + rAtt.halfDay * 0.5 + (rLeavePaid ? 0 : rAtt.leave * 1);
          const rFixed = rb + rh + rs + rc;
          return rDiv > 0 ? Math.min(rFixed, Math.round((rFixed / rDiv) * rLopDays)) : 0;
        })();
    const roth = Math.max(0, Number(r.deduction || 0));
    const rded = repf + resi + rpt + rtds + rlop + roth;

    ytdTotals.basic += rb;
    ytdTotals.hra += rh;
    ytdTotals.specialAllowance += rs;
    ytdTotals.conveyance += rc;
    ytdTotals.bonus += rbon;
    ytdTotals.arrears += rarr;
    ytdTotals.grossEarnings += rgross;
    ytdTotals.epf += repf;
    ytdTotals.esi += resi;
    ytdTotals.professionalTax += rpt;
    ytdTotals.tds += rtds;
    ytdTotals.lopDeduction += rlop;
    ytdTotals.otherDeduction += roth;
    ytdTotals.totalDeductions += rded;
    ytdTotals.netPay += Math.max(0, rgross - rded);
  }

  // Add current month to YTD
  ytdTotals.basic += basic;
  ytdTotals.hra += hra;
  ytdTotals.specialAllowance += specialAllowance;
  ytdTotals.conveyance += conveyance;
  ytdTotals.bonus += bonus;
  ytdTotals.arrears += arrears;
  ytdTotals.grossEarnings += grossEarnings;
  ytdTotals.epf += epf;
  ytdTotals.esi += esi;
  ytdTotals.professionalTax += professionalTax;
  ytdTotals.tds += tds;
  ytdTotals.lopDeduction += lopDeduction;
  ytdTotals.otherDeduction += otherDeduction;
  ytdTotals.totalDeductions += totalDeductions;
  ytdTotals.netPay += netPay;

  return {
    isIntern,
    base,
    totalDays,
    paidDays,
    lopDays,
    autoLopDays,
    autoLopDeduction,
    autoPaidDays,
    lopManualOverride: useManualLop,
    payrollBasis,
    basisLabel: getPayrollBasisLabel(payrollBasis, totalDays),
    divisor,
    perDayRate,
    leaveIsPaid,
    fixedMonthlyGross,
    unmarkedDays,
    totalMarkedDays,
    attendance: att,
    earnings: { basic, hra, specialAllowance, conveyance, bonus, arrears, total: grossEarnings },
    deductions: { epf, esi, professionalTax, tds, lopDeduction, otherDeduction, total: totalDeductions },
    employer: { pf: employerPf, esi: employerEsi, total: employerPf + employerEsi },
    netPay,
    ytd: ytdTotals,
    fyLabel: getFinancialYearLabel(monthIso),
    refNo: record.refNo || buildPayslipRef(person, monthIso),
    payMode: record.payMode || person.payMode || PAYMENT_MODES[0],
    transactionRef: record.transactionRef || "",
    bankName: record.bankName ?? person.bankName ?? "",
    bankAccountNo: record.bankAccountNo ?? person.bankAccountNo ?? "",
    ifscCode: record.ifscCode ?? person.ifscCode ?? "",
    panNumber: record.panNumber ?? person.panNumber ?? "",
    uanNumber: record.uanNumber ?? person.uanNumber ?? "",
    pfNumber: record.pfNumber ?? person.pfNumber ?? "",
    esiNumber: record.esiNumber ?? person.esiNumber ?? "",
    workLocation: record.workLocation ?? person.workLocation ?? "Patna, Bihar",
    remarks: record.remarks || "",
    status: record.status || "Pending",
    paidOn: record.paidOn || "",
    emailedTo: record.emailedTo || "",
    lastEmailedAt: record.lastEmailedAt || "",
    totalMonthsInYtd: prevFyRecords.length + 1,
  };
}

function PayslipQr({ value, size = 74 }) {
  const logoWidth = Math.round(size * 0.4);
  const logoHeight = Math.round(logoWidth * 0.44);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 4,
        border: "1px solid #cbd5e1",
        borderRadius: 8,
        background: "#ffffff",
      }}
      title="Scan to verify payslip"
    >
      <QRCodeSVG
        value={value || "https://www.smartweblens.in"}
        size={size}
        level="H"
        bgColor="#ffffff"
        fgColor="#075b62"
        includeMargin={false}
        imageSettings={{
          src: "/swl2.PNG?v=3",
          x: undefined,
          y: undefined,
          height: logoHeight,
          width: logoWidth,
          excavate: true,
        }}
      />
    </div>
  );
}

export function ScaledPayslipFrame({ children }) {
  const outerRef = useRef(null);
  const [scale, setScale] = useState(0.75);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(1, w / A4_W));
    };
    const raf = requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={outerRef}
      style={{
        position: "relative",
        width: "100%",
        height: Math.round(A4_H * scale),
        overflow: "hidden",
        background: "#ffffff",
        borderRadius: 8,
        boxShadow: "0 8px 30px rgba(15, 23, 42, 0.12)",
      }}
    >
      <div
        style={{
          width: A4_W,
          height: A4_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function SalarySlipSheet({
  person,
  record,
  attendance,
  salaryRecords,
  month,
  settings = {},
  maskAccount = true,
  showYtd = true,
}) {
  const data = computePayslipBreakdown(person, record, attendance, salaryRecords, month, settings);
  const s = settings || {};
  const monthLabel = formatSlipMonth(month);
  const companyLegalItems = [
    s.cin ? `CIN: ${s.cin}` : null,
    s.companyPan ? `PAN: ${s.companyPan}` : null,
    s.tan ? `TAN: ${s.tan}` : null,
    s.pfCode ? `PF Est.: ${s.pfCode}` : null,
    s.esicCode ? `ESIC: ${s.esicCode}` : null,
    s.udyamNo ? `Udyam: ${s.udyamNo}` : null,
    s.gstin ? `GSTIN: ${s.gstin}` : null,
  ].filter(Boolean);

  const earningsRows = [
    { label: data.isIntern ? "Internship Stipend" : "Basic Salary", monthly: data.earnings.basic, ytd: data.ytd.basic },
    ...(!data.isIntern || data.earnings.hra > 0
      ? [{ label: "House Rent Allowance (HRA)", monthly: data.earnings.hra, ytd: data.ytd.hra }]
      : []),
    ...(!data.isIntern || data.earnings.specialAllowance > 0
      ? [{ label: "Special / Flexible Allowance", monthly: data.earnings.specialAllowance, ytd: data.ytd.specialAllowance }]
      : []),
    ...(data.earnings.conveyance > 0 || data.ytd.conveyance > 0
      ? [{ label: "Conveyance / Internet Allowance", monthly: data.earnings.conveyance, ytd: data.ytd.conveyance }]
      : []),
    { label: "Bonus / Performance Incentive", monthly: data.earnings.bonus, ytd: data.ytd.bonus },
    ...(data.earnings.arrears > 0 || data.ytd.arrears > 0
      ? [{ label: "Arrears / Reimbursements", monthly: data.earnings.arrears, ytd: data.ytd.arrears }]
      : []),
  ];

  const deductionsRows = [
    { label: "Employee Provident Fund (EPF)", monthly: data.deductions.epf, ytd: data.ytd.epf },
    { label: "Employee State Insurance (ESI)", monthly: data.deductions.esi, ytd: data.ytd.esi },
    { label: "Professional Tax (PT)", monthly: data.deductions.professionalTax, ytd: data.ytd.professionalTax },
    { label: "Income Tax (TDS)", monthly: data.deductions.tds, ytd: data.ytd.tds },
    ...(data.deductions.lopDeduction > 0 || data.ytd.lopDeduction > 0
      ? [{ label: `Loss of Pay (LOP${data.lopDays > 0 ? ` · ${data.lopDays}d` : ""})`, monthly: data.deductions.lopDeduction, ytd: data.ytd.lopDeduction }]
      : []),
    { label: "Other Deductions / Advance", monthly: data.deductions.otherDeduction, ytd: data.ytd.otherDeduction },
  ];

  const maxRowCount = Math.max(earningsRows.length, deductionsRows.length);
  const statusColor =
    data.status === "Paid"
      ? { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0" }
      : { bg: "#fffbeb", text: "#b45309", border: "#fde68a" };

  const qrPayload = [
    `${s.companyName || "SmartWebLens"} Verified Payslip`,
    `Ref: ${data.refNo}`,
    `Name: ${person.name}`,
    `ID: ${person.code}`,
    `Period: ${monthLabel}`,
    `Net Pay: INR ${formatMoney(data.netPay)}`,
    `Status: ${data.status}`,
    `https://${String(s.website || "www.smartweblens.in").replace(/^https?:\/\//, "")}`,
  ].join("\n");

  const cellLabel = {
    fontSize: 10,
    fontWeight: 700,
    color: "#64748b",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    padding: "6px 10px",
    borderBottom: "1px solid #e2e8f0",
    background: "#f8fafc",
    width: "21%",
    whiteSpace: "nowrap",
  };
  const cellValue = {
    fontSize: 11.2,
    fontWeight: 600,
    color: "#0f172a",
    padding: "6px 10px",
    borderBottom: "1px solid #e2e8f0",
    width: "29%",
    wordBreak: "break-word",
  };

  return (
    <div
      className="swld-pdf-page"
      style={{
        width: A4_W,
        height: A4_H,
        background: "#ffffff",
        color: "#0f172a",
        fontFamily: "'Inter', 'Plus Jakarta Sans', Arial, sans-serif",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      {/* Top Corporate Accent Stripe */}
      <div
        style={{
          height: 8,
          width: "100%",
          background: "linear-gradient(90deg, #075b62 0%, #0d7377 65%, #14919b 100%)",
          flexShrink: 0,
        }}
      />

      {/* Main Content Container */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          padding: "26px 36px 24px",
          boxSizing: "border-box",
        }}
      >
        {/* Corporate Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 18,
            paddingBottom: 14,
            borderBottom: "2px solid #075b62",
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
              <img
                src="/swl2.PNG?v=3"
                alt={s.companyName || "SmartWebLens"}
                style={{ height: 42, width: "auto", objectFit: "contain", display: "block" }}
              />
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.01em" }}>
              {s.companyName || "SmartWebLens"}
            </div>
            {s.tagline && (
              <div style={{ fontSize: 10.5, fontWeight: 600, color: "#075b62", marginTop: 1 }}>
                {s.tagline}
              </div>
            )}
            <div style={{ fontSize: 10.2, color: "#475569", lineHeight: 1.45, marginTop: 4 }}>
              {s.address}
              <br />
              {[s.email, s.phone, s.website].filter(Boolean).join(" · ")}
            </div>
          </div>

          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <div
              style={{
                fontSize: 18,
                fontWeight: 900,
                color: "#075b62",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                lineHeight: 1.15,
              }}
            >
              {data.isIntern ? "STIPEND SLIP" : "PAYSLIP"}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginTop: 4 }}>
              For the month of {monthLabel}
            </div>
            <div
              style={{
                fontSize: 10.2,
                fontFamily: "ui-monospace, SFMono-Regular, monospace",
                color: "#475569",
                fontWeight: 600,
                marginTop: 4,
              }}
            >
              Ref: {data.refNo}
            </div>
            <div style={{ marginTop: 7 }}>
              <span
                style={{
                  display: "inline-block",
                  padding: "3px 10px",
                  borderRadius: 9999,
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  background: statusColor.bg,
                  color: statusColor.text,
                  border: `1px solid ${statusColor.border}`,
                }}
              >
                {data.status}
              </span>
            </div>
          </div>
        </div>

        {/* Legal & Statutory Registration Strip (only renders filled fields) */}
        {companyLegalItems.length > 0 && (
          <div
            style={{
              background: "#f8fafc",
              borderBottom: "1px solid #cbd5e1",
              borderLeft: "1px solid #cbd5e1",
              borderRight: "1px solid #cbd5e1",
              padding: "6px 12px",
              fontSize: 9.6,
              fontFamily: "ui-monospace, SFMono-Regular, monospace",
              color: "#334155",
              fontWeight: 600,
              display: "flex",
              flexWrap: "wrap",
              gap: "4px 14px",
              letterSpacing: "0.01em",
            }}
          >
            {companyLegalItems.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
        )}

        {/* Employee / Intern Summary Title */}
        <div
          style={{
            marginTop: 18,
            background: "#0f172a",
            color: "#ffffff",
            fontSize: 10.5,
            fontWeight: 800,
            letterSpacing: "0.09em",
            textTransform: "uppercase",
            padding: "7px 12px",
            borderRadius: "6px 6px 0 0",
          }}
        >
          {data.isIntern ? "Intern & Payment Details" : "Employee & Statutory Details"}
        </div>

        {/* 2-Column Metadata Table */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            borderLeft: "1px solid #cbd5e1",
            borderRight: "1px solid #cbd5e1",
          }}
        >
          <tbody>
            <tr>
              <td style={cellLabel}>{data.isIntern ? "Intern Name" : "Employee Name"}</td>
              <td style={{ ...cellValue, fontWeight: 800 }}>{person.name}</td>
              <td style={cellLabel}>{data.isIntern ? "Intern ID" : "Employee ID"}</td>
              <td style={{ ...cellValue, fontFamily: "ui-monospace, monospace" }}>{person.code}</td>
            </tr>
            <tr>
              <td style={cellLabel}>Designation / Role</td>
              <td style={cellValue}>{person.role}</td>
              <td style={cellLabel}>Department</td>
              <td style={cellValue}>{person.department || "Engineering"}</td>
            </tr>
            <tr>
              <td style={cellLabel}>Date of Joining</td>
              <td style={cellValue}>{person.joinDate ? formatDate(person.joinDate) : "—"}</td>
              <td style={cellLabel}>Work Location</td>
              <td style={cellValue}>{data.workLocation || "—"}</td>
            </tr>
            <tr>
              <td style={cellLabel}>Bank Name</td>
              <td style={cellValue}>{data.bankName || "—"}</td>
              <td style={cellLabel}>Account Number</td>
              <td style={{ ...cellValue, fontFamily: "ui-monospace, monospace" }}>
                {maskAccountNo(data.bankAccountNo, !maskAccount)}
              </td>
            </tr>
            <tr>
              <td style={cellLabel}>IFSC Code</td>
              <td style={{ ...cellValue, fontFamily: "ui-monospace, monospace" }}>{data.ifscCode || "—"}</td>
              <td style={cellLabel}>Payment Mode</td>
              <td style={cellValue}>{data.payMode}</td>
            </tr>
            <tr>
              <td style={cellLabel}>PAN Number</td>
              <td style={{ ...cellValue, fontFamily: "ui-monospace, monospace" }}>{data.panNumber || "—"}</td>
              <td style={cellLabel}>Payment Date</td>
              <td style={cellValue}>{data.paidOn ? formatDate(data.paidOn) : data.status === "Paid" ? monthLabel : "Pending"}</td>
            </tr>
            {(!data.isIntern || data.uanNumber || data.pfNumber || data.esiNumber || data.transactionRef) && (
              <tr>
                <td style={cellLabel}>UAN / PF No.</td>
                <td style={{ ...cellValue, fontFamily: "ui-monospace, monospace" }}>
                  {[data.uanNumber, data.pfNumber].filter(Boolean).join(" / ") || "—"}
                </td>
                <td style={cellLabel}>{data.transactionRef ? "Transaction / UTR" : "ESI / IP No."}</td>
                <td style={{ ...cellValue, fontFamily: "ui-monospace, monospace" }}>
                  {data.transactionRef || data.esiNumber || "—"}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Attendance & Leave Summary Strip */}
        <div
          style={{
            marginTop: 14,
            display: "grid",
            gridTemplateColumns: "repeat(6, 1fr)",
            border: "1px solid #cbd5e1",
            borderRadius: 6,
            overflow: "hidden",
            background: "#f8fafc",
          }}
        >
          {[
            { label: "Calendar Days", value: data.totalDays },
            { label: "Paid Days", value: data.paidDays, highlight: true },
            { label: "Present", value: data.attendance.present },
            { label: "Half-Day", value: data.attendance.halfDay },
            { label: data.leaveIsPaid ? "Paid Leave" : "Leave (LOP)", value: data.attendance.leave },
            { label: "LOP Days", value: data.lopDays, danger: data.lopDays > 0 },
          ].map((stat, idx) => (
            <div
              key={stat.label}
              style={{
                padding: "8px 6px",
                textAlign: "center",
                borderRight: idx < 5 ? "1px solid #e2e8f0" : "none",
                background: stat.highlight ? "#f0fdfa" : "#f8fafc",
              }}
            >
              <div style={{ fontSize: 8.8, fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                {stat.label}
              </div>
              <div
                style={{
                  fontSize: 14.5,
                  fontWeight: 800,
                  marginTop: 2,
                  color: stat.danger ? "#b91c1c" : stat.highlight ? "#075b62" : "#0f172a",
                }}
              >
                {stat.value}
              </div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 9, color: "#64748b", marginTop: 4, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
          <span>
            Basis: <strong>{data.basisLabel}</strong> · Per-Day Rate: <strong>₹{Math.round(data.perDayRate).toLocaleString("en-IN")}/day</strong>
          </span>
          <span>
            Rule: Present = 1d · Half-Day = 0.5 LOP · Leave = {data.leaveIsPaid ? "Paid" : "LOP"} · Absent = 1.0 LOP
          </span>
        </div>

        {/* Earnings & Deductions Side-by-Side Table */}
        <div style={{ marginTop: 16 }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              border: "1px solid #cbd5e1",
              fontSize: 11,
            }}
          >
            <thead>
              <tr style={{ background: "#075b62", color: "#ffffff" }}>
                <th style={{ padding: "8px 10px", textAlign: "left", fontSize: 10.2, letterSpacing: "0.06em", textTransform: "uppercase", borderRight: "1px solid rgba(255,255,255,0.2)" }}>
                  Earnings
                </th>
                <th style={{ padding: "8px 10px", textAlign: "right", fontSize: 10.2, letterSpacing: "0.04em", textTransform: "uppercase", width: 92, borderRight: showYtd ? "1px solid rgba(255,255,255,0.2)" : "2px solid #ffffff" }}>
                  Amount (₹)
                </th>
                {showYtd && (
                  <th style={{ padding: "8px 10px", textAlign: "right", fontSize: 10.2, letterSpacing: "0.04em", textTransform: "uppercase", width: 90, borderRight: "2px solid #ffffff" }}>
                    YTD (₹)
                  </th>
                )}
                <th style={{ padding: "8px 10px", textAlign: "left", fontSize: 10.2, letterSpacing: "0.06em", textTransform: "uppercase", borderRight: "1px solid rgba(255,255,255,0.2)" }}>
                  Deductions
                </th>
                <th style={{ padding: "8px 10px", textAlign: "right", fontSize: 10.2, letterSpacing: "0.04em", textTransform: "uppercase", width: 92, borderRight: showYtd ? "1px solid rgba(255,255,255,0.2)" : "none" }}>
                  Amount (₹)
                </th>
                {showYtd && (
                  <th style={{ padding: "8px 10px", textAlign: "right", fontSize: 10.2, letterSpacing: "0.04em", textTransform: "uppercase", width: 90 }}>
                    YTD (₹)
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: maxRowCount }).map((_, idx) => {
                const er = earningsRows[idx];
                const dr = deductionsRows[idx];
                const bg = idx % 2 === 1 ? "#f8fafc" : "#ffffff";
                return (
                  <tr key={idx} style={{ background: bg }}>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", borderRight: "1px solid #e2e8f0", color: "#1e293b", fontWeight: 500 }}>
                      {er?.label || ""}
                    </td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", borderRight: showYtd ? "1px solid #e2e8f0" : "2px solid #cbd5e1", textAlign: "right", fontFamily: "ui-monospace, monospace", fontWeight: 600, color: "#0f172a" }}>
                      {er ? formatMoney(er.monthly) : ""}
                    </td>
                    {showYtd && (
                      <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", borderRight: "2px solid #cbd5e1", textAlign: "right", fontFamily: "ui-monospace, monospace", color: "#475569" }}>
                        {er ? formatMoney(er.ytd) : ""}
                      </td>
                    )}
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", borderRight: "1px solid #e2e8f0", color: "#1e293b", fontWeight: 500 }}>
                      {dr?.label || ""}
                    </td>
                    <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", borderRight: showYtd ? "1px solid #e2e8f0" : "none", textAlign: "right", fontFamily: "ui-monospace, monospace", fontWeight: 600, color: dr && dr.monthly > 0 ? "#b91c1c" : "#0f172a" }}>
                      {dr ? formatMoney(dr.monthly) : ""}
                    </td>
                    {showYtd && (
                      <td style={{ padding: "8px 10px", borderBottom: "1px solid #e2e8f0", textAlign: "right", fontFamily: "ui-monospace, monospace", color: "#475569" }}>
                        {dr ? formatMoney(dr.ytd) : ""}
                      </td>
                    )}
                  </tr>
                );
              })}

              {/* Totals Row */}
              <tr style={{ background: "#f1f5f9", fontWeight: 800 }}>
                <td style={{ padding: "9px 10px", borderTop: "1.5px solid #94a3b8", borderRight: "1px solid #cbd5e1", color: "#0f172a", fontSize: 11.2 }}>
                  Gross Earnings (A)
                </td>
                <td style={{ padding: "9px 10px", borderTop: "1.5px solid #94a3b8", borderRight: showYtd ? "1px solid #cbd5e1" : "2px solid #94a3b8", textAlign: "right", fontFamily: "ui-monospace, monospace", color: "#0f172a", fontSize: 11.5 }}>
                  {formatMoney(data.earnings.total)}
                </td>
                {showYtd && (
                  <td style={{ padding: "9px 10px", borderTop: "1.5px solid #94a3b8", borderRight: "2px solid #94a3b8", textAlign: "right", fontFamily: "ui-monospace, monospace", color: "#334155", fontSize: 11.2 }}>
                    {formatMoney(data.ytd.grossEarnings)}
                  </td>
                )}
                <td style={{ padding: "9px 10px", borderTop: "1.5px solid #94a3b8", borderRight: "1px solid #cbd5e1", color: "#0f172a", fontSize: 11.2 }}>
                  Total Deductions (B)
                </td>
                <td style={{ padding: "9px 10px", borderTop: "1.5px solid #94a3b8", borderRight: showYtd ? "1px solid #cbd5e1" : "none", textAlign: "right", fontFamily: "ui-monospace, monospace", color: data.deductions.total > 0 ? "#b91c1c" : "#0f172a", fontSize: 11.5 }}>
                  {formatMoney(data.deductions.total)}
                </td>
                {showYtd && (
                  <td style={{ padding: "9px 10px", borderTop: "1.5px solid #94a3b8", textAlign: "right", fontFamily: "ui-monospace, monospace", color: "#334155", fontSize: 11.2 }}>
                    {formatMoney(data.ytd.totalDeductions)}
                  </td>
                )}
              </tr>
            </tbody>
          </table>
          {showYtd && (
            <div style={{ fontSize: 9.2, color: "#64748b", marginTop: 4, textAlign: "right" }}>
              YTD figures calculated for {data.fyLabel} ({data.totalMonthsInYtd} payroll {data.totalMonthsInYtd === 1 ? "month" : "months"} including {monthLabel}).
            </div>
          )}
        </div>

        {/* Net Payable Highlight Box */}
        <div
          style={{
            marginTop: 14,
            border: "1.5px solid #075b62",
            borderRadius: 8,
            overflow: "hidden",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "stretch",
          }}
        >
          <div style={{ padding: "12px 16px", background: "#f8fafc", flex: 1 }}>
            <div style={{ fontSize: 9.8, fontWeight: 800, color: "#075b62", letterSpacing: "0.08em", textTransform: "uppercase" }}>
              Net Pay in Words
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginTop: 4, lineHeight: 1.4 }}>
              {amountInWordsINR(data.netPay)}
            </div>
            <div style={{ fontSize: 9.8, color: "#64748b", marginTop: 4 }}>
              Formula: Net Payable = Gross Earnings (A) − Total Deductions (B)
              {data.esiNumber ? ` · ESI IP: ${data.esiNumber}` : ""}
            </div>
          </div>
          <div
            style={{
              background: "#075b62",
              color: "#ffffff",
              padding: "12px 22px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "flex-end",
              minWidth: 195,
            }}
          >
            <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.9 }}>
              Net Payable (Take-Home)
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, marginTop: 2, fontFamily: "ui-monospace, SFMono-Regular, monospace" }}>
              {formatINRWhole(data.netPay)}
            </div>
            {showYtd && (
              <div style={{ fontSize: 9.4, opacity: 0.85, marginTop: 2 }}>
                YTD Net: {formatINRWhole(data.ytd.netPay)}
              </div>
            )}
          </div>
        </div>

        {/* Employer Statutory Contributions (Optional, Not deducted from Net Pay) */}
        {data.employer.total > 0 && (
          <div
            style={{
              marginTop: 14,
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              padding: "9px 12px",
              background: "#f8fafc",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              fontSize: 10.5,
            }}
          >
            <div>
              <strong style={{ color: "#0f172a", textTransform: "uppercase", fontSize: 9.8, letterSpacing: "0.06em" }}>
                Employer Contributions
              </strong>
              <span style={{ color: "#64748b", marginLeft: 6, fontSize: 9.6 }}>
                (Not deducted from Net Pay — part of CTC)
              </span>
            </div>
            <div style={{ display: "flex", gap: 16, fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "#0f172a" }}>
              {data.employer.pf > 0 && <span>Employer PF: {formatINRWhole(data.employer.pf)}</span>}
              {data.employer.esi > 0 && <span>Employer ESI: {formatINRWhole(data.employer.esi)}</span>}
              <span style={{ color: "#075b62" }}>Total: {formatINRWhole(data.employer.total)}</span>
            </div>
          </div>
        )}

        {/* Remarks / HR Note */}
        {data.remarks && (
          <div
            style={{
              marginTop: 12,
              padding: "8px 12px",
              borderLeft: "3px solid #075b62",
              background: "#f8fafc",
              fontSize: 10.5,
              color: "#334155",
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: "#0f172a" }}>Remarks: </strong>
            {data.remarks}
          </div>
        )}

        {/* Push Footer to Bottom of A4 */}
        <div style={{ flex: 1 }} />

        {/* Statutory Note & Verification Footer */}
        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: "1px dashed #cbd5e1",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 18,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
            <PayslipQr value={qrPayload} size={74} />
            <div style={{ fontSize: 9.6, color: "#475569", lineHeight: 1.55, maxWidth: 360 }}>
              <div style={{ fontWeight: 800, color: "#0f172a", marginBottom: 2 }}>
                Confidential · Computer-Generated {data.isIntern ? "Stipend Slip" : "Salary Slip"}
              </div>
              This document is electronically generated by {s.companyName || "SmartWebLens"} payroll system and does not require a physical signature. Please notify HR within 5 working days for any discrepancy.
              <div style={{ fontSize: 9.1, color: "#64748b", marginTop: 3 }}>
                Scan QR code to verify payslip details · {s.email || "info@smartweblens.in"}
              </div>
            </div>
          </div>

          <div style={{ textAlign: "center", width: 205, flexShrink: 0 }}>
            <div
              style={{
                minHeight: 46,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                marginBottom: 4,
              }}
            >
              {s.signatorySignature ? (
                <img
                  src={s.signatorySignature}
                  alt={s.signatoryName || "Authorized Signatory"}
                  style={{
                    maxHeight: 44,
                    maxWidth: 160,
                    objectFit: "contain",
                    mixBlendMode: "multiply",
                  }}
                />
              ) : (
                <div style={{ fontSize: 10, color: "#94a3b8", fontStyle: "italic", paddingBottom: 4 }}>
                  Digitally Authorized
                </div>
              )}
            </div>
            <div style={{ borderTop: "1.5px solid #475569", paddingTop: 5 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: "#0f172a", textTransform: "uppercase", letterSpacing: "0.03em" }}>
                {s.signatoryName || "Director"}
              </div>
              <div style={{ fontSize: 9.6, color: "#475569" }}>
                {s.signatoryTitle || "Authorized Signatory"}, {s.companyName || "SmartWebLens"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Footer Bar */}
      <div
        style={{
          background: "#f1f5f9",
          borderTop: "1px solid #e2e8f0",
          padding: "7px 36px",
          fontSize: 9.1,
          color: "#64748b",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <span>{s.companyName || "SmartWebLens"} · Payroll Department</span>
        <span>{s.website || "www.smartweblens.in"} · Confidential Employee Document</span>
      </div>
    </div>
  );
}
