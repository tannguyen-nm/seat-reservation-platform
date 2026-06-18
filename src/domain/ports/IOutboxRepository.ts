import type { DomainEvent } from "../events";

export interface OutboxEvent {
  id: string;
  eventType: string;
  aggregateId: string;
  payload: unknown;
  processedAt: Date | null;
  createdAt: Date;
}

export interface IOutboxRepository {
  append(event: DomainEvent): Promise<void>;
  fetchUnprocessed(limit: number): Promise<OutboxEvent[]>;
  markProcessed(id: string): Promise<void>;
}
