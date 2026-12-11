"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  Plus,
  Search,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { parseContactsCsv, SAMPLE_CONTACTS_CSV } from "@/lib/csv";
import type {
  ContactRecord,
  EmailDeliveryRecord,
  GreetingCardRecord,
  SystemStatus,
} from "@/types/greetings";

interface BulkCsvSchedulerProps {
  importedCard: GreetingCardRecord | null;
  contacts: ContactRecord[];
  emailProvider: SystemStatus["emailProvider"];
  onOpenImporter: () => void;
  onContactsUpdated: (contacts: ContactRecord[]) => void;
  onDeliveriesCreated: (deliveries: EmailDeliveryRecord[]) => void;
  onGoToStudio: () => void;
}

function toLocalDatetimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultScheduleDateTime(): string {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  d.setSeconds(0, 0);
  return toLocalDatetimeInputValue(d);
}

export function BulkCsvScheduler({
  importedCard,
  contacts,
  emailProvider,
  onOpenImporter,
  onContactsUpdated,
  onDeliveriesCreated,
  onGoToStudio,
}: BulkCsvSchedulerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [senderName, setSenderName] = useState(
    importedCard?.senderHint || ""
  );
  const [subject, setSubject] = useState(
    importedCard?.suggestedSubject || importedCard?.headline || ""
  );
  const [defaultPersonalNote, setDefaultPersonalNote] = useState("");
  const [lastCardId, setLastCardId] = useState<string | null>(
    importedCard?.id ?? null
  );

  if (importedCard && importedCard.id !== lastCardId) {
    setLastCardId(importedCard.id);
    setSubject(importedCard.suggestedSubject || importedCard.headline);
    if (!senderName && importedCard.senderHint) {
      setSenderName(importedCard.senderHint);
    }
  }

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(contacts.map((c) => c.id))
  );
  const [perContactTime, setPerContactTime] = useState<Record<string, string>>(
    {}
  );
  const [bulkTime, setBulkTime] = useState<string>(defaultScheduleDateTime);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const [quickName, setQuickName] = useState("");
  const [quickEmail, setQuickEmail] = useState("");

  const [isImporting, setIsImporting] = useState(false);
  const [isDeletingContacts, setIsDeletingContacts] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.email.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.eventType.toLowerCase().includes(q)
    );
  }, [contacts, searchQuery]);

  const selectedContacts = useMemo(
    () => contacts.filter((c) => selectedIds.has(c.id)),
    [contacts, selectedIds]
  );

  async function processCsvFile(file: File) {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsImporting(true);

    try {
      const text = await file.text();
      const parsed = parseContactsCsv(text);

      if (parsed.contacts.length === 0) {
        throw new Error(
          parsed.skippedRows[0]?.reason ||
            "No valid email contacts found in the CSV file."
        );
      }

      const res = await fetch("/api/contacts/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          importBatch: file.name,
          contacts: parsed.contacts.map((c) => ({
            email: c.email,
            name: c.name,
            company: c.company,
            eventType: c.eventType,
            notes: c.notes,
          })),
        }),
      });

      const data = (await res.json()) as {
        contacts?: ContactRecord[];
        createdCount?: number;
        updatedCount?: number;
        skippedCount?: number;
        error?: string;
      };

      if (!res.ok || !data.contacts) {
        throw new Error(data.error || "Failed to import contacts.");
      }

      const listRes = await fetch("/api/contacts");
      const listData = (await listRes.json()) as { contacts?: ContactRecord[] };
      const refreshed = listData.contacts ?? data.contacts;
      onContactsUpdated(refreshed);

      const importedIds = new Set(data.contacts.map((c) => c.id));
      setSelectedIds((prev) => new Set([...prev, ...importedIds]));

      // Prefill schedule times if CSV included a valid schedule column
      const scheduleUpdates: Record<string, string> = {};
      for (const csvRow of parsed.contacts) {
        if (!csvRow.scheduledForRaw) continue;
        const parsedDate = new Date(csvRow.scheduledForRaw);
        if (Number.isNaN(parsedDate.getTime())) continue;
        const matched = data.contacts.find((c) => c.email === csvRow.email);
        if (matched) {
          scheduleUpdates[matched.id] = toLocalDatetimeInputValue(parsedDate);
        }
      }
      if (Object.keys(scheduleUpdates).length > 0) {
        setPerContactTime((prev) => ({ ...prev, ...scheduleUpdates }));
      }

      const totalSkipped = parsed.skippedRows.length + (data.skippedCount ?? 0);
      setStatusMessage(
        `Imported ${data.createdCount ?? 0} new and updated ${
          data.updatedCount ?? 0
        } existing contacts from "${file.name}"${
          totalSkipped > 0 ? ` (${totalSkipped} invalid/duplicate rows skipped)` : ""
        }.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to parse CSV file."
      );
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickEmail.trim()) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setIsImporting(true);

    try {
      const res = await fetch("/api/contacts/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          importBatch: "Manual Entry",
          contacts: [{ email: quickEmail.trim(), name: quickName.trim() }],
        }),
      });
      const data = (await res.json()) as {
        contacts?: ContactRecord[];
        error?: string;
      };
      if (!res.ok || !data.contacts) {
        throw new Error(data.error || "Could not add contact.");
      }

      const listRes = await fetch("/api/contacts");
      const listData = (await listRes.json()) as { contacts?: ContactRecord[] };
      const refreshed = listData.contacts ?? data.contacts;
      onContactsUpdated(refreshed);

      const newId = data.contacts[0]?.id;
      if (newId) {
        setSelectedIds((prev) => new Set([...prev, newId]));
      }
      setQuickEmail("");
      setQuickName("");
      setStatusMessage("Contact added to your directory.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Add failed.");
    } finally {
      setIsImporting(false);
    }
  }

  async function handleDeleteContacts(ids: string[]) {
    if (ids.length === 0) return;
    setIsDeletingContacts(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/contacts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || "Failed to delete contacts.");
      }

      const remaining = contacts.filter((c) => !ids.includes(c.id));
      onContactsUpdated(remaining);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setIsDeletingContacts(false);
    }
  }

  function handleDownloadSampleCsv() {
    const blob = new Blob([SAMPLE_CONTACTS_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "greetings-contacts-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleApplyBulkTimeToSelected() {
    if (!bulkTime) {
      setErrorMessage("Choose a date and time first.");
      return;
    }
    if (selectedIds.size === 0) {
      setErrorMessage("Select at least one contact below.");
      return;
    }
    setErrorMessage(null);
    setPerContactTime((prev) => {
      const next = { ...prev };
      selectedIds.forEach((id) => {
        next[id] = bulkTime;
      });
      return next;
    });
    setStatusMessage(
      `Applied schedule (${new Date(bulkTime).toLocaleString()}) to ${
        selectedIds.size
      } selected contact${selectedIds.size === 1 ? "" : "s"}.`
    );
  }

  function setQuickBulkPreset(minutesFromNow: number) {
    const target = new Date(Date.now() + minutesFromNow * 60 * 1000);
    target.setSeconds(0, 0);
    setBulkTime(toLocalDatetimeInputValue(target));
  }

  function toggleSelectAllVisible() {
    const visibleIds = filteredContacts.map((c) => c.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  async function handleSubmitSchedule(sendImmediately: boolean) {
    if (!importedCard) {
      setErrorMessage("Please import a greeting card first.");
      return;
    }
    if (!subject.trim()) {
      setErrorMessage("Please enter an email subject line.");
      return;
    }
    if (selectedContacts.length === 0) {
      setErrorMessage("Select at least one contact from the table below.");
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);

    const items = [];
    for (const c of selectedContacts) {
      const rawLocal = perContactTime[c.id] || bulkTime;
      if (!sendImmediately && !rawLocal) {
        setErrorMessage(
          `Set a schedule time for ${c.email} (or apply a bulk time).`
        );
        return;
      }

      let isoDate: string | undefined;
      if (!sendImmediately && rawLocal) {
        const d = new Date(rawLocal);
        if (Number.isNaN(d.getTime())) {
          setErrorMessage(`Invalid date/time for ${c.email}.`);
          return;
        }
        isoDate = d.toISOString();
      }

      items.push({
        contactId: c.id,
        recipientEmail: c.email,
        recipientName: c.name,
        personalNote: c.notes || defaultPersonalNote,
        ...(isoDate ? { scheduledFor: isoDate } : {}),
      });
    }

    setIsScheduling(true);
    try {
      const res = await fetch("/api/emails/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          greetingCardId: importedCard.id,
          senderName,
          subject,
          defaultPersonalNote,
          sendImmediately,
          items,
        }),
      });

      const data = (await res.json()) as {
        deliveries?: EmailDeliveryRecord[];
        error?: string;
      };

      if (!res.ok || !data.deliveries) {
        throw new Error(data.error || "Failed to schedule greeting emails.");
      }

      onDeliveriesCreated(data.deliveries);
      const scheduledCount = data.deliveries.filter(
        (d) => d.status === "scheduled"
      ).length;
      const sentCount = data.deliveries.length - scheduledCount;

      if (sendImmediately) {
        setStatusMessage(
          `Processed ${data.deliveries.length} greeting email${
            data.deliveries.length === 1 ? "" : "s"
          }${emailProvider === "preview" ? " (Sandbox Preview)" : ""}.`
        );
      } else {
        setStatusMessage(
          `Queued ${scheduledCount} scheduled email${
            scheduledCount === 1 ? "" : "s"
          }${
            sentCount > 0
              ? ` and immediately dispatched ${sentCount} due item${
                  sentCount === 1 ? "" : "s"
                }`
              : ""
          }. See the Correspondence Log below.`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to schedule emails."
      );
    } finally {
      setIsScheduling(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Top Grid: Attached Card + CSV Upload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Card & Campaign Metadata */}
        <div className="rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)] lg:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                Step 1 — Stationery &amp; Subject
              </p>
              <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                Card for Bulk Dispatch
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenImporter}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD5C7] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#171614] transition hover:bg-[#F2EDE4]"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              {importedCard ? "Switch Card" : "Import Card"}
            </button>
          </div>

          {importedCard ? (
            <div className="mt-4 overflow-hidden rounded-xl border border-[#E5DFD3] bg-[#FAF8F5]">
              <div
                className="h-1.5 w-full"
                style={{
                  backgroundColor: importedCard.accentColor || "#881D2B",
                }}
              />
              <div className="px-4 py-3">
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.18em]"
                  style={{
                    color: importedCard.accentColor || "#881D2B",
                  }}
                >
                  {importedCard.eventType}
                </span>
                <p className="font-serif-card mt-1 text-base font-bold text-[#171614]">
                  {importedCard.title}
                </p>
                <p className="text-xs text-[#6D675E]">{importedCard.headline}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-[#D8D0C2] bg-[#FAF8F5] p-5 text-center">
              <p className="text-xs font-medium text-[#57524B]">
                No greeting card selected yet.
              </p>
              <button
                type="button"
                onClick={onGoToStudio}
                className="mt-2 text-xs font-semibold text-[#881D2B] hover:underline"
              >
                ← Create one in Greeting Atelier
              </button>
            </div>
          )}

          <div className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#3F3B36]">
                Sender Display Name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g., Shruti"
                className="mt-1 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#3F3B36]">
                  Subject Line *
                </label>
                <span className="text-[11px] text-[#78716C]">
                  Tip: use <code className="font-mono-meta">{"{name}"}</code> to
                  personalize
                </span>
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Warm Birthday Wishes, {name}!"
                className="mt-1 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#3F3B36]">
                Default Personal Note (used if CSV row has no note)
              </label>
              <textarea
                rows={2}
                value={defaultPersonalNote}
                onChange={(e) => setDefaultPersonalNote(e.target.value)}
                placeholder="Optional note appended below each card..."
                className="mt-1 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Right: Bulk CSV Importer */}
        <div className="rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                Step 2 — Bulk Contact Import
              </p>
              <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                Upload Contacts CSV
              </h2>
            </div>

            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCD5C7] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#171614] transition hover:bg-[#F2EDE4]"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </button>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processCsvFile(file);
            }}
            className={`mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
              isDragging
                ? "border-[#171614] bg-[#F2EDE4]"
                : "border-[#D8D0C2] bg-[#FAF8F5] hover:border-[#ABA292]"
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCD5C7] bg-white text-[#57524B]">
              {isImporting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-5 w-5" />
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-[#171614]">
              Drop a <code className="font-mono-meta">.csv</code> file here, or
              browse
            </p>
            <p className="mt-1 max-w-md text-xs text-[#78716C]">
              Supports columns like <code className="font-mono-meta">email</code>,{" "}
              <code className="font-mono-meta">name</code>,{" "}
              <code className="font-mono-meta">company</code>,{" "}
              <code className="font-mono-meta">event</code>,{" "}
              <code className="font-mono-meta">notes</code>, and optional{" "}
              <code className="font-mono-meta">schedule</code>.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processCsvFile(file);
              }}
            />
            <button
              type="button"
              disabled={isImporting}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#171614] px-4 py-2 text-xs font-semibold text-[#FAF8F5] transition hover:bg-[#2E2B27] disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Choose CSV File
            </button>
          </div>

          {/* Quick Single Contact Add */}
          <form
            onSubmit={handleQuickAdd}
            className="mt-5 flex flex-wrap items-end gap-2.5 border-t border-[#EFEAE0] pt-4"
          >
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[11px] font-semibold text-[#57524B]">
                Quick Add Name
              </label>
              <input
                type="text"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Contact name"
                className="mt-1 w-full rounded-lg border border-[#DCD5C7] px-3 py-1.5 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold text-[#57524B]">
                Quick Add Email *
              </label>
              <input
                type="email"
                required
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                placeholder="contact@example.com"
                className="mt-1 w-full rounded-lg border border-[#DCD5C7] px-3 py-1.5 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isImporting}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCD5C7] bg-white px-3 py-1.5 text-xs font-semibold text-[#171614] transition hover:bg-[#FAF8F5]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>
        </div>
      </div>

      {/* Step 3: Contacts Directory & Scheduling Controls */}
      <div className="rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)]">
        <div className="flex flex-col gap-4 border-b border-[#EFEAE0] pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
              Step 3 — Individual or Batch Scheduling
            </p>
            <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
              Imported Contacts ({contacts.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Set a time per contact row below, or apply one shared schedule time to
              all selected contacts at once.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8C8478]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contacts..."
                className="rounded-xl border border-[#DCD5C7] bg-[#FAF8F5] py-2 pl-9 pr-3 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
              />
            </div>
            {selectedIds.size > 0 ? (
              <button
                type="button"
                disabled={isDeletingContacts}
                onClick={() => handleDeleteContacts(Array.from(selectedIds))}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E8C5C9] bg-[#FDF2F3] px-3 py-2 text-xs font-semibold text-[#881D2B] transition hover:bg-[#F9E3E6] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Selected ({selectedIds.size})
              </button>
            ) : null}
          </div>
        </div>

        {/* Whole-Batch Schedule Bar */}
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-[#E5DFD3] bg-[#FAF8F5] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171614]">
              <CalendarClock className="h-4 w-4 text-[#881D2B]" />
              <span>Batch Schedule Time:</span>
            </div>
            <input
              type="datetime-local"
              value={bulkTime}
              onChange={(e) => setBulkTime(e.target.value)}
              className="rounded-lg border border-[#DCD5C7] bg-white px-3 py-1.5 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleApplyBulkTimeToSelected}
              className="rounded-lg border border-[#171614] bg-white px-3 py-1.5 text-xs font-semibold text-[#171614] transition hover:bg-[#171614] hover:text-white"
            >
              Apply to Selected ({selectedIds.size})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#78716C]">Quick presets:</span>
            {[
              { label: "+15 min", mins: 15 },
              { label: "+1 hour", mins: 60 },
              { label: "+24 hours", mins: 1440 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setQuickBulkPreset(p.mins)}
                className="rounded-full border border-[#DCD5C7] bg-white px-2.5 py-1 text-[11px] font-medium text-[#4F4A43] transition hover:bg-[#F2EDE4]"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {errorMessage ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#E8C5C9] bg-[#FDF2F3] px-4 py-2.5 text-xs font-medium text-[#881D2B]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#C6DBC9] bg-[#F2F8F3] px-4 py-2.5 text-xs font-medium text-[#275340]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {filteredContacts.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-[#D8D0C2] bg-[#FAF8F5] px-6 py-10 text-center text-xs text-[#78716C]">
            {contacts.length === 0
              ? "No contacts imported yet. Upload a .csv file or add a contact above."
              : "No contacts match your search."}
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-[#EFEAE0]">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFEAE0] bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#78716C]">
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={
                        filteredContacts.length > 0 &&
                        filteredContacts.every((c) => selectedIds.has(c.id))
                      }
                      onChange={toggleSelectAllVisible}
                      aria-label="Select all contacts"
                      className="h-4 w-4 accent-[#171614]"
                    />
                  </th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Context / Tag</th>
                  <th className="px-4 py-3">Per-Email Schedule Time</th>
                  <th className="px-4 py-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE4]">
                {filteredContacts.map((contact) => {
                  const checked = selectedIds.has(contact.id);
                  const rowTime = perContactTime[contact.id] ?? "";

                  return (
                    <tr
                      key={contact.id}
                      className={
                        checked ? "bg-[#FAF8F5]/60" : "hover:bg-[#FAF8F5]/40"
                      }
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(contact.id)) {
                                next.delete(contact.id);
                              } else {
                                next.add(contact.id);
                              }
                              return next;
                            });
                          }}
                          className="h-4 w-4 accent-[#171614]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#171614]">
                          {contact.name || "(No name)"}
                        </div>
                        <div className="font-mono-meta text-[11px] text-[#6D675E]">
                          {contact.email}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#6D675E]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {contact.eventType ? (
                            <span className="rounded-full border border-[#DCD5C7] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#171614]">
                              {contact.eventType}
                            </span>
                          ) : null}
                          {contact.company ? (
                            <span className="text-[11px] text-[#78716C]">
                              {contact.company}
                            </span>
                          ) : null}
                        </div>
                        {contact.notes ? (
                          <div className="mt-1 line-clamp-1 text-[11px] text-[#8C8478]">
                            {contact.notes}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="datetime-local"
                          value={rowTime || bulkTime}
                          onChange={(e) =>
                            setPerContactTime((prev) => ({
                              ...prev,
                              [contact.id]: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-[#DCD5C7] bg-white px-2.5 py-1.5 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteContacts([contact.id])}
                          className="rounded-lg p-1.5 text-[#881D2B] transition hover:bg-[#FDF2F3]"
                          title="Remove contact"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom Dispatch Bar */}
        <div className="mt-5 flex flex-col gap-3 border-t border-[#EFEAE0] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[#78716C]">
            Scheduled emails are checked automatically every ~15 minutes by Vercel
            Schedules (or immediately via <strong>Dispatch Due Now</strong> below).
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isScheduling || selectedContacts.length === 0 || !importedCard}
              onClick={() => handleSubmitSchedule(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#171614] bg-white px-4 py-2.5 text-xs font-semibold text-[#171614] transition hover:bg-[#FAF8F5] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send Selected Now ({selectedContacts.length})
            </button>
            <button
              type="button"
              disabled={isScheduling || selectedContacts.length === 0 || !importedCard}
              onClick={() => handleSubmitSchedule(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#881D2B] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#6F1622] disabled:opacity-50"
            >
              {isScheduling ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Scheduling...
                </>
              ) : (
                <>
                  <CalendarClock className="h-3.5 w-3.5" />
                  Schedule Selected ({selectedContacts.length})
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
