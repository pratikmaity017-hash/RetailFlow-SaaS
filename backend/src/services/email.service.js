import nodemailer from "nodemailer";

import { env } from "../config/env.js";

let transporter;

function getTransporter() {
  if (
    !env.EMAIL_HOST ||
    !env.EMAIL_USER ||
    !env.EMAIL_APP_PASSWORD ||
    !env.EMAIL_FROM
  ) {
    throw new Error("SMTP email service is not configured.");
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT,
      secure: env.EMAIL_SECURE,
      auth: {
        user: env.EMAIL_USER,
        pass: env.EMAIL_APP_PASSWORD,
      },
    });
  }

  return transporter;
}

async function sendWithBrevo({ to, subject, text, html }) {
  let response;

  try {
    response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: {
          name: env.BREVO_SENDER_NAME,
          email: env.BREVO_SENDER_EMAIL,
        },
        to: [{ email: to }],
        subject,
        ...(text ? { textContent: text } : {}),
        ...(html ? { htmlContent: html } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (cause) {
    const error = new Error(
      cause.name === "TimeoutError" || cause.name === "AbortError"
        ? "Brevo email request timed out."
        : "Unable to connect to Brevo email service.",
    );

    error.code =
      cause.name === "TimeoutError" || cause.name === "AbortError"
        ? "BREVO_EMAIL_TIMEOUT"
        : "BREVO_CONNECTION_FAILED";

    throw error;
  }

  const responseText = await response.text();

  let result = {};

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    if (response.ok) {
      const error = new Error("Brevo returned an invalid response.");
      error.code = "BREVO_INVALID_RESPONSE";
      throw error;
    }
  }

  if (!response.ok) {
    const error = new Error(
      result.message || `Brevo email request failed (${response.status}).`,
    );

    error.code = "BREVO_EMAIL_DELIVERY_FAILED";
    error.status = response.status;

    throw error;
  }

  if (!result.messageId) {
    const error = new Error(
      "Brevo accepted no identifiable email message response.",
    );

    error.code = "BREVO_INVALID_RESPONSE";

    throw error;
  }

  return {
    messageId: result.messageId,
    accepted: [to],
    rejected: [],
  };
}

export async function sendEmail({ to, subject, text, html }) {
  if (!to || !subject || (!text && !html)) {
    throw new Error("Recipient, subject, and email content are required.");
  }

  if (env.BREVO_CONFIGURED) {
    return sendWithBrevo({ to, subject, text, html });
  }

  const mailer = getTransporter();

  const result = await mailer.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  return {
    messageId: result.messageId,
    accepted: result.accepted,
    rejected: result.rejected,
  };
}

export async function verifyEmailConnection() {
  if (env.BREVO_CONFIGURED) {
    // This checks configuration only, not Brevo API credentials.
    return true;
  }

  const mailer = getTransporter();

  await mailer.verify();

  return true;
}
