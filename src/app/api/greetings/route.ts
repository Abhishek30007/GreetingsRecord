import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { saveGreetingCardSchema } from "@/lib/schemas";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() || "";
    const eventType = searchParams.get("eventType")?.trim() || "";

    const cards = await prisma.greetingCard.findMany({
      where: {
        ...(eventType && eventType !== "All" ? { eventType } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query } },
                { headline: { contains: query } },
                { bodyMessage: { contains: query } },
                { recipientHint: { contains: query } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ cards });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch greeting cards.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const data = saveGreetingCardSchema.parse(body);

    const card = await prisma.greetingCard.create({
      data,
    });

    return NextResponse.json({ card }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid greeting card payload." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to save greeting card.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
