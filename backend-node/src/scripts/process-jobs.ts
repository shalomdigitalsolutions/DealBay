/**
 * Hostinger hPanel Cron Job Script (drains MySQL background_jobs queue without Celery!)
 * Schedule every 5 minutes in hPanel -> Advanced -> Cron Jobs:
 *   *\/5 * * * * node /path/to/backend-node/dist/scripts/process-jobs.js
 */
import "dotenv/config";
import { prisma } from "../config/prisma";
import { processDueJobs } from "../lib/jobs";
import { sendEmail } from "../lib/mailer";

async function main() {
  // Advisory MySQL lock prevents overlapping Hostinger Cron invocations
  const lockRows = await prisma.$queryRaw<{ got_lock: bigint | number | null }[]>`
    SELECT GET_LOCK('dealbay_process_jobs', 0) AS got_lock
  `;
  const gotLock = Number(lockRows[0]?.got_lock ?? 0) === 1;
  if (!gotLock) {
    console.log("process-jobs skipped: another invocation holds the lock.");
    return;
  }
  try {
    const result = await processDueJobs({
      send_email: async (payload) => {
        await sendEmail(
          String(payload.to),
          String(payload.subject),
          String(payload.text),
          payload.html ? String(payload.html) : undefined
        );
      },
    });
    console.log("process-jobs result:", result);
  } finally {
    await prisma.$queryRaw`SELECT RELEASE_LOCK('dealbay_process_jobs')`.catch(() => {});
  }
}

main()
  .catch((err) => {
    console.error("process-jobs failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
