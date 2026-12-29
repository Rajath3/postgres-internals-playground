import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { seed } from '../src/examples.ts'
import { cases, grade, buffers } from '../src/cases.ts'
test('all nine choices are measured independently on the same starting data', async () => {
  const db = new PGlite()
  try {
    await db.exec(seed)
    for (const [k, c] of cases.entries()) {
      const plan = async () =>
        (await db.query('EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) ' + c.query)).rows[0][
          'QUERY PLAN'
        ][0].Plan
      const a = await plan(),
        outcomes = []
      const rows = async () => (await db.query(c.query)).rows.map((r) => r.id).sort((a, b) => a - b)
      const expected = await rows()
      for (const [, sql] of c.fixes) {
        await db.exec('BEGIN')
        await db.exec(sql)
        const b = await plan()
        outcomes.push(grade(k, a, b))
        assert.deepEqual(await rows(), expected)
        console.log(
          c.title,
          sql,
          a['Node Type'],
          buffers(a),
          b['Node Type'],
          buffers(b),
          b['Plan Rows'],
        )
        await db.exec('ROLLBACK')
      }
      assert.deepEqual(
        outcomes,
        [
          [false, true, false],
          [false, false, true],
          [true, false, false],
        ][k],
      )
    }
  } finally {
    await db.close()
  }
})
