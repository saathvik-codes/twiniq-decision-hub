import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createReadStream, existsSync } from 'node:fs'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analyzeRows, parseCsv } from './analytics.mjs'
import { datasetCatalog } from './catalog.mjs'
import {
  createSessionToken,
  getBearerToken,
  isAuthConfigured,
  verifyAdminCredentials,
  verifySessionToken,
} from './auth.mjs'
import { generateAdvisorNarrative } from './ai.mjs'
import {
  checkDatabase,
  getAnalysisRun,
  initializeDatabase,
  isDatabaseConfigured,
  listAnalysisRuns,
  listUploadedDatasets,
  saveUploadedDataset,
  saveAnalysisRun,
} from './db.mjs'
import { addEventClient, broadcastEvent, getEventClientCount } from './events.mjs'
import { logError, logInfo } from './logger.mjs'
import { storeUpload } from './uploads.mjs'

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const distDir = join(rootDir, 'dist')
const publicDir = join(rootDir, 'public')
const port = Number(process.env.PORT ?? 4173)
const maxBodyBytes = 12 * 1024 * 1024

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
}

function isAllowedOrigin(origin) {
  if (!origin) {
    return false
  }
  try {
    const url = new URL(origin)
    const configuredOrigins = (process.env.CORS_ORIGIN ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
    return (
      configuredOrigins.includes(origin) ||
      url.hostname === 'twiniq-decision-hub.vercel.app' ||
      url.hostname.endsWith('.vercel.app') ||
      url.hostname === 'localhost' ||
      url.hostname === '127.0.0.1'
    )
  } catch {
    return false
  }
}

function getCorsHeaders(request) {
  const origin = request.headers.origin
  if (!isAllowedOrigin(origin)) {
    return {}
  }
  return {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  }
}

function sendJson(request, response, statusCode, payload) {
  response.writeHead(statusCode, {
    ...getCorsHeaders(request),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(JSON.stringify(payload, null, 2))
}

function notFound(request, response) {
  sendJson(request, response, 404, { error: 'Not found' })
}

function getAuthUser(request) {
  const token = getBearerToken(request)
  return verifySessionToken(token)
}

function requireAdmin(request, response) {
  if (!isAuthConfigured()) {
    sendJson(request, response, 503, {
      error: 'Admin authentication is not configured. Set ADMIN_USER, ADMIN_PASSWORD, and AUTH_SECRET.',
    })
    return undefined
  }
  const user = getAuthUser(request)
  if (!user) {
    sendJson(request, response, 401, { error: 'Admin login required.' })
    return undefined
  }
  return user
}

function findDataset(id) {
  return datasetCatalog.find((dataset) => dataset.id === id)
}

async function loadDatasetRows(dataset) {
  const filePath = resolve(rootDir, dataset.path)
  if (!filePath.startsWith(rootDir)) {
    throw new Error('Invalid dataset path')
  }
  const text = await readFile(filePath, 'utf-8')
  return parseCsv(text)
}

async function readRequestJson(request) {
  let totalBytes = 0
  const chunks = []
  for await (const chunk of request) {
    totalBytes += chunk.length
    if (totalBytes > maxBodyBytes) {
      throw new Error('Request body is too large')
    }
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf-8')
  return text ? JSON.parse(text) : {}
}

async function handleApi(request, response, pathname) {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, getCorsHeaders(request))
    response.end()
    return
  }

  if (request.method === 'GET' && pathname === '/api/health') {
    sendJson(request, response, 200, {
      status: 'ok',
      service: 'TwinIQ analytics API',
      databaseConfigured: isDatabaseConfigured(),
      authConfigured: isAuthConfigured(),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      sseClients: getEventClientCount(),
      uptimeSeconds: Math.round(process.uptime()),
      generatedAt: new Date().toISOString(),
    })
    return
  }

  if (request.method === 'GET' && pathname === '/api/db/status') {
    sendJson(request, response, 200, await checkDatabase())
    return
  }

  if (request.method === 'GET' && pathname === '/api/events') {
    addEventClient(response, getCorsHeaders(request))
    return
  }

  if (request.method === 'POST' && pathname === '/api/auth/login') {
    if (!isAuthConfigured()) {
      sendJson(request, response, 503, {
        error: 'Admin authentication is not configured. Set ADMIN_USER, ADMIN_PASSWORD, and AUTH_SECRET.',
      })
      return
    }
    const body = await readRequestJson(request)
    if (!verifyAdminCredentials(body.username, body.password)) {
      sendJson(request, response, 401, { error: 'Invalid admin credentials.' })
      return
    }
    const token = createSessionToken(body.username)
    sendJson(request, response, 200, {
      token,
      user: { username: body.username, role: 'admin' },
    })
    return
  }

  if (request.method === 'GET' && pathname === '/api/auth/me') {
    const user = getAuthUser(request)
    sendJson(request, response, user ? 200 : 401, {
      authenticated: Boolean(user),
      user: user ? { username: user.sub, role: 'admin' } : undefined,
      authConfigured: isAuthConfigured(),
    })
    return
  }

  if (request.method === 'GET' && pathname === '/api/datasets') {
    sendJson(request, response, 200, { datasets: datasetCatalog })
    return
  }

  const datasetMatch = pathname.match(/^\/api\/datasets\/([^/]+)\/analysis$/)
  if (request.method === 'GET' && datasetMatch) {
    const dataset = findDataset(datasetMatch[1])
    if (!dataset) {
      notFound(request, response)
      return
    }
    const rows = await loadDatasetRows(dataset)
    const analysis = analyzeRows(rows)
    const shouldSave = new URL(request.url ?? '/', `http://${request.headers.host}`).searchParams.get('save') === 'true'
    if (shouldSave && isAuthConfigured() && !requireAdmin(request, response)) {
      return
    }
    const savedRun = shouldSave ? await saveAnalysisRun({ dataset, analysis }) : undefined
    if (savedRun) {
      broadcastEvent('analysis_saved', { datasetId: dataset.id, runId: savedRun.id })
    }
    sendJson(request, response, 200, {
      dataset,
      analysis,
      savedRun,
    })
    return
  }

  if (request.method === 'POST' && pathname === '/api/analyze') {
    const body = await readRequestJson(request)
    if (typeof body.csv !== 'string') {
      sendJson(request, response, 400, { error: 'Expected JSON body with a csv string.' })
      return
    }
    const dataset = {
      id: body.id || 'uploaded',
      name: body.name || 'Uploaded dataset',
      provider: 'API upload',
      kind: 'transaction',
    }
    const analysis = analyzeRows(parseCsv(body.csv))
    if (body.save === true && isAuthConfigured() && !requireAdmin(request, response)) {
      return
    }
    const savedRun = body.save === true ? await saveAnalysisRun({ dataset, analysis }) : undefined
    if (savedRun) {
      broadcastEvent('analysis_saved', { datasetId: dataset.id, runId: savedRun.id })
    }
    sendJson(request, response, 200, { dataset, analysis, savedRun })
    return
  }

  if (request.method === 'POST' && pathname === '/api/uploads') {
    if (isAuthConfigured() && !requireAdmin(request, response)) {
      return
    }
    const body = await readRequestJson(request)
    const upload = await storeUpload({ name: body.name, csv: body.csv })
    const dataset = {
      id: upload.id,
      name: upload.name,
      provider: 'Stored upload',
      kind: 'transaction',
    }
    const analysis = analyzeRows(parseCsv(body.csv))
    const savedRun = await saveAnalysisRun({ dataset, analysis })
    const savedUpload = await saveUploadedDataset({
      upload,
      analysisRunId: savedRun?.id,
      rowCount: analysis.rows,
    })
    broadcastEvent('upload_saved', {
      uploadId: upload.id,
      runId: savedRun?.id,
      rows: analysis.rows,
    })
    sendJson(request, response, 201, { upload: { ...upload, path: undefined }, savedUpload, savedRun, analysis })
    return
  }

  if (request.method === 'GET' && pathname === '/api/uploads') {
    if (isAuthConfigured() && !requireAdmin(request, response)) {
      return
    }
    const url = new URL(request.url ?? '/', `http://${request.headers.host}`)
    sendJson(request, response, 200, {
      databaseConfigured: isDatabaseConfigured(),
      uploads: await listUploadedDatasets(url.searchParams.get('limit') ?? 20),
    })
    return
  }

  if (request.method === 'GET' && pathname === '/api/analysis-runs') {
    if (isAuthConfigured() && !requireAdmin(request, response)) {
      return
    }
    const url = new URL(request.url ?? '/', `http://${request.headers.host}`)
    sendJson(request, response, 200, {
      databaseConfigured: isDatabaseConfigured(),
      runs: await listAnalysisRuns(url.searchParams.get('limit') ?? 20),
    })
    return
  }

  const runMatch = pathname.match(/^\/api\/analysis-runs\/(\d+)$/)
  if (request.method === 'GET' && runMatch) {
    if (isAuthConfigured() && !requireAdmin(request, response)) {
      return
    }
    const run = await getAnalysisRun(runMatch[1])
    if (!run) {
      notFound(request, response)
      return
    }
    sendJson(request, response, 200, { run })
    return
  }

  if (request.method === 'POST' && pathname === '/api/ai/advisor') {
    const body = await readRequestJson(request)
    let dataset = body.dataset
    let analysis = body.analysis
    if (body.datasetId) {
      dataset = findDataset(body.datasetId)
      if (!dataset) {
        notFound(request, response)
        return
      }
      analysis = analyzeRows(await loadDatasetRows(dataset))
    }
    if (!dataset || !analysis) {
      sendJson(request, response, 400, {
        error: 'Provide dataset and analysis, or provide datasetId.',
      })
      return
    }
    const advisor = await generateAdvisorNarrative({
      dataset,
      analysis,
      question: body.question,
    })
    sendJson(request, response, 200, advisor)
    return
  }

  notFound(request, response)
}

function serveStatic(request, response, pathname) {
  const staticRoot = existsSync(distDir) ? distDir : publicDir
  const safePath = normalize(pathname === '/' ? '/index.html' : pathname)
  const filePath = resolve(join(staticRoot, safePath))
  if (!filePath.startsWith(staticRoot)) {
    notFound(request, response)
    return
  }

  const fallbackPath = join(staticRoot, 'index.html')
  const finalPath = existsSync(filePath) ? filePath : fallbackPath
  const extension = extname(finalPath)
  response.writeHead(200, {
    'Content-Type': mimeTypes[extension] ?? 'application/octet-stream',
    'Cache-Control': extension === '.html' ? 'no-store' : 'public, max-age=31536000, immutable',
  })
  createReadStream(finalPath).pipe(response)
}

try {
  await initializeDatabase()
} catch (error) {
  console.warn(
    'PostgreSQL initialization failed. API will continue without persistence.',
    error instanceof Error ? error.message : error,
  )
}

const server = createServer(async (request, response) => {
  const startedAt = Date.now()
  response.on('finish', () => {
    logInfo('request', {
      method: request.method,
      url: request.url,
      statusCode: response.statusCode,
      durationMs: Date.now() - startedAt,
      userAgent: request.headers['user-agent'],
    })
  })
  try {
    const url = new URL(request.url ?? '/', `http://${request.headers.host}`)
    if (url.pathname.startsWith('/api/')) {
      await handleApi(request, response, url.pathname)
      return
    }
    serveStatic(request, response, url.pathname)
  } catch (error) {
    logError('request_failed', error, {
      method: request.method,
      url: request.url,
    })
    sendJson(request, response, 500, {
      error: error instanceof Error ? error.message : 'Unknown server error',
    })
  }
})

server.listen(port, () => {
  console.log(`TwinIQ analytics API running on http://localhost:${port}`)
})
