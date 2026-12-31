/**
 * Hostinger Pre-Deployment Preflight Checker (safe — NEVER prints secrets!)
 * Usage:
 *   npm run preflight
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

interface Check {
  name: string;
  ok: boolean;
  level: "PASS" | "WARN" | "FAIL";
  detail: string;
}

function checkDirWritable(dirPath: string): { ok: boolean; detail: string } {
  try {
    const abs = path.resolve(dirPath);
    fs.mkdirSync(abs, { recursive: true });
    const probe = path.join(abs, `.write-probe-${Date.now()}`);
    fs.writeFileSync(probe, "ok");
    fs.unlinkSync(probe);
    return { ok: true, detail: abs };
  } catch (e) {
    return { ok: false, detail: String(e) };
  }
}

async function main() {
  const checks: Check[] = [];
  const isProd = env.NODE_ENV === "production";

  checks.push({
    name: "NODE_ENV",
    ok: true,
    level: isProd ? "PASS" : "WARN",
    detail: isProd ? "production" : `${env.NODE_ENV} (set NODE_ENV=production on Hostinger)`,
  });

  const jwtOk =
    env.JWT_ACCESS_SECRET.length >= 32 &&
    env.JWT_REFRESH_SECRET.length >= 32 &&
    env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET &&
    !env.JWT_ACCESS_SECRET.includes("dev-");
  checks.push({
    name: "JWT secrets distinct & strong",
    ok: jwtOk || !isProd,
    level: jwtOk ? "PASS" : isProd ? "FAIL" : "WARN",
    detail: jwtOk ? "distinct >=32 chars" : "replace dev/short secrets with distinct 64-char values",
  });

  const hasLocalhostCors = env.corsOrigins.some((o) => o.includes("localhost") || o.includes("127.0.0.1"));
  checks.push({
    name: "CORS_ALLOWED_ORIGINS",
    ok: !isProd || !hasLocalhostCors,
    level: isProd && hasLocalhostCors ? "FAIL" : "PASS",
    detail: env.corsOrigins.join(", "),
  });

  checks.push({
    name: "CRON_SECRET configured",
    ok: env.CRON_SECRET.length >= 16 || !isProd,
    level: env.CRON_SECRET.length >= 16 ? "PASS" : isProd ? "WARN" : "WARN",
    detail: env.CRON_SECRET.length >= 16 ? "configured (>=16 chars)" : "not set (required if using HTTPS cron fallback)",
  });

  const smtpOk = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);
  checks.push({
    name: "SMTP credentials",
    ok: smtpOk || !isProd,
    level: smtpOk ? "PASS" : "WARN",
    detail: smtpOk ? `host=${env.SMTP_HOST}` : "not configured (emails/OTPs will be skipped in prod)",
  });

  const rpOk = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);
  checks.push({
    name: "Razorpay keys & webhook secret",
    ok: rpOk || !isProd,
    level: rpOk ? "PASS" : isProd ? "FAIL" : "WARN",
    detail: rpOk ? `key prefix=${env.RAZORPAY_KEY_ID.slice(0, 8)}...` : "incomplete (payments blocked in prod)",
  });

  if (!env.USE_CLOUDINARY) {
    const up = checkDirWritable(env.UPLOAD_DIR);
    checks.push({ name: "UPLOAD_DIR writable", ok: up.ok, level: up.ok ? "PASS" : "FAIL", detail: up.detail });
  } else {
    const cOk = Boolean(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
    checks.push({ name: "Cloudinary credentials", ok: cOk, level: cOk ? "PASS" : "FAIL", detail: cOk ? "configured" : "missing" });
  }

  const bk = checkDirWritable(process.env.BACKUP_DIR || "./storage/backups");
  checks.push({ name: "BACKUP_DIR writable", ok: bk.ok, level: bk.ok ? "PASS" : "FAIL", detail: bk.detail });

  // Database connectivity & FULLTEXT check
  try {
    const [{ cnt }] = await prisma.$queryRaw<{ cnt: bigint }[]>`
      SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
    `;
    const tableCount = Number(cnt);
    checks.push({
      name: "MySQL connection & schema tables",
      ok: tableCount >= 80,
      level: tableCount >= 80 ? "PASS" : "FAIL",
      detail: `${tableCount} tables detected`,
    });

    const ft = await prisma.$queryRaw<{ INDEX_NAME: string }[]>`
      SELECT DISTINCT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'classified_ads' AND INDEX_NAME = 'ft_cls_title_desc'
    `;
    checks.push({
      name: "FULLTEXT index ft_cls_title_desc",
      ok: ft.length > 0,
      level: ft.length > 0 ? "PASS" : "WARN",
      detail: ft.length > 0 ? "present" : "missing (optional for small datasets, recommended for scale)",
    });
  } catch (e) {
    checks.push({ name: "MySQL connection", ok: false, level: "FAIL", detail: String(e) });
  }

  let hasFail = false;
  for (const c of checks) {
    if (c.level === "FAIL") hasFail = true;
    console.log(`[${c.level}] ${c.name}: ${c.detail}`);
  }
  if (hasFail) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error("[FAIL] preflight:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
