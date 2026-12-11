import app from "./src/app.js";
import { env } from "./src/config/env.js";
import connectDB from "./src/config/database.js";
import mongoose from "mongoose";
import { startWebhookRecoveryWorker } from "./src/workers/webhook-recovery.worker.js";
import { startPrepaidPlanActivationWorker } from "./src/workers/prepaid-plan-activation.worker.js";
import {
  startPaymentReconciliationWorker,
  stopPaymentReconciliationWorker,
} from "./src/workers/payment-reconciliation.worker.js";
import { startLifecycleOutboxWorker } from "./src/workers/lifecycle-outbox.worker.js";
import { startLifecycleDeletionWorker } from "./src/workers/lifecycle-deletion.worker.js";
//import { startMediaCleanupWorker } from "./src/workers/media-cleanup.worker.js";
import { createServer } from "node:http";
import { initializeSocketServer } from "./src/realtime/socket.js";

let server;
let isShuttingDown = false;
let stopWebhookRecoveryWorker;
let stopPrepaidPlanActivationWorker;
let stopLifecycleOutboxWorker;
let stopLifecycleDeletionWorker;
//let stopMediaCleanupWorker;

async function startServer() {
  try {
    await connectDB();

    stopWebhookRecoveryWorker = startWebhookRecoveryWorker();
    stopPrepaidPlanActivationWorker = startPrepaidPlanActivationWorker();
    startPaymentReconciliationWorker();
    stopLifecycleOutboxWorker = startLifecycleOutboxWorker();
    stopLifecycleDeletionWorker = startLifecycleDeletionWorker();
    //stopMediaCleanupWorker = startMediaCleanupWorker();

    const PORT = Number(process.env.PORT) || env.PORT || 3000;

    server = createServer(app);

    initializeSocketServer(server);

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (err) {
    console.error("Server startup failed:", err.message);
    process.exit(1);
  }
}

const shutdown = async (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`${signal} received. Starting graceful shutdown...`);

  try {
    // 1. Stop webhook recovery worker.
    if (stopWebhookRecoveryWorker) {
      await stopWebhookRecoveryWorker();
      stopWebhookRecoveryWorker = null;
    }

    // Stop prepaid plan activation worker.
    if (stopPrepaidPlanActivationWorker) {
      await stopPrepaidPlanActivationWorker();
      stopPrepaidPlanActivationWorker = null;
    }

    if (stopLifecycleOutboxWorker) {
      await stopLifecycleOutboxWorker();
      stopLifecycleOutboxWorker = null;
    }

    if (stopLifecycleDeletionWorker) {
      await stopLifecycleDeletionWorker();
      stopLifecycleDeletionWorker = null;
    }

    // if (stopMediaCleanupWorker) {
    //   await stopMediaCleanupWorker();
    // }

    await stopPaymentReconciliationWorker();

    // 2. Close HTTP server and wait for active connections.
    if (server) {
      await new Promise((resolve, reject) => {
        const forceCloseTimer = setTimeout(() => {
          console.warn(
            "Graceful shutdown timeout reached. Force-closing HTTP connections.",
          );

          server.closeAllConnections?.();
        }, 10_000);

        server.close((error) => {
          clearTimeout(forceCloseTimer);

          if (error) {
            reject(error);
            return;
          }

          resolve();
        });

        // Close idle keep-alive connections.
        server.closeIdleConnections?.();
      });
    }

    console.log("HTTP server closed.");

    console.log("Disconnecting MongoDB...");

    // 3. Disconnect MongoDB.
    await mongoose.disconnect();

    console.log("MongoDB disconnected.");
    console.log("Server shutdown complete.");

    process.exit(0);
  } catch (error) {
    console.error("Error during shutdown:", error.message);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer();
