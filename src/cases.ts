import { fmt } from './examples.ts'

export type Plan = {
  'Node Type': string
  'Plan Rows': number
  'Actual Rows': number
  'Actual Loops': number
  'Shared Hit Blocks'?: number
  'Shared Read Blocks'?: number
  'Sort Key'?: string[]
  Plans?: Plan[]
}
export function buffers(p: Plan) {
  return (p['Shared Hit Blocks'] || 0) + (p['Shared Read Blocks'] || 0)
}
export function hasNode(p: Plan, type: string): boolean {
  return p['Node Type'] === type || !!p.Plans?.some((child) => hasNode(child, type))
}
export const cases = [
  {
    title: 'Merchant import',
    goal: 'Get the row estimate within 10% of the actual count.',
    why: 'A store imported 4,000 orders after the last statistics sample. A report still expects a tiny result. You can change one thing before the next run.',
    query: 'SELECT * FROM orders WHERE store_id = 9001;',
    hint: 'The result size matters here. Which command gives the planner a fresh sample?',
    fixes: [
      [
        'Index the store ID',
        'CREATE INDEX store_lookup ON orders (store_id);',
        'An index changes the available paths. Look at the number of rows the planner still expects.',
      ],
      [
        'Refresh statistics',
        'ANALYZE orders;',
        'Statistics now include the new store. Sampling means a small error is normal.',
      ],
      [
        'Rebuild the primary key',
        'REINDEX INDEX orders_pkey;',
        'The primary key indexes the order ID. Rebuilding it tells the planner little about the store distribution.',
      ],
    ],
    takeaway:
      'If the row estimate is wrong early in the plan, later joins may inherit the error. Compare estimated and actual rows before tuning the join.',
  },
  {
    title: 'Receipt search',
    goal: 'Return the same row with at least 90% fewer buffer accesses.',
    why: 'The support team searches for one receipt at a time. The search ignores case. The database is checking thousands of receipts for a single match.',
    query: "SELECT * FROM orders WHERE lower(receipt) = 'r-43102';",
    hint: 'Compare the expression in the filter with the value stored in each index.',
    fixes: [
      [
        'Index the raw receipt',
        'CREATE INDEX original_receipt ON orders (receipt);',
        'The filter applies lower() first. The raw receipt index stores a different value.',
      ],
      [
        'Refresh statistics',
        'ANALYZE orders;',
        'Better statistics alone cannot provide a path to the matching lowercase receipt.',
      ],
      [
        'Index the expression',
        'CREATE INDEX folded_receipt ON orders (lower(receipt));',
        'Postgres can look up the lowercase key directly. It must now maintain the expression index as data changes.',
      ],
    ],
    takeaway:
      'Look at the filter expression as well as the column. An expression index can save reads when the same transformation appears in many searches.',
  },
  {
    title: 'Latest orders',
    goal: 'Return the same 10 rows without a Sort node and with fewer buffer accesses.',
    why: 'A store opens its ten newest orders hundreds of times a day. In this dataset a larger order ID means a newer order. The query must keep its order and limit.',
    query: 'SELECT id, receipt FROM orders WHERE store_id = 7\nORDER BY id DESC LIMIT 10;',
    hint: 'Can one index narrow the search to a store and also deliver IDs in the requested order?',
    fixes: [
      [
        'Index store and order ID',
        'CREATE INDEX store_latest ON orders (store_id, id DESC);',
        'The first key narrows the search to one store. The next key puts the newest rows first, so the scan can stop after ten.',
      ],
      [
        'Index the store only',
        'CREATE INDEX store_only ON orders (store_id);',
        'This narrows the search, but Postgres still needs to order that store’s rows. Check the child nodes.',
      ],
      [
        'Index the receipt',
        'CREATE INDEX by_receipt ON orders (receipt);',
        'The receipt is a returned value. The filter and ordering depend on two different columns.',
      ],
    ],
    takeaway:
      'For top-N queries, inspect the work below Limit. The order of index columns can let the executor stop reading early.',
  },
]
export function grade(k: number, a: Plan, b: Plan) {
  const same = a['Actual Rows'] === b['Actual Rows']
  const actual = b['Actual Rows'],
    est = b['Plan Rows']
  const reduced = buffers(b) < buffers(a)
  if (k === 0) return same && actual > 0 && Math.abs(est - actual) <= actual * 0.1
  if (k === 1) return same && actual === 1 && buffers(b) <= buffers(a) * 0.1
  return same && actual === 10 && reduced && !hasNode(b, 'Sort') && !hasNode(b, 'Incremental Sort')
}
export function explainChange(a: Plan, b: Plan) {
  const diff = buffers(b) - buffers(a),
    denom = buffers(a)
  const btext =
    diff === 0
      ? 'Buffer accesses stayed at ' + fmt(denom) + '.'
      : 'Buffer accesses ' +
        (diff < 0 ? 'fell' : 'rose') +
        ' from ' +
        fmt(denom) +
        ' to ' +
        fmt(buffers(b)) +
        (denom
          ? ' (' +
            ((100 * Math.abs(diff)) / denom).toFixed(1) +
            '% ' +
            (diff < 0 ? 'less' : 'more') +
            ').'
          : '.')
  const op =
    a['Node Type'] === b['Node Type']
      ? 'Both plans use ' + a['Node Type'] + ' at the top.'
      : b['Node Type'] + ' replaced ' + a['Node Type'] + ' at the top.'
  return {
    op,
    btext,
    rows:
      (a['Plan Rows'] === b['Plan Rows']
        ? 'The estimate stayed at ' + fmt(b['Plan Rows']) + '.'
        : 'The estimate changed from ' +
          fmt(a['Plan Rows']) +
          ' to ' +
          fmt(b['Plan Rows']) +
          ' rows.') +
      ' The new run returned ' +
      fmt(b['Actual Rows']) +
      '.',
  }
}
