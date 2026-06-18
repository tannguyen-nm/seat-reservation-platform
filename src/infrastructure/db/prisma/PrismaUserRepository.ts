import type { IUserRepository } from "@/src/domain/ports/IUserRepository";
import type { User } from "@/src/domain/entities/User";
import { prisma } from "./client";

export class PrismaUserRepository implements IUserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  }

  async create(data: { email: string; passwordHash: string }): Promise<User> {
    return prisma.user.create({ data });
  }
}
