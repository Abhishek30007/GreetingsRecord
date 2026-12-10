const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escapes special HTML characters to prevent XSS/injection inside email templates. */
export function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/** Converts plain text with newlines into safe HTML paragraphs/line breaks. */
export function textToSafeHtmlBreaks(input: string): string {
  return escapeHtml(input).replace(/\r?\n/g, "<br />");
}

/** Strips CR/LF from email header strings such as Subject or sender names to block header injection. */
export function sanitizeHeaderValue(input: string): string {
  return input.replace(/[\r\n]+/g, " ").trim();
}
