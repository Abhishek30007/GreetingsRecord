import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { sendEmailRequestSchema } from "@/lib/schemas";
import { renderGreetingEmail } from "@/services/emailTemplate";
import { getActiveEmailProvider, sendGreetingMail } from "@/services/mailer";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = sendEmailRequestSchema.parse(body);

    const existingDelivery = await prisma.emailDelivery.findUnique({
      where: { idempotencyKey: parsed.idempotencyKey },
    });

    if (existingDelivery) {
      return NextResponse.json({
        delivery: existingDelivery,
        deduplicated: true,
      });
    }

    const card = await prisma.greetingCard.findUnique({
      where: { id: parsed.greetingCardId },
    });

    if (!card) {
      return NextResponse.json(
        { error: "Imported greeting card could not be found." },
        { status: 404 }
      );
    }

    const rendered = renderGreetingEmail({
      card,
      recipientName: parsed.recipientName,
      senderName: parsed.senderName,
      personalNote: parsed.personalNote,
    });

    const provider = getActiveEmailProvider();

    try {
      const sendResult = await sendGreetingMail({
        toEmail: parsed.recipientEmail,
        toName: parsed.recipientName,
        senderName: parsed.senderName,
        subject: parsed.subject,
        html: rendered.html,
        text: rendered.text,
      });

      const delivery = await prisma.emailDelivery.create({
        data: {
          greetingCardId: card.id,
          cardTitleSnapshot: card.title,
          idempotencyKey: parsed.idempotencyKey,
          recipientEmail: parsed.recipientEmail,
          recipientName: parsed.recipientName,
          senderName: parsed.senderName,
          subject: parsed.subject,
          personalNote: parsed.personalNote,
          renderedHtmlSnapshot: rendered.html,
          renderedTextSnapshot: rendered.text,
          status: sendResult.status,
          provider: sendResult.provider,
          providerMessageId: sendResult.providerMessageId,
          sentAt: new Date(),
        },
      });

      return NextResponse.json({ delivery });
    } catch (sendError) {
      const errorMessage =
        sendError instanceof Error ? sendError.message : "Email transport error";

      const failedDelivery = await prisma.emailDelivery.create({
        data: {
          greetingCardId: card.id,
          cardTitleSnapshot: card.title,
          idempotencyKey: parsed.idempotencyKey,
          recipientEmail: parsed.recipientEmail,
          recipientName: parsed.recipientName,
          senderName: parsed.senderName,
          subject: parsed.subject,
          personalNote: parsed.personalNote,
          renderedHtmlSnapshot: rendered.html,
          renderedTextSnapshot: rendered.text,
          status: "failed",
          provider,
          errorMessage,
        },
      });

      return NextResponse.json(
        { error: errorMessage, delivery: failedDelivery },
        { status: 502 }
      );
    }
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid email send request." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to process email send.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
