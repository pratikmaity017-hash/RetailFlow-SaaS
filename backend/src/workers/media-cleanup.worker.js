import { runMediaCleanup } from "../services/media-cleanup.service.js";

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

let timer = null;
let activeRun = null;
let isStopped = false;

async function runCleanupCycle() {
  if (isStopped || activeRun) return;

  activeRun = (async () => {
    try {
      const result = await runMediaCleanup();

      console.log("Media cleanup completed:", result);
    } catch (error) {
      console.error("Media cleanup worker failed:", error.message);
    } finally {
      activeRun = null;
    }
  })();

  await activeRun;
}

export function startMediaCleanupWorker() {
  if (timer || activeRun) {
    return stopMediaCleanupWorker;
  }

  isStopped = false;

  void runCleanupCycle();

  timer = setInterval(() => {
    void runCleanupCycle();
  }, CLEANUP_INTERVAL_MS);

  console.log("Media cleanup worker started.");

  return stopMediaCleanupWorker;
}

export async function stopMediaCleanupWorker() {
  isStopped = true;

  if (timer) {
    clearInterval(timer);
    timer = null;
  }

  if (activeRun) {
    await activeRun;
  }

  console.log("Media cleanup worker stopped.");
}
