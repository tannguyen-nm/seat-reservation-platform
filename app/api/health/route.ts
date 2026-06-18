import { prisma } from "@/src/infrastructure/db/prisma/client";

export const runtime = "nodejs";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "ok", ts: Date.now() });
  } catch {
    return Response.json({ status: "error", db: "unreachable", ts: Date.now() }, { status: 503 });
  }
}
