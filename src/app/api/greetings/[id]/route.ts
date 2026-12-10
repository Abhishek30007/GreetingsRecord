import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { updateGreetingCardSchema } from "@/lib/schemas";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const card = await prisma.greetingCard.findUnique({ where: { id } });

  if (!card) {
    return NextResponse.json({ error: "Greeting card not found." }, { status: 404 });
  }

  return NextResponse.json({ card });
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const body: unknown = await request.json();
    const data = updateGreetingCardSchema.parse(body);

    const existing = await prisma.greetingCard.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Greeting card not found." }, { status: 404 });
    }

    const card = await prisma.greetingCard.update({
      where: { id },
      data,
    });

    return NextResponse.json({ card });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to update greeting card.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const existing = await prisma.greetingCard.findUnique({ where: { id } });

  if (!existing) {
    return NextResponse.json({ error: "Greeting card not found." }, { status: 404 });
  }

  await prisma.greetingCard.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}
