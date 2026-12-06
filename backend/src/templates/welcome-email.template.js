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

export function createWelcomeEmailTemplate({ name }) {
  const safeName = escapeHtml(name || "there");

  const subject = "Welcome to RetailFlow!";

  const text = `
Hello ${name || "there"},

Welcome to RetailFlow!

Your account is ready. We're excited to have you with us.

RetailFlow helps you manage and grow your retail business with confidence.

Thank you for choosing RetailFlow.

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
  <title>Welcome to RetailFlow</title>

  <style>
    body {
      margin: 0 !important;
      padding: 0 !important;
      background-color: #f3f6fc;
      font-family: Arial, Helvetica, sans-serif;
    }

    .email-card {
      background-color: #ffffff;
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
      body {
        background-color: #111827 !important;
      }

      .email-card {
        background-color: #1f2937 !important;
      }

      .email-heading {
        color: #f9fafb !important;
      }

      .email-text {
        color: #d1d5db !important;
      }

      .email-footer {
        color: #9ca3af !important;
      }

      .email-divider {
        border-color: #374151 !important;
      }

      .welcome-panel {
        background-color: #1e3a5f !important;
      }
    }
  </style>
</head>

<body style="margin:0;padding:0;background-color:#f3f6fc;font-family:Arial,Helvetica,sans-serif;">

  <div style="display:none;font-size:1px;color:#f3f6fc;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    Welcome to RetailFlow. Your account is ready!
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
    style="background-color:#f3f6fc;width:100%;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
          style="max-width:560px;width:100%;">

          <tr>
            <td align="center" style="padding:0 0 22px;">
              <img
                src="https://retail-flow-saas.vercel.app/images/retailflow-logo.png"
                alt="RetailFlow"
                width="180"
                style="display:block;width:180px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;"
              />
            </td>
          </tr>

          <tr>
            <td class="email-card"
              style="background-color:#ffffff;border-radius:18px;padding:40px 36px;">

              <p style="margin:0 0 12px;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:#2563eb;">
                WELCOME TO RETAILFLOW
              </p>

              <h1 class="email-heading"
                style="margin:0 0 18px;font-size:28px;line-height:1.3;font-weight:700;color:#101828;">
                Welcome aboard!
              </h1>

              <p class="email-text"
                style="margin:0 0 16px;font-size:15px;line-height:1.8;color:#475569;">
                Hello ${safeName},
              </p>

              <p class="email-text"
                style="margin:0 0 22px;font-size:15px;line-height:1.8;color:#475569;">
                Your RetailFlow account is ready.
                We're excited to have you with us and look forward to supporting
                your retail business journey.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                class="welcome-panel"
                style="background-color:#eff6ff;border-radius:12px;">
                <tr>
                  <td style="padding:22px;">
                    <p style="margin:0 0 10px;font-size:16px;font-weight:bold;color:#2563eb;">
                      Your business, better managed.
                    </p>

                    <p style="margin:0;font-size:14px;line-height:1.8;color:#475569;">
                      RetailFlow helps you manage your retail operations,
                      organize your business and make informed decisions
                      with confidence.
                    </p>
                  </td>
                </tr>
              </table>

              <p class="email-text"
                style="margin:26px 0 0;font-size:15px;line-height:1.8;color:#475569;">
                Thank you for choosing RetailFlow.
                We're glad you're here!
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                style="margin-top:30px;">
                <tr>
                  <td class="email-divider"
                    style="border-top:1px solid #e5e7eb;font-size:0;line-height:0;">
                    &nbsp;
                  </td>
                </tr>
              </table>

              <p class="email-text"
                style="margin:22px 0 0;font-size:13px;line-height:1.7;color:#475569;">
                Regards,<br />
                <strong>RetailFlow Team</strong>
              </p>

            </td>
          </tr>

          <tr>
            <td align="center" style="padding:24px 12px 0;">
              <p class="email-footer"
                style="margin:0;font-size:11px;line-height:1.7;color:#94a3b8;">
                © RetailFlow. All rights reserved.
              </p>
              <p class="email-footer"
                style="margin:5px 0 0;font-size:11px;color:#94a3b8;">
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
