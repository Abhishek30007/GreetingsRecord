"use client";

import { useCallback, useState } from "react";
import { Feather, Mail } from "lucide-react";
import type {
  ContactRecord,
  EmailDeliveryRecord,
  GreetingCardRecord,
  SystemStatus,
} from "@/types/greetings";
import { EmailDispatchSection } from "./EmailDispatchSection";
import { GreetingStudioSection } from "./GreetingStudioSection";

interface GreetingsDashboardProps {
  initialCards: GreetingCardRecord[];
  initialContacts: ContactRecord[];
  initialDeliveries: EmailDeliveryRecord[];
  initialStatus: SystemStatus;
  dbError?: string | null;
}

export function GreetingsDashboard({
  initialCards,
  initialContacts,
  initialDeliveries,
  initialStatus,
  dbError,
}: GreetingsDashboardProps) {
  const [activeSection, setActiveSection] = useState<"studio" | "email">("studio");
  const [cards, setCards] = useState<GreetingCardRecord[]>(initialCards);
  const [contacts, setContacts] = useState<ContactRecord[]>(initialContacts);
  const [deliveries, setDeliveries] =
    useState<EmailDeliveryRecord[]>(initialDeliveries);
  const [importedCard, setImportedCard] = useState<GreetingCardRecord | null>(
    initialCards[0] ?? null
  );

  function handleCardSaved(saved: GreetingCardRecord) {
    setCards((prev) => {
      const exists = prev.some((c) => c.id === saved.id);
      if (exists) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return [saved, ...prev];
    });
    if (importedCard?.id === saved.id) {
      setImportedCard(saved);
    }
  }

  function handleCardDeleted(id: string) {
    setCards((prev) => prev.filter((c) => c.id !== id));
    if (importedCard?.id === id) {
      setImportedCard(null);
    }
  }

  function handleUseInEmail(card: GreetingCardRecord) {
    setImportedCard(card);
    setActiveSection("email");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const handleDeliveryRecorded = useCallback((delivery: EmailDeliveryRecord) => {
    setDeliveries((prev) => {
      const filtered = prev.filter((d) => d.id !== delivery.id);
      return [delivery, ...filtered];
    });
  }, []);

  const handleDeliveriesReplaced = useCallback((next: EmailDeliveryRecord[]) => {
    setDeliveries(next);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#171614]">
      {/* Editorial Header & Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#E5DFD3] bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          {/* Brand Monogram */}
          <div className="flex items-center gap-3">
            <div className="font-serif-card flex h-10 w-10 items-center justify-center rounded-xl border border-[#D8D0C2] bg-[#171614] text-sm font-bold tracking-tight text-[#FAF8F5]">
              GS
            </div>
            <div>
              <h1 className="font-serif-card text-lg font-bold tracking-tight text-[#171614]">
                Greetings Studio
              </h1>
              <p className="text-[11px] text-[#78716C]">
                Event Stationery &amp; Email Correspondence
              </p>
            </div>
          </div>

          {/* Primary Workspace Navigation */}
          <nav
            aria-label="Workspace Sections"
            className="inline-flex rounded-xl border border-[#E5DFD3] bg-[#F2EFE9] p-1"
          >
            <button
              type="button"
              onClick={() => setActiveSection("studio")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeSection === "studio"
                  ? "bg-white text-[#171614] shadow-xs"
                  : "text-[#6D675E] hover:text-[#171614]"
              }`}
            >
              <Feather className="h-3.5 w-3.5" />
              <span>Greeting Atelier</span>
              <span className="font-mono-meta rounded-full bg-[#F2EFE9] px-1.5 py-0.5 text-[10px] text-[#57524B]">
                {cards.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSection("email")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeSection === "email"
                  ? "bg-white text-[#171614] shadow-xs"
                  : "text-[#6D675E] hover:text-[#171614]"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email Dispatch</span>
              <span className="font-mono-meta rounded-full bg-[#F2EFE9] px-1.5 py-0.5 text-[10px] text-[#57524B]">
                {deliveries.length}
              </span>
            </button>
          </nav>

          {/* Subtle Connection Status */}
          <div className="hidden items-center gap-4 text-[11px] font-medium text-[#6D675E] xl:flex">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  initialStatus.geminiConfigured ? "bg-[#2F664E]" : "bg-[#B45309]"
                }`}
              />
              {initialStatus.geminiConfigured ? "Gemini Connected" : "Manual Drafting"}
            </span>
            <span className="h-3 w-px bg-[#DCD5C7]" />
            <span>
              Mail:{" "}
              {initialStatus.emailProvider === "preview"
                ? "Sandbox"
                : initialStatus.emailProvider.toUpperCase()}
            </span>
          </div>
        </div>
      </header>

      {/* Active Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {dbError ? (
          <div className="mb-6 rounded-xl border border-[#E8C5C9] bg-[#FDF2F3] px-4 py-3 text-xs text-[#881D2B]">
            <strong>Database notice:</strong> Could not load saved records yet.
            Ensure <code className="font-mono-meta">DATABASE_URL</code> is set
            to a PostgreSQL connection string and run{" "}
            <code className="font-mono-meta">npx prisma db push</code>.
          </div>
        ) : null}
        {activeSection === "studio" ? (
          <GreetingStudioSection
            cards={cards}
            geminiConfigured={initialStatus.geminiConfigured}
            onCardSaved={handleCardSaved}
            onCardDeleted={handleCardDeleted}
            onUseInEmail={handleUseInEmail}
          />
        ) : (
          <EmailDispatchSection
            cards={cards}
            contacts={contacts}
            importedCard={importedCard}
            deliveries={deliveries}
            emailProvider={initialStatus.emailProvider}
            onSelectCard={setImportedCard}
            onContactsUpdated={setContacts}
            onGoToStudio={() => setActiveSection("studio")}
            onDeliveryRecorded={handleDeliveryRecorded}
            onDeliveriesReplaced={handleDeliveriesReplaced}
          />
        )}
      </main>
    </div>
  );
}
