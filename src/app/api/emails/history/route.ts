import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const deliveries = await prisma.emailDelivery.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ deliveries });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch email history.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
