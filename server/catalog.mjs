export const datasetCatalog = [
  ...Array.from({ length: 10 }, (_, index) => {
    const id = String(index + 1).padStart(2, '0')
    return {
      id: `complete-retail-twin-${id}`,
      name: `Complete Retail Twin ${id}`,
      provider: 'TwinIQ complete demo pack',
      kind: 'transaction',
      path: `public/data/complete/complete-retail-twin-${id}.csv`,
      purpose: 'Complete dataset with sales, inventory, suppliers, marketing, logistics, real-time, and ESG fields',
      license: 'Generated demo dataset',
    }
  }),
  {
    id: 'uci-online-retail',
    name: 'Online Retail',
    provider: 'UCI Machine Learning Repository',
    kind: 'transaction',
    path: 'public/data/online-retail-extract.csv',
    purpose: 'Transactions, customers, products, revenue, countries',
    license: 'CC BY 4.0',
  },
  {
    id: 'superstore-sales',
    name: 'Superstore Sales',
    provider: 'Curran / GitHub data mirror',
    kind: 'transaction',
    path: 'public/data/public-sources/superstore-sales.csv',
    purpose: 'Orders, sales, profit, products, customers, regions',
    license: 'Public sample dataset',
  },
  {
    id: 'uci-online-retail-holiday',
    name: 'Online Retail Holiday',
    provider: 'UCI Machine Learning Repository',
    kind: 'transaction',
    path: 'public/data/online-retail-holiday-extract.csv',
    purpose: 'Holiday-season retail transactions, customers, products, revenue',
    license: 'CC BY 4.0',
  },
  {
    id: 'supermarket-sales',
    name: 'Supermarket Sales',
    provider: 'Plotly datasets',
    kind: 'transaction',
    path: 'public/data/public-sources/supermarket-sales.csv',
    purpose: 'Invoices, product lines, branches, totals, quantities',
    license: 'Public dataset mirror',
  },
]
