import "dotenv/config";
import { z } from "zod";

const isProd = process.env.NODE_ENV === "production";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  FRONTEND_URL: z.string().default(isProd ? "https://www.dealbay.in" : "http://localhost:3000"),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default(isProd ? "https://dealbay.in,https://www.dealbay.in" : "http://localhost:3000,http://127.0.0.1:3000"),
  JWT_ACCESS_SECRET: z
    .string()
    .default(isProd ? "" : "dealbay-node-dev-access-secret-do-not-use-in-prod-2026"),
  JWT_REFRESH_SECRET: z
    .string()
    .default(isProd ? "" : "dealbay-node-dev-refresh-secret-do-not-use-in-prod-2026"),
  JWT_ACCESS_MINUTES: z.coerce.number().int().positive().default(60),
  JWT_REFRESH_DAYS: z.coerce.number().int().positive().default(14),
  CRON_SECRET: z.string().default(""),
  CLASSIFIED_FEATURED_FEE_INR: z.string().default("199.00"),
  ADVERTISEMENT_FEE_INR: z.string().default("499.00"),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .default("false")
    .transform((v) => v === "true" || v === "1"),
  SMTP_USER: z.string().default(""),
  SMTP_PASSWORD: z.string().default(""),
  DEFAULT_FROM_EMAIL: z.string().default("DealBay <noreply@dealbay.local>"),
  RAZORPAY_KEY_ID: z.string().default(""),
  RAZORPAY_KEY_SECRET: z.string().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(""),
  UPLOAD_DIR: z.string().default("./storage/media"),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
  USE_CLOUDINARY: z
    .string()
    .default("false")
    .transform((v) => v === "true" || v === "1"),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === "production" &&
  (parsed.data.JWT_ACCESS_SECRET.length < 32 ||
    parsed.data.JWT_REFRESH_SECRET.length < 32 ||
    parsed.data.JWT_ACCESS_SECRET === parsed.data.JWT_REFRESH_SECRET)
) {
  throw new Error(
    "In production, JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct and at least 32 characters."
  );
}

export const env = {
  ...parsed.data,
  corsOrigins: parsed.data.CORS_ALLOWED_ORIGINS.split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean),
};
