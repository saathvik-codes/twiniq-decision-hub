import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const uploadDir = join(rootDir, 'storage', 'uploads')
const maxUploadBytes = 10 * 1024 * 1024

export async function storeUpload({ name, csv }) {
  if (typeof csv !== 'string' || csv.length === 0) {
    throw new Error('CSV content is required')
  }
  if (Buffer.byteLength(csv, 'utf-8') > maxUploadBytes) {
    throw new Error('CSV upload is too large')
  }
  await mkdir(uploadDir, { recursive: true })
  const id = randomUUID()
  const safeName = String(name || 'uploaded.csv').replace(/[^a-z0-9_.-]/gi, '_')
  const fileName = `${id}-${safeName.endsWith('.csv') ? safeName : `${safeName}.csv`}`
  const path = join(uploadDir, fileName)
  await writeFile(path, csv, 'utf-8')
  return {
    id,
    name: safeName,
    path,
    bytes: Buffer.byteLength(csv, 'utf-8'),
  }
}

export async function readUpload(path) {
  return readFile(path, 'utf-8')
}
