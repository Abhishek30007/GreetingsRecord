"use client";

import { getCardTheme } from "@/lib/themes";
import type { CardDraft } from "@/types/greetings";

interface CardPreviewCanvasProps {
  card: Pick<
    CardDraft,
    | "eventType"
    | "headline"
    | "salutation"
    | "bodyMessage"
    | "signOff"
    | "themePreset"
    | "accentColor"
    | "recipientHint"
  >;
  compact?: boolean;
}

export function CardPreviewCanvas({ card, compact = false }: CardPreviewCanvasProps) {
  const theme = getCardTheme(card.themePreset);
  const accent = /^#[0-9A-Fa-f]{6}$/.test(card.accentColor)
    ? card.accentColor
    : theme.accentColor;

  return (
    <div
      className="bg-stationery-desk rounded-2xl border border-[#E5DFD3] p-5 sm:p-9 transition-colors"
      style={{ backgroundColor: theme.outerBg }}
    >
      <div
        className="mx-auto max-w-[520px] overflow-hidden rounded-sm shadow-[0_20px_48px_-16px_rgba(23,22,20,0.2)] transition-all"
        style={{
          backgroundColor: theme.cardBg,
          border: `1px solid ${theme.borderColor}`,
        }}
      >
        {/* Top foil accent bar */}
        <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

        {/* Inner stationery inset frame */}
        <div className={compact ? "p-3" : "p-4 sm:p-5"}>
          <div
            className={compact ? "px-5 py-6" : "px-6 py-8 sm:px-9 sm:py-10"}
            style={{ border: `1px solid ${theme.borderColor}` }}
          >
            {/* Header section */}
            <div
              className="pb-6 text-center"
              style={{ borderBottom: `1px solid ${theme.borderColor}` }}
            >
              <div className="flex items-center justify-center gap-2.5">
                <span
                  className="h-px w-6 opacity-40"
                  style={{ backgroundColor: accent }}
                />
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.22em]"
                  style={{ color: accent }}
                >
                  {card.eventType || "Celebration"}
                </span>
                <span
                  className="h-px w-6 opacity-40"
                  style={{ backgroundColor: accent }}
                />
              </div>

              <h3
                className={`font-serif-card mt-3.5 font-bold tracking-tight leading-snug ${
                  compact ? "text-xl" : "text-2xl sm:text-[30px]"
                }`}
                style={{ color: theme.bodyText }}
              >
                {card.headline || "Your Greeting Headline"}
              </h3>
            </div>

            {/* Letter body */}
            <div className={compact ? "pt-5" : "pt-7"}>
              {card.recipientHint ? (
                <p
                  className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.16em]"
                  style={{ color: theme.mutedText }}
                >
                  Prepared for {card.recipientHint}
                </p>
              ) : null}

              <p
                className="font-serif-card text-lg font-semibold"
                style={{ color: theme.bodyText }}
              >
                {card.salutation || "Dear Friend,"}
              </p>

              <p
                className={`mt-4 whitespace-pre-line leading-[1.78] ${
                  compact ? "text-sm" : "text-[15px]"
                }`}
                style={{ color: theme.bodyText }}
              >
                {card.bodyMessage ||
                  "Compose a thoughtful message on the left, or draft one instantly using the Gemini studio."}
              </p>

              <div
                className="mt-7 mb-3 h-px w-8"
                style={{ backgroundColor: accent }}
              />

              <p
                className="font-serif-card text-[17px] font-semibold italic"
                style={{ color: accent }}
              >
                {card.signOff || "Warmly,"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
