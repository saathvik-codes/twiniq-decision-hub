import { describe, expect, it } from 'vitest'
import {
  buildForecast,
  correlation,
  parseCsv,
  parseCsvRows,
  parseEconomicSignal,
  getDataQuality,
  parseJson,
  parseTsv,
} from './analytics'

describe('analytics parsing', () => {
  it('parses quoted CSV cells with embedded commas', () => {
    const rows = parseCsvRows('name,description\nA,"large, blue item"\n')

    expect(rows[1]).toEqual(['A', 'large, blue item'])
  })

  it('normalizes UCI-style retail rows', () => {
    const rows = parseCsv(
      [
        'date,store_id,region,product_id,customer_id,revenue,cost,quantity,invoice_no,description',
        '2024-01-01,UK,UK,SKU-1,C-1,120,,4,INV-1,"Basket item"',
      ].join('\n'),
    )

    expect(rows[0]).toMatchObject({
      date: '2024-01-01',
      storeId: 'UK',
      productId: 'SKU-1',
      customerId: 'C-1',
      invoiceNo: 'INV-1',
      revenue: 120,
      quantity: 4,
    })
  })

  it('normalizes Superstore-style rows and infers cost from profit', () => {
    const rows = parseCsv(
      [
        'Order Date,Order ID,Order Quantity,Sales,Profit,Customer Name,Region,Product Name',
        '2024-01-01,O-1,3,300,75,Ada,West,Chair',
      ].join('\n'),
    )

    expect(rows[0].revenue).toBe(300)
    expect(rows[0].cost).toBe(225)
    expect(rows[0].quantity).toBe(3)
    expect(rows[0].customerId).toBe('Ada')
  })

  it('normalizes Supermarket-style rows using Total as revenue', () => {
    const rows = parseCsv(
      [
        'Invoice ID,Date,Branch,Customer type,Product line,Quantity,Total,gross income',
        'I-1,2024-01-01,A,Member,Food,5,525,25',
      ].join('\n'),
    )

    expect(rows[0].invoiceNo).toBe('I-1')
    expect(rows[0].revenue).toBe(525)
    expect(rows[0].cost).toBe(500)
    expect(rows[0].productId).toBe('Food')
  })

  it('normalizes TSV uploads', () => {
    const rows = parseTsv('date\tstore_id\tproduct_id\trevenue\tquantity\n2024-01-01\tS1\tP1\t42\t2\n')

    expect(rows[0]).toMatchObject({
      date: '2024-01-01',
      storeId: 'S1',
      productId: 'P1',
      revenue: 42,
      quantity: 2,
    })
  })

  it('normalizes JSON array uploads', () => {
    const rows = parseJson(
      JSON.stringify([
        {
          date: '2024-01-01',
          store_id: 'S1',
          product_id: 'P1',
          revenue: 99,
          quantity: 3,
        },
      ]),
    )

    expect(rows[0].revenue).toBe(99)
    expect(rows[0].quantity).toBe(3)
  })

  it('detects complete feature fields for unlocked modules', () => {
    const rows = parseCsv(
      [
        'timestamp,date,store_id,product_id,revenue,cost,quantity,supplier_id,warehouse_id,inventory_on_hand,reorder_point,lead_time_days,marketing_spend,returns,logistics_cost,carbon_kg,packaging_kg,transport_km,warehouse_energy_kwh,waste_kg',
        '2024-01-01T10:00:00Z,2024-01-01,S1,P1,100,60,4,SUP1,WH1,200,50,5,10,1,8,12.5,2.1,80,4.2,0.3',
      ].join('\n'),
    )
    const quality = getDataQuality(rows)

    expect(quality.supplyReady).toBe(true)
    expect(quality.advisorReady).toBe(true)
    expect(quality.realtimeReady).toBe(true)
    expect(quality.esgReady).toBe(true)
  })
})

describe('analytics calculations', () => {
  it('builds a forecast when at least 14 dated sales days exist', () => {
    const rows = Array.from({ length: 14 }, (_, index) => ({
      date: `2024-01-${String(index + 1).padStart(2, '0')}`,
      revenue: 100 + index * 10,
      quantity: 1,
    }))

    const forecast = buildForecast(rows)

    expect(forecast.isReady).toBe(true)
    expect(forecast.nextSeven).toHaveLength(7)
    expect(forecast.projectedRevenue).toBeGreaterThan(0)
    expect(forecast.nextSeven[0].lower).toBeLessThan(forecast.nextSeven[0].revenue)
    expect(forecast.nextSeven[0].upper).toBeGreaterThan(forecast.nextSeven[0].revenue)
  })

  it('does not claim forecast readiness without enough dated history', () => {
    const forecast = buildForecast([
      { date: '2024-01-01', revenue: 100, quantity: 1 },
      { date: '2024-01-02', revenue: 120, quantity: 1 },
    ])

    expect(forecast.isReady).toBe(false)
    expect(forecast.daysAvailable).toBe(2)
  })

  it('calculates correlation for aligned numeric arrays', () => {
    expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1)
  })

  it('parses latest economic signal and previous value', () => {
    const signal = parseEconomicSignal('DATE,RSAFS\n2024-01-01,100\n2024-02-01,110\n', 'Retail Sales')

    expect(signal).toEqual({
      name: 'Retail Sales',
      date: '2024-02-01',
      value: 110,
      previous: 100,
    })
  })
})
