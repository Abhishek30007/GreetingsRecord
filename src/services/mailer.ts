import nodemailer from "nodemailer";
import { sanitizeHeaderValue } from "@/lib/sanitize";

export type EmailProviderType = "resend" | "smtp" | "preview";

export interface SendMailParams {
  toEmail: string;
  toName?: string;
  senderName?: string;
  subject: string;
  html: string;
  text: string;
}

export interface SendMailResult {
  provider: EmailProviderType;
  status: "sent" | "preview_sent";
  providerMessageId: string;
}

export function getActiveEmailProvider(): EmailProviderType {
  const configured = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (configured === "resend") return "resend";
  if (configured === "smtp") return "smtp";
  return "preview";
}

function buildFromAddress(senderName?: string): string {
  const baseFrom =
    process.env.EMAIL_FROM?.trim() || "Greetings Studio <greetings@example.com>";
  const cleanSender = senderName ? sanitizeHeaderValue(senderName) : "";
  if (!cleanSender) return baseFrom;

  const emailMatch = baseFrom.match(/<([^>]+)>/);
  const emailAddress = emailMatch ? emailMatch[1] : baseFrom;
  return `"${cleanSender.replace(/"/g, "")}" <${emailAddress}>`;
}

/**
 * Dispatches an email through the configured provider adapter:
 * - "resend": Resend REST API
 * - "smtp": Nodemailer SMTP transport
 * - "preview": Local sandbox mode when no external email credentials are set
 */
export async function sendGreetingMail(params: SendMailParams): Promise<SendMailResult> {
  const provider = getActiveEmailProvider();
  const cleanSubject = sanitizeHeaderValue(params.subject);
  const from = buildFromAddress(params.senderName);
  const to = params.toName
    ? `"${sanitizeHeaderValue(params.toName).replace(/"/g, "")}" <${params.toEmail}>`
    : params.toEmail;

  if (provider === "resend") {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "RESEND_API_KEY is missing while EMAIL_PROVIDER=resend. Add it to .env or switch EMAIL_PROVIDER=preview."
      );
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.toEmail],
        subject: cleanSubject,
        html: params.html,
        text: params.text,
      }),
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      throw new Error(data.message || `Resend API error (${res.status})`);
    }

    return {
      provider: "resend",
      status: "sent",
      providerMessageId: data.id || `resend_${Date.now()}`,
    };
  }

  if (provider === "smtp") {
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT || "587");
    const secure = process.env.SMTP_SECURE === "true";
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();

    if (!host || !user || !pass) {
      throw new Error(
        "SMTP configuration is incomplete (SMTP_HOST, SMTP_USER, SMTP_PASS required when EMAIL_PROVIDER=smtp)."
      );
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    const info = await transporter.sendMail({
      from,
      to,
      subject: cleanSubject,
      html: params.html,
      text: params.text,
    });

    return {
      provider: "smtp",
      status: "sent",
      providerMessageId: info.messageId || `smtp_${Date.now()}`,
    };
  }

  // Local preview mode: generates a deterministic receipt without external SMTP/API calls.
  return {
    provider: "preview",
    status: "preview_sent",
    providerMessageId: `preview_${crypto.randomUUID()}`,
  };
}
