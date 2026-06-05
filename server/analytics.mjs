export function parseCsvRows(text) {
  const rows = []
  let cell = ''
  let row = []
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    const next = text[index + 1]

    if (char === '"' && inQuotes && next === '"') {
      cell += '"'
      index += 1
    } else if (char === '"') {
      inQuotes = !inQuotes
    } else if (char === ',' && !inQuotes) {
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

export function normalizeKey(key) {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function pick(record, keys) {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== '') {
      return record[key]
    }
  }
  return ''
}

export function parseCsv(text) {
  const rows = parseCsvRows(text)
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
    const numeric = (keys) => {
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
      supplierId: pick(record, ['supplierid']),
      warehouseId: pick(record, ['warehouseid']),
      carrier: pick(record, ['carrier']),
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

export function getDataQuality(rows) {
  const totalRows = rows.length
  const datedRows = rows.filter((row) => row.date && !Number.isNaN(new Date(row.date).getTime())).length
  const revenueRows = rows.filter((row) => row.revenue > 0).length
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

function addDays(date, days) {
  const nextDate = new Date(date)
  nextDate.setDate(nextDate.getDate() + days)
  return nextDate
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

export function buildForecast(rows) {
  const revenueByDay = new Map()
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
  const lastAverage = lastSeven.reduce((sum, day) => sum + day.revenue, 0) / Math.max(lastSeven.length, 1)
  const previousAverage =
    previousSeven.reduce((sum, day) => sum + day.revenue, 0) / Math.max(previousSeven.length, 1)
  const rawTrend = previousAverage > 0 ? (lastAverage - previousAverage) / previousAverage : 0
  const trend = clamp(rawTrend, -0.18, 0.18)
  const lastDate = history.length ? new Date(history[history.length - 1].date) : undefined
  const nextSeven = lastDate
    ? Array.from({ length: 7 }, (_, index) => {
        const forecastDate = addDays(lastDate, index + 1)
        const revenue = lastAverage * (1 + trend * ((index + 1) / 7))
        return { date: forecastDate.toISOString().slice(0, 10), revenue }
      })
    : []

  return {
    daysAvailable: history.length,
    trend,
    nextSeven,
    projectedRevenue: nextSeven.reduce((sum, day) => sum + day.revenue, 0),
    isReady: history.length >= 14,
  }
}

export function analyzeRows(rows) {
  const filteredRows = rows.filter((row) => row.revenue > 0 || row.quantity > 0)
  const quality = getDataQuality(filteredRows)
  const forecast = buildForecast(filteredRows)
  const revenue = filteredRows.reduce((sum, row) => sum + row.revenue, 0)
  const cost = filteredRows.reduce((sum, row) => sum + (row.cost ?? 0), 0)
  const quantity = filteredRows.reduce((sum, row) => sum + row.quantity, 0)
  const customers = new Set(filteredRows.map((row) => row.customerId).filter(Boolean)).size
  const products = new Set(filteredRows.map((row) => row.productId).filter(Boolean)).size
  const suppliers = new Set(filteredRows.map((row) => row.supplierId).filter(Boolean)).size
  const warehouses = new Set(filteredRows.map((row) => row.warehouseId).filter(Boolean)).size
  const invoices = new Set(filteredRows.map((row) => row.invoiceNo).filter(Boolean)).size
  const marketingSpend = filteredRows.reduce((sum, row) => sum + (row.marketingSpend ?? 0), 0)
  const logisticsCost = filteredRows.reduce((sum, row) => sum + (row.logisticsCost ?? 0), 0)
  const carbonKg = filteredRows.reduce((sum, row) => sum + (row.carbonKg ?? 0), 0)
  const lowStockRows = filteredRows.filter(
    (row) =>
      typeof row.inventoryOnHand === 'number' &&
      typeof row.reorderPoint === 'number' &&
      row.inventoryOnHand <= row.reorderPoint,
  ).length
  const contractChecks = [
    quality.totalRows > 0,
    quality.forecastReady,
    quality.costRows > 0,
    quality.supplyReady,
    quality.realtimeReady,
    quality.esgReady,
  ]
  const cloudReadiness = Math.round(
    (contractChecks.filter(Boolean).length / contractChecks.length) * 100,
  )

  return {
    generatedAt: new Date().toISOString(),
    rows: filteredRows.length,
    metrics: {
      revenue,
      cost,
      grossMargin: revenue > 0 && cost > 0 ? (revenue - cost) / revenue : null,
      quantity,
      invoices,
      averageOrder: invoices > 0 ? revenue / invoices : 0,
      customers,
      products,
      suppliers,
      warehouses,
    },
    readiness: quality,
    forecast,
    operations: {
      lowStockRows,
      stockoutRiskRate: lowStockRows / Math.max(quality.inventoryRows, 1),
      marketingRoi: marketingSpend > 0 ? revenue / marketingSpend : null,
      logisticsShare: logisticsCost / Math.max(revenue, 1),
      carbonKg,
      cloudReadiness,
    },
    recommendations: buildRecommendations({ forecast, revenue, cost, lowStockRows, quality, marketingSpend, logisticsCost, carbonKg }),
  }
}

function buildRecommendations({ forecast, revenue, cost, lowStockRows, quality, marketingSpend, logisticsCost, carbonKg }) {
  return [
    forecast.isReady
      ? `Plan for next-7-day revenue of ${Math.round(forecast.projectedRevenue).toLocaleString('en-IN')}.`
      : 'Add at least 14 dated sales days to unlock reliable forecasting.',
    lowStockRows > 0
      ? `Review ${lowStockRows.toLocaleString('en-IN')} low-stock rows before running promotions.`
      : 'No low-stock rows detected in the current inventory contract.',
    revenue > 0 && cost > 0
      ? `Gross margin is ${(((revenue - cost) / revenue) * 100).toFixed(1)}%; monitor logistics and return cost drivers.`
      : 'Add cost or profit fields to unlock margin optimization.',
    marketingSpend > 0
      ? `Marketing ROI signal is ${(revenue / marketingSpend).toFixed(1)}x; compare against campaign lift before scaling spend.`
      : 'Add marketing_spend and campaign_id to activate campaign recommendations.',
    quality.esgReady
      ? `ESG contract is ready; carbon impact is ${carbonKg.toFixed(1)} kg.`
      : 'Add carbon, packaging, transport, energy, or waste fields for ESG analytics.',
    logisticsCost > 0
      ? `Logistics cost is ${((logisticsCost / Math.max(revenue, 1)) * 100).toFixed(1)}% of revenue.`
      : 'Add logistics_cost to quantify supply chain cost pressure.',
  ]
}
