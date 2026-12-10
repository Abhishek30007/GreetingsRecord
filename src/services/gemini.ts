import { GoogleGenAI } from "@google/genai";
import {
  generatedGreetingPayloadSchema,
  type GenerateGreetingInput,
  type GeneratedGreetingPayload,
} from "@/lib/schemas";
import { getCardTheme } from "@/lib/themes";

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

const GREETING_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Short internal label for this greeting card (3-7 words).",
    },
    headline: {
      type: "string",
      description: "Festive card banner headline (4-10 words).",
    },
    salutation: {
      type: "string",
      description: "Greeting opening line, e.g., 'Dear Aarav,' or 'Hi Maya,'.",
    },
    bodyMessage: {
      type: "string",
      description:
        "Thoughtful greeting card message (45-110 words) tailored to the event and tone.",
    },
    signOff: {
      type: "string",
      description: "Warm closing signature line, e.g., 'With love, Priya'.",
    },
    suggestedSubject: {
      type: "string",
      description: "Clear, engaging email subject line for sending this greeting card.",
    },
    accentColor: {
      type: "string",
      description: "6-digit hex color matching the occasion, e.g. #B45309.",
    },
  },
  required: [
    "title",
    "headline",
    "salutation",
    "bodyMessage",
    "signOff",
    "suggestedSubject",
  ],
};

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Calls the Google Gemini API (Interactions API) with structured JSON schema output
 * to generate a ready-to-customize greeting card for a specific event.
 */
export async function generateGreetingWithGemini(
  input: GenerateGreetingInput
): Promise<GeneratedGreetingPayload> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to your .env file and restart the server."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const theme = getCardTheme(input.themePreset);
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = [
    "You are an expert greeting card copywriter and creative director.",
    "Write authentic, emotionally resonant, event-appropriate greeting cards without clichés or filler.",
    "Return strictly valid JSON matching the requested schema.",
    "Keep bodyMessage well-paced (around 45 to 110 words) so it looks balanced inside both a greeting card and an HTML email.",
  ].join(" ");

  const promptLines = [
    `Event / Occasion: ${input.eventType}`,
    `Tone: ${input.tone}`,
    `Visual Theme Mood: ${theme.name} (${theme.badge})`,
    input.recipientName
      ? `Recipient Name: ${input.recipientName}`
      : "Recipient Name: (keep friendly and general)",
    input.senderName
      ? `Sender Name: ${input.senderName}`
      : "Sender Name: (use a warm general sign-off)",
    input.details ? `Personal Details / Context: ${input.details}` : "",
    input.refinementInstruction
      ? `Refinement Request: ${input.refinementInstruction}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const interaction = await ai.interactions.create({
    model,
    system_instruction: systemInstruction,
    input: `Create a personalized greeting card based on these details:\n\n${promptLines}`,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: GREETING_RESPONSE_SCHEMA,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error("Gemini API returned an empty response.");
  }

  const parsedJson = JSON.parse(stripJsonCodeFences(rawText)) as Record<
    string,
    unknown
  >;

  const rawAccent =
    typeof parsedJson.accentColor === "string" ? parsedJson.accentColor.trim() : "";
  const safeAccent = /^#[0-9A-Fa-f]{6}$/.test(rawAccent)
    ? rawAccent
    : theme.accentColor;

  const validated = generatedGreetingPayloadSchema.parse({
    title: String(parsedJson.title ?? `${input.eventType} Greeting`).slice(0, 120),
    headline: String(parsedJson.headline ?? `Warm ${input.eventType} Wishes`).slice(
      0,
      160
    ),
    salutation: String(parsedJson.salutation ?? "Dear Friend,").slice(0, 120),
    bodyMessage: String(parsedJson.bodyMessage ?? "").slice(0, 3000),
    signOff: String(parsedJson.signOff ?? "Warmly,").slice(0, 160),
    suggestedSubject: String(
      parsedJson.suggestedSubject ?? `${input.eventType} Greetings`
    ).slice(0, 180),
    accentColor: safeAccent,
  });

  return validated;
}
