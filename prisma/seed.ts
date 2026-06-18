import { prisma } from "@/src/infrastructure/db/prisma/client";

async function main() {
  for (const number of [1, 2, 3]) {
    await prisma.seat.upsert({
      where: { number },
      update: {},
      create: { number },
    });
  }
  console.log("Seeded 3 seats");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
