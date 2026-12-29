import { PGlite } from '@electric-sql/pglite'
import { cases } from './cases.ts'
import { seed, examples } from './examples.ts'
let db: PGlite,
  version = '',
  scenario = -1,
  changed = false
async function setup(n: number) {
  if (!db) {
    db = new PGlite()
    await db.waitReady
    version = String((await db.query('SHOW server_version')).rows[0]['server_version']).split(
      ' ',
    )[0]
  }
  // Isolate the learner's editable database from guided experiments.
  if (scenario < 0 || n === -1) {
    await db.exec('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;')
  } else {
    await db.exec('DROP TABLE IF EXISTS users, stores, orders;')
  }
  await db.exec(seed)
  scenario = n
  changed = false
}
async function explain(sql: string) {
  const rs = await db.query('EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) ' + sql)
  return rs.rows[0]['QUERY PLAN'][0]
}
async function values(sql: string) {
  const rs = await db.query(sql, [], { rowMode: 'array' })
  return {
    fields: rs.fields.map((f) => f.name),
    rows: rs.rows.slice(0, 100),
    count: rs.rows.length,
    affected: rs.affectedRows,
  }
}
self.onmessage = async ({ data: { mode, n, sql, choice } }) => {
  try {
    if (mode === 'reset' || !db || scenario !== n) await setup(n)
    if (n >= 4) {
      const issue = cases[n - 4]
      if (mode === 'attempt') {
        // The next proposed fix must be compared with the original baseline.
        let attemptResult
        await db.exec('BEGIN')
        try {
          await db.exec(issue.fixes[choice][1])
          const plan = await explain(issue.query)
          attemptResult = plan
        } finally {
          await db.exec('ROLLBACK')
        }
        self.postMessage({ version, plan: attemptResult, choice })
      } else self.postMessage({ version, plan: await explain(issue.query) })
      return
    }
    if (mode === 'change' && !changed) {
      await db.exec(examples[n].change)
      changed = true
    }
    const guided = n >= 0
    const plan = guided ? n !== 3 : mode === 'plan'
    if (!guided && mode === 'reset') {
      self.postMessage({ version, changed })
      return
    }
    const query = guided ? examples[n].sql : sql
    if (plan && !guided && !/^\s*select\b/i.test(query))
      throw new Error('Choose a SELECT statement to view a plan. Use Run SQL for other statements.')
    const result = plan ? { plan: await explain(query) } : { data: await values(query) }
    self.postMessage({ version, changed, ...result })
  } catch (e) {
    self.postMessage({ error: e.message, detail: e.hint || e.detail || '', version, changed })
  }
}
