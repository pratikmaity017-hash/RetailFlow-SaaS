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

export function createOrganizationInvitationTemplate({
  name,
  organizationName,
  role,
  invitationUrl,
}) {
  if (!invitationUrl) {
    throw new Error("Invitation URL is required.");
  }

  const parsedUrl = new URL(invitationUrl);

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid invitation URL.");
  }

  const safeName = escapeHtml(name || "there");
  const safeOrganizationName = escapeHtml(organizationName);
  const safeRole = escapeHtml(role === "manager" ? "Manager" : "Sales Staff");
  const safeUrl = escapeHtml(parsedUrl.toString());

  const subject = `You're invited to join ${organizationName} on RetailFlow`;

  const text = `
Hello ${name || "there"},

You have been invited to join ${organizationName} on RetailFlow as a ${role}.

Accept your invitation using this link:

${parsedUrl.toString()}

This invitation will expire after 7 days.

If you were not expecting this invitation, you can ignore this email.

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
  <title>Organization Invitation - RetailFlow</title>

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

      .invitation-info {
        background-color: #1e3a5f !important;
      }
    }
  </style>
</head>

<body style="margin:0;padding:0;background-color:#f3f6fc;font-family:Arial,Helvetica,sans-serif;">

  <div style="display:none;font-size:1px;color:#f3f6fc;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    You've been invited to join ${safeOrganizationName} on RetailFlow.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
    style="background-color:#f3f6fc;width:100%;">
    <tr>
      <td align="center" style="padding:40px 16px;">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
          style="max-width:560px;width:100%;">

        <!-- Compact Brand Header -->
<tr>
  <td align="center" style="padding:0 0 18px;">

    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td align="center" valign="middle"
          style="width:76px;height:76px;background-color:#ffffff;border:1px solid #e5eaf2;border-radius:18px;">

          <img
            src="https://retail-flow-saas.vercel.app/images/retailflow-logo.png"
            alt="RetailFlow"
            width="62"
            height="62"
            style="display:block;width:62px;height:62px;margin:0 auto;border:0;outline:none;text-decoration:none;"
          />

        </td>
      </tr>
    </table>

    <p style="margin:10px 0 0;font-size:20px;font-weight:bold;letter-spacing:-0.4px;color:#172554;">
      RetailFlow
    </p>

    <p style="margin:4px 0 0;font-size:10px;font-weight:bold;letter-spacing:1.8px;color:#64748b;">
      SMARTER RETAIL MANAGEMENT
    </p>

  </td>
</tr>

          <tr>
            <td class="email-card"
              style="background-color:#ffffff;border-radius:18px;padding:40px 36px;">

              <p style="margin:0 0 12px;font-size:11px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;color:#2563eb;">
                TEAM INVITATION
              </p>

              <h1 class="email-heading"
                style="margin:0 0 18px;font-size:26px;line-height:1.3;font-weight:700;color:#101828;">
                You're invited!
              </h1>

              <p class="email-text"
                style="margin:0 0 16px;font-size:15px;line-height:1.8;color:#475569;">
                Hello ${safeName},
              </p>

              <p class="email-text"
                style="margin:0 0 24px;font-size:15px;line-height:1.8;color:#475569;">
                You've been invited to join a team on RetailFlow.
                We're excited to have you on board.
              </p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                class="invitation-info"
                style="background-color:#eff6ff;border-radius:12px;margin-bottom:26px;">
                <tr>
                  <td style="padding:20px;">
                    <p style="margin:0 0 7px;font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#64748b;">
                      ORGANIZATION
                    </p>

                    <p style="margin:0 0 18px;font-size:17px;font-weight:bold;line-height:1.5;color:#2563eb;">
                      ${safeOrganizationName}
                    </p>

                    <p style="margin:0 0 7px;font-size:11px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;color:#64748b;">
                      YOUR ASSIGNED ROLE
                    </p>

                    <p style="margin:0;font-size:15px;font-weight:bold;color:#1e40af;">
                      ${safeRole}
                    </p>
                  </td>
                </tr>
              </table>

              <table role="presentation" cellpadding="0" cellspacing="0" border="0"
                align="center" style="margin:0 auto 28px;">
                <tr>
                  <td align="center" bgcolor="#2563eb"
                    style="background-color:#2563eb;border-radius:9px;">
                    <a
                      href="${safeUrl}"
                      target="_blank"
                      style="display:inline-block;padding:16px 32px;font-size:15px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:9px;"
                    >
                      Accept Invitation
                    </a>
                  </td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                style="background-color:#eff6ff;border-radius:10px;">
                <tr>
                  <td style="padding:16px 18px;">
                    <p style="margin:0;font-size:13px;line-height:1.7;color:#1e40af;">
                      <strong>Invitation validity:</strong>
                      This invitation expires after 7 days.
                    </p>
                  </td>
                </tr>
              </table>

              <p class="email-text"
                style="margin:22px 0 10px;font-size:13px;line-height:1.7;color:#475569;">
                You must sign in to your verified RetailFlow account using the
                invited email address to accept this invitation.
              </p>

              <p class="email-text"
                style="margin:0 0 10px;font-size:13px;line-height:1.7;color:#475569;">
                If the button doesn't work, copy and paste this link into your browser:
              </p>

              <p style="margin:0;font-size:12px;line-height:1.7;word-break:break-all;">
                <a href="${safeUrl}" target="_blank"
                  style="color:#2563eb;text-decoration:underline;">
                  ${safeUrl}
                </a>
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

              <p class="email-footer"
                style="margin:22px 0 14px;font-size:12px;line-height:1.7;color:#64748b;">
                If you were not expecting this invitation, you can safely ignore this email.
              </p>

              <p class="email-text"
                style="margin:0;font-size:13px;line-height:1.7;color:#475569;">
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

  return {
    subject,
    text,
    html,
  };
}
