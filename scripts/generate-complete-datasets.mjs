import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const outputDir = path.join(root, 'public', 'data', 'complete')
const headers = [
  'timestamp',
  'date',
  'store_id',
  'region',
  'product_id',
  'customer_id',
  'invoice_no',
  'description',
  'supplier_id',
  'warehouse_id',
  'quantity',
  'revenue',
  'cost',
  'inventory_on_hand',
  'reorder_point',
  'lead_time_days',
  'marketing_spend',
  'returns',
  'logistics_cost',
  'campaign_id',
  'carbon_kg',
  'packaging_kg',
  'transport_km',
  'warehouse_energy_kwh',
  'waste_kg',
  'carrier',
  'fuel_type',
]

const regions = ['North', 'South', 'East', 'West']
const products = [
  ['SKU-1001', 'Premium Rice 5kg', 540],
  ['SKU-1002', 'Organic Tea Pack', 220],
  ['SKU-1003', 'Cold Pressed Oil', 360],
  ['SKU-1004', 'Daily Bread Loaf', 55],
  ['SKU-1005', 'Detergent Refill', 180],
  ['SKU-1006', 'Breakfast Cereal', 310],
  ['SKU-1007', 'Fresh Juice', 95],
  ['SKU-1008', 'Chocolate Box', 240],
]
const carriers = ['BlueDart', 'Delhivery', 'Shadowfax', 'EcomExpress']
const fuels = ['diesel', 'cng', 'electric', 'hybrid']

function csvCell(value) {
  const text = String(value ?? '')
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function formatDate(date) {
  return date.toISOString().slice(0, 10)
}

fs.mkdirSync(outputDir, { recursive: true })

for (let dataset = 1; dataset <= 10; dataset += 1) {
  const rows = []
  const start = new Date(Date.UTC(2025, dataset % 6, 1))
  const priceLift = 1 + dataset * 0.015
  const demandLift = 1 + dataset * 0.02

  for (let day = 0; day < 90; day += 1) {
    const date = new Date(start)
    date.setUTCDate(start.getUTCDate() + day)

    for (let item = 0; item < products.length; item += 1) {
      const [productId, description, basePrice] = products[item]
      const region = regions[(day + item + dataset) % regions.length]
      const quantity = Math.max(
        1,
        Math.round((8 + ((day + item * 3 + dataset) % 22)) * demandLift),
      )
      const unitPrice = Number(basePrice) * priceLift
      const revenue = quantity * unitPrice
      const cost = revenue * (0.58 + ((item + dataset) % 5) * 0.025)
      const inventoryOnHand = 180 + ((day * 7 + item * 31 + dataset * 13) % 420)
      const reorderPoint = 110 + ((item + dataset) % 5) * 18
      const leadTimeDays = 3 + ((item + dataset) % 8)
      const marketingSpend = revenue * (0.035 + (dataset % 4) * 0.006)
      const returns = Math.round(quantity * (((item + day) % 8) / 100))
      const logisticsCost = revenue * (0.045 + ((day + item) % 4) * 0.008)
      const transportKm = 35 + ((day * 9 + item * 17 + dataset) % 260)
      const fuelType = fuels[(item + dataset) % fuels.length]
      const fuelFactor = fuelType === 'electric' ? 0.09 : fuelType === 'cng' ? 0.16 : 0.24
      const carbonKg = transportKm * fuelFactor + quantity * 0.018
      const packagingKg = quantity * (0.04 + (item % 3) * 0.015)
      const warehouseEnergyKwh = quantity * (0.11 + (dataset % 3) * 0.02)
      const wasteKg = returns * 0.08 + quantity * 0.003
      const timestamp = `${formatDate(date)}T${String(9 + (item % 8)).padStart(2, '0')}:00:00Z`

      rows.push({
        timestamp,
        date: formatDate(date),
        store_id: `STORE-${(dataset * 7 + item) % 24}`,
        region,
        product_id: productId,
        customer_id: `CUST-${10000 + ((day * 13 + item * 41 + dataset * 97) % 1800)}`,
        invoice_no: `INV-${dataset}-${day}-${item}`,
        description,
        supplier_id: `SUP-${(item + dataset) % 12}`,
        warehouse_id: `WH-${(item + dataset) % 6}`,
        quantity,
        revenue: revenue.toFixed(2),
        cost: cost.toFixed(2),
        inventory_on_hand: inventoryOnHand,
        reorder_point: reorderPoint,
        lead_time_days: leadTimeDays,
        marketing_spend: marketingSpend.toFixed(2),
        returns,
        logistics_cost: logisticsCost.toFixed(2),
        campaign_id: `CMP-${(day + dataset) % 9}`,
        carbon_kg: carbonKg.toFixed(3),
        packaging_kg: packagingKg.toFixed(3),
        transport_km: transportKm,
        warehouse_energy_kwh: warehouseEnergyKwh.toFixed(3),
        waste_kg: wasteKg.toFixed(3),
        carrier: carriers[(day + item + dataset) % carriers.length],
        fuel_type: fuelType,
      })
    }
  }

  const csv = [
    headers.join(','),
    ...rows.map((row) => headers.map((header) => csvCell(row[header])).join(',')),
  ].join('\n')
  const file = `complete-retail-twin-${String(dataset).padStart(2, '0')}.csv`
  fs.writeFileSync(path.join(outputDir, file), `${csv}\n`)
  console.log(`Generated ${file}: ${rows.length} rows`)
}
