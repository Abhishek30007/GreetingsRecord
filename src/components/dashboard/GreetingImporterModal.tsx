"use client";

import { useState } from "react";
import { Check, Search, X } from "lucide-react";
import { CARD_THEMES, type ThemePresetId } from "@/lib/themes";
import type { GreetingCardRecord } from "@/types/greetings";

interface GreetingImporterModalProps {
  isOpen: boolean;
  cards: GreetingCardRecord[];
  selectedCardId?: string;
  onClose: () => void;
  onSelectCard: (card: GreetingCardRecord) => void;
  onGoToStudio: () => void;
}

export function GreetingImporterModal({
  isOpen,
  cards,
  selectedCardId,
  onClose,
  onSelectCard,
  onGoToStudio,
}: GreetingImporterModalProps) {
  const [search, setSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("All");

  if (!isOpen) return null;

  const events = Array.from(new Set(cards.map((c) => c.eventType)));
  const filtered = cards.filter((card) => {
    const matchesEvt = eventFilter === "All" || card.eventType === eventFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      card.title.toLowerCase().includes(q) ||
      card.headline.toLowerCase().includes(q) ||
      card.bodyMessage.toLowerCase().includes(q);
    return matchesEvt && matchesQ;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCD5C7] bg-[#FAF8F5] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5DFD3] bg-white px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#78716C]">
              Stationery Archive
            </p>
            <h3 className="font-serif-card text-xl font-bold text-[#171614]">
              Import Greeting Card
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#78716C] transition hover:bg-[#F2EDE4] hover:text-[#171614]"
            aria-label="Close importer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-[#E5DFD3] bg-[#FAF8F5] px-6 py-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8C8478]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved cards..."
              className="w-full rounded-xl border border-[#DCD5C7] bg-white py-2 pl-9 pr-3 text-xs text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
            />
          </div>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded-xl border border-[#DCD5C7] bg-white px-3 py-2 text-xs font-medium text-[#171614] focus:border-[#171614] focus:outline-none"
          >
            <option value="All">All Occasions</option>
            {events.map((evt) => (
              <option key={evt} value={evt}>
                {evt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8D0C2] bg-white px-6 py-12 text-center">
              <p className="font-serif-card text-lg font-semibold text-[#171614]">
                {cards.length === 0
                  ? "No greeting cards in archive yet"
                  : "No matching greeting cards"}
              </p>
              <p className="mt-1 text-xs text-[#78716C]">
                Create and save a greeting card in the Atelier first.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToStudio();
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#171614] px-4 py-2 text-xs font-semibold text-[#FAF8F5] hover:bg-[#2E2B27]"
              >
                Open Greeting Atelier
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filtered.map((card) => {
                const isSelected = card.id === selectedCardId;
                const theme =
                  CARD_THEMES[card.themePreset as ThemePresetId] ??
                  CARD_THEMES["sunset-gold"];
                const accent = card.accentColor || theme.accentColor;

                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      onSelectCard(card);
                      onClose();
                    }}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border text-left transition ${
                      isSelected
                        ? "border-[#171614] bg-white ring-2 ring-[#171614]/15"
                        : "border-[#E5DFD3] bg-white hover:border-[#BDB4A4] hover:shadow-md"
                    }`}
                  >
                    <div className="w-full">
                      <div
                        className="h-1.5 w-full"
                        style={{ backgroundColor: accent }}
                      />
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-bold uppercase tracking-[0.18em]"
                            style={{ color: accent }}
                          >
                            {card.eventType}
                          </span>
                          {isSelected ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#275340]">
                              <Check className="h-3.5 w-3.5" />
                              Attached
                            </span>
                          ) : null}
                        </div>
                        <h4 className="font-serif-card mt-2 text-base font-bold text-[#171614]">
                          {card.title}
                        </h4>
                        <p className="mt-0.5 text-xs font-medium text-[#57524B]">
                          {card.headline}
                        </p>
                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#78716C]">
                          {card.bodyMessage}
                        </p>
                      </div>
                    </div>

                    <div className="w-full border-t border-[#F0EBE1] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#171614]">
                      Select &amp; Import →
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
