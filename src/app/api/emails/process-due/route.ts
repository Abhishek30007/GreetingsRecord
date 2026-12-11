import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processDueScheduledEmails } from "@/services/scheduler";

export async function POST() {
  try {
    const summary = await processDueScheduledEmails(50);
    const deliveries = await prisma.emailDelivery.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({
      summary,
      deliveries,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to process due scheduled emails.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
