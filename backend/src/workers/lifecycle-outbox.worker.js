import LifecycleOutbox from "../models/lifecycle-outbox.model.js";
import { decryptLifecyclePayload } from "../utils/lifecycle-encryption.util.js";
import { sendEmail } from "../services/email.service.js";
import LifecycleToken from "../models/lifecycle-token.model.js";

const WORKER_INTERVAL_MS = 60 * 1000;
const BATCH_SIZE = 10;
const MAX_ATTEMPTS = 8;
const LOCK_TIMEOUT_MS = 5 * 60 * 1000;

let workerInterval = null;
let activeRun = null;

async function claimNextEmail() {
  const now = new Date();
  const staleLockTime = new Date(now.getTime() - LOCK_TIMEOUT_MS);

  return LifecycleOutbox.findOneAndUpdate(
    {
      $or: [
        {
          status: "pending",
          nextAttemptAt: { $lte: now },
        },
        {
          status: "processing",
          lockedAt: { $lte: staleLockTime },
        },
      ],
    },
    {
      $set: {
        status: "processing",
        lockedAt: now,
      },
      $inc: {
        attempts: 1,
      },
    },
    {
      returnDocument: "after",
      sort: { nextAttemptAt: 1, createdAt: 1 },
    },
  );
}

async function processEmail(outbox) {
  try {
    const validToken = await LifecycleToken.exists({
      _id: outbox.lifecycleToken,
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!validToken) {
      await LifecycleOutbox.updateOne(
        {
          _id: outbox._id,
          status: "processing",
          lockedAt: outbox.lockedAt,
        },
        {
          $set: {
            status: "failed",
            lockedAt: null,
            lastError: "Recovery token is expired, consumed, or unavailable.",
          },
        },
      );

      return;
    }
    const payload = decryptLifecyclePayload(outbox.encryptedPayload);

    await sendEmail(payload);

    await LifecycleOutbox.updateOne(
      {
        _id: outbox._id,
        status: "processing",
        lockedAt: outbox.lockedAt,
      },
      {
        $set: {
          status: "sent",
          sentAt: new Date(),
          lockedAt: null,
          lastError: null,
        },
      },
    );
  } catch (error) {
    const attempts = outbox.attempts;
    const permanentlyFailed = attempts >= MAX_ATTEMPTS;

    const retryDelayMs = Math.min(
      60 * 1000 * 2 ** Math.min(attempts - 1, 8),
      6 * 60 * 60 * 1000,
    );

    await LifecycleOutbox.updateOne(
      {
        _id: outbox._id,
        status: "processing",
        lockedAt: outbox.lockedAt,
      },
      {
        $set: {
          status: permanentlyFailed ? "failed" : "pending",
          lockedAt: null,
          nextAttemptAt: new Date(Date.now() + retryDelayMs),
          lastError: String(error.message || "Email delivery failed").slice(
            0,
            1000,
          ),
        },
      },
    );

    console.error("Lifecycle email delivery failed:", {
      outboxId: outbox._id,
      attempts,
      permanentlyFailed,
      message: error.message,
    });
  }
}

async function runLifecycleOutboxWorker() {
  if (activeRun) {
    return activeRun;
  }

  activeRun = (async () => {
    try {
      for (let index = 0; index < BATCH_SIZE; index += 1) {
        const outbox = await claimNextEmail();

        if (!outbox) {
          break;
        }

        await processEmail(outbox);
      }
    } catch (error) {
      console.error("Lifecycle outbox worker error:", error.message);
    } finally {
      activeRun = null;
    }
  })();

  return activeRun;
}

export function startLifecycleOutboxWorker() {
  if (workerInterval) {
    return stopLifecycleOutboxWorker;
  }

  console.log("Lifecycle outbox worker started.");

  void runLifecycleOutboxWorker();

  workerInterval = setInterval(runLifecycleOutboxWorker, WORKER_INTERVAL_MS);

  return stopLifecycleOutboxWorker;
}

export async function stopLifecycleOutboxWorker() {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }

  if (activeRun) {
    await activeRun;
  }

  console.log("Lifecycle outbox worker stopped.");
}
