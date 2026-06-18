import type { Seat } from "../entities/Seat";

export interface ISeatRepository {
  findAll(): Promise<Seat[]>;
  findById(id: string): Promise<Seat | null>;
}
