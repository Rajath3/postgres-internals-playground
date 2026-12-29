import assert from 'node:assert/strict'
import test from 'node:test'
import { run, presets, settings, scan, visible, fresh, checkpoint, vacuum } from '../src/engine.ts'
import { lesson, titles, signals } from '../src/lessons.ts'
test('all lessons and control extremes produce complete frames', () => {
  for (const c of [
    settings,
    {
      indexed: false,
      pct: 100,
      join: 2,
      analyzed: true,
      key: 90,
      warm: 2,
      kb: 1,
      snapshot: false,
      blocked: true,
      ordered: true,
      auto: true,
      lag: 4,
      crash: true,
    },
    { ...settings, join: 1, key: 7, lag: 0, warm: 1 },
  ]) {
    titles.forEach((t, i) => {
      const l = lesson(i, c, fresh(), presets[0])
      assert.ok(l.test[1][l.test[2]])
      if (i > 0) assert.equal(signals(i, c, fresh(), presets[0]).length, l.steps.length)
      for (const frame of l.steps)
        assert.ok(
          frame.length === 6 &&
            frame.every((x) => typeof x === 'string' && x.length > 0 && !x.includes('undefined')),
        )
    })
  }
})
test('autocommit and snapshots retain the correct versions', () => {
  const db = fresh(),
    a = run(db, presets[3]).next
  assert.equal(visible(a.heap, 103).find((x) => x.id === 42).name, 'Asha')
  assert.equal(visible(a.heap, 104).find((x) => x.id === 42).name, 'Raj')
  assert.equal(a.disk.length, 4)
  assert.equal(a.heap.length, 5)
  assert.equal(a.wal.length, 1)
  assert.equal(run(db, presets[3]).next.heap.length, 5)
  const b = run(a, presets[4]).next
  assert.equal(visible(b.heap, 105).length, 3)
  assert.equal(run(b, presets[4]).next, b)
  assert.equal(checkpoint(vacuum(b)).disk.length, 3)
})
test('SQL examples, constraints, and invalid input', () => {
  for (const s of presets) assert.ok(run(fresh(), s).summary)
  const db = run(fresh(), presets[2]).next
  assert.throws(() => run(db, presets[2]))
  assert.throws(() => run(db, 'SELECT * FROM users; DELETE FROM users;'))
  assert.match(run(db, 'select name from users where id=83').summary, /Devi/)
  assert.match(run(db, 'select id from users where id = 0').summary, /0 rows/)
})
test('model switches paths on selectivity and index availability', () => {
  assert.equal(scan(settings).plan, 'Index Scan')
  assert.equal(scan({ ...settings, indexed: false }).plan, 'Seq Scan')
  assert.equal(scan({ ...settings, pct: 40 }).plan, 'Seq Scan')
})
test('reclaiming slots restores space on a full page', () => {
  let db = fresh()
  for (let i = 0; i < 20; i++) db = run(db, presets[3]).next
  assert.throws(() => run(db, presets[3]))
  const heap = run(vacuum(db), presets[3]).next.heap
  assert.equal(heap.length, 5)
  assert.equal(new Set(heap.map((r) => r.slot)).size, 5)
})
test('lesson outputs reflect input parameters', () => {
  const end = (i, c) => lesson(i, { ...settings, ...c }, fresh(), presets[0]).steps.at(-1)[5]
  assert.match(end(3, { analyzed: false }), /Estimated: 20/)
  assert.match(end(3, { analyzed: true }), /≈ 4,000,000/)
  assert.match(end(5, { key: 78 }), /0 rows/)
  assert.match(end(6, { warm: 1 }), /Storage reads: 0/)
  assert.match(end(9, { blocked: true }), /Reusable slots: 0/)
  assert.match(end(10, { ordered: false }), /40P01/)
  assert.match(end(11, { crash: true }), /Raj/)
  assert.match(end(12, { lag: 3 }), /110/)
})

import { tasks, passed } from '../src/missions.ts'
import { diagram } from '../src/diagrams.ts'
import { factor } from '../src/examples.ts'
test('all 13 tasks have a reachable solution and reject initial state', () => {
  const choices = [
    {},
    { pct: 40 },
    { join: 1 },
    { analyzed: true },
    {},
    { key: 78 },
    { warm: 1 },
    { kb: 1 },
    { snapshot: false },
    { auto: true, blocked: true },
    { ordered: true },
    { crash: true },
    { lag: 0 },
  ]
  assert.equal(tasks.length, 13)
  for (const [i, delta] of choices.entries()) {
    const sql = i === 0 ? presets[1] : i === 4 ? presets[3] : presets[0]
    const c = { ...settings, ...delta },
      db = fresh(),
      end = lesson(i, c, db, sql).steps.length - 1
    assert.equal(passed(i, c, 0, end, db, sql), false, titles[i])
    assert.equal(passed(i, c, i === 8 ? 2 : end, end, db, sql), true, titles[i])
    assert.equal(passed(i, settings, i === 8 ? 2 : end, end, db, presets[0]), false, titles[i])
  }
})
test('diagrams have valid dimensions and defined values throughout playback', () => {
  for (let i = 1; i < 13; i++)
    for (const c of [
      settings,
      {
        ...settings,
        pct: 100,
        join: 2,
        indexed: false,
        analyzed: true,
        key: 78,
        warm: 2,
        kb: 64,
        snapshot: false,
        auto: true,
        ordered: true,
        blocked: true,
        crash: true,
        lag: 0,
      },
    ]) {
      const db = fresh(),
        sql = presets[3],
        steps = lesson(i, c, db, sql).steps
      for (let j = 0; j < steps.length; j++)
        for (const dark of [false, true]) {
          const svg = diagram(i, c, db, sql, j, dark)
          assert.doesNotMatch(svg, /undefined|NaN|Infinity|width="-|height="-/)
          assert.match(svg, /<text /)
        }
    }
})
test('plan annotations distinguish estimates from actual rows', () => {
  assert.equal(factor({ 'Plan Rows': 22, 'Actual Rows': 4000 }), '181.8× low')
  assert.equal(factor({ 'Plan Rows': 3980, 'Actual Rows': 4000 }), '0.5% low')
  assert.equal(factor({ 'Plan Rows': 1, 'Actual Rows': 1 }), 'Exact')
})
