import { PrismaPg } from "@prisma/adapter-pg"
import { Prisma, PrismaClient } from "./generated/prisma/client"

const SCHEMA_SIGNATURE = JSON.stringify({
  models: Object.keys(Prisma.ModelName),
  User: Object.keys(Prisma.UserScalarFieldEnum),
  Conversation: Object.keys(Prisma.ConversationScalarFieldEnum),
  Message: Object.keys(Prisma.MessageScalarFieldEnum),
})

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
  prismaSchemaSignature: string | undefined
}

function createPrismaClient() {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error("DATABASE_URL is not set")
  }

  // Prisma 7+ uses driver adapters instead of baking the connection into the client.
  const adapter = new PrismaPg({ connectionString: url, max: 5 })
  return new PrismaClient({ adapter })
}

if (
  globalForPrisma.prisma &&
  globalForPrisma.prismaSchemaSignature !== SCHEMA_SIGNATURE
) {
  void globalForPrisma.prisma.$disconnect().catch(() => {})
  globalForPrisma.prisma = undefined
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

globalForPrisma.prisma = prisma
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prismaSchemaSignature = SCHEMA_SIGNATURE
}