import nodemailer from "nodemailer";

function cleanEnv(val, fallback = "") {
  let s = String(val ?? fallback).trim();
  // Strip accidental wrapping quotes (including escaped \" from pasted env values)
  while (
    (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) ||
    (s.length >= 2 && s.startsWith("'") && s.endsWith("'")) ||
    (s.length >= 4 && s.startsWith('\\"') && s.endsWith('\\"'))
  ) {
    if (s.startsWith('\\"') && s.endsWith('\\"')) {
      s = s.slice(2, -2).trim();
    } else {
      s = s.slice(1, -1).trim();
    }
  }
  return s;
}

function resolveFromAddress(rawFrom, fallbackEmail) {
  const cleaned = cleanEnv(String(rawFrom || "").replace(/\\"/g, '"'));

  if (!cleaned) {
    return { name: "SmartWebLens", address: fallbackEmail };
  }

  const match = cleaned.match(/^(.*)<([^<>]+)>$/);
  if (match) {
    const name = cleanEnv(match[1]) || "SmartWebLens";
    const address = cleanEnv(match[2]);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      return { name, address };
    }
  }

  const plain = cleaned.replace(/^['"]+|['"]+$/g, "").trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(plain)) {
    return { name: "SmartWebLens", address: plain };
  }

  return { name: "SmartWebLens", address: fallbackEmail };
}

export function isEmailConfigured() {
  return Boolean(cleanEnv(process.env.SMTP_USER) && cleanEnv(process.env.SMTP_PASS));
}

function escapeHtml(raw = "") {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildTransporter() {
  const host = cleanEnv(process.env.SMTP_HOST, "smtp.hostinger.com");
  const port = Number(cleanEnv(process.env.SMTP_PORT, "465")) || 465;
  const secure = port === 465;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: cleanEnv(process.env.SMTP_USER),
      pass: cleanEnv(process.env.SMTP_PASS),
    },
  });
}

function wrapEmailLayout({ subject, badge, heading, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0; padding:0; background-color:#eef6f6; font-family: Arial, Helvetica, sans-serif; color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#eef6f6; padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px; background:#ffffff; border-radius:16px; overflow:hidden; border:1px solid #dbe7e7; box-shadow:0 12px 32px rgba(7,91,98,0.08);">
          <tr>
            <td style="height:6px; background:linear-gradient(90deg, #0b3d5c 0%, #009f91 100%);"></td>
          </tr>
          <tr>
            <td style="padding:26px 34px 18px; text-align:left; border-bottom:1px solid #e2e8f0;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle; padding-right:14px;">
                    <img src="https://smartweblens.in/swl-mail-logo.png?v=1" alt="SmartWebLens" width="68" height="68" style="display:block; width:68px; height:68px; border-radius:50%; border:0;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-size:20px; font-weight:800; color:#0b3d5c; line-height:1.15; letter-spacing:-0.01em;">
                      SmartWebLens
                    </div>
                    <div style="font-size:12px; color:#64748b; margin-top:2px;">
                      smartweblens.in
                    </div>
                    <div style="display:inline-block; margin-top:7px; padding:3px 10px; border-radius:9999px; background:#e6f7f5; color:#075b62; font-size:10.5px; font-weight:700; letter-spacing:0.08em;">
                      ${escapeHtml(badge)}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 34px 28px;">
              <h1 style="margin:0 0 12px; font-size:22px; font-weight:800; color:#0b3d5c; line-height:1.25;">
                ${escapeHtml(heading)}
              </h1>
              ${bodyHtml}
              <p style="margin:22px 0 0; font-size:13.5px; color:#334155; line-height:1.6;">
                Regards,<br />
                <strong>Team SmartWebLens</strong><br />
                <span style="color:#64748b; font-size:12.5px;">+91 70701 74487 &middot; info@smartweblens.in</span>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#0b3d5c; padding:14px 34px; text-align:center; color:#cbd5e1; font-size:11.5px; line-height:1.5;">
              SmartWebLens &middot; Patna, Bihar, India &middot;
              <a href="https://smartweblens.in" style="color:#5eead4; text-decoration:none; font-weight:700;">smartweblens.in</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildOnboardingEmailContent({ kind = "client", recipientName = "", url, expiresAt }) {
  const safeName = escapeHtml(recipientName || "");
  const safeUrl = escapeHtml(url);
  const expiryText = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "7 days";

  const copy =
    kind === "intern"
      ? {
          subject: "Complete Your Internship Onboarding — SmartWebLens",
          badge: "INTERN ONBOARDING",
          heading: "Welcome to SmartWebLens!",
          greeting: safeName ? `Hello ${safeName},` : "Hello,",
          intro:
            "We are excited to welcome you to the SmartWebLens internship program. Please complete your quick onboarding form so our team can set up your profile and ID card.",
          cta: "Complete Intern Onboarding",
          bullets: [
            "Personal contact & emergency details",
            "College name & internship track",
            "Clear passport/ID card photo",
          ],
        }
      : kind === "employee"
        ? {
            subject: "Complete Your Employee Onboarding — SmartWebLens",
            badge: "EMPLOYEE ONBOARDING",
            heading: "Welcome to the Team!",
            greeting: safeName ? `Hello ${safeName},` : "Hello,",
            intro:
              "We are delighted to have you join SmartWebLens. Please fill out your secure onboarding form so we can prepare your employee profile, login credentials, and ID card.",
            cta: "Complete Employee Onboarding",
            bullets: [
              "Contact, address & emergency information",
              "Role, department & joining date",
              "Passport/ID card photo",
            ],
          }
        : {
            subject: "Client Onboarding Form — SmartWebLens",
            badge: "CLIENT ONBOARDING",
            heading: "Let's Get Started Together!",
            greeting: safeName ? `Hello ${safeName},` : "Hello,",
            intro:
              "Thank you for partnering with SmartWebLens. Please take a minute to share your company and project details via our secure onboarding form so we can kick off your work smoothly.",
            cta: "Fill Onboarding Form",
            bullets: [
              "Company name, contact person & phone/email",
              "Website / domain URL & GST details (optional)",
              "Brand logo or assets link (optional)",
            ],
          };

  const bulletHtml = copy.bullets
    .map(
      (b) =>
        `<li style="margin: 0 0 6px; color: #334155; font-size: 14px; line-height: 1.5;">${escapeHtml(b)}</li>`
    )
    .join("");

  const bodyHtml = `
    <p style="margin:0 0 12px; font-size:14.5px; color:#334155; line-height:1.65;">
      ${copy.greeting}
    </p>
    <p style="margin:0 0 18px; font-size:14.5px; color:#334155; line-height:1.65;">
      ${copy.intro}
    </p>
    <div style="background:#f8fbfc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 18px; margin:0 0 22px;">
      <div style="font-size:11.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.07em; color:#075b62; margin-bottom:8px;">
        What you will need (takes ~1 minute)
      </div>
      <ul style="margin:0; padding-left:18px;">
        ${bulletHtml}
      </ul>
    </div>
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 22px;">
      <tr>
        <td align="center" style="border-radius:10px; background:#075b62;">
          <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block; padding:13px 26px; font-size:14.5px; font-weight:700; color:#ffffff; text-decoration:none; border-radius:10px;">
            ${copy.cta} &rarr;
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 10px; font-size:12.5px; color:#64748b; line-height:1.55;">
      If the button does not work, copy and paste this link into your browser:<br />
      <a href="${safeUrl}" style="color:#00897b; word-break:break-all;">${safeUrl}</a>
    </p>
    <div style="margin-top:16px; padding:10px 14px; border-radius:8px; background:#fffbeb; border:1px solid #fde68a; font-size:12px; color:#92400e; line-height:1.5;">
      <strong>Security Note:</strong> This is a private <strong>one-time use</strong> link and expires on <strong>${escapeHtml(expiryText)}</strong>. Once submitted, the link closes automatically.
    </div>
  `;

  const html = wrapEmailLayout({
    subject: copy.subject,
    badge: copy.badge,
    heading: copy.heading,
    bodyHtml,
  });

  const text = [
    copy.greeting.replace(/&amp;/g, "&"),
    "",
    copy.intro,
    "",
    `${copy.cta}: ${url}`,
    "",
    `Note: This is a one-time secure link valid until ${expiryText}.`,
    "",
    "Regards,",
    "Team SmartWebLens",
    "+91 70701 74487 | info@smartweblens.in | https://smartweblens.in",
  ].join("\n");

  return { subject: copy.subject, html, text };
}

function buildSummaryRowsHtml(rows = []) {
  const valid = rows.filter((r) => r && r.value);
  if (valid.length === 0) return "";
  return `
    <div style="background:#f8fbfc; border:1px solid #e2e8f0; border-radius:12px; padding:14px 18px; margin:0 0 18px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
        ${valid
          .map(
            (r, idx) => `
          <tr>
            <td style="padding:${idx === 0 ? "0" : "7px"} 8px ${idx === valid.length - 1 ? "0" : "7px"} 0; font-size:12.5px; color:#64748b; ${idx < valid.length - 1 ? "border-bottom:1px solid #e2e8f0;" : ""}">
              ${escapeHtml(r.label)}
            </td>
            <td align="right" style="padding:${idx === 0 ? "0" : "7px"} 0 ${idx === valid.length - 1 ? "0" : "7px"} 8px; font-size:13.5px; font-weight:700; color:${r.highlight ? "#075b62" : "#0b3d5c"}; ${idx < valid.length - 1 ? "border-bottom:1px solid #e2e8f0;" : ""}">
              ${escapeHtml(r.value)}
            </td>
          </tr>`
          )
          .join("")}
      </table>
    </div>
  `;
}

function buildDocumentEmailContent({
  docType,
  recipientName = "",
  refNo = "",
  title = "",
  amount = "",
  amountPaid = "",
  balanceDue = "",
  dueDate = "",
  validUntil = "",
  designation = "",
  duration = "",
  joinDate = "",
  issueDate = "",
  compensation = "",
  paymentStatus = "",
  paymentMode = "",
  transactionRef = "",
  paymentDate = "",
  message = "",
  filename = "",
}) {
  const safeGreeting = recipientName ? `Hello ${escapeHtml(recipientName)},` : "Hello,";
  const plainGreeting = recipientName ? `Hello ${recipientName},` : "Hello,";

  let meta;
  if (docType === "quotation") {
    meta = {
      subject: refNo
        ? `Quotation ${refNo}${title ? ` — ${title}` : ""} | SmartWebLens`
        : "Project Quotation — SmartWebLens",
      badge: "PROJECT QUOTATION",
      heading: "Your Project Quotation is Ready",
      intro:
        "Thank you for considering SmartWebLens for your upcoming project. Please find attached our official project quotation detailing the scope of work, deliverables, estimated budget, and timeline.",
      closing:
        "Please review the attached PDF and reply to this email or contact us on WhatsApp if you have any questions or would like to proceed.",
      rows: [
        { label: "Quotation Ref", value: refNo },
        { label: "Project / Scope", value: title },
        { label: "Estimated Budget", value: amount, highlight: true },
        { label: "Valid Until", value: validUntil },
      ],
    };
  } else if (docType === "invoice") {
    const normalizedStatus = String(paymentStatus || "").trim().toLowerCase();
    if (normalizedStatus === "paid") {
      meta = {
        subject: refNo
          ? `Paid Invoice / Payment Receipt ${refNo} — SmartWebLens`
          : "Paid Invoice / Payment Receipt — SmartWebLens",
        badge: "PAYMENT RECEIVED · PAID",
        heading: "Thank You! Payment Received",
        intro:
          "We confirm receipt of your full payment for the invoice below. Please find attached your updated Paid Invoice / Payment Receipt PDF with complete payment and transaction reference details for your accounting records.",
        closing:
          "Thank you for your prompt payment and for choosing SmartWebLens. Please keep this receipt for your records and reach out if you need any further assistance.",
        rows: [
          { label: "Invoice No", value: refNo },
          { label: "Project", value: title },
          { label: "Invoice Total", value: amount },
          { label: "Amount Paid", value: amountPaid || amount, highlight: true },
          { label: "Payment Mode", value: paymentMode },
          { label: "Transaction / Ref ID", value: transactionRef },
          { label: "Payment Date", value: paymentDate },
          { label: "Balance Due", value: balanceDue || "₹0.00" },
        ],
      };
    } else if (normalizedStatus === "partial") {
      meta = {
        subject: refNo
          ? `Payment Receipt & Updated Invoice ${refNo} — SmartWebLens`
          : "Payment Receipt & Updated Invoice — SmartWebLens",
        badge: "PARTIAL PAYMENT RECEIVED",
        heading: "Payment Received — Balance Updated",
        intro:
          "Thank you for your payment! We have recorded your partial payment against the invoice below. Please find attached the updated invoice PDF reflecting the amount received and remaining balance due.",
        closing:
          "Please settle the remaining balance by the due date using the payment details inside the attached invoice. Reach out anytime for clarification.",
        rows: [
          { label: "Invoice No", value: refNo },
          { label: "Project", value: title },
          { label: "Invoice Total", value: amount },
          { label: "Amount Received", value: amountPaid },
          { label: "Payment Mode", value: paymentMode },
          { label: "Transaction / Ref ID", value: transactionRef },
          { label: "Payment Date", value: paymentDate },
          { label: "Remaining Balance Due", value: balanceDue, highlight: true },
          { label: "Due Date", value: dueDate },
        ],
      };
    } else {
      meta = {
        subject: refNo
          ? `Invoice ${refNo} — SmartWebLens`
          : "Invoice — SmartWebLens",
        badge: "TAX INVOICE",
        heading: "Invoice from SmartWebLens",
        intro:
          "Please find attached the official invoice PDF for your project with SmartWebLens. Bank transfer and UPI payment details are included inside the invoice document.",
        closing:
          "If payment has already been completed, please ignore this reminder or share the transaction reference for our records. Feel free to reach out for any clarification.",
        rows: [
          { label: "Invoice No", value: refNo },
          { label: "Project", value: title },
          { label: "Total Amount", value: amount, highlight: true },
          { label: "Balance Due", value: balanceDue },
          { label: "Due Date", value: dueDate },
        ],
      };
    }
  } else if (docType === "offer") {
    meta = {
      subject: designation
        ? `Offer Letter — ${designation} | SmartWebLens`
        : "Official Offer Letter — SmartWebLens",
      badge: "OFFICIAL OFFER LETTER",
      heading: "Congratulations & Welcome!",
      intro:
        "We are pleased to extend this official offer letter from SmartWebLens. Please find the signed Offer Letter PDF attached to this email with complete role details, expectations, and terms.",
      closing:
        "Please review the offer letter carefully and confirm your acceptance by replying to this email at your earliest convenience. We look forward to working with you!",
      rows: [
        { label: "Reference No", value: refNo },
        { label: "Position / Track", value: designation },
        { label: "Joining Date", value: joinDate },
        { label: "Duration", value: duration },
        { label: "Compensation", value: compensation, highlight: true },
      ],
    };
  } else {
    meta = {
      subject: refNo
        ? `Your ${title || "Certificate"} (${refNo}) — SmartWebLens`
        : `Your ${title || "Certificate"} — SmartWebLens`,
      badge: "CERTIFICATE ISSUED",
      heading: "Congratulations on Your Achievement!",
      intro:
        "Thank you for your dedication and contribution at SmartWebLens. We are delighted to share your official certificate as a printable PDF attached to this email.",
      closing:
        "We wish you the very best for your future endeavors. Feel free to share this achievement on LinkedIn and stay in touch with Team SmartWebLens!",
      rows: [
        { label: "Certificate Ref", value: refNo },
        { label: "Certificate", value: title || "Certificate of Completion" },
        { label: "Role / Track", value: designation },
        { label: "Issue Date", value: issueDate },
      ],
    };
  }

  const customNoteHtml = message
    ? `<div style="margin:0 0 18px; padding:12px 16px; border-left:3px solid #009f91; background:#f0fdfa; border-radius:0 8px 8px 0; font-size:13.5px; color:#1e293b; line-height:1.6;">
        ${escapeHtml(message).replace(/\n/g, "<br />")}
      </div>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 12px; font-size:14.5px; color:#334155; line-height:1.65;">
      ${safeGreeting}
    </p>
    <p style="margin:0 0 18px; font-size:14.5px; color:#334155; line-height:1.65;">
      ${escapeHtml(meta.intro)}
    </p>
    ${customNoteHtml}
    ${buildSummaryRowsHtml(meta.rows)}
    <div style="margin:0 0 18px; padding:11px 14px; border-radius:10px; background:#eff6ff; border:1px solid #bfdbfe; font-size:12.5px; color:#1e40af; line-height:1.5;">
      <strong>Attachment:</strong> ${escapeHtml(filename || "SmartWebLens-Document.pdf")} (PDF)
    </div>
    <p style="margin:0; font-size:13.5px; color:#475569; line-height:1.6;">
      ${escapeHtml(meta.closing)}
    </p>
  `;

  const html = wrapEmailLayout({
    subject: meta.subject,
    badge: meta.badge,
    heading: meta.heading,
    bodyHtml,
  });

  const summaryText = meta.rows
    .filter((r) => r && r.value)
    .map((r) => `${r.label}: ${r.value}`)
    .join("\n");

  const text = [
    plainGreeting,
    "",
    meta.intro,
    ...(message ? ["", message] : []),
    ...(summaryText ? ["", summaryText] : []),
    "",
    `Attached PDF: ${filename || "SmartWebLens-Document.pdf"}`,
    "",
    meta.closing,
    "",
    "Regards,",
    "Team SmartWebLens",
    "+91 70701 74487 | info@smartweblens.in | https://smartweblens.in",
  ].join("\n");

  return { subject: meta.subject, html, text };
}

export async function sendOnboardingEmail({
  to,
  recipientName = "",
  kind = "client",
  url,
  expiresAt,
}) {
  if (!isEmailConfigured()) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const fromEmail = cleanEnv(process.env.SMTP_USER);
  const from = resolveFromAddress(process.env.SMTP_FROM, fromEmail);
  const { subject, html, text } = buildOnboardingEmailContent({
    kind,
    recipientName,
    url,
    expiresAt,
  });

  const transporter = buildTransporter();
  const info = await transporter.sendMail({
    from,
    replyTo: fromEmail,
    to,
    subject,
    text,
    html,
  });

  return { ok: true, messageId: info?.messageId || "" };
}

export async function sendDocumentEmail({
  to,
  recipientName = "",
  docType,
  refNo = "",
  title = "",
  amount = "",
  amountPaid = "",
  balanceDue = "",
  dueDate = "",
  validUntil = "",
  designation = "",
  duration = "",
  joinDate = "",
  issueDate = "",
  compensation = "",
  paymentStatus = "",
  paymentMode = "",
  transactionRef = "",
  paymentDate = "",
  message = "",
  pdfBase64,
  filename = "SmartWebLens-Document.pdf",
}) {
  if (!isEmailConfigured()) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const fromEmail = cleanEnv(process.env.SMTP_USER);
  const from = resolveFromAddress(process.env.SMTP_FROM, fromEmail);
  const safeFilename = String(filename || "SmartWebLens-Document.pdf")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-");
  const finalFilename = safeFilename.toLowerCase().endsWith(".pdf")
    ? safeFilename
    : `${safeFilename}.pdf`;

  const { subject, html, text } = buildDocumentEmailContent({
    docType,
    recipientName,
    refNo,
    title,
    amount,
    amountPaid,
    balanceDue,
    dueDate,
    validUntil,
    designation,
    duration,
    joinDate,
    issueDate,
    compensation,
    paymentStatus,
    paymentMode,
    transactionRef,
    paymentDate,
    message,
    filename: finalFilename,
  });

  const pdfBuffer = Buffer.from(pdfBase64, "base64");
  const transporter = buildTransporter();
  const info = await transporter.sendMail({
    from,
    replyTo: fromEmail,
    to,
    subject,
    text,
    html,
    attachments: [
      {
        filename: finalFilename,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
  });

  return { ok: true, messageId: info?.messageId || "", filename: finalFilename };
}

export async function sendPayslipsEmail({
  to,
  recipientName = "Team Member",
  employeeCode = "",
  role = "",
  items = [],
  message = "",
}) {
  if (!isEmailConfigured()) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const fromEmail = cleanEnv(process.env.SMTP_USER);
  const from = resolveFromAddress(process.env.SMTP_FROM, fromEmail);
  const count = items.length;
  const isMulti = count > 1;
  const periodLabel = isMulti
    ? `${items[0]?.monthLabel || ""} – ${items[count - 1]?.monthLabel || ""} (${count} Months)`
    : items[0]?.monthLabel || "Monthly Payslip";

  const subject = isMulti
    ? `Salary Slips (${count} Months: ${periodLabel}) — SmartWebLens`
    : `Salary Slip — ${periodLabel} — SmartWebLens`;

  const formatAmt = (n) =>
    `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

  const totalNet = items.reduce((s, it) => s + (Number(it.netPay) || 0), 0);

  const tableRowsHtml = items
    .map((it) => {
      const statusBg = it.status === "Paid" ? "#ecfdf5" : "#fffbeb";
      const statusColor = it.status === "Paid" ? "#047857" : "#b45309";
      return `<tr>
        <td style="padding:9px 10px; border-bottom:1px solid #e2e8f0; font-size:12.5px; color:#0f172a; font-weight:700;">${escapeHtml(it.monthLabel || it.month)}</td>
        <td style="padding:9px 10px; border-bottom:1px solid #e2e8f0; font-size:11.5px; color:#475569; font-family:monospace;">${escapeHtml(it.refNo || "")}</td>
        <td style="padding:9px 10px; border-bottom:1px solid #e2e8f0; font-size:12.5px; color:#0f172a; text-align:right; font-family:monospace;">${formatAmt(it.grossEarnings)}</td>
        <td style="padding:9px 10px; border-bottom:1px solid #e2e8f0; font-size:12.5px; color:#b91c1c; text-align:right; font-family:monospace;">-${formatAmt(it.totalDeductions)}</td>
        <td style="padding:9px 10px; border-bottom:1px solid #e2e8f0; font-size:12.5px; color:#075b62; text-align:right; font-weight:800; font-family:monospace;">${formatAmt(it.netPay)}</td>
        <td style="padding:9px 10px; border-bottom:1px solid #e2e8f0; text-align:center;">
          <span style="display:inline-block; padding:2px 8px; border-radius:9999px; background:${statusBg}; color:${statusColor}; font-size:10.5px; font-weight:700;">${escapeHtml(it.status || "Pending")}</span>
        </td>
      </tr>`;
    })
    .join("");

  const customNoteHtml = message
    ? `<div style="margin:0 0 18px; padding:12px 15px; border-left:3px solid #075b62; background:#f8fafc; font-size:13.5px; color:#334155; line-height:1.55;">${escapeHtml(message).replace(/\n/g, "<br />")}</div>`
    : "";

  const bodyHtml = `
    <p style="margin:0 0 12px; font-size:14.5px; color:#334155; line-height:1.65;">
      Hello <strong>${escapeHtml(recipientName || "Team Member")}</strong>,
    </p>
    <p style="margin:0 0 16px; font-size:14px; color:#334155; line-height:1.65;">
      Please find attached your official ${isMulti ? `<strong>${count} payslip PDF documents</strong>` : "<strong>payslip PDF document</strong>"} from SmartWebLens for <strong>${escapeHtml(periodLabel)}</strong>.
    </p>
    ${(employeeCode || role) ? `
    <div style="margin:0 0 16px; font-size:12.5px; color:#475569; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 14px;">
      ${employeeCode ? `<strong>ID:</strong> <span style="font-family:monospace;">${escapeHtml(employeeCode)}</span>` : ""}
      ${employeeCode && role ? " &nbsp;&middot;&nbsp; " : ""}
      ${role ? `<strong>Role:</strong> ${escapeHtml(role)}` : ""}
    </div>` : ""}
    ${customNoteHtml}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #cbd5e1; border-radius:10px; overflow:hidden; margin:0 0 18px; border-collapse:collapse;">
      <thead>
        <tr style="background:#075b62; color:#ffffff;">
          <th style="padding:9px 10px; text-align:left; font-size:11px; letter-spacing:0.05em; text-transform:uppercase;">Period</th>
          <th style="padding:9px 10px; text-align:left; font-size:11px; letter-spacing:0.05em; text-transform:uppercase;">Ref No.</th>
          <th style="padding:9px 10px; text-align:right; font-size:11px; letter-spacing:0.05em; text-transform:uppercase;">Gross</th>
          <th style="padding:9px 10px; text-align:right; font-size:11px; letter-spacing:0.05em; text-transform:uppercase;">Ded.</th>
          <th style="padding:9px 10px; text-align:right; font-size:11px; letter-spacing:0.05em; text-transform:uppercase;">Net Pay</th>
          <th style="padding:9px 10px; text-align:center; font-size:11px; letter-spacing:0.05em; text-transform:uppercase;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${tableRowsHtml}
        ${isMulti ? `
        <tr style="background:#f1f5f9;">
          <td colspan="4" style="padding:10px; font-size:12.5px; font-weight:800; color:#0f172a; text-align:right;">Total Net Pay (${count} Months)</td>
          <td style="padding:10px; font-size:13.5px; font-weight:900; color:#075b62; text-align:right; font-family:monospace;">${formatAmt(totalNet)}</td>
          <td style="padding:10px;"></td>
        </tr>` : ""}
      </tbody>
    </table>
    <div style="padding:10px 14px; border-radius:8px; background:#f8fafc; border:1px solid #e2e8f0; font-size:12px; color:#64748b; line-height:1.55;">
      <strong>Confidential:</strong> These payslips are strictly confidential and intended only for the named recipient. Please reply to HR (<strong>info@smartweblens.in</strong>) within 5 working days if you notice any discrepancy.
    </div>
  `;

  const html = wrapEmailLayout({
    subject,
    badge: isMulti ? `PAYSLIPS (${count} MONTHS)` : "OFFICIAL PAYSLIP",
    heading: isMulti ? "Your Monthly Salary Slips" : `Your Salary Slip — ${periodLabel}`,
    bodyHtml,
  });

  const text = [
    `Hello ${recipientName || "Team Member"},`,
    "",
    `Please find attached your official SmartWebLens payslip PDF(s) for ${periodLabel}.`,
    "",
    ...items.map(
      (it) =>
        `- ${it.monthLabel || it.month} (${it.refNo || ""}): Gross ${formatAmt(it.grossEarnings)}, Deductions ${formatAmt(it.totalDeductions)}, Net Pay ${formatAmt(it.netPay)} [${it.status || "Pending"}]`
    ),
    ...(isMulti ? ["", `Total Net Pay (${count} Months): ${formatAmt(totalNet)}`] : []),
    ...(message ? ["", `Note: ${message}`] : []),
    "",
    "This email and attachments are strictly confidential.",
    "Regards,",
    "Team SmartWebLens",
    "+91 70701 74487 | info@smartweblens.in | https://smartweblens.in",
  ].join("\n");

  const attachments = items.map((it) => {
    const safeFn = String(it.filename || `SmartWebLens-Payslip-${it.month}.pdf`)
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/-+/g, "-");
    return {
      filename: safeFn.toLowerCase().endsWith(".pdf") ? safeFn : `${safeFn}.pdf`,
      content: Buffer.from(it.pdfBase64, "base64"),
      contentType: "application/pdf",
    };
  });

  const transporter = buildTransporter();
  const info = await transporter.sendMail({
    from,
    replyTo: fromEmail,
    to,
    subject,
    text,
    html,
    attachments,
  });

  return {
    ok: true,
    messageId: info?.messageId || "",
    filenames: attachments.map((a) => a.filename),
  };
}

export async function sendAdminOtpEmail({
  to,
  recipientName = "Super Admin",
  otp,
  expiresMinutes = 10,
  action = "Super Admin Password Change",
}) {
  if (!isEmailConfigured()) {
    throw new Error("SMTP_NOT_CONFIGURED");
  }

  const fromEmail = cleanEnv(process.env.SMTP_USER);
  const from = resolveFromAddress(process.env.SMTP_FROM, fromEmail);
  const subject = `${otp} is your SmartWebLens verification code`;
  const spacedOtp = String(otp || "").split("").join(" ");

  const bodyHtml = `
    <p style="margin:0 0 12px; font-size:14.5px; color:#334155; line-height:1.65;">
      Hello ${escapeHtml(recipientName || "Super Admin")},
    </p>
    <p style="margin:0 0 18px; font-size:14.5px; color:#334155; line-height:1.65;">
      We received a request for <strong>${escapeHtml(action)}</strong> on your SmartWebLens Admin Console. Use the one-time verification code below to confirm this change:
    </p>
    <div style="margin:0 0 20px; padding:20px 18px; border-radius:12px; background:#f8fafc; border:1px solid #cbd5e1; text-align:center;">
      <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.12em; color:#64748b; margin-bottom:8px;">
        One-Time Verification Code (OTP)
      </div>
      <div style="font-family: 'Courier New', Courier, monospace; font-size:32px; font-weight:800; letter-spacing:0.18em; color:#0f172a;">
        ${escapeHtml(spacedOtp)}
      </div>
      <div style="font-size:12px; color:#64748b; margin-top:8px;">
        Expires in <strong>${escapeHtml(String(expiresMinutes))} minutes</strong> &middot; Single use only
      </div>
    </div>
    <div style="padding:11px 14px; border-radius:9px; background:#fffbeb; border:1px solid #fde68a; font-size:12.5px; color:#92400e; line-height:1.55;">
      <strong>Security Warning:</strong> Never share this code with anyone. If you did not request this change, ignore this email and keep your account secure.
    </div>
  `;

  const html = wrapEmailLayout({
    subject,
    badge: "SECURITY VERIFICATION",
    heading: "Verify Your Admin Request",
    bodyHtml,
  });

  const text = [
    `Hello ${recipientName || "Super Admin"},`,
    "",
    `Your one-time verification code (OTP) for ${action} is: ${otp}`,
    "",
    `This code expires in ${expiresMinutes} minutes and can only be used once.`,
    "If you did not request this change, please ignore this email.",
    "",
    "Regards,",
    "Team SmartWebLens",
  ].join("\n");

  const transporter = buildTransporter();
  const info = await transporter.sendMail({
    from,
    replyTo: fromEmail,
    to,
    subject,
    text,
    html,
  });

  return { ok: true, messageId: info?.messageId || "" };
}
