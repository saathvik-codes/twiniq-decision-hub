import fs from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const dataDir = path.join(root, 'public', 'data', 'public-sources')

const sources = [
  {
    id: 'superstore-sales',
    name: 'Superstore Sales',
    kind: 'transaction',
    url: 'https://raw.githubusercontent.com/curran/data/gh-pages/superstoreSales/superstoreSales.csv',
    file: 'superstore-sales.csv',
    provider: 'Curran / GitHub data mirror',
  },
  {
    id: 'supermarket-sales',
    name: 'Supermarket Sales',
    kind: 'transaction',
    url: 'https://raw.githubusercontent.com/plotly/datasets/master/supermarket_Sales.csv',
    file: 'supermarket-sales.csv',
    provider: 'Plotly datasets',
  },
  {
    id: 'fred-rsafs',
    name: 'Advance Retail Sales',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=RSAFS',
    file: 'fred-rsafs.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-cpi',
    name: 'Consumer Price Index',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCSL',
    file: 'fred-cpi.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-unrate',
    name: 'Unemployment Rate',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=UNRATE',
    file: 'fred-unrate.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-pce',
    name: 'Personal Consumption Expenditures',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=PCE',
    file: 'fred-pce.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-income',
    name: 'Real Disposable Income',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DSPIC96',
    file: 'fred-income.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-sentiment',
    name: 'Consumer Sentiment',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=UMCSENT',
    file: 'fred-sentiment.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-gas',
    name: 'Federal Funds Rate',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=FEDFUNDS',
    file: 'fred-fedfunds.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-treasury10y',
    name: '10-Year Treasury Rate',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10',
    file: 'fred-treasury10y.csv',
    provider: 'FRED',
  },
  {
    id: 'fred-oil',
    name: 'WTI Crude Oil Price',
    kind: 'economic',
    url: 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DCOILWTICO',
    file: 'fred-oil.csv',
    provider: 'FRED',
  },
]

await fs.mkdir(dataDir, { recursive: true })

const manifest = []
const failures = []

for (const source of sources) {
  try {
    const response = await fetch(source.url)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    const text = await response.text()
    const filePath = path.join(dataDir, source.file)
    await fs.writeFile(filePath, text)
    const rowCount = Math.max(0, text.trim().split(/\r\n|\n|\r/).length - 1)
    manifest.push({
      ...source,
      localPath: `/data/public-sources/${source.file}`,
      rows: rowCount,
    })
    console.log(`Fetched ${source.name}: ${rowCount} rows`)
  } catch (error) {
    failures.push({
      ...source,
      error: error instanceof Error ? error.message : 'Unknown error',
    })
    console.log(`Skipped ${source.name}: ${failures[failures.length - 1].error}`)
  }
}

await fs.writeFile(
  path.join(dataDir, 'manifest.json'),
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      sources: manifest,
      failures,
    },
    null,
    2,
  )}\n`,
)
