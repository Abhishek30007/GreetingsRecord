"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CARD_THEMES,
  EVENT_TYPES,
  GREETING_TONES,
  type ThemePresetId,
} from "@/lib/themes";
import type { CardDraft, GreetingCardRecord } from "@/types/greetings";
import { CardPreviewCanvas } from "./CardPreviewCanvas";

interface GreetingStudioSectionProps {
  cards: GreetingCardRecord[];
  geminiConfigured: boolean;
  onCardSaved: (card: GreetingCardRecord) => void;
  onCardDeleted: (id: string) => void;
  onUseInEmail: (card: GreetingCardRecord) => void;
}

function createEmptyDraft(): CardDraft {
  return {
    title: "Birthday Wishes Card",
    eventType: "Birthday",
    tone: "Warm & Heartfelt",
    headline: "Wishing You the Happiest Birthday",
    salutation: "Dear Friend,",
    bodyMessage:
      "May your year ahead bring quiet mornings, memorable evenings, and good company around every table. Wishing you health, laughter, and every happiness today.",
    signOff: "Warmly, Your Friend",
    suggestedSubject: "Warmest Birthday Wishes",
    themePreset: "sunset-gold",
    accentColor: CARD_THEMES["sunset-gold"].accentColor,
    recipientHint: "",
    senderHint: "",
    promptInput: "",
  };
}

export function GreetingStudioSection({
  cards,
  geminiConfigured,
  onCardSaved,
  onCardDeleted,
  onUseInEmail,
}: GreetingStudioSectionProps) {
  const [draft, setDraft] = useState<CardDraft>(createEmptyDraft);
  const [inspectorTab, setInspectorTab] = useState<"compose" | "copy">("compose");
  const [customEvent, setCustomEvent] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterEvent, setFilterEvent] = useState("All");

  const effectiveEventType =
    draft.eventType === "Custom Event" && customEvent.trim()
      ? customEvent.trim()
      : draft.eventType;

  async function handleGenerate(refinementInstruction = "") {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsGenerating(true);

    try {
      const response = await fetch("/api/greetings/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: effectiveEventType,
          recipientName: draft.recipientHint,
          senderName: draft.senderHint,
          tone: draft.tone,
          details: draft.promptInput,
          refinementInstruction,
          themePreset: draft.themePreset,
        }),
      });

      const data = (await response.json()) as {
        card?: {
          title: string;
          headline: string;
          salutation: string;
          bodyMessage: string;
          signOff: string;
          suggestedSubject: string;
          accentColor?: string;
        };
        error?: string;
      };

      if (!response.ok || !data.card) {
        throw new Error(data.error || "Unable to draft greeting card.");
      }

      const generated = data.card;
      setDraft((prev) => ({
        ...prev,
        eventType: effectiveEventType,
        title: generated.title,
        headline: generated.headline,
        salutation: generated.salutation,
        bodyMessage: generated.bodyMessage,
        signOff: generated.signOff,
        suggestedSubject: generated.suggestedSubject,
        accentColor: generated.accentColor || prev.accentColor,
      }));
      setSuccessMsg(
        refinementInstruction
          ? "Draft refined. Review the stationery preview or fine-tune the copy."
          : "Draft ready. Review the card preview, adjust copy if needed, and save."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function saveCurrentDraft(): Promise<GreetingCardRecord | null> {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    try {
      const payload = {
        ...draft,
        eventType: effectiveEventType,
      };

      const isUpdate = Boolean(draft.id);
      const url = isUpdate ? `/api/greetings/${draft.id}` : "/api/greetings";
      const method = isUpdate ? "PATCH" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        card?: GreetingCardRecord;
        error?: string;
      };

      if (!response.ok || !data.card) {
        throw new Error(data.error || "Could not save greeting card.");
      }

      setDraft({
        ...data.card,
        themePreset: data.card.themePreset as ThemePresetId,
      });
      onCardSaved(data.card);
      setSuccessMsg(
        isUpdate
          ? "Card updated in your stationery archive."
          : "Card saved to your archive and ready to import in Email Dispatch."
      );
      return data.card;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Save failed.");
      return null;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSaveAndUseInEmail() {
    const saved = await saveCurrentDraft();
    if (saved) {
      onUseInEmail(saved);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/greetings/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to delete card.");
      }
      if (draft.id === id) {
        setDraft(createEmptyDraft());
      }
      onCardDeleted(id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  }

  function handleSelectTheme(presetId: ThemePresetId) {
    const theme = CARD_THEMES[presetId];
    setDraft((prev) => ({
      ...prev,
      themePreset: presetId,
      accentColor: theme.accentColor,
    }));
  }

  function handleLoadIntoEditor(card: GreetingCardRecord) {
    setDraft({
      ...card,
      themePreset: card.themePreset as ThemePresetId,
    });
    setCustomEvent("");
    setInspectorTab("copy");
    setSuccessMsg(`Editing "${card.title}".`);
    setErrorMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredCards = cards.filter((card) => {
    const matchesEvent = filterEvent === "All" || card.eventType === filterEvent;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      card.title.toLowerCase().includes(q) ||
      card.headline.toLowerCase().includes(q) ||
      card.bodyMessage.toLowerCase().includes(q) ||
      card.eventType.toLowerCase().includes(q);
    return matchesEvent && matchesQuery;
  });

  const uniqueEvents = Array.from(new Set(cards.map((c) => c.eventType)));

  return (
    <div className="space-y-12">
      {/* Studio Workspace */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: Unified Studio Inspector */}
        <div className="rounded-2xl border border-[#E5DFD3] bg-white shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)] lg:col-span-5">
          {/* Inspector Header & Tabs */}
          <div className="border-b border-[#EFEAE0] px-6 pt-5 pb-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                  Card Atelier
                </p>
                <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                  Compose Greeting
                </h2>
              </div>
              {draft.id ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(createEmptyDraft());
                    setSuccessMsg(null);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#171614] transition hover:bg-[#F2EDE4]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Card
                </button>
              ) : null}
            </div>

            <div className="mt-4 grid grid-cols-2 rounded-xl bg-[#F5F2EC] p-1">
              <button
                type="button"
                onClick={() => setInspectorTab("compose")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  inspectorTab === "compose"
                    ? "bg-white text-[#171614] shadow-xs"
                    : "text-[#6D675E] hover:text-[#171614]"
                }`}
              >
                Occasion &amp; Style
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("copy")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  inspectorTab === "copy"
                    ? "bg-white text-[#171614] shadow-xs"
                    : "text-[#6D675E] hover:text-[#171614]"
                }`}
              >
                Edit Card Copy
              </button>
            </div>
          </div>

          <div className="p-6">
            {!geminiConfigured && inspectorTab === "compose" ? (
              <div className="mb-5 rounded-xl border border-[#E6D5B8] bg-[#FDF8EF] px-4 py-3 text-xs leading-relaxed text-[#7C4A15]">
                <span className="font-semibold">Manual mode:</span> Add{" "}
                <code className="font-mono-meta rounded bg-[#F5E6CC] px-1 py-0.5">
                  GEMINI_API_KEY
                </code>{" "}
                in <code className="font-mono-meta">.env</code> to enable automated
                drafting, or write directly in <strong>Edit Card Copy</strong>.
              </div>
            ) : null}

            {inspectorTab === "compose" ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Occasion
                    </label>
                    <select
                      value={
                        EVENT_TYPES.includes(
                          draft.eventType as (typeof EVENT_TYPES)[number]
                        )
                          ? draft.eventType
                          : "Custom Event"
                      }
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, eventType: e.target.value }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] bg-white px-3 py-2 text-sm text-[#171614] transition focus:border-[#171614] focus:outline-none"
                    >
                      {EVENT_TYPES.map((evt) => (
                        <option key={evt} value={evt}>
                          {evt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Voice &amp; Tone
                    </label>
                    <select
                      value={draft.tone}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, tone: e.target.value }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] bg-white px-3 py-2 text-sm text-[#171614] transition focus:border-[#171614] focus:outline-none"
                    >
                      {GREETING_TONES.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {draft.eventType === "Custom Event" ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Custom Occasion Title
                    </label>
                    <input
                      type="text"
                      value={customEvent}
                      onChange={(e) => setCustomEvent(e.target.value)}
                      placeholder="e.g., Promotion, Housewarming, Diwali..."
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Recipient Name
                    </label>
                    <input
                      type="text"
                      value={draft.recipientHint}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          recipientHint: e.target.value,
                        }))
                      }
                      placeholder="Optional (e.g., Aarav)"
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      From
                    </label>
                    <input
                      type="text"
                      value={draft.senderHint}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, senderHint: e.target.value }))
                      }
                      placeholder="Optional (e.g., Shruti)"
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Personal Context &amp; Notes
                  </label>
                  <textarea
                    rows={3}
                    value={draft.promptInput}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, promptInput: e.target.value }))
                    }
                    placeholder="Add shared memories, inside jokes, or wishes you want included..."
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Paper Stock &amp; Ink
                    </label>
                    <span className="text-[11px] text-[#78716C]">
                      {CARD_THEMES[draft.themePreset]?.name}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    {Object.values(CARD_THEMES).map((theme) => {
                      const selected = draft.themePreset === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => handleSelectTheme(theme.id)}
                          title={`${theme.name} — ${theme.badge}`}
                          className={`group relative flex h-10 w-10 items-center justify-center rounded-full border transition ${
                            selected
                              ? "border-[#171614] ring-2 ring-[#171614]/20 scale-105"
                              : "border-[#DCD5C7] hover:border-[#8C8478]"
                          }`}
                          style={{ backgroundColor: theme.outerBg }}
                        >
                          <span
                            className="h-5 w-5 rounded-full shadow-xs"
                            style={{ backgroundColor: theme.accentColor }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleGenerate("")}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#171614] px-4 py-3 text-sm font-semibold text-[#FAF8F5] shadow-xs transition hover:bg-[#2E2B27] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Drafting with Gemini...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 text-[#E6C78A]" />
                        Draft Greeting with Gemini
                      </>
                    )}
                  </button>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#78716C]">
                      Refine tone:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {["Warmer", "More concise", "More celebratory"].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={isGenerating}
                          onClick={() => handleGenerate(`Make it ${chip.toLowerCase()}`)}
                          className="inline-flex items-center gap-1 rounded-full border border-[#E5DFD3] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#4F4A43] transition hover:border-[#C9C0B0] hover:bg-[#F2EDE4] disabled:opacity-50"
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Archive Title
                  </label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Card Headline
                  </label>
                  <input
                    type="text"
                    value={draft.headline}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, headline: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Salutation
                  </label>
                  <input
                    type="text"
                    value={draft.salutation}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, salutation: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Message Body
                  </label>
                  <textarea
                    rows={5}
                    value={draft.bodyMessage}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, bodyMessage: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm leading-relaxed text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Sign-Off
                    </label>
                    <input
                      type="text"
                      value={draft.signOff}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, signOff: e.target.value }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Default Email Subject
                    </label>
                    <input
                      type="text"
                      value={draft.suggestedSubject}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          suggestedSubject: e.target.value,
                        }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Stationery Stage & Save Actions */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-[#E5DFD3] bg-white p-5 sm:p-6 shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)]">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                  Live Proof
                </p>
                <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                  {draft.title || "Stationery Preview"}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={saveCurrentDraft}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD5C7] bg-white px-4 py-2 text-xs font-semibold text-[#171614] transition hover:bg-[#FAF8F5] disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {draft.id ? "Update Archive" : "Save to Archive"}
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveAndUseInEmail}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#881D2B] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#6F1622] disabled:opacity-50"
                >
                  Save &amp; Dispatch
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {errorMsg ? (
              <div className="mb-4 rounded-xl border border-[#E8C5C9] bg-[#FDF2F3] px-4 py-2.5 text-xs font-medium text-[#881D2B]">
                {errorMsg}
              </div>
            ) : null}

            {successMsg ? (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#C6DBC9] bg-[#F2F8F3] px-4 py-2.5 text-xs font-medium text-[#275340]">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>{successMsg}</span>
              </div>
            ) : null}

            <CardPreviewCanvas
              card={{
                ...draft,
                eventType: effectiveEventType,
              }}
            />
          </div>
        </div>
      </div>

      {/* Saved Stationery Archive */}
      <section className="border-t border-[#E5DFD3] pt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
              Stationery Collection
            </p>
            <h2 className="font-serif-card mt-0.5 text-2xl font-bold text-[#171614]">
              Saved Greeting Cards ({cards.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8C8478]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search archive..."
                className="rounded-xl border border-[#DCD5C7] bg-white py-2 pl-9 pr-3 text-xs text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
              />
            </div>
            <select
              value={filterEvent}
              onChange={(e) => setFilterEvent(e.target.value)}
              className="rounded-xl border border-[#DCD5C7] bg-white px-3 py-2 text-xs font-medium text-[#171614] focus:border-[#171614] focus:outline-none"
            >
              <option value="All">All Occasions</option>
              {uniqueEvents.map((evt) => (
                <option key={evt} value={evt}>
                  {evt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredCards.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#D8D0C2] bg-white/60 px-6 py-14 text-center">
            <p className="font-serif-card text-lg font-semibold text-[#171614]">
              {cards.length === 0
                ? "Your stationery archive is empty"
                : "No cards match your filter"}
            </p>
            <p className="mt-1 text-xs text-[#78716C]">
              Draft a card in the atelier above and click Save to Archive to make it
              available for email dispatch.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredCards.map((card) => {
              const theme = CARD_THEMES[card.themePreset as ThemePresetId] ?? CARD_THEMES["sunset-gold"];
              const accent = card.accentColor || theme.accentColor;

              return (
                <article
                  key={card.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E5DFD3] bg-white transition hover:border-[#C7BEB0] hover:shadow-[0_12px_28px_-12px_rgba(23,22,20,0.12)]"
                >
                  <div>
                    <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-bold uppercase tracking-[0.18em]"
                          style={{ color: accent }}
                        >
                          {card.eventType}
                        </span>
                        <span className="font-mono-meta text-[11px] text-[#8C8478]">
                          {new Date(card.updatedAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="font-serif-card mt-2.5 text-lg font-bold text-[#171614]">
                        {card.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-[#57524B]">
                        {card.headline}
                      </p>
                      <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#78716C]">
                        {card.bodyMessage}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#F0EBE1] bg-[#FAF8F5]/70 px-5 py-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLoadIntoEditor(card)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCD5C7] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171614] transition hover:bg-[#F2EDE4]"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === card.id}
                        onClick={() => handleDelete(card.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-[#881D2B] transition hover:bg-[#FDF2F3] disabled:opacity-50"
                      >
                        {deletingId === card.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                        Delete
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onUseInEmail(card)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#171614] px-3 py-1.5 text-xs font-semibold text-[#FAF8F5] transition hover:bg-[#2E2B27]"
                    >
                      Import &amp; Send
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
