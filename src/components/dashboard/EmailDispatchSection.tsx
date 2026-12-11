"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FolderOpen,
  Loader2,
  Mail,
  Play,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import type {
  ContactRecord,
  EmailDeliveryRecord,
  GreetingCardRecord,
  SystemStatus,
} from "@/types/greetings";
import { BulkCsvScheduler } from "./BulkCsvScheduler";
import { GreetingImporterModal } from "./GreetingImporterModal";

interface EmailDispatchSectionProps {
  cards: GreetingCardRecord[];
  contacts: ContactRecord[];
  importedCard: GreetingCardRecord | null;
  deliveries: EmailDeliveryRecord[];
  emailProvider: SystemStatus["emailProvider"];
  onSelectCard: (card: GreetingCardRecord) => void;
  onContactsUpdated: (contacts: ContactRecord[]) => void;
  onGoToStudio: () => void;
  onDeliveryRecorded: (delivery: EmailDeliveryRecord) => void;
  onDeliveriesReplaced: (deliveries: EmailDeliveryRecord[]) => void;
}

export function EmailDispatchSection({
  cards,
  contacts,
  importedCard,
  deliveries,
  emailProvider,
  onSelectCard,
  onContactsUpdated,
  onGoToStudio,
  onDeliveryRecorded,
  onDeliveriesReplaced,
}: EmailDispatchSectionProps) {
  const [dispatchMode, setDispatchMode] = useState<"single" | "bulk">("single");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [senderName, setSenderName] = useState("");
  const [subject, setSubject] = useState("");
  const [personalNote, setPersonalNote] = useState("");
  const [singleScheduleAt, setSingleScheduleAt] = useState("");
  const [isImporterOpen, setIsImporterOpen] = useState(false);

  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [previewText, setPreviewText] = useState<string>("");
  const [previewMode, setPreviewMode] = useState<"html" | "text">("html");
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const [isSending, setIsSending] = useState(false);
  const [isProcessingDue, setIsProcessingDue] = useState(false);
  const [queueMessage, setQueueMessage] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);
  const [snapshotDelivery, setSnapshotDelivery] =
    useState<EmailDeliveryRecord | null>(null);
  const [ledgerFilter, setLedgerFilter] = useState<
    "all" | "scheduled" | "delivered" | "other"
  >("all");
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [editingScheduleTime, setEditingScheduleTime] = useState<string>("");

  const prevCardIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!importedCard) {
      setPreviewHtml("");
      setPreviewText("");
      prevCardIdRef.current = null;
      return;
    }

    if (prevCardIdRef.current !== importedCard.id) {
      prevCardIdRef.current = importedCard.id;
      setSubject(importedCard.suggestedSubject || importedCard.headline);
      if (!recipientName && importedCard.recipientHint) {
        setRecipientName(importedCard.recipientHint);
      }
      if (!senderName && importedCard.senderHint) {
        setSenderName(importedCard.senderHint);
      }
      setSendSuccess(null);
      setSendError(null);
    }
  }, [importedCard, recipientName, senderName]);

  useEffect(() => {
    if (!importedCard || dispatchMode !== "single") return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsLoadingPreview(true);
      try {
        const res = await fetch("/api/emails/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            greetingCardId: importedCard.id,
            recipientName,
            senderName,
            personalNote,
          }),
        });
        const data = (await res.json()) as { html?: string; text?: string };
        if (!cancelled && res.ok) {
          setPreviewHtml(data.html || "");
          setPreviewText(data.text || "");
        }
      } catch {
        // Keep last valid preview
      } finally {
        if (!cancelled) setIsLoadingPreview(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [importedCard, dispatchMode, recipientName, senderName, personalNote]);

  const scheduledCount = useMemo(
    () => deliveries.filter((d) => d.status === "scheduled").length,
    [deliveries]
  );

  // Refresh delivery history every 20s while scheduled/processing items exist
  useEffect(() => {
    const hasPending = deliveries.some(
      (d) => d.status === "scheduled" || d.status === "processing"
    );
    if (!hasPending) return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/emails/history");
        const data = (await res.json()) as { deliveries?: EmailDeliveryRecord[] };
        if (res.ok && data.deliveries) {
          onDeliveriesReplaced(data.deliveries);
        }
      } catch {
        // Ignore transient polling failures
      }
    }, 20000);

    return () => clearInterval(timer);
  }, [deliveries, onDeliveriesReplaced]);

  async function dispatchSingleEmail(overrideKey?: string) {
    if (!importedCard) {
      setSendError("Import a greeting card from your archive before sending.");
      return;
    }

    setSendError(null);
    setSendSuccess(null);
    setIsSending(true);

    try {
      if (singleScheduleAt) {
        const dt = new Date(singleScheduleAt);
        if (Number.isNaN(dt.getTime())) {
          throw new Error("Invalid scheduled date/time.");
        }

        const res = await fetch("/api/emails/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            greetingCardId: importedCard.id,
            senderName,
            subject,
            defaultPersonalNote: personalNote,
            sendImmediately: false,
            items: [
              {
                recipientEmail,
                recipientName,
                personalNote,
                scheduledFor: dt.toISOString(),
              },
            ],
          }),
        });

        const data = (await res.json()) as {
          deliveries?: EmailDeliveryRecord[];
          error?: string;
        };

        if (!res.ok || !data.deliveries?.[0]) {
          throw new Error(data.error || "Failed to schedule greeting.");
        }

        onDeliveryRecorded(data.deliveries[0]);
        setSendSuccess(
          data.deliveries[0].status === "scheduled"
            ? `Greeting scheduled for ${recipientEmail} at ${dt.toLocaleString()}.`
            : `Greeting dispatched to ${recipientEmail}.`
        );
        setSingleScheduleAt("");
        return;
      }

      const idempotencyKey = overrideKey || crypto.randomUUID();
      const res = await fetch("/api/emails/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          greetingCardId: importedCard.id,
          idempotencyKey,
          recipientEmail,
          recipientName,
          senderName,
          subject,
          personalNote,
        }),
      });

      const data = (await res.json()) as {
        delivery?: EmailDeliveryRecord;
        error?: string;
      };

      if (data.delivery) {
        onDeliveryRecorded(data.delivery);
      }

      if (!res.ok) {
        throw new Error(data.error || "Failed to send greeting email.");
      }

      if (data.delivery?.status === "preview_sent") {
        setSendSuccess(
          `Logged in Preview Sandbox for ${recipientEmail}. Switch EMAIL_PROVIDER to "smtp" or "resend" in .env for live delivery.`
        );
      } else {
        setSendSuccess(`Greeting delivered to ${recipientEmail}.`);
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Failed to send email.");
    } finally {
      setIsSending(false);
    }
  }

  async function handleProcessDueNow() {
    setIsProcessingDue(true);
    setQueueMessage(null);
    try {
      const res = await fetch("/api/emails/process-due", { method: "POST" });
      const data = (await res.json()) as {
        summary?: { checked: number; dispatched: number; failed: number };
        deliveries?: EmailDeliveryRecord[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Failed to process due emails.");
      }
      if (data.deliveries) {
        onDeliveriesReplaced(data.deliveries);
      }
      const s = data.summary;
      setQueueMessage(
        s && s.checked > 0
          ? `Processed ${s.checked} due email(s): ${s.dispatched} dispatched, ${s.failed} failed.`
          : "No scheduled emails are due yet."
      );
    } catch (err) {
      setQueueMessage(
        err instanceof Error ? err.message : "Could not process due emails."
      );
    } finally {
      setIsProcessingDue(false);
    }
  }

  async function handleUpdateScheduled(
    id: string,
    payload: { scheduledFor?: string; status?: "scheduled" | "cancelled" }
  ) {
    try {
      const res = await fetch(`/api/emails/scheduled/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        delivery?: EmailDeliveryRecord;
        error?: string;
      };
      if (!res.ok || !data.delivery) {
        throw new Error(data.error || "Could not update schedule.");
      }
      onDeliveryRecorded(data.delivery);
      setEditingScheduleId(null);
    } catch (err) {
      setQueueMessage(
        err instanceof Error ? err.message : "Schedule update failed."
      );
    }
  }

  function handleRetryFailed(delivery: EmailDeliveryRecord) {
    const matchedCard = cards.find((c) => c.id === delivery.greetingCardId);
    if (matchedCard) {
      onSelectCard(matchedCard);
    }
    setDispatchMode("single");
    setRecipientEmail(delivery.recipientEmail);
    setRecipientName(delivery.recipientName);
    setSenderName(delivery.senderName);
    setSubject(delivery.subject);
    setPersonalNote(delivery.personalNote);
    setSendError(null);
    setSendSuccess("Loaded failed dispatch details. Review and send again.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredDeliveries = useMemo(() => {
    if (ledgerFilter === "scheduled") {
      return deliveries.filter(
        (d) => d.status === "scheduled" || d.status === "processing"
      );
    }
    if (ledgerFilter === "delivered") {
      return deliveries.filter(
        (d) => d.status === "sent" || d.status === "preview_sent"
      );
    }
    if (ledgerFilter === "other") {
      return deliveries.filter(
        (d) => d.status === "failed" || d.status === "cancelled"
      );
    }
    return deliveries;
  }, [deliveries, ledgerFilter]);

  return (
    <div className="space-y-12">
      {/* Sub-navigation: Single Recipient vs Bulk CSV & Schedule */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-[#E5DFD3] bg-[#F2EFE9] p-1">
          <button
            type="button"
            onClick={() => setDispatchMode("single")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              dispatchMode === "single"
                ? "bg-white text-[#171614] shadow-xs"
                : "text-[#6D675E] hover:text-[#171614]"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            Single Recipient
          </button>
          <button
            type="button"
            onClick={() => setDispatchMode("bulk")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              dispatchMode === "bulk"
                ? "bg-white text-[#171614] shadow-xs"
                : "text-[#6D675E] hover:text-[#171614]"
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Bulk CSV &amp; Schedule
            <span className="font-mono-meta rounded-full bg-[#E5DFD3] px-1.5 py-0.5 text-[10px] text-[#171614]">
              {contacts.length}
            </span>
          </button>
        </div>

        {scheduledCount > 0 ? (
          <div className="inline-flex items-center gap-2 rounded-xl border border-[#E6D5B8] bg-[#FDF8EF] px-3.5 py-2 text-xs font-medium text-[#7C4A15]">
            <CalendarClock className="h-3.5 w-3.5" />
            <span>
              <strong>{scheduledCount}</strong> greeting
              {scheduledCount === 1 ? "" : "s"} scheduled
            </span>
          </div>
        ) : null}
      </div>

      {dispatchMode === "bulk" ? (
        <BulkCsvScheduler
          importedCard={importedCard}
          contacts={contacts}
          emailProvider={emailProvider}
          onOpenImporter={() => setIsImporterOpen(true)}
          onContactsUpdated={onContactsUpdated}
          onDeliveriesCreated={(created) => {
            created.forEach((d) => onDeliveryRecorded(d));
          }}
          onGoToStudio={onGoToStudio}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left: Attached Card & Recipient Envelope */}
          <div className="space-y-6 lg:col-span-5">
            {/* Attached Stationery Card */}
            <div className="rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                    Step 1 — Stationery
                  </p>
                  <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                    Attached Greeting Card
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsImporterOpen(true)}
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
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-bold uppercase tracking-[0.18em]"
                        style={{
                          color: importedCard.accentColor || "#881D2B",
                        }}
                      >
                        {importedCard.eventType}
                      </span>
                      <span className="text-[11px] font-medium text-[#275340]">
                        Imported
                      </span>
                    </div>
                    <p className="font-serif-card mt-1.5 text-base font-bold text-[#171614]">
                      {importedCard.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6D675E]">
                      {importedCard.headline}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-[#D8D0C2] bg-[#FAF8F5] p-6 text-center">
                  <p className="font-serif-card text-base font-semibold text-[#171614]">
                    No card attached
                  </p>
                  <p className="mt-1 text-xs text-[#78716C]">
                    Import one of your {cards.length} saved card
                    {cards.length === 1 ? "" : "s"} from the Atelier.
                  </p>
                  {cards.length === 0 ? (
                    <button
                      type="button"
                      onClick={onGoToStudio}
                      className="mt-3 text-xs font-semibold text-[#881D2B] hover:underline"
                    >
                      ← Create your first card in Greeting Atelier
                    </button>
                  ) : null}
                </div>
              )}
            </div>

            {/* Recipient & Envelope Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void dispatchSingleEmail();
              }}
              className="rounded-2xl border border-[#E5DFD3] bg-white p-6 shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                    Step 2 — Envelope
                  </p>
                  <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                    Recipient &amp; Dispatch
                  </h2>
                </div>
                {emailProvider === "preview" ? (
                  <span className="rounded-full border border-[#DCD5C7] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#6D675E]">
                    Sandbox Mode
                  </span>
                ) : null}
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Recipient Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Recipient Name
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g., Aarav"
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Sender Display Name
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="e.g., Shruti"
                      className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Subject Line *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Email subject line"
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3F3B36]">
                    Personal Note (optional)
                  </label>
                  <textarea
                    rows={3}
                    value={personalNote}
                    onChange={(e) => setPersonalNote(e.target.value)}
                    placeholder="Add an optional personal postscript beneath the card..."
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] placeholder:text-[#A39B8F] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#3F3B36]">
                      Schedule Delivery (optional)
                    </label>
                    {singleScheduleAt ? (
                      <button
                        type="button"
                        onClick={() => setSingleScheduleAt("")}
                        className="text-[11px] font-medium text-[#881D2B] hover:underline"
                      >
                        Send now instead
                      </button>
                    ) : null}
                  </div>
                  <input
                    type="datetime-local"
                    value={singleScheduleAt}
                    onChange={(e) => setSingleScheduleAt(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#DCD5C7] px-3 py-2 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                {sendError ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#E8C5C9] bg-[#FDF2F3] px-3.5 py-2.5 text-xs font-medium text-[#881D2B]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{sendError}</span>
                  </div>
                ) : null}

                {sendSuccess ? (
                  <div className="flex items-start gap-2 rounded-xl border border-[#C6DBC9] bg-[#F2F8F3] px-3.5 py-2.5 text-xs font-medium text-[#275340]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{sendSuccess}</span>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isSending || !importedCard}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#881D2B] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#6F1622] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {singleScheduleAt
                        ? "Scheduling Greeting..."
                        : "Dispatching Email..."}
                    </>
                  ) : singleScheduleAt ? (
                    <>
                      <CalendarClock className="h-4 w-4" />
                      Schedule Greeting Email
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Send Greeting Email
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right: Authentic Webmail Client Preview */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-[#E5DFD3] bg-white shadow-[0_2px_12px_-4px_rgba(23,22,20,0.06)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEAE0] px-6 py-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
                    Inbox Proof
                  </p>
                  <h2 className="font-serif-card mt-0.5 text-xl font-bold text-[#171614]">
                    Recipient Email Preview
                  </h2>
                </div>

                <div className="inline-flex rounded-xl bg-[#F5F2EC] p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewMode("html")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      previewMode === "html"
                        ? "bg-white text-[#171614] shadow-xs"
                        : "text-[#6D675E] hover:text-[#171614]"
                    }`}
                  >
                    HTML Stationery
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode("text")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      previewMode === "text"
                        ? "bg-white text-[#171614] shadow-xs"
                        : "text-[#6D675E] hover:text-[#171614]"
                    }`}
                  >
                    Plain Text
                  </button>
                </div>
              </div>

              {!importedCard ? (
                <div className="bg-stationery-desk flex min-h-[500px] flex-col items-center justify-center px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCD5C7] bg-white text-[#8C8478]">
                    <Mail className="h-5 w-5" />
                  </div>
                  <p className="font-serif-card mt-4 text-lg font-semibold text-[#171614]">
                    Attach a greeting card to inspect the email
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-[#6D675E]">
                    Import any card from your archive on the left to preview the exact
                    message your recipient will receive.
                  </p>
                </div>
              ) : (
                <div>
                  <div className="border-b border-[#EFEAE0] bg-[#FAF8F5] px-6 py-3.5 text-xs text-[#57524B]">
                    <div className="flex items-center gap-2">
                      <span className="w-16 font-semibold text-[#78716C]">
                        To:
                      </span>
                      <span className="font-mono-meta text-[#171614]">
                        {recipientEmail || "recipient@domain.com"}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="w-16 font-semibold text-[#78716C]">
                        Subject:
                      </span>
                      <span className="font-medium text-[#171614]">
                        {subject || importedCard.suggestedSubject}
                      </span>
                    </div>
                  </div>

                  {isLoadingPreview && !previewHtml ? (
                    <div className="flex h-[520px] items-center justify-center bg-[#FAF8F5]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#8C8478]" />
                    </div>
                  ) : previewMode === "html" ? (
                    <iframe
                      title="Email HTML Preview"
                      srcDoc={previewHtml}
                      sandbox=""
                      className="h-[560px] w-full bg-white"
                    />
                  ) : (
                    <pre className="font-mono-meta h-[560px] overflow-auto whitespace-pre-wrap bg-[#171614] p-6 text-xs leading-relaxed text-[#EFEAE0]">
                      {previewText}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Correspondence & Scheduled Queue Ledger */}
      <section className="border-t border-[#E5DFD3] pt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#78716C]">
              Queue &amp; Correspondence Log
            </p>
            <h2 className="font-serif-card mt-0.5 text-2xl font-bold text-[#171614]">
              Scheduled &amp; Sent Greetings ({deliveries.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-xl border border-[#E5DFD3] bg-[#F2EFE9] p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "scheduled", label: `Scheduled (${scheduledCount})` },
                  { id: "delivered", label: "Delivered" },
                  { id: "other", label: "Failed / Cancelled" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLedgerFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    ledgerFilter === tab.id
                      ? "bg-white text-[#171614] shadow-xs"
                      : "text-[#6D675E] hover:text-[#171614]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isProcessingDue}
              onClick={handleProcessDueNow}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#171614] bg-white px-3.5 py-2 text-xs font-semibold text-[#171614] transition hover:bg-[#171614] hover:text-white disabled:opacity-50"
            >
              {isProcessingDue ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Dispatch Due Now
            </button>
          </div>
        </div>

        {queueMessage ? (
          <div className="mt-4 rounded-xl border border-[#E5DFD3] bg-white px-4 py-2.5 text-xs font-medium text-[#171614]">
            {queueMessage}
          </div>
        ) : null}

        {filteredDeliveries.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#D8D0C2] bg-white/60 px-6 py-10 text-center text-xs text-[#78716C]">
            No greetings in this view yet.
          </div>
        ) : (
          <div className="mt-5 overflow-hidden rounded-2xl border border-[#E5DFD3] bg-white shadow-[0_2px_12px_-4px_rgba(23,22,20,0.05)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EFEAE0] bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#78716C]">
                    <th className="px-5 py-3.5">Recipient</th>
                    <th className="px-5 py-3.5">Stationery Card</th>
                    <th className="px-5 py-3.5">Subject</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Scheduled / Sent Time</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2EDE4]">
                  {filteredDeliveries.map((d) => (
                    <tr key={d.id} className="transition hover:bg-[#FAF8F5]/70">
                      <td className="px-5 py-3.5">
                        <div className="text-xs font-semibold text-[#171614]">
                          {d.recipientEmail}
                        </div>
                        {d.recipientName ? (
                          <div className="text-[11px] text-[#78716C]">
                            {d.recipientName}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-[#3F3B36]">
                        {d.cardTitleSnapshot}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6D675E]">
                        {d.subject}
                      </td>
                      <td className="px-5 py-3.5">
                        {d.status === "sent" ? (
                          <span className="inline-flex items-center rounded-full border border-[#C6DBC9] bg-[#F2F8F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#275340]">
                            Delivered ({d.provider})
                          </span>
                        ) : d.status === "preview_sent" ? (
                          <span className="inline-flex items-center rounded-full border border-[#DCD5C7] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#57524B]">
                            Sandbox Preview
                          </span>
                        ) : d.status === "scheduled" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#E6D5B8] bg-[#FDF8EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#7C4A15]">
                            <CalendarClock className="h-3 w-3" />
                            Scheduled
                          </span>
                        ) : d.status === "processing" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#DCD5C7] bg-[#F2EDE4] px-2.5 py-0.5 text-[11px] font-semibold text-[#171614]">
                            Processing
                          </span>
                        ) : d.status === "cancelled" ? (
                          <span className="inline-flex items-center rounded-full border border-[#E5DFD3] bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#78716C]">
                            Cancelled
                          </span>
                        ) : (
                          <span
                            title={d.errorMessage || "Failed"}
                            className="inline-flex items-center rounded-full border border-[#E8C5C9] bg-[#FDF2F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#881D2B]"
                          >
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="font-mono-meta px-5 py-3.5 text-[11px] text-[#78716C]">
                        {editingScheduleId === d.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="datetime-local"
                              value={editingScheduleTime}
                              onChange={(e) =>
                                setEditingScheduleTime(e.target.value)
                              }
                              className="rounded border border-[#DCD5C7] px-2 py-1 text-[11px] text-[#171614]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!editingScheduleTime) return;
                                void handleUpdateScheduled(d.id, {
                                  scheduledFor: new Date(
                                    editingScheduleTime
                                  ).toISOString(),
                                  status: "scheduled",
                                });
                              }}
                              className="rounded bg-[#171614] px-2 py-1 text-[10px] font-semibold text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingScheduleId(null)}
                              className="text-[10px] text-[#78716C] hover:underline"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : d.status === "scheduled" && d.scheduledFor ? (
                          <span>
                            Due {new Date(d.scheduledFor).toLocaleString()}
                          </span>
                        ) : (
                          <span>
                            {new Date(d.sentAt || d.createdAt).toLocaleString()}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSnapshotDelivery(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#DCD5C7] bg-white px-2.5 py-1 text-xs font-medium text-[#171614] transition hover:bg-[#FAF8F5]"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect
                          </button>

                          {d.status === "scheduled" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const dt = d.scheduledFor
                                    ? new Date(d.scheduledFor)
                                    : new Date();
                                  const pad = (n: number) =>
                                    String(n).padStart(2, "0");
                                  const val = `${dt.getFullYear()}-${pad(
                                    dt.getMonth() + 1
                                  )}-${pad(dt.getDate())}T${pad(
                                    dt.getHours()
                                  )}:${pad(dt.getMinutes())}`;
                                  setEditingScheduleId(d.id);
                                  setEditingScheduleTime(val);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#DCD5C7] bg-white px-2.5 py-1 text-xs font-medium text-[#171614] transition hover:bg-[#FAF8F5]"
                              >
                                <CalendarClock className="h-3 w-3" />
                                Time
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateScheduled(d.id, {
                                    status: "cancelled",
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E8C5C9] bg-[#FDF2F3] px-2.5 py-1 text-xs font-medium text-[#881D2B] hover:bg-[#F9E3E6]"
                              >
                                <Ban className="h-3 w-3" />
                                Cancel
                              </button>
                            </>
                          ) : null}

                          {d.status === "failed" ? (
                            <button
                              type="button"
                              onClick={() => handleRetryFailed(d)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E8C5C9] bg-[#FDF2F3] px-2.5 py-1 text-xs font-medium text-[#881D2B] hover:bg-[#F9E3E6]"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Retry
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <GreetingImporterModal
        isOpen={isImporterOpen}
        cards={cards}
        selectedCardId={importedCard?.id}
        onClose={() => setIsImporterOpen(false)}
        onSelectCard={onSelectCard}
        onGoToStudio={onGoToStudio}
      />

      {snapshotDelivery ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCD5C7] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
              <div>
                <h3 className="font-serif-card text-lg font-bold text-[#171614]">
                  {snapshotDelivery.subject}
                </h3>
                <p className="text-xs text-[#78716C]">
                  To: {snapshotDelivery.recipientEmail} • Card:{" "}
                  {snapshotDelivery.cardTitleSnapshot}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSnapshotDelivery(null)}
                className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#F2EDE4] hover:text-[#171614]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 bg-[#F2EFE9] p-4">
              <iframe
                title="Sent Email Snapshot"
                srcDoc={snapshotDelivery.renderedHtmlSnapshot}
                sandbox=""
                className="h-[520px] w-full rounded-xl border border-[#DCD5C7] bg-white"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
