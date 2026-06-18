import type { ISeatRepository } from "@/src/domain/ports/ISeatRepository";
import type { Seat } from "@/src/domain/entities/Seat";
import { prisma } from "./client";

export class PrismaSeatRepository implements ISeatRepository {
  async findAll(): Promise<Seat[]> {
    return prisma.seat.findMany({ orderBy: { number: "asc" } });
  }

  async findById(id: string): Promise<Seat | null> {
    return prisma.seat.findUnique({ where: { id } });
  }
}
