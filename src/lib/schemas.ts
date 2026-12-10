import { z } from "zod";

export const themePresetSchema = z.enum([
  "sunset-gold",
  "botanical-green",
  "midnight-navy",
  "festive-crimson",
  "minimal-ivory",
]);

export const generateGreetingRequestSchema = z.object({
  eventType: z.string().trim().min(1, "Event type is required").max(80),
  recipientName: z.string().trim().max(100).optional().default(""),
  senderName: z.string().trim().max(100).optional().default(""),
  tone: z.string().trim().min(1, "Tone is required").max(80),
  details: z.string().trim().max(1000).optional().default(""),
  refinementInstruction: z.string().trim().max(300).optional().default(""),
  themePreset: themePresetSchema.optional().default("sunset-gold"),
});

export const generatedGreetingPayloadSchema = z.object({
  title: z.string().trim().min(1).max(120),
  headline: z.string().trim().min(1).max(160),
  salutation: z.string().trim().min(1).max(120),
  bodyMessage: z.string().trim().min(1).max(3000),
  signOff: z.string().trim().min(1).max(160),
  suggestedSubject: z.string().trim().min(1).max(180),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .optional(),
});

export const saveGreetingCardSchema = z.object({
  title: z.string().trim().min(1, "Card title is required").max(120),
  eventType: z.string().trim().min(1, "Event type is required").max(80),
  tone: z.string().trim().min(1, "Tone is required").max(80),
  headline: z.string().trim().min(1, "Headline is required").max(160),
  salutation: z.string().trim().min(1, "Salutation is required").max(120),
  bodyMessage: z.string().trim().min(1, "Message is required").max(3000),
  signOff: z.string().trim().min(1, "Sign-off is required").max(160),
  suggestedSubject: z.string().trim().min(1, "Suggested subject is required").max(180),
  themePreset: themePresetSchema.default("sunset-gold"),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#D97706"),
  recipientHint: z.string().trim().max(100).optional().default(""),
  senderHint: z.string().trim().max(100).optional().default(""),
  promptInput: z.string().trim().max(1500).optional().default(""),
});

export const updateGreetingCardSchema = saveGreetingCardSchema.partial();

export const emailPreviewRequestSchema = z.object({
  greetingCardId: z.string().trim().min(1, "Please import a greeting card first"),
  recipientName: z.string().trim().max(120).optional().default(""),
  senderName: z.string().trim().max(120).optional().default(""),
  personalNote: z.string().trim().max(1000).optional().default(""),
});

export const sendEmailRequestSchema = z.object({
  greetingCardId: z.string().trim().min(1, "Please import a greeting card first"),
  idempotencyKey: z.string().trim().min(8).max(120),
  recipientEmail: z.string().trim().email("Enter a valid recipient email address"),
  recipientName: z.string().trim().max(120).optional().default(""),
  senderName: z.string().trim().max(120).optional().default(""),
  subject: z.string().trim().min(1, "Email subject is required").max(200),
  personalNote: z.string().trim().max(1000).optional().default(""),
});

export type GenerateGreetingInput = z.infer<typeof generateGreetingRequestSchema>;
export type GeneratedGreetingPayload = z.infer<typeof generatedGreetingPayloadSchema>;
export type SaveGreetingCardInput = z.infer<typeof saveGreetingCardSchema>;
export type SendEmailInput = z.infer<typeof sendEmailRequestSchema>;
