import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import {
  bulkImportContactsSchema,
  contactImportItemSchema,
} from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = bulkImportContactsSchema.parse(body);

    const validItems: Array<{
      email: string;
      name: string;
      company: string;
      eventType: string;
      notes: string;
    }> = [];
    const invalidRows: Array<{ email: string; reason: string }> = [];
    const seen = new Set<string>();

    for (const item of parsed.contacts) {
      const check = contactImportItemSchema.safeParse(item);
      if (!check.success) {
        invalidRows.push({
          email: item.email,
          reason: check.error.issues[0]?.message || "Invalid email",
        });
        continue;
      }
      if (seen.has(check.data.email)) continue;
      seen.add(check.data.email);
      validItems.push(check.data);
    }

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "No valid email contacts found in import payload." },
        { status: 400 }
      );
    }

    const existingRecords = await prisma.contact.findMany({
      where: { email: { in: validItems.map((c) => c.email) } },
      select: { email: true },
    });
    const existingEmails = new Set(existingRecords.map((r) => r.email));

    const savedContacts = await prisma.$transaction(
      validItems.map((c) =>
        prisma.contact.upsert({
          where: { email: c.email },
          update: {
            ...(c.name ? { name: c.name } : {}),
            ...(c.company ? { company: c.company } : {}),
            ...(c.eventType ? { eventType: c.eventType } : {}),
            ...(c.notes ? { notes: c.notes } : {}),
            importBatch: parsed.importBatch,
          },
          create: {
            email: c.email,
            name: c.name,
            company: c.company,
            eventType: c.eventType,
            notes: c.notes,
            importBatch: parsed.importBatch,
          },
        })
      )
    );

    const updatedCount = validItems.filter((c) =>
      existingEmails.has(c.email)
    ).length;
    const createdCount = validItems.length - updatedCount;

    return NextResponse.json(
      {
        contacts: savedContacts,
        createdCount,
        updatedCount,
        skippedCount: invalidRows.length,
        invalidRows,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message || "Invalid CSV import payload." },
        { status: 400 }
      );
    }

    const message =
      error instanceof Error ? error.message : "Failed to import contacts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
