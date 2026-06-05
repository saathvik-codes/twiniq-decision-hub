import { initializeDatabase } from './db.mjs'

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required to initialize PostgreSQL.')
  process.exit(1)
}

try {
  await initializeDatabase()
  console.log('PostgreSQL schema is ready.')
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
