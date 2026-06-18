import type { IOutboxRepository, OutboxEvent } from "@/src/domain/ports/IOutboxRepository";

async function handleEvent(event: OutboxEvent): Promise<void> {
  // Extend here: send email, push to analytics, invalidate cache, etc.
  console.log(`[outbox] processed ${event.eventType} for ${event.aggregateId}`);
}

export async function processOutbox(outboxRepo: IOutboxRepository): Promise<number> {
  const events = await outboxRepo.fetchUnprocessed(10);

  for (const event of events) {
    await handleEvent(event);
    await outboxRepo.markProcessed(event.id);
  }

  return events.length;
}
