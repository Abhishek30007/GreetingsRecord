import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { emailPreviewRequestSchema } from "@/lib/schemas";
import { renderGreetingEmail } from "@/services/emailTemplate";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = emailPreviewRequestSchema.parse(body);

    const card = await prisma.greetingCard.findUnique({
      where: { id: parsed.greetingCardId },
    });

    if (!card) {
      return NextResponse.json(
        { error: "Selected greeting card was not found." },
        { status: 404 }
      );
    }

    const rendered = renderGreetingEmail({
      card,
      recipientName: parsed.recipientName,
      senderName: parsed.senderName,
      personalNote: parsed.personalNote,
    });

    return NextResponse.json({
      html: rendered.html,
      text: rendered.text,
      card,
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid preview request." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to render email preview.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
