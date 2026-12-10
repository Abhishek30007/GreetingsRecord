import type { GreetingCard } from "@prisma/client";
import { escapeHtml, textToSafeHtmlBreaks } from "@/lib/sanitize";
import { getCardTheme } from "@/lib/themes";

export interface RenderedGreetingEmail {
  html: string;
  text: string;
}

export interface RenderEmailOptions {
  card: Pick<
    GreetingCard,
    | "title"
    | "eventType"
    | "headline"
    | "salutation"
    | "bodyMessage"
    | "signOff"
    | "themePreset"
    | "accentColor"
  >;
  recipientName?: string;
  senderName?: string;
  personalNote?: string;
}

/**
 * Compiles a saved GreetingCard into an editorial, email-client-safe table-based HTML
 * stationery card (inline CSS for Gmail, Outlook, and Apple Mail) plus plain-text fallback.
 */
export function renderGreetingEmail(options: RenderEmailOptions): RenderedGreetingEmail {
  const { card, recipientName, senderName, personalNote } = options;
  const theme = getCardTheme(card.themePreset);
  const accent = /^#[0-9A-Fa-f]{6}$/.test(card.accentColor)
    ? card.accentColor
    : theme.accentColor;

  const safeEvent = escapeHtml(card.eventType.toUpperCase());
  const safeHeadline = escapeHtml(card.headline);
  const safeSalutation = escapeHtml(card.salutation);
  const safeBody = textToSafeHtmlBreaks(card.bodyMessage);
  const safeSignOff = escapeHtml(card.signOff);
  const safeNote = personalNote?.trim() ? textToSafeHtmlBreaks(personalNote.trim()) : "";
  const safeSender = senderName?.trim() ? escapeHtml(senderName.trim()) : "";
  const safeRecipient = recipientName?.trim() ? escapeHtml(recipientName.trim()) : "";

  const noteBlockHtml = safeNote
    ? `
      <tr>
        <td style="padding: 0 36px 28px 36px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${theme.outerBg}; border-left: 3px solid ${accent};">
            <tr>
              <td style="padding: 14px 18px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.6; color: ${theme.bodyText};">
                <div style="font-size: 10px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: ${accent}; margin-bottom: 6px;">
                  Personal Note${safeSender ? ` from ${safeSender}` : ""}
                </div>
                ${safeNote}
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeHeadline}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: ${theme.outerBg}; -webkit-font-smoothing: antialiased;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: ${theme.outerBg}; padding: 40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 580px; background-color: ${theme.cardBg}; border: 1px solid ${theme.borderColor}; box-shadow: 0 12px 32px rgba(23, 22, 20, 0.08);">
            <tr>
              <td style="height: 6px; background-color: ${accent}; font-size: 0; line-height: 0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding: 16px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border: 1px solid ${theme.borderColor};">
                  <tr>
                    <td style="padding: 36px 36px 24px 36px; text-align: center; border-bottom: 1px solid ${theme.borderColor};">
                      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 0.2em; text-transform: uppercase; color: ${accent}; margin-bottom: 14px;">
                        ${safeEvent}
                      </div>
                      <h1 style="margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 28px; line-height: 1.25; font-weight: 700; color: ${theme.bodyText};">
                        ${safeHeadline}
                      </h1>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 32px 36px 26px 36px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: ${theme.bodyText};">
                      ${
                        safeRecipient
                          ? `<p style="margin: 0 0 10px 0; font-size: 11px; font-weight: 600; color: ${theme.mutedText}; letter-spacing: 0.1em; text-transform: uppercase;">Prepared for ${safeRecipient}</p>`
                          : ""
                      }
                      <p style="margin: 0 0 18px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 19px; font-weight: 600; color: ${theme.bodyText};">
                        ${safeSalutation}
                      </p>
                      <div style="margin: 0 0 26px 0; font-size: 15px; line-height: 1.75; color: ${theme.bodyText};">
                        ${safeBody}
                      </div>
                      <table role="presentation" cellpadding="0" cellspacing="0">
                        <tr>
                          <td style="width: 32px; border-top: 1px solid ${accent}; padding-top: 12px;"></td>
                        </tr>
                      </table>
                      <p style="margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 18px; font-style: italic; font-weight: 600; color: ${accent};">
                        ${safeSignOff}
                      </p>
                    </td>
                  </tr>

                  ${noteBlockHtml}
                </table>
              </td>
            </tr>

            <tr>
              <td style="padding: 14px 32px 22px 32px; text-align: center; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 11px; letter-spacing: 0.06em; color: ${theme.mutedText};">
                Greetings Studio Correspondence
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textParts = [
    `[${card.eventType.toUpperCase()}] ${card.headline}`,
    "",
    card.salutation,
    "",
    card.bodyMessage,
    "",
    card.signOff,
  ];

  if (personalNote?.trim()) {
    textParts.push(
      "",
      `--- Personal Note${senderName?.trim() ? ` from ${senderName.trim()}` : ""} ---`,
      personalNote.trim()
    );
  }

  return {
    html,
    text: textParts.join("\n"),
  };
}
