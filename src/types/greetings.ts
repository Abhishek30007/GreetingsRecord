import type { ThemePresetId } from "@/lib/themes";

export interface CardDraft {
  id?: string;
  title: string;
  eventType: string;
  tone: string;
  headline: string;
  salutation: string;
  bodyMessage: string;
  signOff: string;
  suggestedSubject: string;
  themePreset: ThemePresetId;
  accentColor: string;
  recipientHint: string;
  senderHint: string;
  promptInput: string;
}

export interface GreetingCardRecord extends CardDraft {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailDeliveryRecord {
  id: string;
  greetingCardId: string | null;
  cardTitleSnapshot: string;
  idempotencyKey: string;
  recipientEmail: string;
  recipientName: string;
  senderName: string;
  subject: string;
  personalNote: string;
  renderedHtmlSnapshot: string;
  status: "sent" | "preview_sent" | "failed" | string;
  provider: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
}

export interface SystemStatus {
  geminiConfigured: boolean;
  geminiModel: string;
  emailProvider: "resend" | "smtp" | "preview";
}
