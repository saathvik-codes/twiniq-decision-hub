import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  BarChart3,
  Boxes,
  BrainCircuit,
  Building2,
  Cloud,
  Database,
  Factory,
  FileSpreadsheet,
  Gauge,
  Leaf,
  LineChart,
  RadioTower,
  SearchCheck,
  ShieldCheck,
  Store,
  Upload,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  buildForecast,
  correlation,
  getDataQuality,
  parseCsv,
  parseEconomicSignal,
  parseUploadedText,
  type ExternalSignal,
  type PosRow,
} from './analytics'
import './App.css'

type ModuleId =
  | 'health'
  | 'stats'
  | 'forecast'
  | 'customers'
  | 'scenario'
  | 'supply'
  | 'advisor'
  | 'cloud'
  | 'realtime'
  | 'esg'
  | 'admin'

type Module = {
  id: ModuleId
  name: string
  stage: 'Ready' | 'Needs data'
  icon: typeof Gauge
  summary: string
}

type Tab = {
  id: string
  label: string
  icon: typeof Gauge
}

type SourceStatus = {
  name: string
  provider: string
  rows: number
  note: string
}

type DatasetSource = {
  id: string
  name: string
  provider: string
  kind: 'transaction' | 'economic'
  localPath: string
  purpose: string
  license: string
}

const modules: Module[] = [
  {
    id: 'health',
    name: 'Business Health',
    stage: 'Ready',
    icon: Gauge,
    summary: 'Read the current business performance from the loaded retail data.',
  },
  {
    id: 'stats',
    name: 'Statistics',
    stage: 'Ready',
    icon: SearchCheck,
    summary: 'Quick statistical signals from revenue, orders, customers, and products.',
  },
  {
    id: 'forecast',
    name: 'Forecasting',
    stage: 'Ready',
    icon: LineChart,
    summary: 'Predict the next 7 days using recent dated transaction history.',
  },
  {
    id: 'customers',
    name: 'Customers',
    stage: 'Ready',
    icon: Users,
    summary: 'Understand customer coverage and purchase concentration.',
  },
  {
    id: 'scenario',
    name: 'Scenario Simulator',
    stage: 'Ready',
    icon: BrainCircuit,
    summary: 'Estimate revenue impact from pricing and demand assumptions.',
  },
  {
    id: 'supply',
    name: 'Supply Chain',
    stage: 'Needs data',
    icon: Factory,
    summary: 'Requires inventory, supplier, lead-time, and warehouse feeds.',
  },
  {
    id: 'advisor',
    name: 'AI Advisor',
    stage: 'Needs data',
    icon: ShieldCheck,
    summary: 'Requires full KPI, cost, inventory, and marketing context.',
  },
  {
    id: 'cloud',
    name: 'Cloud Analytics',
    stage: 'Needs data',
    icon: Cloud,
    summary: 'Architecture and data pipeline module for deployment.',
  },
  {
    id: 'realtime',
    name: 'Real-Time',
    stage: 'Needs data',
    icon: RadioTower,
    summary: 'Requires streaming POS events or API ingestion.',
  },
  {
    id: 'esg',
    name: 'ESG',
    stage: 'Needs data',
    icon: Leaf,
    summary: 'Requires emissions, packaging, and logistics data.',
  },
  {
    id: 'admin',
    name: 'Admin Console',
    stage: 'Needs data',
    icon: ShieldCheck,
    summary: 'Login, API status, saved analysis runs, stored uploads, and AI advisor operations.',
  },
]

const healthTabs: Tab[] = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'financials', label: 'Financials', icon: BarChart3 },
  { id: 'products', label: 'Products', icon: Boxes },
  { id: 'sources', label: 'Data Source', icon: Database },
]

const datasetSources: DatasetSource[] = [
  ...Array.from({ length: 10 }, (_, index) => {
    const id = String(index + 1).padStart(2, '0')
    return {
      id: `complete-retail-twin-${id}`,
      name: `Complete Retail Twin ${id}`,
      provider: 'TwinIQ complete demo pack',
      kind: 'transaction' as const,
      localPath: `/data/complete/complete-retail-twin-${id}.csv`,
      purpose: 'Complete dataset with sales, inventory, suppliers, marketing, logistics, real-time, and ESG fields',
      license: 'Generated demo dataset',
    }
  }),
  {
    id: 'uci-online-retail',
    name: 'Online Retail',
    provider: 'UCI Machine Learning Repository',
    kind: 'transaction',
    localPath: '/data/online-retail-extract.csv',
    purpose: 'Transactions, customers, products, revenue, countries',
    license: 'CC BY 4.0',
  },
  {
    id: 'superstore-sales',
    name: 'Superstore Sales',
    provider: 'Curran / GitHub data mirror',
    kind: 'transaction',
    localPath: '/data/public-sources/superstore-sales.csv',
    purpose: 'Orders, sales, profit, products, customers, regions',
    license: 'Public sample dataset',
  },
  {
    id: 'uci-online-retail-holiday',
    name: 'Online Retail Holiday',
    provider: 'UCI Machine Learning Repository',
    kind: 'transaction',
    localPath: '/data/online-retail-holiday-extract.csv',
    purpose: 'Holiday-season retail transactions, customers, products, revenue',
    license: 'CC BY 4.0',
  },
  {
    id: 'supermarket-sales',
    name: 'Supermarket Sales',
    provider: 'Plotly datasets',
    kind: 'transaction',
    localPath: '/data/public-sources/supermarket-sales.csv',
    purpose: 'Invoices, product lines, branches, totals, quantities',
    license: 'Public dataset mirror',
  },
  {
    id: 'fred-rsafs',
    name: 'Advance Retail Sales',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-rsafs.csv',
    purpose: 'Monthly US retail sales signal',
    license: 'FRED public data',
  },
  {
    id: 'fred-cpi',
    name: 'Consumer Price Index',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-cpi.csv',
    purpose: 'Inflation signal for demand pressure',
    license: 'FRED public data',
  },
  {
    id: 'fred-unrate',
    name: 'Unemployment Rate',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-unrate.csv',
    purpose: 'Labor market signal',
    license: 'FRED public data',
  },
  {
    id: 'fred-pce',
    name: 'Personal Consumption Expenditures',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-pce.csv',
    purpose: 'Consumer spending signal',
    license: 'FRED public data',
  },
  {
    id: 'fred-income',
    name: 'Real Disposable Income',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-income.csv',
    purpose: 'Household income signal',
    license: 'FRED public data',
  },
  {
    id: 'fred-sentiment',
    name: 'Consumer Sentiment',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-sentiment.csv',
    purpose: 'Consumer confidence signal',
    license: 'FRED public data',
  },
  {
    id: 'fred-fedfunds',
    name: 'Federal Funds Rate',
    provider: 'FRED',
    kind: 'economic',
    localPath: '/data/public-sources/fred-fedfunds.csv',
    purpose: 'Interest-rate signal',
    license: 'FRED public data',
  },
]

const currency = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
  style: 'currency',
  currency: 'INR',
})

const shortDate = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
})

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
const STORAGE_KEYS = {
  module: 'twiniq.activeModule',
  tab: 'twiniq.activeTab',
  token: 'twiniq.adminToken',
}

const apiBase = import.meta.env.VITE_API_BASE ?? ''

function readStoredValue<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  if (typeof window === 'undefined') {
    return fallback
  }
  const stored = window.localStorage.getItem(key) as T | null
  return stored && allowed.includes(stored) ? stored : fallback
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <Database size={28} />
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  )
}

function MetricCard({
  label,
  value,
  note,
}: {
  label: string
  value?: string
  note: string
}) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value ?? 'Not available'}</strong>
      <p>{note}</p>
    </article>
  )
}

function MiniBarList({
  title,
  rows,
}: {
  title: string
  rows: Array<{ label: string; value: number }>
}) {
  const maxValue = Math.max(...rows.map((row) => row.value), 1)

  return (
    <article className="mini-chart">
      <h3>{title}</h3>
      <div>
        {rows.map((row) => (
          <div className="mini-bar-row" key={row.label}>
            <span>{row.label}</span>
            <div>
              <i style={{ width: `${(row.value / maxValue) * 100}%` }} />
            </div>
            <strong>{currency.format(row.value)}</strong>
          </div>
        ))}
      </div>
    </article>
  )
}

function ForecastView({
  forecast,
  hasRows,
}: {
  forecast: ReturnType<typeof buildForecast>
  hasRows: boolean
}) {
  if (!hasRows || !forecast.isReady) {
    return (
      <section className="tab-panel">
        <EmptyState
          title="Forecast needs dated transactions"
          detail={
            hasRows
              ? `Only ${forecast.daysAvailable} sales days found. Use data with at least 14 dated sales days.`
              : 'Load the UCI dataset or upload a CSV with date and revenue columns.'
          }
        />
      </section>
    )
  }

  const maxRevenue = Math.max(...forecast.nextSeven.map((day) => day.revenue))

  return (
    <section className="tab-panel forecast-panel">
      <div className="forecast-summary">
        <MetricCard
          label="Next 7 days"
          note="Projected revenue."
          value={currency.format(forecast.projectedRevenue)}
        />
        <MetricCard
          label="Daily run rate"
          note="Latest 7-day average."
          value={currency.format(forecast.lastAverage)}
        />
        <MetricCard
          label="Trend"
          note="Recent movement."
          value={`${(forecast.trend * 100).toFixed(1)}%`}
        />
        <MetricCard
          label="Range"
          note="Based on historical volatility."
          value={`+/- ${(forecast.confidenceSpread * 100).toFixed(0)}%`}
        />
      </div>
      <div className="method-card">
        <h3>How the prediction is detected</h3>
        <ol>
          <li>The app finds rows with a valid date and positive revenue.</li>
          <li>It groups revenue by day, so multiple transactions on the same day become one daily sales value.</li>
          <li>It compares the latest 7 sales days with the previous 7 sales days to detect trend.</li>
          <li>It projects the next 7 days from the recent run rate and trend.</li>
          <li>It adds a range using historical day-to-day volatility, so the forecast is shown as an estimate, not a guaranteed value.</li>
        </ol>
      </div>
      <div className="forecast-chart" aria-label="Seven day revenue forecast">
        {forecast.nextSeven.map((day) => (
          <div className="forecast-bar" key={day.date}>
            <span style={{ height: `${(day.revenue / maxRevenue) * 100}%` }} />
            <small>{shortDate.format(new Date(day.date))}</small>
          </div>
        ))}
      </div>
      <div className="forecast-table">
        <div className="forecast-table-head">
          <span>Date</span>
          <span>Low</span>
          <span>Forecast</span>
          <span>High</span>
        </div>
        {forecast.nextSeven.map((day) => (
          <div className="forecast-table-row" key={`${day.date}-row`}>
            <span>{shortDate.format(new Date(day.date))}</span>
            <span>{currency.format(day.lower)}</span>
            <strong>{currency.format(day.revenue)}</strong>
            <span>{currency.format(day.upper)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>(() =>
    readStoredValue(
      STORAGE_KEYS.module,
      'health',
      modules.map((module) => module.id),
    ),
  )
  const [activeTab, setActiveTab] = useState(() =>
    readStoredValue(
      STORAGE_KEYS.tab,
      'overview',
      healthTabs.map((tab) => tab.id),
    ),
  )
  const [priceChange, setPriceChange] = useState(5)
  const [rows, setRows] = useState<PosRow[]>([])
  const [signals, setSignals] = useState<ExternalSignal[]>([])
  const [source, setSource] = useState<SourceStatus | undefined>()
  const [isLoadingSource, setIsLoadingSource] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [dataAlert, setDataAlert] = useState<{ tone: 'info' | 'warning' | 'error'; message: string }>()
  const [adminToken, setAdminToken] = useState(() =>
    typeof window === 'undefined' ? '' : window.localStorage.getItem(STORAGE_KEYS.token) ?? '',
  )
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [adminStatus, setAdminStatus] = useState('Not checked')
  const [adminRuns, setAdminRuns] = useState<Array<Record<string, unknown>>>([])
  const [adminUploads, setAdminUploads] = useState<Array<Record<string, unknown>>>([])
  const [aiQuestion, setAiQuestion] = useState('What should the CEO do next?')
  const [aiAnswer, setAiAnswer] = useState('')
  const [adminBusy, setAdminBusy] = useState(false)

  const activeModuleConfig = modules.find((module) => module.id === activeModule) ?? modules[0]
  const hasRows = rows.length > 0

  const metrics = useMemo(() => {
    const revenue = rows.reduce((sum, row) => sum + row.revenue, 0)
    const costRows = rows.filter((row) => typeof row.cost === 'number')
    const cost = costRows.reduce((sum, row) => sum + (row.cost ?? 0), 0)
    const quantity = rows.reduce((sum, row) => sum + row.quantity, 0)
    const transactions = rows.length
    const customers = new Set(rows.map((row) => row.customerId).filter(Boolean)).size
    const stores = new Set(rows.map((row) => row.storeId).filter(Boolean)).size
    const products = new Set(rows.map((row) => row.productId).filter(Boolean)).size
    const invoices = new Set(rows.map((row) => row.invoiceNo).filter(Boolean)).size
    const quantityRevenueCorrelation = correlation(
      rows.map((row) => row.quantity),
      rows.map((row) => row.revenue),
    )

    return {
      revenue,
      cost,
      hasCost: costRows.length > 0,
      quantity,
      transactions,
      customers,
      stores,
      products,
      invoices,
      averageOrder: invoices > 0 ? revenue / invoices : 0,
      quantityRevenueCorrelation,
    }
  }, [rows])

  const forecast = useMemo(() => buildForecast(rows), [rows])
  const dataQuality = useMemo(() => getDataQuality(rows), [rows])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.module, activeModule)
  }, [activeModule])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.tab, activeTab)
  }, [activeTab])

  function getModuleStage(module: Module) {
    if (!hasRows) {
      return module.stage
    }
    if (module.id === 'supply') {
      return dataQuality.supplyReady ? 'Ready' : 'Needs data'
    }
    if (module.id === 'advisor') {
      return dataQuality.advisorReady ? 'Ready' : 'Needs data'
    }
    if (module.id === 'realtime') {
      return dataQuality.realtimeReady || signals.length ? 'Ready' : 'Needs data'
    }
    if (module.id === 'esg') {
      return dataQuality.esgReady ? 'Ready' : 'Needs data'
    }
    if (module.id === 'admin') {
      return adminToken ? 'Ready' : 'Needs data'
    }
    return 'Ready'
  }

  const topCustomers = useMemo(() => {
    const customerRevenue = new Map<string, number>()
    rows.forEach((row) => {
      if (row.customerId) {
        customerRevenue.set(row.customerId, (customerRevenue.get(row.customerId) ?? 0) + row.revenue)
      }
    })
    return Array.from(customerRevenue.entries())
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
  }, [rows])

  const scenario = useMemo(() => {
    const demandImpact = priceChange * -0.6
    const projectedRevenue = metrics.revenue * (1 + priceChange / 100) * (1 + demandImpact / 100)
    return {
      demandImpact,
      projectedRevenue,
      revenueDelta: projectedRevenue - metrics.revenue,
    }
  }, [metrics.revenue, priceChange])

  const regionRevenue = useMemo(() => {
    const values = new Map<string, number>()
    rows.forEach((row) => {
      const label = row.region || row.storeId || 'Unknown'
      values.set(label, (values.get(label) ?? 0) + row.revenue)
    })
    return Array.from(values.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value)
      .slice(0, 5)
  }, [rows])

  const productRevenue = useMemo(() => {
    const values = new Map<string, number>()
    rows.forEach((row) => {
      const label = row.description || row.productId || 'Unknown'
      values.set(label, (values.get(label) ?? 0) + row.revenue)
    })
    return Array.from(values.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((left, right) => right.value - left.value)
      .slice(0, 5)
  }, [rows])

  const operationalSignals = useMemo(() => {
    const marketingSpend = rows.reduce((sum, row) => sum + (row.marketingSpend ?? 0), 0)
    const returns = rows.reduce((sum, row) => sum + (row.returns ?? 0), 0)
    const logisticsCost = rows.reduce((sum, row) => sum + (row.logisticsCost ?? 0), 0)
    const lowStockRows = rows.filter(
      (row) =>
        typeof row.inventoryOnHand === 'number' &&
        typeof row.reorderPoint === 'number' &&
        row.inventoryOnHand <= row.reorderPoint,
    ).length
    const leadTimeRows = rows.filter((row) => typeof row.leadTimeDays === 'number')
    const avgLeadTime =
      leadTimeRows.reduce((sum, row) => sum + (row.leadTimeDays ?? 0), 0) /
      Math.max(leadTimeRows.length, 1)
    const totalCarbon = rows.reduce((sum, row) => sum + (row.carbonKg ?? 0), 0)
    const totalPackaging = rows.reduce((sum, row) => sum + (row.packagingKg ?? 0), 0)
    const totalTransport = rows.reduce((sum, row) => sum + (row.transportKm ?? 0), 0)
    const totalWaste = rows.reduce((sum, row) => sum + (row.wasteKg ?? 0), 0)
    const suppliers = new Set(rows.map((row) => row.supplierId).filter(Boolean)).size
    const warehouses = new Set(rows.map((row) => row.warehouseId).filter(Boolean)).size
    const campaigns = new Set(rows.map((row) => row.campaignId).filter(Boolean)).size
    const carriers = new Set(rows.map((row) => row.carrier).filter(Boolean)).size

    return {
      marketingSpend,
      returns,
      logisticsCost,
      lowStockRows,
      stockoutRiskRate: lowStockRows / Math.max(dataQuality.inventoryRows, 1),
      avgLeadTime,
      totalCarbon,
      totalPackaging,
      totalTransport,
      totalWaste,
      carbonIntensity: totalCarbon / Math.max(metrics.revenue / 100000, 1),
      marketingRoi: marketingSpend > 0 ? metrics.revenue / marketingSpend : 0,
      returnRate: returns / Math.max(metrics.quantity, 1),
      logisticsShare: logisticsCost / Math.max(metrics.revenue, 1),
      suppliers,
      warehouses,
      campaigns,
      carriers,
    }
  }, [dataQuality.inventoryRows, metrics.quantity, metrics.revenue, rows])

  const supplierRisk = useMemo(() => {
    const values = new Map<
      string,
      { revenue: number; quantity: number; leadTime: number; leadRows: number; lowStock: number }
    >()

    rows.forEach((row) => {
      if (!row.supplierId) {
        return
      }
      const current = values.get(row.supplierId) ?? {
        revenue: 0,
        quantity: 0,
        leadTime: 0,
        leadRows: 0,
        lowStock: 0,
      }
      current.revenue += row.revenue
      current.quantity += row.quantity
      if (typeof row.leadTimeDays === 'number') {
        current.leadTime += row.leadTimeDays
        current.leadRows += 1
      }
      if (
        typeof row.inventoryOnHand === 'number' &&
        typeof row.reorderPoint === 'number' &&
        row.inventoryOnHand <= row.reorderPoint
      ) {
        current.lowStock += 1
      }
      values.set(row.supplierId, current)
    })

    return Array.from(values.entries())
      .map(([supplier, value]) => {
        const avgLeadTime = value.leadTime / Math.max(value.leadRows, 1)
        const riskScore = value.lowStock * 4 + avgLeadTime * 2 + value.revenue / Math.max(metrics.revenue, 1) * 20
        return { supplier, ...value, avgLeadTime, riskScore }
      })
      .sort((left, right) => right.riskScore - left.riskScore)
      .slice(0, 5)
  }, [metrics.revenue, rows])

  const advisorActions = useMemo(() => {
    if (!hasRows) {
      return []
    }

    const actions = [
      {
        priority: forecast.isReady && forecast.trend < -0.03 ? 'High' : 'Medium',
        title: forecast.isReady
          ? forecast.trend < 0
            ? 'Stabilize the next 7-day revenue dip'
            : 'Prepare inventory for forecasted demand'
          : 'Add at least 14 dated sales days for forecast actions',
        impact: forecast.isReady ? currency.format(Math.abs(forecast.projectedRevenue * forecast.trend)) : 'Needs dates',
        detail: forecast.isReady
          ? `Forecast projects ${currency.format(forecast.projectedRevenue)} next-7-day revenue with ${(forecast.trend * 100).toFixed(1)}% trend.`
          : 'The advisor will calculate forward revenue once enough dated rows are available.',
      },
      {
        priority: operationalSignals.stockoutRiskRate > 0.18 ? 'High' : 'Medium',
        title:
          operationalSignals.lowStockRows > 0
            ? 'Protect revenue from low-stock products'
            : 'No immediate stockout pressure detected',
        impact: `${(operationalSignals.stockoutRiskRate * 100).toFixed(1)}% rows at risk`,
        detail: dataQuality.supplyReady
          ? `Low-stock rows: ${operationalSignals.lowStockRows.toLocaleString('en-IN')}; average supplier lead time: ${operationalSignals.avgLeadTime.toFixed(1)} days.`
          : 'Inventory, supplier, warehouse, and lead-time fields are required for stockout advice.',
      },
      {
        priority: metrics.hasCost && operationalSignals.logisticsShare > 0.08 ? 'High' : 'Medium',
        title: metrics.hasCost ? 'Improve margin by controlling operating cost' : 'Add cost fields for profit optimization',
        impact:
          metrics.hasCost && metrics.revenue > 0
            ? `${(((metrics.revenue - metrics.cost) / metrics.revenue) * 100).toFixed(1)}% margin`
            : 'Needs cost',
        detail: metrics.hasCost
          ? `Logistics is ${(operationalSignals.logisticsShare * 100).toFixed(1)}% of revenue and returns average ${operationalSignals.returnRate.toFixed(2)} units per unit sold.`
          : 'Cost, returns, and logistics columns unlock stronger profitability recommendations.',
      },
      {
        priority: operationalSignals.marketingRoi > 0 && operationalSignals.marketingRoi < 4 ? 'Medium' : 'Low',
        title:
          operationalSignals.marketingSpend > 0
            ? 'Tune campaign spend against revenue response'
            : 'Add campaign spend for marketing ROI',
        impact:
          operationalSignals.marketingSpend > 0
            ? `${operationalSignals.marketingRoi.toFixed(1)}x ROI signal`
            : 'Needs campaign data',
        detail:
          operationalSignals.marketingSpend > 0
            ? `${operationalSignals.campaigns.toLocaleString('en-IN')} campaigns detected from the active file.`
            : 'Marketing spend and campaign IDs allow campaign-level simulation.',
      },
      {
        priority: dataQuality.esgReady && operationalSignals.carbonIntensity > 45 ? 'Medium' : 'Low',
        title: dataQuality.esgReady ? 'Reduce carbon intensity in high-impact lanes' : 'Add ESG fields for sustainability advice',
        impact: dataQuality.esgReady
          ? `${operationalSignals.carbonIntensity.toFixed(1)} kg per lakh revenue`
          : 'Needs ESG',
        detail: dataQuality.esgReady
          ? `${operationalSignals.carriers.toLocaleString('en-IN')} carriers and ${operationalSignals.totalTransport.toLocaleString('en-IN')} transport km are available for lane review.`
          : 'Carbon, packaging, transport, energy, and waste fields unlock ESG decisions.',
      },
    ] as const

    const priorityRank = { High: 3, Medium: 2, Low: 1 }
    return [...actions].sort((left, right) => priorityRank[right.priority] - priorityRank[left.priority])
  }, [dataQuality.esgReady, dataQuality.supplyReady, forecast, hasRows, metrics, operationalSignals])

  const cloudReadiness = useMemo(() => {
    const checks = [
      { label: 'Transactions', ready: hasRows, detail: `${dataQuality.totalRows.toLocaleString('en-IN')} rows` },
      { label: 'Dates', ready: dataQuality.forecastReady, detail: `${dataQuality.datedRows.toLocaleString('en-IN')} dated rows` },
      { label: 'Costs', ready: metrics.hasCost, detail: `${dataQuality.costRows.toLocaleString('en-IN')} cost rows` },
      { label: 'Inventory', ready: dataQuality.supplyReady, detail: `${dataQuality.inventoryRows.toLocaleString('en-IN')} inventory rows` },
      { label: 'Real-time', ready: dataQuality.realtimeReady, detail: `${dataQuality.realtimeRows.toLocaleString('en-IN')} timestamp rows` },
      { label: 'ESG', ready: dataQuality.esgReady, detail: `${dataQuality.esgRows.toLocaleString('en-IN')} ESG rows` },
    ]
    const score = Math.round(
      (checks.filter((check) => check.ready).length / Math.max(checks.length, 1)) * 100,
    )
    return { checks, score }
  }, [dataQuality, hasRows, metrics.hasCost])

  const sectionBrief = useMemo(() => {
    if (!hasRows) {
      return 'Load a dataset to generate an executive business brief.'
    }

    const sourceName = source?.name ?? 'the active dataset'
    const forecastLine = forecast.isReady
      ? `The next seven day revenue forecast is ${currency.format(forecast.projectedRevenue)}, with a recent trend of ${(forecast.trend * 100).toFixed(1)} percent.`
      : 'Forecasting needs at least fourteen dated sales days.'
    const marginLine =
      metrics.hasCost && metrics.revenue > 0
        ? `Gross margin is ${(((metrics.revenue - metrics.cost) / metrics.revenue) * 100).toFixed(1)} percent.`
        : 'Cost data is not available, so margin recommendations are limited.'
    const supplyLine = dataQuality.supplyReady
      ? `Supply chain data is available across ${dataQuality.inventoryRows.toLocaleString('en-IN')} rows.`
      : 'Supply chain risk needs inventory, supplier, warehouse, and lead time columns.'
    const esgLine = dataQuality.esgReady
      ? `ESG data is available across ${dataQuality.esgRows.toLocaleString('en-IN')} rows.`
      : 'ESG scoring needs carbon, packaging, transport, energy, or waste columns.'

    if (activeModule === 'health') {
      if (activeTab === 'financials') {
        return `Financial brief for ${sourceName}. Revenue is ${currency.format(metrics.revenue)} across ${metrics.invoices.toLocaleString('en-IN')} orders. Average order value is ${currency.format(metrics.averageOrder)}. ${marginLine} Logistics cost is ${(operationalSignals.logisticsShare * 100).toFixed(1)} percent of revenue when logistics data is available.`
      }
      if (activeTab === 'products') {
        const topProduct = productRevenue[0]
        return `Product brief for ${sourceName}. The file contains ${metrics.products.toLocaleString('en-IN')} products and ${metrics.quantity.toLocaleString('en-IN')} units sold. ${topProduct ? `The leading product by revenue is ${topProduct.label}, contributing ${currency.format(topProduct.value)}.` : ''} Use this section to identify fast movers and product concentration.`
      }
      if (activeTab === 'sources') {
        return `Data source brief. The application includes ten complete retail twin datasets plus public transaction and economic datasets. Complete retail twin files unlock forecasting, supply chain, advisor, real-time, and ESG modules. Public datasets unlock only the modules supported by their columns.`
      }
      const topMarket = regionRevenue[0]
      return `Business health brief for ${sourceName}. Revenue is ${currency.format(metrics.revenue)} across ${metrics.invoices.toLocaleString('en-IN')} orders and ${metrics.customers.toLocaleString('en-IN')} customers. ${topMarket ? `The leading market is ${topMarket.label}, contributing ${currency.format(topMarket.value)}.` : ''} ${forecastLine} ${marginLine}`
    }

    if (activeModule === 'stats') {
      const correlationLabel =
        metrics.quantityRevenueCorrelation >= 0.75
          ? 'strong'
          : metrics.quantityRevenueCorrelation >= 0.4
            ? 'moderate'
            : 'weak'
      return `Statistics brief for ${sourceName}. Revenue per row is ${currency.format(metrics.revenue / Math.max(metrics.transactions, 1))}. Quantity to revenue correlation is ${metrics.quantityRevenueCorrelation.toFixed(2)}, which is a ${correlationLabel} relationship. Average order value is ${currency.format(metrics.averageOrder)} from ${metrics.transactions.toLocaleString('en-IN')} rows.`
    }

    if (activeModule === 'forecast') {
      return `Forecasting brief for ${sourceName}. ${forecastLine} The forecast range is plus or minus ${(forecast.confidenceSpread * 100).toFixed(0)} percent based on historical volatility. The prediction uses valid dates, daily revenue grouping, latest seven day average, previous seven day comparison, and volatility range.`
    }

    if (activeModule === 'customers') {
      const topCustomer = topCustomers[0]
      return `Customer intelligence brief for ${sourceName}. There are ${metrics.customers.toLocaleString('en-IN')} known customers with ${(metrics.transactions / Math.max(metrics.customers, 1)).toFixed(1)} rows per customer. ${topCustomer ? `The top customer is ${topCustomer[0]}, with ${currency.format(topCustomer[1])} revenue.` : ''} Use this section for VIP concentration and customer coverage.`
    }

    if (activeModule === 'scenario') {
      return `Scenario simulator brief for ${sourceName}. With a ${priceChange > 0 ? 'positive' : 'negative'} price change of ${priceChange} percent, projected revenue is ${currency.format(scenario.projectedRevenue)}. Demand impact is ${scenario.demandImpact.toFixed(1)} percent, and revenue change is ${currency.format(scenario.revenueDelta)}. The model applies a simple price elasticity assumption of minus zero point six.`
    }

    if (activeModule === 'supply') {
      const topSupplier = supplierRisk[0]
      return `Supply chain brief for ${sourceName}. ${supplyLine} Average lead time is ${operationalSignals.avgLeadTime.toFixed(1)} days, with ${operationalSignals.lowStockRows.toLocaleString('en-IN')} low-stock rows across ${operationalSignals.suppliers.toLocaleString('en-IN')} suppliers. ${topSupplier ? `The highest supplier risk watch item is ${topSupplier.supplier}, with ${currency.format(topSupplier.revenue)} revenue exposure and ${topSupplier.lowStock} low-stock rows.` : ''}`
    }

    if (activeModule === 'advisor') {
      const topAction = advisorActions[0]
      return `AI advisor brief for ${sourceName}. The advisor ranks business actions using forecast, margin, inventory, marketing, logistics, returns, and ESG signals. ${topAction ? `Top priority is ${topAction.title}. Impact signal: ${topAction.impact}. ${topAction.detail}` : ''} Stockout risk is ${(operationalSignals.stockoutRiskRate * 100).toFixed(1)} percent and marketing ROI is ${operationalSignals.marketingSpend > 0 ? `${operationalSignals.marketingRoi.toFixed(1)} times` : 'not available'}.`
    }

    if (activeModule === 'cloud') {
      return `Cloud analytics brief for ${sourceName}. Enterprise pipeline readiness is ${cloudReadiness.score} percent. The module checks transaction, date, cost, inventory, real-time, and ESG contracts. It also maps the pipeline from ingest and lake storage through ETL, warehouse, models, and operations monitoring.`
    }

    if (activeModule === 'realtime') {
      return `Real-time analytics brief for ${sourceName}. ${dataQuality.realtimeReady ? `${dataQuality.realtimeRows.toLocaleString('en-IN')} timestamped events are available for event monitoring. Latest event revenue is calculated from recent POS rows.` : 'Timestamped event rows are not available, so this module can show loaded economic signals instead.'}`
    }

    if (activeModule === 'esg') {
      return `ESG brief for ${sourceName}. ${esgLine} Total carbon is ${operationalSignals.totalCarbon.toLocaleString('en-IN', { maximumFractionDigits: 1 })} kilograms, packaging is ${operationalSignals.totalPackaging.toLocaleString('en-IN', { maximumFractionDigits: 1 })} kilograms, transport is ${operationalSignals.totalTransport.toLocaleString('en-IN')} kilometers, and waste is ${operationalSignals.totalWaste.toLocaleString('en-IN', { maximumFractionDigits: 1 })} kilograms. Carbon intensity is ${operationalSignals.carbonIntensity.toFixed(1)} kilograms per lakh revenue.`
    }

    if (activeModule === 'admin') {
      return `Admin console brief. This section manages backend operations including login, API health, saved analysis runs, stored uploads, and the OpenAI advisor endpoint. Current admin status is ${adminStatus}.`
    }

    return `Executive brief for ${sourceName}. Revenue is ${currency.format(metrics.revenue)} across ${metrics.invoices.toLocaleString('en-IN')} orders and ${metrics.customers.toLocaleString('en-IN')} customers. ${forecastLine} ${marginLine} ${supplyLine} ${esgLine}`
  }, [
    activeModule,
    activeTab,
    adminStatus,
    advisorActions,
    cloudReadiness.score,
    dataQuality,
    forecast,
    hasRows,
    metrics,
    operationalSignals,
    priceChange,
    productRevenue,
    regionRevenue,
    scenario,
    source,
    supplierRisk,
    topCustomers,
  ])

  function playBrief() {
    if (!('speechSynthesis' in window)) {
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(sectionBrief)
    utterance.rate = 0.95
    utterance.pitch = 1
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)
    setIsSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }

  function stopBrief() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setIsSpeaking(false)
  }

  function buildDataAlert(nextRows: PosRow[], nextSource: SourceStatus) {
    const quality = getDataQuality(nextRows)
    if (nextRows.length === 0) {
      return {
        tone: 'error' as const,
        message: `${nextSource.name} loaded, but no usable retail rows were detected. Check that the file has revenue or quantity columns.`,
      }
    }
    if (!quality.forecastReady || !quality.supplyReady || !quality.esgReady) {
      const missing = [
        !quality.forecastReady ? 'forecast dates' : '',
        !quality.supplyReady ? 'inventory fields' : '',
        !quality.esgReady ? 'ESG fields' : '',
      ].filter(Boolean)
      return {
        tone: 'warning' as const,
        message: `${nextSource.name} loaded with ${nextRows.length.toLocaleString('en-IN')} rows. Some modules need more columns: ${missing.join(', ')}.`,
      }
    }
    return {
      tone: 'info' as const,
      message: `${nextSource.name} is ready. Forecasting, supply chain, advisor, real-time, and ESG modules can use this dataset.`,
    }
  }

  function applyRows(nextRows: PosRow[], nextSource: SourceStatus) {
    setRows(nextRows)
    setSignals([])
    setSource(nextSource)
    setDataAlert(buildDataAlert(nextRows, nextSource))
  }

  async function loadDataset(dataset: DatasetSource) {
    if (isLoadingSource) {
      return
    }
    setIsLoadingSource(true)
    setDataAlert(undefined)

    try {
      const response = await fetch(dataset.localPath)
      if (!response.ok) {
        throw new Error(`Dataset request failed with status ${response.status}`)
      }
      const text = await response.text()

      if (dataset.kind === 'transaction') {
        const nextRows = parseCsv(text).filter((row) => row.revenue > 0 || row.quantity > 0)
        applyRows(nextRows, {
          name: dataset.name,
          provider: dataset.provider,
          rows: nextRows.length,
          note: dataset.purpose,
        })
        stopBrief()
        setActiveModule('health')
        setActiveTab('overview')
      } else {
        const signal = parseEconomicSignal(text, dataset.name)
        if (!signal) {
          throw new Error('No valid date/value signal rows were found')
        }
        setSignals((current) => [
          signal,
          ...current.filter((currentSignal) => currentSignal.name !== signal.name),
        ])
        setSource({
          name: dataset.name,
          provider: dataset.provider,
          rows: Math.max(0, text.trim().split(/\r\n|\n|\r/).length - 1),
          note: dataset.purpose,
        })
        setDataAlert({
          tone: 'info',
          message: `${dataset.name} loaded as an external signal. Open Real-Time to compare latest value and movement.`,
        })
        stopBrief()
        setActiveModule('realtime')
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown load error'
      setDataAlert({
        tone: 'error',
        message: `Could not load ${dataset.name}. ${detail}.`,
      })
    } finally {
      setIsLoadingSource(false)
    }
  }

  async function loadUciDataset() {
    await loadDataset(datasetSources[0])
  }

  function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }
    setDataAlert(undefined)

    const extension = file.name.toLowerCase().split('.').pop()
    if (!extension || !['csv', 'tsv', 'tab', 'json'].includes(extension)) {
      setDataAlert({
        tone: 'error',
        message: 'Unsupported file type. Upload CSV, TSV, TAB, or JSON.',
      })
      event.target.value = ''
      return
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setDataAlert({
        tone: 'error',
        message: `File is too large. Keep uploads under ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)} MB for browser-side analysis.`,
      })
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      try {
        const nextRows = parseUploadedText(String(reader.result ?? ''), file.name).filter(
          (row) => row.revenue > 0 || row.quantity > 0,
        )
        stopBrief()
        applyRows(nextRows, {
          name: file.name,
          provider: 'Uploaded file',
          rows: nextRows.length,
          note: 'User-provided local file parsed in the browser.',
        })
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'Unknown parse error'
        setDataAlert({
          tone: 'error',
          message: `Could not parse ${file.name}. ${detail}.`,
        })
      } finally {
        event.target.value = ''
      }
    }
    reader.onerror = () => {
      setDataAlert({
        tone: 'error',
        message: `Could not read ${file.name}. Try a smaller file or export it again.`,
      })
      event.target.value = ''
    }
    reader.readAsText(file)
  }

  async function adminRequest(path: string, options: RequestInit = {}) {
    const response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(adminToken ? { Authorization: `Bearer ${adminToken}` } : {}),
        ...options.headers,
      },
    })
    const payload = await response.json()
    if (!response.ok) {
      throw new Error(payload.error ?? `Request failed with ${response.status}`)
    }
    return payload
  }

  async function loginAdmin() {
    setAdminBusy(true)
    try {
      const payload = await adminRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: adminUsername, password: adminPassword }),
      })
      setAdminToken(payload.token)
      window.localStorage.setItem(STORAGE_KEYS.token, payload.token)
      setAdminPassword('')
      setAdminStatus(`Logged in as ${payload.user.username}`)
    } catch (error) {
      setAdminStatus(error instanceof Error ? error.message : 'Login failed')
    } finally {
      setAdminBusy(false)
    }
  }

  function logoutAdmin() {
    setAdminToken('')
    window.localStorage.removeItem(STORAGE_KEYS.token)
    setAdminStatus('Logged out')
    setAdminRuns([])
    setAdminUploads([])
  }

  async function refreshAdminData() {
    setAdminBusy(true)
    try {
      const [health, runs, uploads] = await Promise.all([
        adminRequest('/api/health'),
        adminRequest('/api/analysis-runs'),
        adminRequest('/api/uploads'),
      ])
      setAdminStatus(
        `API ok. DB: ${health.databaseConfigured ? 'configured' : 'not configured'}. OpenAI: ${health.openaiConfigured ? 'configured' : 'not configured'}.`,
      )
      setAdminRuns(runs.runs ?? [])
      setAdminUploads(uploads.uploads ?? [])
    } catch (error) {
      setAdminStatus(error instanceof Error ? error.message : 'Could not refresh admin data')
    } finally {
      setAdminBusy(false)
    }
  }

  async function askAiAdvisor() {
    setAdminBusy(true)
    setAiAnswer('')
    try {
      const payload = await adminRequest('/api/ai/advisor', {
        method: 'POST',
        body: JSON.stringify({
          datasetId: source?.name ? undefined : 'complete-retail-twin-01',
          dataset: source ? { id: source.name, name: source.name, provider: source.provider } : undefined,
          analysis: hasRows
            ? {
                rows: rows.length,
                metrics,
                readiness: dataQuality,
                forecast,
                operations: operationalSignals,
                recommendations: advisorActions.map((action) => action.title),
              }
            : undefined,
          question: aiQuestion,
        }),
      })
      setAiAnswer(payload.answer)
    } catch (error) {
      setAiAnswer(error instanceof Error ? error.message : 'AI advisor failed')
    } finally {
      setAdminBusy(false)
    }
  }

  function renderModule() {
    if (activeModule === 'forecast') {
      return <ForecastView forecast={forecast} hasRows={hasRows} />
    }

    if (activeModule === 'stats') {
      const correlationLabel =
        metrics.quantityRevenueCorrelation >= 0.75
          ? 'Strong'
          : metrics.quantityRevenueCorrelation >= 0.4
            ? 'Moderate'
            : 'Weak'
      return (
        <section className="tab-panel">
          {hasRows ? (
            <>
              <div className="metric-grid">
                <MetricCard
                  label="Revenue / Row"
                  note="Average transaction row value."
                  value={currency.format(metrics.revenue / Math.max(metrics.transactions, 1))}
                />
                <MetricCard
                  label="Qty-Revenue Corr."
                  note={`${correlationLabel} relationship.`}
                  value={metrics.quantityRevenueCorrelation.toFixed(2)}
                />
                <MetricCard
                  label="Avg Order"
                  note="Revenue per invoice."
                  value={currency.format(metrics.averageOrder)}
                />
                <MetricCard
                  label="Sample Size"
                  note="Rows available for analysis."
                  value={metrics.transactions.toLocaleString('en-IN')}
                />
              </div>
              <div className="method-card">
                <h3>What this means</h3>
                <ol>
                  <li>If quantity-revenue correlation is strong, sales growth is mostly volume-led.</li>
                  <li>If it is weak, pricing, product mix, or discounts may be influencing revenue more than units sold.</li>
                  <li>Average order value helps compare datasets with different row counts.</li>
                  <li>Sample size tells whether the analysis is broad enough to trust.</li>
                </ol>
              </div>
            </>
          ) : (
            <EmptyState
              title="Statistics need data"
              detail="Load the UCI dataset or upload a CSV to calculate statistical signals."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'customers') {
      return (
        <section className="tab-panel">
          {hasRows ? (
            <div className="insight-layout">
              <div className="metric-grid compact">
                <MetricCard
                  label="Customers"
                  note="Known customer IDs."
                  value={metrics.customers.toLocaleString('en-IN')}
                />
                <MetricCard
                  label="Rows / Customer"
                  note="Transaction density."
                  value={(metrics.transactions / Math.max(metrics.customers, 1)).toFixed(1)}
                />
              </div>
              <div className="rank-list">
                <h3>Top customers</h3>
                {topCustomers.map(([customer, revenue]) => (
                  <div key={customer}>
                    <span>{customer}</span>
                    <strong>{currency.format(revenue)}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Customer module needs data"
              detail="Load a source with customer IDs to see customer intelligence."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'scenario') {
      return (
        <section className="tab-panel">
          {hasRows ? (
            <div className="scenario-layout">
              <div className="scenario-control">
                <label htmlFor="price-change">Price change</label>
                <input
                  id="price-change"
                  max="20"
                  min="-20"
                  type="range"
                  value={priceChange}
                  onChange={(event) => setPriceChange(Number(event.target.value))}
                />
                <strong>{priceChange > 0 ? '+' : ''}{priceChange}%</strong>
              </div>
              <div className="metric-grid compact">
                <MetricCard
                  label="Projected Revenue"
                  note="Uses price change and simple elasticity."
                  value={currency.format(scenario.projectedRevenue)}
                />
                <MetricCard
                  label="Demand Impact"
                  note="Assumes -0.6 demand elasticity."
                  value={`${scenario.demandImpact.toFixed(1)}%`}
                />
                <MetricCard
                  label="Revenue Change"
                  note="Compared with current source."
                  value={currency.format(scenario.revenueDelta)}
                />
              </div>
            </div>
          ) : (
            <EmptyState
              title="Scenario simulator needs data"
              detail="Load data first, then test price changes and projected revenue impact."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'realtime') {
      const latestEvents = rows
        .filter((row) => row.timestamp)
        .sort((left, right) => String(right.timestamp).localeCompare(String(left.timestamp)))
        .slice(0, 6)

      return (
        <section className="tab-panel">
          {latestEvents.length ? (
            <div className="insight-layout">
              <div className="metric-grid compact">
                <MetricCard
                  label="Latest Events"
                  note="Rows with timestamps."
                  value={dataQuality.realtimeRows.toLocaleString('en-IN')}
                />
                <MetricCard
                  label="Latest Revenue"
                  note="Revenue in the latest 6 events."
                  value={currency.format(
                    latestEvents.reduce((sum, event) => sum + event.revenue, 0),
                  )}
                />
              </div>
              <div className="rank-list">
                <h3>Recent POS events</h3>
                {latestEvents.map((event) => (
                  <div key={`${event.timestamp}-${event.invoiceNo}`}>
                    <span>{event.timestamp}</span>
                    <strong>{currency.format(event.revenue)}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : signals.length ? (
            <div className="metric-grid">
              {signals.map((signal) => {
                const change =
                  signal.previous && signal.previous !== 0
                    ? ((signal.value - signal.previous) / signal.previous) * 100
                    : undefined
                return (
                  <MetricCard
                    key={signal.name}
                    label={signal.name}
                    note={`Latest date: ${signal.date}`}
                    value={`${signal.value.toLocaleString('en-IN')}${
                      change === undefined ? '' : ` (${change >= 0 ? '+' : ''}${change.toFixed(1)}%)`
                    }`}
                  />
                )
              })}
            </div>
          ) : (
            <EmptyState
              title="External signals need a dataset"
              detail="Open Data Source and load one of the FRED economic datasets."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'supply') {
      const productVelocity = Array.from(
        rows.reduce((map, row) => {
          if (row.productId) {
            map.set(row.productId, (map.get(row.productId) ?? 0) + row.quantity)
          }
          return map
        }, new Map<string, number>()),
      )
        .sort((left, right) => right[1] - left[1])
        .slice(0, 5)

      return (
        <section className="tab-panel">
          {hasRows ? (
            <div className="insight-layout">
              <div className="metric-grid compact">
                <MetricCard
                  label="Products Sold"
                  note="Demand signal from transaction data."
                  value={metrics.products.toLocaleString('en-IN')}
                />
                <MetricCard
                  label="Units Moved"
                  note="Total item quantity sold."
                  value={metrics.quantity.toLocaleString('en-IN')}
                />
                <MetricCard
                  label="Inventory Rows"
                  note="Rows with supplier, warehouse, stock, and lead time."
                  value={dataQuality.inventoryRows.toLocaleString('en-IN')}
                />
              </div>
              <div className="rank-list">
                <h3>Fast movers</h3>
                {productVelocity.map(([product, quantity]) => (
                  <div key={product}>
                    <span>{product}</span>
                    <strong>{quantity.toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>
              {dataQuality.supplyReady ? (
                <>
                  <div className="metric-grid compact">
                    <MetricCard
                      label="Avg Lead Time"
                      note="Supplier lead-time average."
                      value={`${operationalSignals.avgLeadTime.toFixed(1)} days`}
                    />
                    <MetricCard
                      label="Low Stock Rows"
                      note="Inventory at or below reorder point."
                      value={operationalSignals.lowStockRows.toLocaleString('en-IN')}
                    />
                    <MetricCard
                      label="Supplier Base"
                      note="Distinct suppliers in the file."
                      value={operationalSignals.suppliers.toLocaleString('en-IN')}
                    />
                  </div>
                  <div className="rank-list">
                    <h3>Supplier risk watchlist</h3>
                    {supplierRisk.map((supplier) => (
                      <div key={supplier.supplier}>
                        <span>
                          {supplier.supplier} | {supplier.avgLeadTime.toFixed(1)} days |{' '}
                          {supplier.lowStock} low-stock rows
                        </span>
                        <strong>{currency.format(supplier.revenue)}</strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <EmptyState
                  title="Inventory risk needs stock data"
                  detail="To simulate stockouts, add inventory_on_hand, supplier_id, lead_time_days, and warehouse_id columns."
                />
              )}
            </div>
          ) : (
            <EmptyState
              title="Supply chain needs transactions and inventory"
              detail="Load transaction data for demand velocity, then add inventory feeds for stockout simulation."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'advisor') {
      return (
        <section className="tab-panel">
          {hasRows ? (
            <div className="advisor-layout">
              <div className="advisor-hero">
                <div>
                  <p className="eyebrow">Decision advisor</p>
                  <h3>{advisorActions[0]?.title}</h3>
                  <p>{advisorActions[0]?.detail}</p>
                </div>
                <strong>{advisorActions[0]?.impact}</strong>
              </div>
              <div className="metric-grid compact">
                <MetricCard
                  label="Forecast Signal"
                  note="Next 7 days."
                  value={forecast.isReady ? currency.format(forecast.projectedRevenue) : undefined}
                />
                <MetricCard
                  label="Stockout Risk"
                  note="Low stock among inventory rows."
                  value={`${(operationalSignals.stockoutRiskRate * 100).toFixed(1)}%`}
                />
                <MetricCard
                  label="Marketing ROI"
                  note="Revenue divided by campaign spend."
                  value={
                    operationalSignals.marketingSpend > 0
                      ? `${operationalSignals.marketingRoi.toFixed(1)}x`
                      : undefined
                  }
                />
              </div>
              <div className="recommendation-list">
                {advisorActions.map((recommendation) => (
                  <article className="advisor-card" key={recommendation.title}>
                    <div>
                      <span className={`priority-pill ${recommendation.priority.toLowerCase()}`}>
                        {recommendation.priority}
                      </span>
                      <h3>{recommendation.title}</h3>
                      <p>{recommendation.detail}</p>
                    </div>
                    <strong>{recommendation.impact}</strong>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              title="AI Advisor needs business data"
              detail="Load a complete transaction dataset first. The advisor ranks forecast, margin, stockout, marketing, and ESG actions from computed metrics."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'cloud') {
      const pipelineStages = [
        {
          label: 'Ingest',
          value: source ? source.name : 'No active source',
          detail: hasRows ? `${metrics.transactions.toLocaleString('en-IN')} transaction rows normalized.` : 'Waiting for a source file.',
        },
        {
          label: 'Lake',
          value: 'Raw + curated zones',
          detail: 'CSV, TSV, JSON, public extracts, and complete retail twin files are accepted.',
        },
        {
          label: 'ETL',
          value: `${cloudReadiness.score}% schema coverage`,
          detail: 'Columns are mapped into revenue, customer, inventory, marketing, real-time, and ESG contracts.',
        },
        {
          label: 'Warehouse',
          value: `${metrics.products.toLocaleString('en-IN')} SKUs`,
          detail: `${metrics.customers.toLocaleString('en-IN')} customers, ${operationalSignals.suppliers.toLocaleString('en-IN')} suppliers, ${operationalSignals.warehouses.toLocaleString('en-IN')} warehouses.`,
        },
        {
          label: 'Models',
          value: forecast.isReady ? 'Forecast ready' : 'Forecast waiting',
          detail: forecast.isReady
            ? `${forecast.daysAvailable.toLocaleString('en-IN')} sales days power the forecast module.`
            : 'At least 14 dated sales days are needed.',
        },
        {
          label: 'Ops',
          value: dataQuality.realtimeReady ? 'Streaming contract ready' : 'Batch only',
          detail: dataQuality.realtimeReady
            ? `${dataQuality.realtimeRows.toLocaleString('en-IN')} timestamped events can drive real-time monitoring.`
            : 'Add timestamp or event_time fields for streaming simulation.',
        },
      ]

      return (
        <section className="tab-panel">
          <div className="cloud-layout">
            <div className="cloud-score">
              <div>
                <p className="eyebrow">Cloud analytics readiness</p>
                <h3>{cloudReadiness.score}% ready for enterprise pipeline</h3>
                <p>
                  This score is based on whether the active file has transaction,
                  date, cost, inventory, real-time, and ESG contracts.
                </p>
              </div>
              <strong>{cloudReadiness.score}</strong>
            </div>
            <div className="pipeline-grid">
              {pipelineStages.map((stage) => (
                <article key={stage.label}>
                  <span>{stage.label}</span>
                  <strong>{stage.value}</strong>
                  <p>{stage.detail}</p>
                </article>
              ))}
            </div>
            <div className="contract-grid">
              {cloudReadiness.checks.map((check) => (
                <article className={check.ready ? 'ready' : ''} key={check.label}>
                  <span>{check.label}</span>
                  <strong>{check.ready ? 'Ready' : 'Missing'}</strong>
                  <p>{check.detail}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )
    }

    if (activeModule === 'esg') {
      const totalCarbon = rows.reduce((sum, row) => sum + (row.carbonKg ?? 0), 0)
      const totalPackaging = rows.reduce((sum, row) => sum + (row.packagingKg ?? 0), 0)
      const totalTransport = rows.reduce((sum, row) => sum + (row.transportKm ?? 0), 0)
      const totalWaste = rows.reduce((sum, row) => sum + (row.wasteKg ?? 0), 0)

      return (
        <section className="tab-panel">
          {dataQuality.esgReady ? (
            <div className="insight-layout">
              <div className="metric-grid">
                <MetricCard
                  label="Carbon"
                  note="Total carbon impact."
                  value={`${totalCarbon.toLocaleString('en-IN', { maximumFractionDigits: 1 })} kg`}
                />
                <MetricCard
                  label="Packaging"
                  note="Total packaging material."
                  value={`${totalPackaging.toLocaleString('en-IN', { maximumFractionDigits: 1 })} kg`}
                />
                <MetricCard
                  label="Transport"
                  note="Total transport distance."
                  value={`${totalTransport.toLocaleString('en-IN')} km`}
                />
                <MetricCard
                  label="Waste"
                  note="Estimated operational waste."
                  value={`${totalWaste.toLocaleString('en-IN', { maximumFractionDigits: 1 })} kg`}
                />
              </div>
              <div className="visual-grid">
                <MiniBarList
                  title="Sustainability drivers"
                  rows={[
                    { label: 'Carbon kg', value: totalCarbon },
                    { label: 'Packaging kg', value: totalPackaging },
                    { label: 'Transport km', value: totalTransport },
                    { label: 'Waste kg', value: totalWaste },
                  ]}
                />
                <div className="method-card">
                  <h3>Recommended ESG action</h3>
                  <ol>
                    <li>Start with the largest driver in the chart.</li>
                    <li>Use carrier and fuel fields to identify high-impact lanes.</li>
                    <li>Compare carbon intensity with revenue before cutting profitable routes.</li>
                  </ol>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title="ESG needs sustainability fields"
              detail="Add carbon_kg, packaging_kg, transport_km, carrier, or warehouse_energy_kwh columns. The app will not invent emissions from sales rows."
            />
          )}
        </section>
      )
    }

    if (activeModule === 'admin') {
      return (
        <section className="tab-panel">
          <div className="admin-layout">
            <div className="admin-panel">
              <div>
                <p className="eyebrow">Admin access</p>
                <h3>{adminToken ? 'Admin session active' : 'Login required for protected operations'}</h3>
                <p>{adminStatus}</p>
              </div>
              {!adminToken ? (
                <div className="admin-form">
                  <input
                    aria-label="Admin username"
                    placeholder="Admin username"
                    value={adminUsername}
                    onChange={(event) => setAdminUsername(event.target.value)}
                  />
                  <input
                    aria-label="Admin password"
                    placeholder="Admin password"
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                  />
                  <button disabled={adminBusy} type="button" onClick={loginAdmin}>
                    Login
                  </button>
                </div>
              ) : (
                <div className="admin-actions">
                  <button disabled={adminBusy} type="button" onClick={refreshAdminData}>
                    Refresh backend
                  </button>
                  <button type="button" onClick={logoutAdmin}>
                    Logout
                  </button>
                </div>
              )}
            </div>

            <div className="admin-panel">
              <div>
                <p className="eyebrow">Natural language advisor</p>
                <h3>Ask the AI advisor</h3>
                <p>Uses OpenAI when `OPENAI_API_KEY` is configured. Otherwise the API returns a setup message.</p>
              </div>
              <div className="admin-form wide">
                <input
                  aria-label="AI advisor question"
                  value={aiQuestion}
                  onChange={(event) => setAiQuestion(event.target.value)}
                />
                <button disabled={adminBusy} type="button" onClick={askAiAdvisor}>
                  Ask
                </button>
              </div>
              {aiAnswer && <p className="admin-answer">{aiAnswer}</p>}
            </div>

            <div className="admin-grid">
              <div className="rank-list">
                <h3>Saved analysis runs</h3>
                {adminRuns.length ? (
                  adminRuns.slice(0, 6).map((run) => (
                    <div key={String(run.id)}>
                      <span>{String(run.dataset_name ?? run.dataset_id)}</span>
                      <strong>{String(run.cloud_readiness ?? 'n/a')}%</strong>
                    </div>
                  ))
                ) : (
                  <p>No saved runs loaded.</p>
                )}
              </div>
              <div className="rank-list">
                <h3>Stored uploads</h3>
                {adminUploads.length ? (
                  adminUploads.slice(0, 6).map((upload) => (
                    <div key={String(upload.id)}>
                      <span>{String(upload.name)}</span>
                      <strong>{Number(upload.row_count ?? 0).toLocaleString('en-IN')}</strong>
                    </div>
                  ))
                ) : (
                  <p>No stored uploads loaded.</p>
                )}
              </div>
            </div>
          </div>
        </section>
      )
    }

    if (activeModule !== 'health') {
      return (
        <section className="tab-panel">
          <EmptyState title={activeModuleConfig.name} detail={activeModuleConfig.summary} />
        </section>
      )
    }

    return (
      <>
        <nav className="tabbar" aria-label="Business health tabs">
          {healthTabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button
                className={activeTab === tab.id ? 'selected' : ''}
                key={tab.id}
                type="button"
                onClick={() => {
                  stopBrief()
                  setActiveTab(tab.id)
                }}
              >
                <Icon size={17} />
                {tab.label}
              </button>
            )
          })}
        </nav>

        {activeTab === 'overview' && (
          <section className="tab-panel">
            <div className="metric-grid hero-metrics">
              <MetricCard
                label="Revenue"
                note="From transaction rows."
                value={hasRows ? currency.format(metrics.revenue) : undefined}
              />
              <MetricCard
                label="Orders"
                note="Unique invoices."
                value={hasRows ? metrics.invoices.toLocaleString('en-IN') : undefined}
              />
              <MetricCard
                label="Customers"
                note="Known buyers."
                value={hasRows ? metrics.customers.toLocaleString('en-IN') : undefined}
              />
              <MetricCard
                label="Markets"
                note="Countries or stores."
                value={hasRows ? metrics.stores.toLocaleString('en-IN') : undefined}
              />
            </div>
            {hasRows && (
              <div className="visual-grid">
                <MiniBarList title="Top markets by revenue" rows={regionRevenue} />
                <MiniBarList title="Top products by revenue" rows={productRevenue} />
              </div>
            )}
          </section>
        )}

        {activeTab === 'financials' && (
          <section className="tab-panel">
            {hasRows ? (
              <div className="metric-grid">
                <MetricCard
                  label="Revenue"
                  note="Calculated from source rows."
                  value={currency.format(metrics.revenue)}
                />
                <MetricCard
                  label="Average Order"
                  note="Revenue per invoice."
                  value={currency.format(metrics.averageOrder)}
                />
                <MetricCard
                  label="Cost"
                  note="Shown only if CSV has cost."
                  value={metrics.hasCost ? currency.format(metrics.cost) : undefined}
                />
                <MetricCard
                  label="Margin"
                  note="Requires cost."
                  value={
                    metrics.hasCost && metrics.revenue > 0
                      ? `${(((metrics.revenue - metrics.cost) / metrics.revenue) * 100).toFixed(1)}%`
                      : undefined
                  }
                />
              </div>
            ) : (
              <EmptyState
                title="Financials need data"
                detail="Load a dataset or upload a transaction CSV."
              />
            )}
          </section>
        )}

        {activeTab === 'products' && (
          <section className="tab-panel">
            {hasRows ? (
              <div className="metric-grid compact">
                <MetricCard
                  label="Products"
                  note="Distinct product IDs."
                  value={metrics.products.toLocaleString('en-IN')}
                />
                <MetricCard
                  label="Units Sold"
                  note="Total quantity."
                  value={metrics.quantity.toLocaleString('en-IN')}
                />
              </div>
            ) : (
              <EmptyState
                title="Products need data"
                detail="Load transaction rows with product IDs."
              />
            )}
          </section>
        )}

        {activeTab === 'sources' && (
          <section className="tab-panel source-catalog">
            {datasetSources.map((dataset) => (
              <article className="dataset-card" key={dataset.name}>
                <div>
                  <p className="eyebrow">{dataset.provider}</p>
                  <h3>{dataset.name}</h3>
                  <p>{dataset.purpose}</p>
                </div>
                <dl>
                  <div>
                    <dt>License</dt>
                    <dd>{dataset.license}</dd>
                  </div>
                  <div>
                    <dt>Type</dt>
                    <dd>{dataset.kind}</dd>
                  </div>
                </dl>
                <button disabled={isLoadingSource} type="button" onClick={() => loadDataset(dataset)}>
                  {isLoadingSource ? 'Loading' : 'Load'}
                </button>
              </article>
            ))}
          </section>
        )}
      </>
    )
  }

  return (
    <main className="app-shell">
      <aside className="sidebar" aria-label="Product modules">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Building2 size={22} />
          </div>
          <div>
            <p className="eyebrow">Decision intelligence</p>
            <h1>TwinIQ Decision Hub</h1>
          </div>
        </div>

        <nav className="module-nav">
          {modules.map((module) => {
            const Icon = module.icon
            return (
              <button
                className={`module-link ${activeModule === module.id ? 'active' : ''}`}
                key={module.id}
                type="button"
                onClick={() => {
                  stopBrief()
                  setActiveModule(module.id)
                }}
              >
                <Icon size={18} />
                <span>{module.name}</span>
                <small>{getModuleStage(module)}</small>
              </button>
            )
          })}
        </nav>

        <section className="data-readiness" aria-label="Data readiness">
          <p className="eyebrow">Data readiness</p>
          <div className="readiness-list">
            <div>
              <span>Transactions</span>
              <small>{hasRows ? 'Connected' : 'Required'}</small>
            </div>
            <div>
              <span>Forecast</span>
              <small>{forecast.isReady ? 'Ready' : 'Needs dates'}</small>
            </div>
            <div>
              <span>Cost data</span>
              <small>{metrics.hasCost ? 'Connected' : 'Optional'}</small>
            </div>
            <div>
              <span>Inventory</span>
              <small>{dataQuality.supplyReady ? 'Connected' : 'Needed'}</small>
            </div>
            <div>
              <span>ESG</span>
              <small>{dataQuality.esgReady ? 'Connected' : 'Needed'}</small>
            </div>
          </div>
        </section>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Retail decision twin</p>
            <h2>{activeModuleConfig.name}</h2>
            <p className="summary">{activeModuleConfig.summary}</p>
          </div>
          <div className="header-actions">
            <button
              className="secondary-action"
              disabled={isLoadingSource}
              type="button"
              onClick={loadUciDataset}
            >
              <Database size={18} />
              {isLoadingSource ? 'Loading' : 'Load sample data'}
            </button>
            <label className="upload-button">
              <Upload size={18} />
              Upload file
              <input accept=".csv,.tsv,.tab,.json" type="file" onChange={handleUpload} />
            </label>
          </div>
        </header>

        <section className="source-panel">
          <div>
            <p className="eyebrow">Active source</p>
            <h3>{source ? source.name : 'No source loaded'}</h3>
            <p>
              {source
                ? `${source.rows.toLocaleString('en-IN')} rows from ${source.provider}.`
                : 'Load the sample dataset or upload your own CSV to start.'}
            </p>
          </div>
          <div className="readiness-card">
            <FileSpreadsheet size={20} />
            <span>{hasRows ? 'Analysis ready' : 'Start here'}</span>
            <p>
              {hasRows
                ? `${dataQuality.revenueRows.toLocaleString('en-IN')} revenue rows, ${dataQuality.datedRows.toLocaleString('en-IN')} dated rows, ${dataQuality.productRows.toLocaleString('en-IN')} product rows.`
                : 'Upload CSV, TSV, JSON, or load a sample dataset.'}
            </p>
          </div>
        </section>

        {dataAlert && (
          <section className={`data-alert ${dataAlert.tone}`} role="status">
            <ShieldCheck size={18} />
            <p>{dataAlert.message}</p>
          </section>
        )}

        <section className="usage-guide" aria-label="Application usage guide">
          <article>
            <span>1</span>
            <h3>Load data</h3>
            <p>Use a sample dataset or upload CSV, TSV, or JSON with sales rows.</p>
          </article>
          <article>
            <span>2</span>
            <h3>Check readiness</h3>
            <p>The card above tells you whether revenue, dates, products, and customers were detected.</p>
          </article>
          <article>
            <span>3</span>
            <h3>Open modules</h3>
            <p>Business, statistics, forecasting, customers, scenarios, advisor, and supply signals use the same loaded file.</p>
          </article>
          <article>
            <span>4</span>
            <h3>Read decisions</h3>
            <p>Use Forecasting for future revenue, Scenario for price impact, and Advisor for action suggestions.</p>
          </article>
        </section>

        <section className="audio-brief" aria-label="Executive audio brief">
          <div>
            <p className="eyebrow">Section audio brief</p>
            <h3>{hasRows ? `Listen to ${activeModuleConfig.name}` : 'Audio brief is ready after data loads'}</h3>
            <p>
              {hasRows
                ? 'The narration summarizes the current section, including its metrics, risks, predictions, recommendations, and missing data where relevant.'
                : 'Load a complete dataset or upload your own file to enable narration.'}
            </p>
          </div>
          <div className="audio-actions">
            <button disabled={!hasRows || isSpeaking} type="button" onClick={playBrief}>
              <Volume2 size={17} />
              Play brief
            </button>
            <button disabled={!isSpeaking} type="button" onClick={stopBrief}>
              <VolumeX size={17} />
              Stop audio
            </button>
          </div>
        </section>

        {renderModule()}

        <section className="build-sequence">
          <Store size={20} />
          <div>
            <h3>What is implemented now</h3>
            <p>
              Complete Retail Twin files unlock sales, forecasting, inventory,
              advisor, real-time events, and ESG. Public transaction datasets
              unlock only the modules supported by their columns.
            </p>
          </div>
        </section>
      </section>
    </main>
  )
}

export default App
