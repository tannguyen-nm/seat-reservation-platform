import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/src/infrastructure/db/prisma/PrismaUserRepository", () => ({
  PrismaUserRepository: vi.fn(),
}));

vi.mock("@/src/infrastructure/env", () => ({
  env: {
    DATABASE_URL: "postgresql://test",
    AUTH_SECRET: "test-secret-that-is-at-least-32-chars-long",
    STRIPE_SECRET_KEY: "sk_test_123",
    STRIPE_WEBHOOK_SECRET: "whsec_test123",
  },
}));

import { PrismaUserRepository } from "@/src/infrastructure/db/prisma/PrismaUserRepository";
import { POST } from "../auth/register/route";
import { NextRequest } from "next/server";

const makeRequest = (body: object) =>
  new NextRequest("http://localhost:3000/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": "127.0.0.1" },
    body: JSON.stringify(body),
  });

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers user and returns 201", async () => {
    vi.mocked(PrismaUserRepository).mockImplementation(function () {
      return {
        findByEmail: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: "u-new", email: "new@example.com", passwordHash: "hash" }),
      };
    } as never);

    const res = await POST(makeRequest({ email: "new@example.com", password: "strongpassword123" }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.email).toBe("new@example.com");
    expect(data.id).toBeDefined();
  });

  it("returns 409 if email already taken", async () => {
    vi.mocked(PrismaUserRepository).mockImplementation(function () {
      return {
        findByEmail: vi.fn().mockResolvedValue({ id: "u-existing", email: "taken@example.com", passwordHash: "x" }),
        create: vi.fn(),
      };
    } as never);

    const res = await POST(makeRequest({ email: "taken@example.com", password: "strongpassword123" }));

    expect(res.status).toBe(409);
  });

  it("returns 400 for invalid email", async () => {
    vi.mocked(PrismaUserRepository).mockImplementation(function () {
      return { findByEmail: vi.fn(), create: vi.fn() };
    } as never);

    const res = await POST(makeRequest({ email: "not-an-email", password: "strongpassword123" }));

    expect(res.status).toBe(400);
  });

  it("returns 400 for password shorter than 10 characters", async () => {
    vi.mocked(PrismaUserRepository).mockImplementation(function () {
      return { findByEmail: vi.fn(), create: vi.fn() };
    } as never);

    const res = await POST(makeRequest({ email: "test@example.com", password: "short" }));

    expect(res.status).toBe(400);
  });
});
