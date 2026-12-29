import { test } from 'node:test'
import assert from 'node:assert/strict'
import { examples, flat } from '../src/examples.ts'
import { PGlite } from '@electric-sql/pglite'
import { seed } from '../src/examples.ts'
test('PGlite runs the four real experiments against fresh seed data', async () => {
  const db = new PGlite()
  const results = []
  try {
    for (const e of examples) {
      await db.exec('DROP TABLE IF EXISTS orders, stores, users;' + seed)
      const get = async () => {
        if (e === examples[3]) return (await db.query(e.sql, [], { rowMode: 'array' })).rows[0]
        const p = (await db.query('EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) ' + e.sql))
          .rows[0]['QUERY PLAN'][0].Plan
        return [
          p['Node Type'],
          p['Plan Rows'],
          p['Actual Rows'],
          p['Shared Hit Blocks'],
          flat(p).length,
        ]
      }
      const a = await get()
      await db.exec(e.change)
      const b = await get()
      console.log(e.title, a, b)
      results.push([a, b])
    }
    assert.equal(results[0][0][2], 4000)
    assert.ok(results[0][0][1] < 50 && results[0][1][1] > 3000)
    assert.ok(results[1][0][3] > results[1][1][3])
    assert.equal(results[2][1][2], 40)
    assert.notEqual(results[3][0][0], results[3][1][0])
    assert.equal(results[3][1][3], 'Raj')
  } finally {
    await db.close()
  }
})
