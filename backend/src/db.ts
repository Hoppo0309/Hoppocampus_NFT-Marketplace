import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL must be set before starting the API')
}

const pool = new Pool({ connectionString, max: 5 })
const adapter = new PrismaPg(pool)

export const prisma = new PrismaClient({ adapter })
