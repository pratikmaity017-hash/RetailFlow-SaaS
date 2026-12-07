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

export function createLifecycleRecoveryTemplate({
  name,
  resourceName,
  actionLabel,
  recoveryUrl,
  expiresAt,
}) {
  if (!resourceName || !actionLabel || !recoveryUrl || !expiresAt) {
    throw new Error("Lifecycle recovery email data is incomplete.");
  }

  const parsedUrl = new URL(recoveryUrl);

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid lifecycle recovery URL.");
  }

  const safeName = escapeHtml(name || "there");
  const safeResource = escapeHtml(resourceName);
  const safeAction = escapeHtml(actionLabel);
  const safeUrl = escapeHtml(parsedUrl.toString());
  const expiryText = new Date(expiresAt).toUTCString();

  const subject = `${actionLabel} - RetailFlow`;

  const text = `
Hello ${name || "there"},

A recovery request was made for your RetailFlow ${resourceName.toLowerCase()}.

If you want to cancel this request and restore access, open the link below:

${parsedUrl.toString()}

This recovery link expires on ${expiryText}.

If you did not make this request, you can ignore this email. Your ${resourceName.toLowerCase()} will remain subject to the scheduled lifecycle action.

Regards,
RetailFlow Team
  `.trim();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeAction} - RetailFlow</title>
</head>
<body style="margin:0;padding:32px 12px;background:#f3f6fc;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
          style="max-width:560px;background:#ffffff;border-radius:16px;">
          <tr>
            <td align="center" style="padding:28px 24px 12px;">
              <img
                src="https://retail-flow-saas.vercel.app/images/retailflow-logo.png"
                alt="RetailFlow"
                width="58"
                height="58"
                style="display:block;border:0;"
              />
              <h2 style="margin:12px 0 0;color:#172554;">RetailFlow</h2>
              <p style="margin:5px 0 0;color:#64748b;font-size:10px;letter-spacing:1.5px;">
                SMARTER RETAIL MANAGEMENT
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 36px;">
              <p style="margin:0 0 12px;color:#2563eb;font-size:11px;font-weight:bold;letter-spacing:1.4px;">
                ACCOUNT SECURITY
              </p>
              <h1 style="margin:0 0 18px;color:#101828;font-size:25px;line-height:1.3;">
                ${safeAction}
              </h1>
              <p style="color:#475569;font-size:15px;line-height:1.8;">
                Hello ${safeName},
              </p>
              <p style="color:#475569;font-size:15px;line-height:1.8;">
                A recovery request was made for your RetailFlow
                <strong>${safeResource.toLowerCase()}</strong>.
                You can cancel the request and restore access using the button below.
              </p>

              <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0"
                style="margin:26px auto;">
                <tr>
                  <td bgcolor="#2563eb" style="border-radius:9px;">
                    <a href="${safeUrl}" target="_blank"
                      style="display:inline-block;padding:15px 28px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;">
                      Restore ${safeResource}
                    </a>
                  </td>
                </tr>
              </table>

              <p style="color:#64748b;font-size:13px;line-height:1.7;">
                This one-time recovery link expires on:
                <strong>${escapeHtml(expiryText)}</strong>.
              </p>
              <p style="color:#64748b;font-size:13px;line-height:1.7;">
                If you did not make this request, ignore this email.
                Never share this recovery link with anyone.
              </p>
              <p style="margin-top:28px;color:#475569;font-size:13px;line-height:1.7;">
                Regards,<br /><strong>RetailFlow Team</strong>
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
