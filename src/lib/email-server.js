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

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(copy.subject)}</title>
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
            <td style="padding:28px 34px 16px; text-align:left; border-bottom:1px solid #e2e8f0;">
              <img src="https://smartweblens.in/swl2.PNG?v=3" alt="SmartWebLens" height="44" style="display:block; height:44px; width:auto; border:0;" />
              <div style="display:inline-block; margin-top:14px; padding:4px 11px; border-radius:9999px; background:#e6f7f5; color:#075b62; font-size:11px; font-weight:700; letter-spacing:0.08em;">
                ${copy.badge}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 34px 28px;">
              <h1 style="margin:0 0 12px; font-size:22px; font-weight:800; color:#0b3d5c; line-height:1.25;">
                ${copy.heading}
              </h1>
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
              <p style="margin:20px 0 0; font-size:13.5px; color:#334155; line-height:1.6;">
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

  const host = cleanEnv(process.env.SMTP_HOST, "smtp.hostinger.com");
  const port = Number(cleanEnv(process.env.SMTP_PORT, "465")) || 465;
  const fromEmail = cleanEnv(process.env.SMTP_USER);
  const rawPass = String(process.env.SMTP_PASS || "");
  const cleanPass = cleanEnv(rawPass);
  const from = resolveFromAddress(process.env.SMTP_FROM, fromEmail);
  const { subject, html, text } = buildOnboardingEmailContent({
    kind,
    recipientName,
    url,
    expiresAt,
  });

  const transporter = buildTransporter();
  try {
    const info = await transporter.sendMail({
      from,
      replyTo: fromEmail,
      to,
      subject,
      text,
      html,
    });
    return { ok: true, messageId: info?.messageId || "" };
  } catch (err) {
    if (err?.code === "EAUTH" || /535/.test(String(err?.message || ""))) {
      const hadQuotes = rawPass.trim() !== cleanPass;
      const hasWhitespace = /\s/.test(rawPass);
      const hasDollar = rawPass.includes("$");
      const meta = `[host=${host} port=${port} user=${fromEmail} len=${cleanPass.length} quotes=${hadQuotes} ws=${hasWhitespace} dollar=${hasDollar}]`;
      throw new Error(`${err.message} ${meta}`);
    }
    throw err;
  }
}
