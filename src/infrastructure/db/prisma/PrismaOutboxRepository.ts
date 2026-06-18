import type { IOutboxRepository, OutboxEvent } from "@/src/domain/ports/IOutboxRepository";
import type { DomainEvent } from "@/src/domain/events";
import { prisma } from "./client";

export class PrismaOutboxRepository implements IOutboxRepository {
  async append(event: DomainEvent): Promise<void> {
    await prisma.outboxEvent.create({
      data: {
        eventType: event.type,
        aggregateId: (event as { reservationId: string }).reservationId,
        payload: event as object,
      },
    });
  }

  async fetchUnprocessed(limit: number): Promise<OutboxEvent[]> {
    const rows = await prisma.outboxEvent.findMany({
      where: { processedAt: null },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
    return rows as OutboxEvent[];
  }

  async markProcessed(id: string): Promise<void> {
    await prisma.outboxEvent.update({
      where: { id },
      data: { processedAt: new Date() },
    });
  }
}
