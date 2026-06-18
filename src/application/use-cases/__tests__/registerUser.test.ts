import { describe, it, expect, vi } from "vitest";
import { registerUser, EmailTakenError } from "../RegisterUser";
import type { IUserRepository } from "@/src/domain/ports/IUserRepository";

const makeUserRepo = (existingEmail: string | null = null): IUserRepository => ({
  findByEmail: vi.fn().mockImplementation((email: string) =>
    Promise.resolve(existingEmail === email ? { id: "u-existing", email, passwordHash: "hash" } : null)
  ),
  create: vi.fn().mockImplementation(({ email, passwordHash }: { email: string; passwordHash: string }) =>
    Promise.resolve({ id: "u-new", email, passwordHash })
  ),
});

describe("registerUser", () => {
  it("creates user with hashed password", async () => {
    const repo = makeUserRepo();

    const user = await registerUser(repo, "new@example.com", "strongpassword1");

    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: "new@example.com" })
    );
    const created = (repo.create as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(created.passwordHash).not.toBe("strongpassword1"); // bcrypt hashed
    expect(created.passwordHash.startsWith("$2")).toBe(true); // bcrypt prefix
    expect(user.email).toBe("new@example.com");
  });

  it("throws EmailTakenError if email already exists", async () => {
    const repo = makeUserRepo("taken@example.com");

    await expect(registerUser(repo, "taken@example.com", "strongpassword1")).rejects.toThrow(
      EmailTakenError
    );
    expect(repo.create).not.toHaveBeenCalled();
  });
});
