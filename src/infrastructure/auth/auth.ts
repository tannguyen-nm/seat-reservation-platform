import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { PrismaUserRepository } from "@/src/infrastructure/db/prisma/PrismaUserRepository";
import { z } from "zod";
import { authConfig } from "@/src/infrastructure/auth/auth.config";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const userRepo = new PrismaUserRepository();

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await userRepo.findByEmail(parsed.data.email);
        if (!user) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email };
      },
    }),
  ],
});
