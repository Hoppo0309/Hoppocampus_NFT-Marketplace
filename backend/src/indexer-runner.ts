import 'dotenv/config'
import { index } from './indexer.js'
import { prisma } from './db.js'

const watch = process.argv.includes('--watch')
const intervalMs = Number(process.env.INDEXER_POLL_INTERVAL_MS ?? 3000)

async function run() {
  do {
    try {
      await index()
    } catch (error) {
      console.error('Indexer cycle failed:', error)
      if (!watch) throw error
    }

    if (watch) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs))
    }
  } while (watch)
}

run()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    if (!watch || process.exitCode) await prisma.$disconnect()
  })
