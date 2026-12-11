import { prisma } from "@/lib/prisma";
import { getActiveEmailProvider } from "@/services/mailer";
import { GreetingsDashboard } from "@/components/dashboard/GreetingsDashboard";
import type {
  ContactRecord,
  EmailDeliveryRecord,
  GreetingCardRecord,
  SystemStatus,
} from "@/types/greetings";
import type { ThemePresetId } from "@/lib/themes";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialCards: GreetingCardRecord[] = [];
  let initialContacts: ContactRecord[] = [];
  let initialDeliveries: EmailDeliveryRecord[] = [];
  let dbError: string | null = null;

  try {
    const [rawCards, rawContacts, rawDeliveries] = await Promise.all([
      prisma.greetingCard.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.contact.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.emailDelivery.findMany({
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    initialCards = rawCards.map((card) => ({
      ...card,
      themePreset: card.themePreset as ThemePresetId,
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt.toISOString(),
    }));

    initialContacts = rawContacts.map((contact) => ({
      ...contact,
      createdAt: contact.createdAt.toISOString(),
      updatedAt: contact.updatedAt.toISOString(),
    }));

    initialDeliveries = rawDeliveries.map((d) => ({
      ...d,
      scheduledFor: d.scheduledFor ? d.scheduledFor.toISOString() : null,
      sentAt: d.sentAt ? d.sentAt.toISOString() : null,
      createdAt: d.createdAt.toISOString(),
    }));
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "Database connection is not ready yet.";
  }

  const initialStatus: SystemStatus = {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    emailProvider: getActiveEmailProvider(),
  };

  return (
    <GreetingsDashboard
      initialCards={initialCards}
      initialContacts={initialContacts}
      initialDeliveries={initialDeliveries}
      initialStatus={initialStatus}
      dbError={dbError}
    />
  );
}
