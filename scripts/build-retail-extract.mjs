import fs from 'node:fs'
import path from 'node:path'
import XLSX from 'xlsx'

const root = process.cwd()
const sourcePath = path.join(
  root,
  'public',
  'data',
  'online-retail-uci',
  'Online Retail.xlsx',
)
const extractPath = path.join(root, 'public', 'data', 'online-retail-extract.csv')
const holidayExtractPath = path.join(root, 'public', 'data', 'online-retail-holiday-extract.csv')
const manifestPath = path.join(root, 'public', 'data', 'dataset-manifest.json')
const maxRows = 7500

function csvCell(value) {
  const text = value == null ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const workbook = XLSX.readFile(sourcePath, { cellDates: true })
const sheet = workbook.Sheets[workbook.SheetNames[0]]
const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })

const eligibleRows = rows
  .filter((row) => Number(row.Quantity) > 0 && Number(row.UnitPrice) > 0)

const step = Math.max(1, Math.floor(eligibleRows.length / maxRows))
const sampledRows = eligibleRows.filter((_, index) => index % step === 0).slice(0, maxRows)

const cleanRows = sampledRows
  .map((row) => ({
    date: row.InvoiceDate instanceof Date ? row.InvoiceDate.toISOString() : row.InvoiceDate,
    store_id: row.Country || 'Unknown',
    region: row.Country || 'Unknown',
    product_id: row.StockCode,
    customer_id: row.CustomerID,
    revenue: (Number(row.Quantity) * Number(row.UnitPrice)).toFixed(2),
    cost: '',
    quantity: Number(row.Quantity),
    invoice_no: row.InvoiceNo,
    description: row.Description,
    unit_price: Number(row.UnitPrice).toFixed(2),
  }))

const headers = [
  'date',
  'store_id',
  'region',
  'product_id',
  'customer_id',
  'revenue',
  'cost',
  'quantity',
  'invoice_no',
  'description',
  'unit_price',
]

const csv = [
  headers.join(','),
  ...cleanRows.map((row) => headers.map((header) => csvCell(row[header])).join(',')),
].join('\n')

fs.writeFileSync(extractPath, `${csv}\n`)

const holidayRows = rows
  .filter((row) => {
    const date = row.InvoiceDate instanceof Date ? row.InvoiceDate : new Date(row.InvoiceDate)
    return (
      Number(row.Quantity) > 0 &&
      Number(row.UnitPrice) > 0 &&
      !Number.isNaN(date.getTime()) &&
      date.getUTCMonth() >= 9
    )
  })
  .slice(0, maxRows)
  .map((row) => ({
    date: row.InvoiceDate instanceof Date ? row.InvoiceDate.toISOString() : row.InvoiceDate,
    store_id: row.Country || 'Unknown',
    region: row.Country || 'Unknown',
    product_id: row.StockCode,
    customer_id: row.CustomerID,
    revenue: (Number(row.Quantity) * Number(row.UnitPrice)).toFixed(2),
    cost: '',
    quantity: Number(row.Quantity),
    invoice_no: row.InvoiceNo,
    description: row.Description,
    unit_price: Number(row.UnitPrice).toFixed(2),
  }))
const holidayCsv = [
  headers.join(','),
  ...holidayRows.map((row) => headers.map((header) => csvCell(row[header])).join(',')),
].join('\n')

fs.writeFileSync(holidayExtractPath, `${holidayCsv}\n`)
fs.writeFileSync(
  manifestPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      sources: [
        {
          id: 'uci-online-retail',
          name: 'Online Retail',
          provider: 'UCI Machine Learning Repository',
          sourceUrl: 'https://archive.ics.uci.edu/dataset/352/online+retail',
          downloadUrl: 'https://archive.ics.uci.edu/static/public/352/online+retail.zip',
          doi: '10.24432/C5BW33',
          license: 'Creative Commons Attribution 4.0 International',
          rawFile: 'public/data/online-retail-uci/Online Retail.xlsx',
          extractFile: 'public/data/online-retail-extract.csv',
          holidayExtractFile: 'public/data/online-retail-holiday-extract.csv',
          rawRows: rows.length,
          extractRows: cleanRows.length,
          holidayExtractRows: holidayRows.length,
          notes:
            'Rows are a spread-out cleaned extract from the UCI workbook to preserve time-series coverage. Cost is unavailable in the source and remains blank.',
        },
      ],
    },
    null,
    2,
  )}\n`,
)

console.log(`Generated ${extractPath} with ${cleanRows.length} rows.`)
