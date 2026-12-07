function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export function createPasswordResetTemplate({ name, code }) {
  if (!/^\d{6}$/.test(String(code))) {
    throw new Error("A valid six-digit reset code is required.");
  }

  const safeName = escapeHtml(name || "there");
  const safeCode = escapeHtml(code);

  const subject = "Your RetailFlow password reset code";

  const text = `
Hello ${name || "there"},

We received a request to reset your RetailFlow account password.

Your verification code is:

${code}

This code expires in 10 minutes and can only be used once.

If you did not request a password reset, you can ignore this email.
Your current password will remain unchanged.

Regards,
RetailFlow Team
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>Reset your RetailFlow password</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background: #f3f6fc;
      font-family: Arial, Helvetica, sans-serif;
    }
    .email-card {
      background: #ffffff;
      border-radius: 18px;
    }
    .email-heading {
      color: #101828;
    }
    .email-text {
      color: #475569;
    }
    .email-footer {
      color: #64748b;
    }
    @media (prefers-color-scheme: dark) {
      body { background: #111827 !important; }
      .email-card { background: #1f2937 !important; }
      .email-heading { color: #f9fafb !important; }
      .email-text { color: #d1d5db !important; }
      .email-footer { color: #9ca3af !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#f3f6fc;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
    style="background:#f3f6fc;width:100%;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
          style="max-width:560px;width:100%;">

          <tr>
            <td align="center" style="padding:0 0 18px;">
              <img
                src="https://retail-flow-saas.vercel.app/images/retailflow-logo.png"
                alt="RetailFlow"
                width="62"
                height="62"
                style="display:block;border:0;"
              />
              <p style="margin:10px 0 0;font-size:20px;font-weight:bold;color:#172554;">
                RetailFlow
              </p>
              <p style="margin:4px 0 0;font-size:10px;font-weight:bold;letter-spacing:1.8px;color:#64748b;">
                SMARTER RETAIL MANAGEMENT
              </p>
            </td>
          </tr>

          <tr>
            <td class="email-card"
              style="background:#ffffff;border-radius:18px;padding:40px 36px;">

              <p style="margin:0 0 12px;font-size:11px;font-weight:bold;letter-spacing:1.5px;color:#2563eb;">
                ACCOUNT SECURITY
              </p>

              <h1 class="email-heading"
                style="margin:0 0 18px;font-size:26px;color:#101828;">
                Reset your password
              </h1>

              <p class="email-text"
                style="font-size:15px;line-height:1.8;color:#475569;">
                Hello ${safeName},
              </p>

              <p class="email-text"
                style="font-size:15px;line-height:1.8;color:#475569;">
                Use the verification code below to verify your password reset request.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                style="margin:24px 0;background:#eff6ff;border-radius:12px;">
                <tr>
                  <td align="center" style="padding:24px 12px;">
                    <p style="margin:0 0 10px;font-size:11px;font-weight:bold;letter-spacing:1.5px;color:#1e40af;">
                      YOUR VERIFICATION CODE
                    </p>
                    <p style="margin:0;font-size:34px;font-weight:bold;letter-spacing:9px;color:#1d4ed8;">
                      ${safeCode}
                    </p>
                  </td>
                </tr>
              </table>

              <p class="email-text"
                style="font-size:13px;line-height:1.8;color:#475569;">
                <strong>Important:</strong> This code expires in 10 minutes.
                It can only be used once.
              </p>

              <hr style="margin:28px 0;border:0;border-top:1px solid #e5e7eb;" />

              <p class="email-footer"
                style="font-size:12px;line-height:1.8;color:#64748b;">
                If you did not request this password reset, ignore this email.
                Your existing password will remain unchanged.
              </p>

              <p class="email-text"
                style="font-size:13px;line-height:1.7;color:#475569;">
                Regards,<br />
                <strong>RetailFlow Team</strong>
              </p>
            </td>
          </tr>

          <tr>
            <td align="center" style="padding:24px 12px 0;">
              <p class="email-footer"
                style="font-size:11px;color:#94a3b8;">
                &copy; RetailFlow. All rights reserved.
              </p>
              <p class="email-footer"
                style="font-size:11px;color:#94a3b8;">
                Smarter retail management.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  return { subject, text, html };
}
