import nodemailer from "nodemailer";
import { env } from "../config/env";

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    });
  }
  return transporter;
}

export async function sendEmail(to: string, subject: string, text: string, html?: string): Promise<boolean> {
  const tx = getTransporter();
  if (!tx) {
    if (env.NODE_ENV !== "production") {
      console.log(`[DEV EMAIL -> ${to}] ${subject}\n${text}`);
      return true;
    }
    console.warn(`[EMAIL SKIPPED] SMTP not configured for recipient ${to}`);
    return false;
  }
  await tx.sendMail({ from: env.DEFAULT_FROM_EMAIL, to, subject, text, html });
  return true;
}
