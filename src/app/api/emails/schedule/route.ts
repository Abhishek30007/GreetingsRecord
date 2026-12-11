import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { scheduleEmailsRequestSchema } from "@/lib/schemas";
import { renderGreetingEmail } from "@/services/emailTemplate";
import { getActiveEmailProvider, sendGreetingMail } from "@/services/mailer";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = scheduleEmailsRequestSchema.parse(body);

    const card = await prisma.greetingCard.findUnique({
      where: { id: parsed.greetingCardId },
    });

    if (!card) {
      return NextResponse.json(
        { error: "Imported greeting card could not be found." },
        { status: 404 }
      );
    }

    const now = new Date();
    if (!parsed.sendImmediately) {
      const missingTime = parsed.items.find((item) => !item.scheduledFor);
      if (missingTime) {
        return NextResponse.json(
          {
            error: `Missing scheduled date/time for ${missingTime.recipientEmail}.`,
          },
          { status: 400 }
        );
      }
    }

    const batchId = `batch_${crypto.randomUUID()}`;
    const provider = getActiveEmailProvider();
    const createdDeliveries = [];

    for (const item of parsed.items) {
      const effectiveNote = item.personalNote?.trim() || parsed.defaultPersonalNote;
      const personalizedSubject = parsed.subject.replace(
        /\{name\}/gi,
        item.recipientName?.trim() || "Friend"
      );

      const rendered = renderGreetingEmail({
        card,
        recipientName: item.recipientName,
        senderName: parsed.senderName,
        personalNote: effectiveNote,
      });

      const scheduledDate = item.scheduledFor
        ? new Date(item.scheduledFor)
        : null;
      const shouldSendNow =
        parsed.sendImmediately ||
        (scheduledDate !== null && scheduledDate.getTime() <= now.getTime());

      if (shouldSendNow) {
        try {
          const sendResult = await sendGreetingMail({
            toEmail: item.recipientEmail,
            toName: item.recipientName,
            senderName: parsed.senderName,
            subject: personalizedSubject,
            html: rendered.html,
            text: rendered.text,
          });

          const delivery = await prisma.emailDelivery.create({
            data: {
              greetingCardId: card.id,
              contactId: item.contactId || null,
              cardTitleSnapshot: card.title,
              idempotencyKey: crypto.randomUUID(),
              recipientEmail: item.recipientEmail,
              recipientName: item.recipientName,
              senderName: parsed.senderName,
              subject: personalizedSubject,
              personalNote: effectiveNote,
              renderedHtmlSnapshot: rendered.html,
              renderedTextSnapshot: rendered.text,
              status: sendResult.status,
              provider: sendResult.provider,
              providerMessageId: sendResult.providerMessageId,
              scheduledFor: scheduledDate,
              batchId,
              sentAt: new Date(),
            },
          });
          createdDeliveries.push(delivery);
        } catch (sendError) {
          const errMsg =
            sendError instanceof Error
              ? sendError.message
              : "Email transport error";
          const failedDelivery = await prisma.emailDelivery.create({
            data: {
              greetingCardId: card.id,
              contactId: item.contactId || null,
              cardTitleSnapshot: card.title,
              idempotencyKey: crypto.randomUUID(),
              recipientEmail: item.recipientEmail,
              recipientName: item.recipientName,
              senderName: parsed.senderName,
              subject: personalizedSubject,
              personalNote: effectiveNote,
              renderedHtmlSnapshot: rendered.html,
              renderedTextSnapshot: rendered.text,
              status: "failed",
              provider,
              errorMessage: errMsg,
              scheduledFor: scheduledDate,
              batchId,
            },
          });
          createdDeliveries.push(failedDelivery);
        }
      } else {
        const scheduledDelivery = await prisma.emailDelivery.create({
          data: {
            greetingCardId: card.id,
            contactId: item.contactId || null,
            cardTitleSnapshot: card.title,
            idempotencyKey: crypto.randomUUID(),
            recipientEmail: item.recipientEmail,
            recipientName: item.recipientName,
            senderName: parsed.senderName,
            subject: personalizedSubject,
            personalNote: effectiveNote,
            renderedHtmlSnapshot: rendered.html,
            renderedTextSnapshot: rendered.text,
            status: "scheduled",
            provider,
            scheduledFor: scheduledDate,
            batchId,
          },
        });
        createdDeliveries.push(scheduledDelivery);
      }
    }

    return NextResponse.json(
      {
        deliveries: createdDeliveries,
        batchId,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid schedule request." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to schedule emails.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
