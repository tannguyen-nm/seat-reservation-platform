import bcrypt from "bcryptjs";
import type { IUserRepository } from "@/src/domain/ports/IUserRepository";
import type { User } from "@/src/domain/entities/User";

export class EmailTakenError extends Error {
  constructor() {
    super("Email already registered");
    this.name = "EmailTakenError";
  }
}

export async function registerUser(
  repo: IUserRepository,
  email: string,
  password: string
): Promise<User> {
  const existing = await repo.findByEmail(email);
  if (existing) throw new EmailTakenError();

  const passwordHash = await bcrypt.hash(password, 12);
  return repo.create({ email, passwordHash });
}
