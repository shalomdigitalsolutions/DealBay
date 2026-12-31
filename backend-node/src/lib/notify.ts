import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma";
import { enqueueJob } from "./jobs";

export async function notifyUser(
  userId: bigint | number,
  options: {
    category: string;
    title: string;
    message: string;
    link?: string;
    metadata?: Record<string, unknown>;
    sendEmailTo?: string;
  }
) {
  const notif = await prisma.notification.create({
    data: {
      user_id: BigInt(userId),
      category: options.category,
      title: options.title,
      message: options.message,
      link: options.link ?? "",
      is_read: false,
      metadata: (options.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });

  if (options.sendEmailTo) {
    await enqueueJob("send_email", {
      to: options.sendEmailTo,
      subject: options.title,
      text: options.message,
    }).catch(() => {});
  }

  return notif;
}
