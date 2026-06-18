import { Prisma } from "@prisma/client";
import type { IReservationRepository } from "@/src/domain/ports/IReservationRepository";
import type { Reservation } from "@/src/domain/entities/Reservation";
import type { SeatWithStatus } from "@/src/domain/entities/Seat";
import type { DomainEvent } from "@/src/domain/events";
import { SeatUnavailableError } from "@/src/application/use-cases/HoldSeat";
import { prisma } from "./client";

const HOLD_TTL_MINUTES = 10;

export class PrismaReservationRepository implements IReservationRepository {
  async findById(id: string): Promise<Reservation | null> {
    const r = await prisma.reservation.findUnique({ where: { id } });
    return r as Reservation | null;
  }

  async findActiveForSeat(seatId: string): Promise<Reservation | null> {
    const now = new Date();
    const r = await prisma.reservation.findFirst({
      where: {
        seatId,
        OR: [
          { status: "CONFIRMED" },
          { status: "PENDING", expiresAt: { gt: now } },
        ],
      },
    });
    return r as Reservation | null;
  }

  async findActiveBySeatAndUser(seatId: string, userId: string): Promise<Reservation | null> {
    const now = new Date();
    const r = await prisma.reservation.findFirst({
      where: { seatId, userId, status: "PENDING", expiresAt: { gt: now } },
    });
    return r as Reservation | null;
  }

  async findByStripeSessionId(stripeSessionId: string): Promise<Reservation | null> {
    const r = await prisma.reservation.findUnique({ where: { stripeSessionId } });
    return r as Reservation | null;
  }

  async getSeatsWithStatus(): Promise<SeatWithStatus[]> {
    const now = new Date();

    // expire stale PENDING records
    await prisma.reservation.updateMany({
      where: { status: "PENDING", expiresAt: { lt: now } },
      data: { status: "EXPIRED" },
    });

    const seats = await prisma.seat.findMany({
      orderBy: { number: "asc" },
      include: {
        reservations: {
          where: {
            OR: [
              { status: "CONFIRMED" },
              { status: "PENDING", expiresAt: { gt: now } },
            ],
          },
          take: 1,
        },
      },
    });

    return seats.map((seat) => {
      const active = seat.reservations[0];
      if (!active) return { id: seat.id, number: seat.number, status: "AVAILABLE" };
      if (active.status === "CONFIRMED")
        return { id: seat.id, number: seat.number, status: "RESERVED", reservationId: active.id };
      return { id: seat.id, number: seat.number, status: "HELD", reservationId: active.id };
    });
  }

  async hold(seatId: string, userId: string): Promise<Reservation> {
    const expiresAt = new Date(Date.now() + HOLD_TTL_MINUTES * 60 * 1000);

    try {
      return await prisma.$transaction(async (tx) => {
        const now = new Date();

        // expire stale within transaction
        await tx.reservation.updateMany({
          where: { seatId, status: "PENDING", expiresAt: { lt: now } },
          data: { status: "EXPIRED" },
        });

        // SELECT FOR UPDATE NOWAIT — fail fast on concurrent hold
        const rows = await tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`
            SELECT id FROM "Reservation"
            WHERE "seatId" = ${seatId}
              AND status IN ('PENDING', 'CONFIRMED')
              AND ("expiresAt" > ${now} OR status = 'CONFIRMED')
            FOR UPDATE NOWAIT
          `
        );

        if (rows.length > 0) throw new SeatUnavailableError();

        // TOCTOU guard: re-check for CONFIRMED reservation that may have been
        // written by a webhook between the expired-hold cleanup and the lock check
        const confirmedAfterLock = await tx.reservation.findFirst({
          where: { seatId, status: "CONFIRMED" },
        });
        if (confirmedAfterLock) throw new SeatUnavailableError();

        const reservation = await tx.reservation.create({
          data: { seatId, userId, status: "PENDING", expiresAt },
        });

        return reservation as Reservation;
      });
    } catch (err) {
      if (err instanceof SeatUnavailableError) throw err;
      // pg lock contention error code
      if (
        err instanceof Prisma.PrismaClientKnownRequestError ||
        (err as { code?: string }).code === "55P03"
      ) {
        throw new SeatUnavailableError();
      }
      throw err;
    }
  }

  async confirm(reservationId: string, paymentId: string): Promise<Reservation> {
    const r = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "CONFIRMED", paymentId },
    });
    return r as Reservation;
  }

  async confirmWithEvent(
    reservationId: string,
    stripeSessionId: string,
    paymentId: string,
    event: DomainEvent
  ): Promise<Reservation> {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.reservation.findUnique({ where: { id: reservationId } });
      if (!current) throw new Error("Reservation not found");
      // Idempotent: already confirmed with this session
      if (current.status === "CONFIRMED") return current as Reservation;

      const updated = await tx.reservation.update({
        where: { id: reservationId },
        data: { status: "CONFIRMED", paymentId, stripeSessionId },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: event.type,
          aggregateId: reservationId,
          payload: event as object,
        },
      });

      return updated as Reservation;
    });
  }

  async fail(reservationId: string): Promise<Reservation> {
    const r = await prisma.reservation.update({
      where: { id: reservationId },
      data: { status: "FAILED" },
    });
    return r as Reservation;
  }
}
