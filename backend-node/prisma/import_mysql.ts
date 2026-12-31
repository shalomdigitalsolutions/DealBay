/**
 * Idempotent SQLite-JSON -> MySQL/MariaDB importer for DealBay Node.js/Prisma.
 * Preserves EXACT primary keys, foreign keys, timestamps, JSON, and resets AUTO_INCREMENT.
 * Uses Prisma raw parameterized SQL inside SET FOREIGN_KEY_CHECKS=0 on the target DB ONLY.
 *
 * Usage:
 *   DATABASE_URL="mysql://..." npx tsx prisma/import_mysql.ts --in /path/to/export.json
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function parseArgs(): { inputFile: string } {
  const idx = process.argv.indexOf("--in");
  if (idx === -1 || !process.argv[idx + 1]) {
    throw new Error("Usage: npx tsx prisma/import_mysql.ts --in <export.json>");
  }
  return { inputFile: path.resolve(process.argv[idx + 1]) };
}

interface ColumnMeta {
  COLUMN_NAME: string;
  DATA_TYPE: string;
}

async function getTableColumns(table: string): Promise<Map<string, string>> {
  const rows = await prisma.$queryRaw<ColumnMeta[]>`
    SELECT COLUMN_NAME, DATA_TYPE
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ${table}
  `;
  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(r.COLUMN_NAME, r.DATA_TYPE.toLowerCase());
  }
  return map;
}

function coerceValue(val: unknown, mysqlType: string): unknown {
  if (val === null || val === undefined) return null;
  if (mysqlType === "tinyint") {
    return val === true || val === 1 || val === "1" ? 1 : 0;
  }
  if (mysqlType === "json") {
    if (typeof val === "string") {
      // Ensure valid JSON string
      JSON.parse(val);
      return val;
    }
    return JSON.stringify(val);
  }
  if (mysqlType === "datetime" || mysqlType === "timestamp") {
    if (typeof val === "string") {
      // Normalize ISO-8601 / SQLite UTC timestamps to MySQL DATETIME format
      const d = new Date(val.includes("T") || val.endsWith("Z") ? val : `${val.replace(" ", "T")}Z`);
      if (!Number.isNaN(d.getTime())) {
        return d.toISOString().slice(0, 23).replace("T", " ");
      }
    }
    return val;
  }
  if (mysqlType === "date") {
    return typeof val === "string" ? val.slice(0, 10) : val;
  }
  if (mysqlType === "time") {
    if (typeof val === "string") {
      return val.includes("T") ? val.split("T")[1].slice(0, 8) : val.slice(0, 8);
    }
    return val;
  }
  return val;
}

async function main() {
  const { inputFile } = parseArgs();
  const snapshot = JSON.parse(fs.readFileSync(inputFile, "utf8")) as Record<string, Record<string, unknown>[]>;
  const tables = Object.keys(snapshot);

  let totalInserted = 0;
  const summary: Record<string, number> = {};

  await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 0");
  try {
    for (const table of tables) {
      const rows = snapshot[table] || [];
      if (rows.length === 0) continue;

      const colMeta = await getTableColumns(table);
      if (colMeta.size === 0) {
        console.warn(`[SKIP] Table '${table}' not found in MySQL target DB.`);
        continue;
      }

      const validCols = Object.keys(rows[0]).filter((c) => colMeta.has(c));
      if (validCols.length === 0) continue;

      const colSql = validCols.map((c) => `\`${c}\``).join(", ");
      const placeholders = validCols.map(() => "?").join(", ");
      const updateCols = validCols.filter((c) => c !== "id");
      const onDup =
        updateCols.length > 0
          ? updateCols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(", ")
          : "`id` = VALUES(`id`)";

      const sql = `INSERT INTO \`${table}\` (${colSql}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${onDup}`;

      let tableCount = 0;
      for (const row of rows) {
        const params = validCols.map((c) => coerceValue(row[c], colMeta.get(c) || ""));
        await prisma.$executeRawUnsafe(sql, ...params);
        tableCount += 1;
      }

      // Reset AUTO_INCREMENT safely past max(id)
      if (colMeta.has("id")) {
        const maxRows = await prisma.$queryRawUnsafe<{ mx: bigint | number | null }[]>(
          `SELECT MAX(\`id\`) AS mx FROM \`${table}\``
        );
        const mx = Number(maxRows[0]?.mx ?? 0);
        if (mx > 0) {
          await prisma.$executeRawUnsafe(`ALTER TABLE \`${table}\` AUTO_INCREMENT = ${mx + 1}`);
        }
      }

      summary[table] = tableCount;
      totalInserted += tableCount;
    }
  } finally {
    await prisma.$executeRawUnsafe("SET FOREIGN_KEY_CHECKS = 1");
  }

  console.log(`[OK] Idempotently imported ${totalInserted} row(s) across ${Object.keys(summary).length} non-empty tables.`);
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((err) => {
    console.error("[FAIL] import_mysql failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
