import { prisma } from "@/lib/prisma";
import { getActiveEmailProvider, sendGreetingMail } from "@/services/mailer";

export interface ProcessDueSummary {
  checked: number;
  dispatched: number;
  failed: number;
  skipped: number;
}

/**
 * Finds all scheduled emails whose `scheduledFor` timestamp has arrived,
 * atomically claims each record (`scheduled` -> `processing`) to prevent
 * duplicate sends across overlapping runs, and dispatches them via MailerAdapter.
 */
export async function processDueScheduledEmails(
  limit = 25
): Promise<ProcessDueSummary> {
  const now = new Date();
  const dueEmails = await prisma.emailDelivery.findMany({
    where: {
      status: "scheduled",
      scheduledFor: { lte: now },
    },
    orderBy: { scheduledFor: "asc" },
    take: limit,
  });

  let dispatched = 0;
  let failed = 0;
  let skipped = 0;
  const provider = getActiveEmailProvider();

  for (const item of dueEmails) {
    const claim = await prisma.emailDelivery.updateMany({
      where: {
        id: item.id,
        status: "scheduled",
      },
      data: {
        status: "processing",
      },
    });

    if (claim.count === 0) {
      skipped += 1;
      continue;
    }

    try {
      const plainText =
        item.renderedTextSnapshot ||
        `${item.subject}\n\n(View this greeting card in an HTML-capable email client.)`;

      const result = await sendGreetingMail({
        toEmail: item.recipientEmail,
        toName: item.recipientName,
        senderName: item.senderName,
        subject: item.subject,
        html: item.renderedHtmlSnapshot,
        text: plainText,
      });

      await prisma.emailDelivery.update({
        where: { id: item.id },
        data: {
          status: result.status,
          provider: result.provider,
          providerMessageId: result.providerMessageId,
          errorMessage: null,
          sentAt: new Date(),
        },
      });
      dispatched += 1;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Scheduled email dispatch failed";

      await prisma.emailDelivery.update({
        where: { id: item.id },
        data: {
          status: "failed",
          provider,
          errorMessage: message,
        },
      });
      failed += 1;
    }
  }

  return {
    checked: dueEmails.length,
    dispatched,
    failed,
    skipped,
  };
}
