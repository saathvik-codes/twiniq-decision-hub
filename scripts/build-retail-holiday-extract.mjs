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
const extractPath = path.join(root, 'public', 'data', 'online-retail-holiday-extract.csv')
const maxRows = 7500

function csvCell(value) {
  const text = value == null ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const workbook = XLSX.readFile(sourcePath, { cellDates: true })
const sheet = workbook.Sheets[workbook.SheetNames[0]]
const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' })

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

const csv = [
  headers.join(','),
  ...holidayRows.map((row) => headers.map((header) => csvCell(row[header])).join(',')),
].join('\n')

fs.writeFileSync(extractPath, `${csv}\n`)
console.log(`Generated ${extractPath} with ${holidayRows.length} rows.`)
