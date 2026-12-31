/**
 * Hostinger Shared-Hosting-Safe Database Backup Script (NO root/SSH mysqldump needed!)
 * Exports every table via Prisma into a timestamped JSON archive with SHA-256 checksum.
 * Schedule daily via hPanel Cron:
 *   0 2 * * * node /path/to/backend-node/dist/scripts/backup-db.js
 */
import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { prisma } from "../config/prisma";

async function main() {
  const backupDir = path.resolve(process.env.BACKUP_DIR || "./storage/backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outFile = path.join(backupDir, `dealbay-backup-${stamp}.json.gz`);

  const tables = await prisma.$queryRaw<{ TABLE_NAME: string }[]>`
    SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME
  `;

  const snapshot: Record<string, unknown[]> = {};
  let totalRows = 0;
  for (const t of tables) {
    const rows = await prisma.$queryRawUnsafe<unknown[]>(`SELECT * FROM \`${t.TABLE_NAME}\``);
    snapshot[t.TABLE_NAME] = rows;
    totalRows += rows.length;
  }

  const json = JSON.stringify(snapshot, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  const gz = zlib.gzipSync(Buffer.from(json, "utf8"), { level: 9 });
  fs.writeFileSync(outFile, gz);
  const sha = crypto.createHash("sha256").update(gz).digest("hex");
  fs.writeFileSync(`${outFile}.sha256`, `${sha}  ${path.basename(outFile)}\n`);

  console.log(`[OK] Backup saved: ${outFile} (${tables.length} tables, ${totalRows} rows, ${(gz.length / 1024).toFixed(1)} KB)`);

  // Retention pruning so Hostinger disk quota stays healthy (keep latest N backups, default 14)
  const keepCount = Math.max(3, Number.parseInt(process.env.BACKUP_KEEP_COUNT || "14", 10) || 14);
  const archives = fs
    .readdirSync(backupDir)
    .filter((f) => f.startsWith("dealbay-backup-") && f.endsWith(".json.gz"))
    .sort()
    .reverse();
  for (const old of archives.slice(keepCount)) {
    fs.unlinkSync(path.join(backupDir, old));
    const shaFile = path.join(backupDir, `${old}.sha256`);
    if (fs.existsSync(shaFile)) fs.unlinkSync(shaFile);
  }
}

main()
  .catch((err) => {
    console.error("[FAIL] backup-db:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
