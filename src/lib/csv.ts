export interface ParsedCsvContact {
  rowNumber: number;
  email: string;
  name: string;
  company: string;
  eventType: string;
  notes: string;
  scheduledForRaw: string;
}

export interface CsvParseResult {
  contacts: ParsedCsvContact[];
  skippedRows: Array<{ rowNumber: number; reason: string }>;
  headers: string[];
}

/**
 * RFC-4180 compliant CSV parser handling quoted commas, escaped quotes (""),
 * UTF-8 BOM, and CRLF/LF line endings.
 */
export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field.trim());
      field = "";
    } else if (char === "\r" && next === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (char === "\n" || char === "\r") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias);
    if (idx !== -1) return idx;
  }
  return -1;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses contact CSV text into structured contact records with flexible column matching.
 * Supports headered CSVs (e.g. name,email,company,event,notes,schedule) or headerless 1-2 column CSVs.
 */
export function parseContactsCsv(csvText: string): CsvParseResult {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length === 0) {
    return { contacts: [], skippedRows: [], headers: [] };
  }

  const firstRow = rawRows[0];
  const looksLikeHeader = firstRow.some((cell) => {
    const norm = normalizeHeader(cell);
    return [
      "email",
      "emailaddress",
      "mail",
      "recipientemail",
      "name",
      "fullname",
      "firstname",
    ].includes(norm);
  });

  const headers = looksLikeHeader ? firstRow : [];
  const dataRows = looksLikeHeader ? rawRows.slice(1) : rawRows;
  const startRowNumber = looksLikeHeader ? 2 : 1;

  const emailIdx = looksLikeHeader
    ? findColumnIndex(headers, [
        "email",
        "emailaddress",
        "mail",
        "recipientemail",
        "recipient",
        "to",
      ])
    : 0;
  const nameIdx = looksLikeHeader
    ? findColumnIndex(headers, ["name", "fullname", "recipientname", "contactname"])
    : firstRow.length > 1
      ? 1
      : -1;
  const firstNameIdx = looksLikeHeader
    ? findColumnIndex(headers, ["firstname", "fname"])
    : -1;
  const lastNameIdx = looksLikeHeader
    ? findColumnIndex(headers, ["lastname", "lname"])
    : -1;
  const companyIdx = looksLikeHeader
    ? findColumnIndex(headers, ["company", "organization", "org", "team"])
    : -1;
  const eventIdx = looksLikeHeader
    ? findColumnIndex(headers, ["event", "eventtype", "occasion", "tag"])
    : -1;
  const notesIdx = looksLikeHeader
    ? findColumnIndex(headers, ["notes", "note", "personalnote", "message"])
    : -1;
  const scheduleIdx = looksLikeHeader
    ? findColumnIndex(headers, [
        "schedule",
        "scheduledfor",
        "sendat",
        "datetime",
        "date",
      ])
    : -1;

  const contacts: ParsedCsvContact[] = [];
  const skippedRows: Array<{ rowNumber: number; reason: string }> = [];
  const seenEmails = new Set<string>();

  dataRows.forEach((cells, idx) => {
    const rowNumber = startRowNumber + idx;
    const resolvedEmailIdx =
      emailIdx !== -1
        ? emailIdx
        : cells.findIndex((c) => SIMPLE_EMAIL_REGEX.test(c.trim()));

    const rawEmail =
      resolvedEmailIdx !== -1 ? (cells[resolvedEmailIdx] ?? "").trim().toLowerCase() : "";

    if (!rawEmail || !SIMPLE_EMAIL_REGEX.test(rawEmail)) {
      skippedRows.push({
        rowNumber,
        reason: rawEmail ? `Invalid email "${rawEmail}"` : "Missing email address",
      });
      return;
    }

    if (seenEmails.has(rawEmail)) {
      skippedRows.push({ rowNumber, reason: `Duplicate email "${rawEmail}"` });
      return;
    }
    seenEmails.add(rawEmail);

    let name = nameIdx !== -1 ? (cells[nameIdx] ?? "").trim() : "";
    if (!name && (firstNameIdx !== -1 || lastNameIdx !== -1)) {
      const first = firstNameIdx !== -1 ? (cells[firstNameIdx] ?? "").trim() : "";
      const last = lastNameIdx !== -1 ? (cells[lastNameIdx] ?? "").trim() : "";
      name = [first, last].filter(Boolean).join(" ");
    }

    contacts.push({
      rowNumber,
      email: rawEmail,
      name,
      company: companyIdx !== -1 ? (cells[companyIdx] ?? "").trim() : "",
      eventType: eventIdx !== -1 ? (cells[eventIdx] ?? "").trim() : "",
      notes: notesIdx !== -1 ? (cells[notesIdx] ?? "").trim() : "",
      scheduledForRaw: scheduleIdx !== -1 ? (cells[scheduleIdx] ?? "").trim() : "",
    });
  });

  return { contacts, skippedRows, headers };
}

export const SAMPLE_CONTACTS_CSV = [
  "name,email,company,event,notes",
  "Shruti Suman,shruti13suman@gmail.com,Design Team,Birthday,Wishing you a joyful year ahead!",
  "Aarav Mehta,aarav.mehta@example.com,Engineering,Anniversary,Thank you for all your support.",
  "Maya Lin,maya.lin@example.com,Product,Congratulations,Congrats on the big launch!",
].join("\n");
