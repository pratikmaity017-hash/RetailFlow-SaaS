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
  <title>Welcome to RetailFlow</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f8;font-family:Arial,sans-serif;color:#202124;">
  <div style="max-width:560px;margin:40px auto;padding:32px 24px;background-color:#ffffff;border-radius:12px;">
    <div style="text-align:center;margin:0 0 24px;">
      <img
        src="https://retail-flow-saas.vercel.app/images/retailflow-logo.png"
        alt="RetailFlow"
        width="180"
        style="display:block;width:180px;max-width:100%;height:auto;margin:0 auto;border:0;outline:none;text-decoration:none;"
      />
    </div>

    <h2 style="font-size:22px;margin-bottom:18px;">
      Welcome aboard!
    </h2>

    <p style="font-size:15px;line-height:1.7;">
      Hello ${safeName},
    </p>

    <p style="font-size:15px;line-height:1.7;">
      Welcome to RetailFlow! Your account is ready, and we're excited
      to have you with us.
    </p>

    <p style="font-size:15px;line-height:1.7;">
      RetailFlow helps you manage and grow your retail business with confidence.
    </p>

    <hr style="border:none;border-top:1px solid #eeeeee;margin:28px 0;" />

    <p style="font-size:13px;color:#555555;line-height:1.6;">
      Thank you for choosing RetailFlow.
    </p>

    <p style="font-size:13px;color:#555555;">
      Regards,<br />
      RetailFlow Team
    </p>
  </div>
</body>
</html>
  `.trim();

  return { subject, text, html };
}
