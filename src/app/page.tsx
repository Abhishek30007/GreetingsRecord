import { prisma } from "@/lib/prisma";
import { getActiveEmailProvider } from "@/services/mailer";
import { GreetingsDashboard } from "@/components/dashboard/GreetingsDashboard";
import type {
  EmailDeliveryRecord,
  GreetingCardRecord,
  SystemStatus,
} from "@/types/greetings";
import type { ThemePresetId } from "@/lib/themes";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialCards: GreetingCardRecord[] = [];
  let initialDeliveries: EmailDeliveryRecord[] = [];
  let dbError: string | null = null;

  try {
    const [rawCards, rawDeliveries] = await Promise.all([
      prisma.greetingCard.findMany({ orderBy: { updatedAt: "desc" } }),
      prisma.emailDelivery.findMany({
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    initialCards = rawCards.map((card) => ({
      ...card,
      themePreset: card.themePreset as ThemePresetId,
      createdAt: card.createdAt.toISOString(),
      updatedAt: card.updatedAt.toISOString(),
    }));

    initialDeliveries = rawDeliveries.map((d) => ({
      ...d,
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
      initialDeliveries={initialDeliveries}
      initialStatus={initialStatus}
      dbError={dbError}
    />
  );
}
