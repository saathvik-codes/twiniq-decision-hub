export type PosRow = {
  date?: string
  timestamp?: string
  storeId?: string
  region?: string
  productId?: string
  customerId?: string
  invoiceNo?: string
  description?: string
  supplierId?: string
  warehouseId?: string
  carrier?: string
  fuelType?: string
  campaignId?: string
  revenue: number
  cost?: number
  quantity: number
  inventoryOnHand?: number
  reorderPoint?: number
  leadTimeDays?: number
  marketingSpend?: number
  returns?: number
  logisticsCost?: number
  carbonKg?: number
  packagingKg?: number
  transportKm?: number
  warehouseEnergyKwh?: number
  wasteKg?: number
}

export type ExternalSignal = {
  name: string
  date: string
  value: number
  previous?: number
}

export function parseCsvRows(text: string): string[][] {
  return parseDelimitedRows(text, ',')
}

export function parseTsvRows(text: string): string[][] {
  return parseDelimitedRows(text, '\t')
}

function parseDelimitedRows(text: string, delimiter: ',' | '\t'): string[][] {
  const rows: string[][] = []
  let cell = ''
  let row: string[] = []
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]

    if (char === '"' && inQuotes && next === '"') {
      cell += '"'
      index += 1
    } else if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === delimiter && !inQuotes) {
      row.push(cell)
      cell = ''
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') {
        index += 1
      }
      row.push(cell)
      if (row.some(Boolean)) {
        rows.push(row)
      }
      row = []
      cell = ''
    } else {
      cell += char
    }
  }

  row.push(cell)
  if (row.some(Boolean)) {
    rows.push(row)
  }

  return rows
}

function rowsToPosRows(rows: string[][]): PosRow[] {
  if (rows.length < 2) {
    return []
  }

  const headers = rows[0].map((header) => normalizeKey(header))

  return rows.slice(1).map((cells) => {
    const record = Object.fromEntries(
      headers.map((header, index) => [header, cells[index]?.trim() ?? '']),
    )
    const quantity = Number(pick(record, ['quantity', 'orderquantity'])) || 0
    const unitPrice = Number(pick(record, ['unitprice']))
    const sales = Number(pick(record, ['revenue', 'sales', 'total']))
    const revenue = Number.isFinite(sales) && sales > 0 ? sales : quantity * (unitPrice || 0)
    const profit = Number(pick(record, ['profit', 'grossincome']))
    const rawCost = pick(record, ['cost'])
    const parsedCost = Number(rawCost)
    const inferredCost = Number.isFinite(profit) && revenue ? revenue - profit : undefined
    const numeric = (keys: string[]) => {
      const raw = pick(record, keys)
      const value = Number(raw)
      return raw !== '' && Number.isFinite(value) ? value : undefined
    }

    return {
      date: pick(record, ['date', 'orderdate', 'invoicedate']),
      timestamp: pick(record, ['timestamp', 'datetime', 'eventtime']),
      storeId: pick(record, ['storeid', 'branch', 'city', 'province', 'country']),
      region: pick(record, ['region', 'city', 'province', 'country']),
      productId: pick(record, ['productid', 'stockcode', 'productname', 'productline']),
      customerId: pick(record, ['customerid', 'customername', 'customertype']),
      invoiceNo: pick(record, ['invoiceno', 'invoiceid', 'orderid']),
      description: pick(record, ['description', 'productname', 'productline']),
      supplierId: pick(record, ['supplierid']),
      warehouseId: pick(record, ['warehouseid']),
      carrier: pick(record, ['carrier']),
      fuelType: pick(record, ['fueltype']),
      campaignId: pick(record, ['campaignid']),
      revenue,
      cost: rawCost !== '' && Number.isFinite(parsedCost) ? parsedCost : inferredCost,
      quantity,
      inventoryOnHand: numeric(['inventoryonhand']),
      reorderPoint: numeric(['reorderpoint']),
      leadTimeDays: numeric(['leadtimedays']),
      marketingSpend: numeric(['marketingspend']),
      returns: numeric(['returns']),
      logisticsCost: numeric(['logisticscost']),
      carbonKg: numeric(['carbonkg']),
      packagingKg: numeric(['packagingkg']),
      transportKm: numeric(['transportkm']),
      warehouseEnergyKwh: numeric(['warehouseenergykwh']),
      wasteKg: numeric(['wastekg']),
    }
  })
}

export function normalizeKey(key: string) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function pick(record: Record<string, string>, keys: string[]) {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== '') {
      return record[key]
    }
  }
  return ''
}

export function parseCsv(text: string): PosRow[] {
  return rowsToPosRows(parseCsvRows(text))
}

export function parseTsv(text: string): PosRow[] {
  return rowsToPosRows(parseTsvRows(text))
}

export function parseJson(text: string): PosRow[] {
  const parsed = JSON.parse(text) as unknown
  const records = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' &&
        parsed &&
        'data' in parsed &&
        Array.isArray((parsed as { data?: unknown }).data)
      ? ((parsed as { data: unknown[] }).data)
      : []

  const keys = Array.from(
    records.reduce<Set<string>>((set, record) => {
      if (typeof record === 'object' && record) {
        Object.keys(record).forEach((key) => set.add(key))
      }
      return set
    }, new Set<string>()),
  )

  const rows: string[][] = [
    keys,
    ...records.map((record) =>
      keys.map((key) => {
        const value =
          typeof record === 'object' && record ? (record as Record<string, unknown>)[key] : ''
        return value == null ? '' : String(value)
      }),
    ),
  ]

  return rowsToPosRows(rows)
}

export function parseUploadedText(text: string, fileName: string): PosRow[] {
  const extension = fileName.toLowerCase().split('.').pop()
  if (extension === 'json') {
    return parseJson(text)
  }
  if (extension === 'tsv' || extension === 'tab') {
    return parseTsv(text)
  }
  return parseCsv(text)
}

export function getDataQuality(rows: PosRow[]) {
  const totalRows = rows.length
  const datedRows = rows.filter((row) => row.date && !Number.isNaN(new Date(row.date).getTime()))
    .length
  const revenueRows = rows.filter((row) => row.revenue > 0).length
  const customerRows = rows.filter((row) => row.customerId).length
  const productRows = rows.filter((row) => row.productId).length
  const costRows = rows.filter((row) => typeof row.cost === 'number').length
  const inventoryRows = rows.filter(
    (row) =>
      typeof row.inventoryOnHand === 'number' &&
      row.supplierId &&
      row.warehouseId &&
      typeof row.leadTimeDays === 'number',
  ).length
  const advisorRows = rows.filter(
    (row) =>
      typeof row.cost === 'number' ||
      typeof row.marketingSpend === 'number' ||
      typeof row.returns === 'number' ||
      typeof row.logisticsCost === 'number',
  ).length
  const realtimeRows = rows.filter((row) => row.timestamp).length
  const esgRows = rows.filter(
    (row) =>
      typeof row.carbonKg === 'number' ||
      typeof row.packagingKg === 'number' ||
      typeof row.transportKm === 'number' ||
      typeof row.warehouseEnergyKwh === 'number' ||
      typeof row.wasteKg === 'number',
  ).length

  return {
    totalRows,
    datedRows,
    revenueRows,
    customerRows,
    productRows,
    costRows,
    inventoryRows,
    advisorRows,
    realtimeRows,
    esgRows,
    forecastReady: datedRows >= 14,
    supplyReady: inventoryRows > 0,
    advisorReady: advisorRows > 0,
    realtimeReady: realtimeRows > 0,
    esgReady: esgRows > 0,
  }
}

export function parseEconomicSignal(text: string, name: string): ExternalSignal | undefined {
  const rows = parseCsvRows(text)
  const headers = rows[0]?.map((header) => normalizeKey(header)) ?? []
  const valueKey = headers.find((header) => header !== 'date' && header !== 'observationdate')
  const dateIndex = headers.findIndex((header) => header === 'date' || header === 'observationdate')
  const valueIndex = valueKey ? headers.indexOf(valueKey) : -1
  const validRows = rows
    .slice(1)
    .map((row) => ({
      date: row[dateIndex],
      value: Number(row[valueIndex]),
    }))
    .filter((row) => row.date && Number.isFinite(row.value))

  const latest = validRows[validRows.length - 1]
  const previous = validRows[validRows.length - 2]
  return latest ? { name, date: latest.date, value: latest.value, previous: previous?.value } : undefined
}

export function correlation(x: number[], y: number[]) {
  if (x.length < 2 || x.length !== y.length) {
    return 0
  }
  const avgX = x.reduce((sum, value) => sum + value, 0) / x.length
  const avgY = y.reduce((sum, value) => sum + value, 0) / y.length
  const numerator = x.reduce((sum, value, index) => sum + (value - avgX) * (y[index] - avgY), 0)
  const denominatorX = Math.sqrt(x.reduce((sum, value) => sum + (value - avgX) ** 2, 0))
  const denominatorY = Math.sqrt(y.reduce((sum, value) => sum + (value - avgY) ** 2, 0))
  return denominatorX && denominatorY ? numerator / (denominatorX * denominatorY) : 0
}

function addDays(date: Date, days: number) {
  const nextDate = new Date(date)
  nextDate.setDate(nextDate.getDate() + days)
  return nextDate
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function buildForecast(rows: PosRow[]) {
  const revenueByDay = new Map<string, number>()

  rows.forEach((row) => {
    if (!row.date) {
      return
    }
    const parsedDate = new Date(row.date)
    if (Number.isNaN(parsedDate.getTime())) {
      return
    }
    const dayKey = parsedDate.toISOString().slice(0, 10)
    revenueByDay.set(dayKey, (revenueByDay.get(dayKey) ?? 0) + row.revenue)
  })

  const history = Array.from(revenueByDay.entries())
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, revenue]) => ({ date, revenue }))
  const lastSeven = history.slice(-7)
  const previousSeven = history.slice(-14, -7)
  const lastAverage =
    lastSeven.reduce((sum, day) => sum + day.revenue, 0) / Math.max(lastSeven.length, 1)
  const previousAverage =
    previousSeven.reduce((sum, day) => sum + day.revenue, 0) / Math.max(previousSeven.length, 1)
  const rawTrend = previousAverage > 0 ? (lastAverage - previousAverage) / previousAverage : 0
  const trend = clamp(rawTrend, -0.18, 0.18)
  const lastDate = history.length ? new Date(history[history.length - 1].date) : undefined
  const dailyChanges = history.slice(1).map((day, index) => {
    const previous = history[index].revenue
    return previous > 0 ? (day.revenue - previous) / previous : 0
  })
  const averageChange =
    dailyChanges.reduce((sum, value) => sum + value, 0) / Math.max(dailyChanges.length, 1)
  const volatility = Math.sqrt(
    dailyChanges.reduce((sum, value) => sum + (value - averageChange) ** 2, 0) /
      Math.max(dailyChanges.length, 1),
  )
  const confidenceSpread = clamp(volatility, 0.08, 0.32)
  const nextSeven = lastDate
    ? Array.from({ length: 7 }, (_, index) => {
        const forecastDate = addDays(lastDate, index + 1)
        const revenue = lastAverage * (1 + trend * ((index + 1) / 7))
        return {
          date: forecastDate.toISOString().slice(0, 10),
          revenue,
          lower: revenue * (1 - confidenceSpread),
          upper: revenue * (1 + confidenceSpread),
        }
      })
    : []
  const projectedRevenue = nextSeven.reduce((sum, day) => sum + day.revenue, 0)

  return {
    daysAvailable: history.length,
    history: history.slice(-14),
    lastAverage,
    trend,
    confidenceSpread,
    nextSeven,
    projectedRevenue,
    isReady: history.length >= 14,
  }
}
