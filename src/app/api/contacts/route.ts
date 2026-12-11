import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() || "";

    const contacts = await prisma.contact.findMany({
      where: query
        ? {
            OR: [
              { email: { contains: query, mode: "insensitive" } },
              { name: { contains: query, mode: "insensitive" } },
              { company: { contains: query, mode: "insensitive" } },
              { eventType: { contains: query, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ contacts });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch contacts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const bulkDeleteSchema = z.object({
  ids: z.array(z.string().min(1)).optional(),
});

export async function DELETE(request: Request) {
  try {
    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const parsed = bulkDeleteSchema.parse(body);
    const result = parsed.ids?.length
      ? await prisma.contact.deleteMany({ where: { id: { in: parsed.ids } } })
      : await prisma.contact.deleteMany({});

    return NextResponse.json({ deletedCount: result.count });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to delete contacts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
