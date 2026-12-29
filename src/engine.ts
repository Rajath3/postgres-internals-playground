export type Row = { id: number; name: string; xmin: number; xmax?: number; slot: number }
export type Db = { heap: Row[]; disk: Row[]; wal: string[]; tx: number; flushed: number }
export function fresh(): Db {
  const heap = ['Maya', 'Sam', 'Asha', 'Leo'].map((name, i) => ({
    id: [7, 18, 42, 65][i],
    name,
    xmin: 100 + i,
    slot: i + 1,
  }))
  return { heap, disk: heap, wal: [], tx: 103, flushed: 103 }
}
export const presets = [
  'SELECT * FROM users WHERE id = 42;',
  'SELECT name FROM users WHERE id = 7;',
  "INSERT INTO users (id, name) VALUES (83, 'Devi');",
  "UPDATE users SET name = 'Raj' WHERE id = 42;",
  'DELETE FROM users WHERE id = 18;',
  'SELECT * FROM users;',
]
export function parse(sql: string) {
  const s = sql.trim().replace(/;$/, '').trim()
  const read = s.match(/^select\s+(\*|id|name)\s+from\s+users(?:\s+where\s+id\s*=\s*(\d{1,6}))?$/i)
  const ins = s.match(
    /^insert\s+into\s+users\s*(?:\(\s*id\s*,\s*name\s*\)\s*)?values\s*\(\s*(\d{1,6})\s*,\s*'([\p{L} -]{1,22})'\s*\)$/iu,
  )
  const upd = s.match(
    /^update\s+users\s+set\s+name\s*=\s*'([\p{L} -]{1,22})'\s+where\s+id\s*=\s*(\d{1,6})$/iu,
  )
  const del = s.match(/^delete\s+from\s+users\s+where\s+id\s*=\s*(\d{1,6})$/i)
  if (!read && !ins && !upd && !del)
    throw Error(
      'Use a users example from the menu. Edit the ID (0–999999) or a quoted name (up to 22 letters).',
    )
  return {
    op: read ? 'SELECT' : ins ? 'INSERT' : upd ? 'UPDATE' : 'DELETE',
    col: read?.[1]?.toLowerCase() || '*',
    id: read && !read[2] ? null : Number(read?.[2] ?? upd?.[2] ?? ins?.[1] ?? del?.[1]),
    name: upd?.[1] ?? ins?.[2],
  }
}
export function run(db: Db, sql: string) {
  const q = parse(sql),
    tx = db.tx + 1,
    matches = db.heap.filter((x) => !x.xmax && (q.id === null || q.id === x.id))
  if (q.op === 'INSERT' && matches.length)
    throw Error('This primary key already exists. Choose an unused ID.')
  let next = db
  const writing = q.op !== 'SELECT' && (q.op === 'INSERT' || matches.length > 0)
  if (writing) {
    const heap = db.heap.map((x) => (matches.includes(x) ? { ...x, xmax: tx } : x))
    if (q.op !== 'DELETE') {
      let slot = 1
      while (heap.some((r) => r.slot === slot)) slot++
      if (slot > 24)
        throw Error(
          'This demo page has 24 slots. Vacuum old versions or reset the table in the storage inspector.',
        )
      heap.push({ slot, id: q.id!, name: q.name!, xmin: tx })
    }
    next = {
      ...db,
      heap,
      tx,
      wal: [
        ...db.wal,
        tx + '  ' + q.op + ' id ' + q.id + (q.name ? ' · ' + q.name : '') + ' · COMMIT',
      ].slice(-24),
    }
  }
  const rows = matches.map((x) =>
    q.col === '*' ? x.id + '    ' + x.name : q.col === 'id' ? String(x.id) : x.name,
  )
  return {
    q,
    next,
    writing,
    summary:
      q.op === 'SELECT'
        ? [
            q.col === '*' ? 'id    name' : q.col,
            ...rows,
            rows.length + ' row' + (rows.length === 1 ? '' : 's'),
          ].join('\n')
        : q.op + ' ' + Number(writing) + (writing ? '\nCOMMIT · xid ' + tx : '\nNo matching row'),
  }
}
export function checkpoint(db: Db) {
  return { ...db, disk: db.heap, flushed: db.tx }
}
export function vacuum(db: Db) {
  if (!db.heap.some((x) => x.xmax)) return db
  return {
    ...db,
    heap: db.heap.filter((x) => !x.xmax),
    tx: db.tx + 1,
    wal: [...db.wal, 'Maintenance · heap and index cleanup'].slice(-24),
  }
}
export const settings = {
  indexed: true,
  pct: 1,
  join: 0,
  analyzed: false,
  key: 42,
  warm: 0,
  kb: 12,
  snapshot: true,
  blocked: false,
  ordered: false,
  auto: false,
  lag: 2,
  crash: false,
}
export type Config = typeof settings
export function scan(c: Config) {
  const rows = c.pct * 1000,
    seq = 1000 + 100000 * 0.01,
    index = Math.round(4 * 3 + Math.min(1000, rows * 0.1) * 4 + rows * 0.015)
  return { rows, seq, index, plan: c.indexed && index < seq ? 'Index Scan' : 'Seq Scan' }
}
export function visible(heap: Row[], at: number) {
  return heap.filter((x) => x.xmin <= at && (!x.xmax || x.xmax > at))
}
