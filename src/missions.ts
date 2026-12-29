import { scan, run } from './engine.ts'
import type { Config, Db } from './engine.ts'
export const tasks = [
  [
    'Find Maya using only her ID. Return just the name and finish the query.',
    'Choose the SQL example that selects one column. Maya has ID 7. Restore the sample table if you changed her row.',
  ],
  [
    'Make the table scan cheaper while leaving the index available. Check the chosen plan.',
    'Keep the index on. Increase the share of matching rows.',
  ],
  [
    'Use the join that builds a lookup table. Inspect the output.',
    'Which join stores rows in buckets?',
  ],
  [
    'Refresh the statistics and inspect the new estimate.',
    'Choose After ANALYZE and move to Estimate.',
  ],
  [
    'Retire a row version with UPDATE or DELETE. Finish the operation.',
    'Choose Update and run it. If needed, restore the sample table first.',
  ],
  ['Look up an absent ID so you can skip a heap visit.', 'Use ID 78 and step to the end.'],
  [
    'Read a page without using storage, even though shared buffers missed.',
    'Start with the page in the operating system cache.',
  ],
  ['Make the text fit inline. Inspect the final heap value.', 'Try a value smaller than 2 KiB.'],
  [
    'Let session A see Raj on its second read, before A commits.',
    'Choose the isolation level that takes a new snapshot for each statement.',
  ],
  [
    'Trigger automatic vacuum but let an old reader prevent cleanup.',
    'Turn on the old snapshot, then use the automatic trigger.',
  ],
  ['Keep both transactions and remove the wait cycle.', 'Acquire locks in the same order.'],
  [
    'Recover the new name even after losing the dirty page.',
    'Crash after commit. Follow the log to replay.',
  ],
  ['Catch the standby up so it returns 140.', 'Reduce the pending commits to zero.'],
]
export function passed(i: number, c: Config, s: number, end: number, db: Db, sql: string) {
  const r = run(db, sql),
    q = r.q
  if (i === 8) return !c.snapshot && s === 2
  if (s !== end) return false
  return [
    q.op === 'SELECT' && q.col === 'name' && q.id === 7 && r.summary.split('\n')[1] === 'Maya',
    c.indexed && scan(c).plan === 'Seq Scan' && scan(c).seq < scan(c).index,
    c.join === 1,
    c.analyzed,
    r.writing && ['UPDATE', 'DELETE'].includes(q.op),
    ![7, 18, 24, 30, 42, 52, 60, 65, 83].includes(c.key),
    c.warm === 1,
    c.kb < 2,
    false,
    c.blocked && c.auto,
    c.ordered,
    c.crash,
    c.lag === 0,
  ][i]
}
