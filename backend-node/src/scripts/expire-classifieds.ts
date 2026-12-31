/**
 * Hostinger hPanel Cron Job Script (replaces Celery expire_classified_ads_task!)
 * Schedule daily in hPanel -> Advanced -> Cron Jobs:
 *   0 0 * * * node /path/to/backend-node/dist/scripts/expire-classifieds.js
 */
import "dotenv/config";
import { prisma } from "../config/prisma";
import { cache } from "../lib/cache";

async function main() {
  const now = new Date();
  const due = await prisma.classifiedAd.findMany({
    where: {
      status: "active",
      expires_at: { not: null, lte: now },
    },
    select: { id: true, title: true, owner_id: true },
  });

  if (due.length === 0) {
    console.log("No classified ads due for expiry.");
    return;
  }

  const expiredItems: { id: bigint; title: string; owner_id: bigint | null }[] = [];
  for (const item of due) {
    // Conditional update prevents duplicate notifications/logs if two cron runs overlap
    const res = await prisma.classifiedAd.updateMany({
      where: { id: item.id, status: "active" },
      data: { status: "expired", updated_at: now },
    });
    if (res.count === 1) expiredItems.push(item);
  }
  if (expiredItems.length === 0) {
    console.log("No classified ads newly expired (already processed by concurrent run).");
    return;
  }

  const ids = expiredItems.map((d) => d.id);
  const updated = { count: expiredItems.length };

  await prisma.adminActivityLog.create({
    data: {
      module_code: "classifieds",
      action: "classifieds_auto_expired",
      target_type: "classified_ad",
      description: `Automatically expired ${updated.count} classified advertisement(s) via cron.`,
      metadata: { ad_ids: ids.slice(0, 50).map((i) => Number(i)) },
      created_at: now,
    },
  });

  const notifications = expiredItems
    .filter((d): d is { id: bigint; title: string; owner_id: bigint } => d.owner_id !== null)
    .map((d) => ({
      user_id: d.owner_id,
      category: "listing",
      title: "Classified Ad Expired",
      message: `Your listing '${d.title}' has expired after 30 days. You can repost or renew it anytime.`,
      link: "/classifieds",
      is_read: false,
      metadata: {},
      created_at: now,
      updated_at: now,
    }));

  if (notifications.length > 0) {
    await prisma.notification.createMany({ data: notifications });
  }

  cache.delete("dealbay:classifieds:active_count");
  console.log(`Expired ${updated.count} classified advertisement(s).`);
}

main()
  .catch((err) => {
    console.error("expire-classifieds failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
