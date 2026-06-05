import { appendFile, mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const logDir = join(rootDir, 'logs')
const logFile = join(logDir, 'server.log')

async function write(level, event, details = {}) {
  await mkdir(logDir, { recursive: true })
  const entry = {
    level,
    event,
    at: new Date().toISOString(),
    ...details,
  }
  await appendFile(logFile, `${JSON.stringify(entry)}\n`, 'utf-8')
}

export function logInfo(event, details) {
  write('info', event, details).catch((error) => {
    console.error('Could not write log', error)
  })
}

export function logError(event, error, details = {}) {
  write('error', event, {
    ...details,
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  }).catch((writeError) => {
    console.error('Could not write error log', writeError)
  })
}
