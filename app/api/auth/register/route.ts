import { NextRequest } from "next/server";
import { z } from "zod";
import { registerUser, EmailTakenError } from "@/src/application/use-cases/RegisterUser";
import { PrismaUserRepository } from "@/src/infrastructure/db/prisma/PrismaUserRepository";
import { rateLimit } from "@/src/infrastructure/rateLimit";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(10, "Password must be at least 10 characters"),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "unknown";
  if (!rateLimit(`register:${ip}`, 5, 60_000)) {
    return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  try {
    const user = await registerUser(
      new PrismaUserRepository(),
      parsed.data.email,
      parsed.data.password
    );
    return Response.json({ id: user.id, email: user.email }, { status: 201 });
  } catch (err) {
    if (err instanceof EmailTakenError) {
      return Response.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }
}
