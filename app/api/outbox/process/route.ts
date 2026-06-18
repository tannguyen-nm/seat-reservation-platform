import { NextRequest } from "next/server";
import { processOutbox } from "@/src/infrastructure/outbox/OutboxProcessor";
import { PrismaOutboxRepository } from "@/src/infrastructure/db/prisma/PrismaOutboxRepository";
import { env } from "@/src/infrastructure/env";

export async function GET(req: NextRequest) {
  if (!env.CRON_SECRET) {
    return Response.json({ error: "Outbox processing is not configured" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const processed = await processOutbox(new PrismaOutboxRepository());
  return Response.json({ processed });
}
