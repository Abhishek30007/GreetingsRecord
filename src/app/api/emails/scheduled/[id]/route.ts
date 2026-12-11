import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { updateScheduledEmailSchema } from "@/lib/schemas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const parsed = updateScheduledEmailSchema.parse(body);

    const existing = await prisma.emailDelivery.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Scheduled email not found." },
        { status: 404 }
      );
    }

    if (!["scheduled", "cancelled", "failed"].includes(existing.status)) {
      return NextResponse.json(
        { error: "Already sent emails cannot be rescheduled." },
        { status: 400 }
      );
    }

    const updated = await prisma.emailDelivery.update({
      where: { id },
      data: {
        ...(parsed.scheduledFor
          ? { scheduledFor: new Date(parsed.scheduledFor) }
          : {}),
        ...(parsed.status ? { status: parsed.status } : {}),
      },
    });

    return NextResponse.json({ delivery: updated });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to update scheduled email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await prisma.emailDelivery.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Delivery record not found." },
      { status: 404 }
    );
  }

  await prisma.emailDelivery.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
