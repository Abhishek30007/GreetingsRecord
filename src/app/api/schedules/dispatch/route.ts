import { handleSchedule } from "@vercel/schedules";
import { processDueScheduledEmails } from "@/services/scheduler";

/**
 * Private Vercel Schedule endpoint invoked automatically on the configured cron cadence.
 * Only Vercel's scheduler can call this function (`schedule/v1beta` trigger in vercel.json).
 */
export const POST = handleSchedule(async (metadata) => {
  const summary = await processDueScheduledEmails(50);
  console.log(
    `[Vercel Schedule] ${metadata.name} (${metadata.executionId}) checked=${summary.checked} dispatched=${summary.dispatched} failed=${summary.failed} skipped=${summary.skipped}`
  );
});
