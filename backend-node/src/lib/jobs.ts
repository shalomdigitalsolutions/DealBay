import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";

export async function enqueueJob(
  jobType: string,
  payload: Record<string, unknown>,
  options: { maxAttempts?: number; runAt?: Date } = {}
) {
  return prisma.backgroundJob.create({
    data: {
      job_type: jobType,
      payload: payload as Prisma.InputJsonValue,
      status: "pending",
      max_attempts: options.maxAttempts ?? 3,
      run_at: options.runAt ?? new Date(),
    },
  });
}

export async function processDueJobs(
  handlers: Record<string, (payload: Record<string, unknown>) => Promise<void>>,
  limit = 25
): Promise<{ processed: number; succeeded: number; retried: number; failed: number; recovered: number }> {
  const now = new Date();
  // Recover jobs stuck in "running" (e.g. if a Hostinger Cron process timed out mid-run)
  const staleCutoff = new Date(now.getTime() - 15 * 60_000);
  const stuck = await prisma.backgroundJob.findMany({
    where: { status: "running", started_at: { lte: staleCutoff } },
    select: { id: true, attempts: true, max_attempts: true },
  });
  let recovered = 0;
  for (const s of stuck) {
    const nextStatus = s.attempts < s.max_attempts ? "retry" : "failed";
    await prisma.backgroundJob.updateMany({
      where: { id: s.id, status: "running" },
      data: {
        status: nextStatus,
        last_error: "Recovered stale running job after 15m timeout.",
        ...(nextStatus === "retry" ? { run_at: now } : {}),
      },
    });
    recovered += 1;
  }

  const due = await prisma.backgroundJob.findMany({
    where: {
      status: { in: ["pending", "retry"] },
      run_at: { lte: now },
    },
    orderBy: [{ run_at: "asc" }, { id: "asc" }],
    take: limit,
  });

  let succeeded = 0;
  let retried = 0;
  let failed = 0;

  for (const job of due) {
    const claimed = await prisma.backgroundJob.updateMany({
      where: { id: job.id, status: job.status },
      data: { status: "running", started_at: new Date(), attempts: { increment: 1 } },
    });
    if (claimed.count === 0) continue;

    const handler = handlers[job.job_type];
    if (!handler) {
      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: { status: "failed", last_error: `Unknown job_type: ${job.job_type}` },
      });
      failed += 1;
      continue;
    }

    try {
      await handler((job.payload || {}) as Record<string, unknown>);
      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: { status: "completed", completed_at: new Date(), last_error: null },
      });
      succeeded += 1;
    } catch (err) {
      const nextAttempt = job.attempts + 1;
      const errMsg = err instanceof Error ? err.message : String(err);
      if (nextAttempt < job.max_attempts) {
        const backoffMs = Math.min(600_000, Math.pow(2, nextAttempt) * 30_000);
        await prisma.backgroundJob.update({
          where: { id: job.id },
          data: {
            status: "retry",
            last_error: errMsg,
            run_at: new Date(Date.now() + backoffMs),
          },
        });
        retried += 1;
      } else {
        await prisma.backgroundJob.update({
          where: { id: job.id },
          data: { status: "failed", last_error: errMsg },
        });
        failed += 1;
      }
    }
  }

  return { processed: succeeded + retried + failed, succeeded, retried, failed, recovered };
}
