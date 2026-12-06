import User from "../models/user.model.js";
import { sendEmail } from "./email.service.js";
import { createWelcomeEmailTemplate } from "../templates/welcome-email.template.js";

const SENDING_LOCK_TIMEOUT_MS = 10 * 60 * 1000;
const RETRY_COOLDOWN_MS = 5 * 60 * 1000;

export async function sendWelcomeEmailIfEligible(userId) {
  let claimedUser;

  try {
    const now = new Date();
    const staleSendingTime = new Date(now.getTime() - SENDING_LOCK_TIMEOUT_MS);

    // Atomically claim the welcome email delivery.
    claimedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        status: "active",
        welcomeEmailEligible: true,
        emailVerifiedAt: { $ne: null },
        $or: [
          { welcomeEmailStatus: "pending" },
          {
            welcomeEmailStatus: "sending",
            welcomeEmailAttemptedAt: { $lte: staleSendingTime },
          },
          {
            welcomeEmailStatus: "failed",
            welcomeEmailAttemptedAt: {
              $lte: new Date(now.getTime() - RETRY_COOLDOWN_MS),
            },
          },
        ],
      },
      {
        $set: {
          welcomeEmailStatus: "sending",
          welcomeEmailAttemptedAt: now,
        },
      },
      {
        returnDocument: "after",
      },
    );

    if (!claimedUser) {
      return { sent: false, reason: "not_eligible_or_already_processed" };
    }

    const emailContent = createWelcomeEmailTemplate({
      name: claimedUser.name,
    });

    await sendEmail({
      to: claimedUser.email,
      ...emailContent,
    });

    await User.updateOne(
      {
        _id: claimedUser._id,
        welcomeEmailStatus: "sending",
      },
      {
        $set: {
          welcomeEmailStatus: "sent",
          welcomeEmailSentAt: new Date(),
        },
      },
    );

    return { sent: true };
  } catch (error) {
    if (claimedUser?._id) {
      try {
        await User.updateOne(
          {
            _id: claimedUser._id,
            welcomeEmailStatus: "sending",
          },
          {
            $set: {
              welcomeEmailStatus: "failed",
            },
          },
        );
      } catch (updateError) {
        console.error(
          "Could not update Welcome Email status:",
          updateError.message,
        );
      }
    }

    console.error("Welcome Email delivery failed:", {
      userId: userId?.toString(),
      code: error.code || "WELCOME_EMAIL_ERROR",
      message: error.message,
    });

    return { sent: false, reason: "delivery_failed" };
  }
}
