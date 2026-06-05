import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeRows, parseCsv } from './analytics.mjs'

const csv = `date,timestamp,store_id,region,product_id,customer_id,invoice_no,supplier_id,warehouse_id,quantity,revenue,cost,inventory_on_hand,reorder_point,lead_time_days,marketing_spend,returns,logistics_cost,carbon_kg,packaging_kg,transport_km
2026-01-01,2026-01-01T09:00:00,S001,West,P001,C001,I001,SUP1,W1,4,1000,650,8,10,5,100,1,40,12,3,200
2026-01-02,2026-01-02T09:00:00,S001,West,P001,C002,I002,SUP1,W1,5,1200,750,7,10,5,120,1,42,14,4,220
2026-01-03,2026-01-03T09:00:00,S001,West,P001,C003,I003,SUP1,W1,6,1300,850,6,10,5,130,1,44,15,5,230
2026-01-04,2026-01-04T09:00:00,S001,West,P001,C004,I004,SUP1,W1,7,1400,900,5,10,5,140,1,46,16,6,240
2026-01-05,2026-01-05T09:00:00,S001,West,P001,C005,I005,SUP1,W1,8,1500,950,4,10,5,150,1,48,17,7,250
2026-01-06,2026-01-06T09:00:00,S001,West,P001,C006,I006,SUP1,W1,9,1600,1000,3,10,5,160,1,50,18,8,260
2026-01-07,2026-01-07T09:00:00,S001,West,P001,C007,I007,SUP1,W1,10,1700,1050,2,10,5,170,1,52,19,9,270
2026-01-08,2026-01-08T09:00:00,S001,West,P001,C008,I008,SUP1,W1,11,1800,1100,12,10,5,180,1,54,20,10,280
2026-01-09,2026-01-09T09:00:00,S001,West,P001,C009,I009,SUP1,W1,12,1900,1150,12,10,5,190,1,56,21,11,290
2026-01-10,2026-01-10T09:00:00,S001,West,P001,C010,I010,SUP1,W1,13,2000,1200,12,10,5,200,1,58,22,12,300
2026-01-11,2026-01-11T09:00:00,S001,West,P001,C011,I011,SUP1,W1,14,2100,1250,12,10,5,210,1,60,23,13,310
2026-01-12,2026-01-12T09:00:00,S001,West,P001,C012,I012,SUP1,W1,15,2200,1300,12,10,5,220,1,62,24,14,320
2026-01-13,2026-01-13T09:00:00,S001,West,P001,C013,I013,SUP1,W1,16,2300,1350,12,10,5,230,1,64,25,15,330
2026-01-14,2026-01-14T09:00:00,S001,West,P001,C014,I014,SUP1,W1,17,2400,1400,12,10,5,240,1,66,26,16,340`

test('backend analysis produces readiness, forecast, and recommendations', () => {
  const rows = parseCsv(csv)
  const analysis = analyzeRows(rows)

  assert.equal(analysis.rows, 14)
  assert.equal(analysis.readiness.forecastReady, true)
  assert.equal(analysis.readiness.supplyReady, true)
  assert.equal(analysis.readiness.realtimeReady, true)
  assert.equal(analysis.readiness.esgReady, true)
  assert.equal(analysis.forecast.isReady, true)
  assert.equal(analysis.operations.cloudReadiness, 100)
  assert.ok(analysis.recommendations.length >= 5)
})
