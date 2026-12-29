import { Search, X, BookOpen } from 'lucide-react'
import React, { useState, useEffect, useRef } from 'react'

import { titles } from './lessons.ts'

export const terms: [string, string, number][] = [
  [
    'Parser',
    'Checks the structure of your SQL before Postgres looks up the table or its columns.',
    0,
  ],
  [
    'Query plan',
    'A tree of operations for finding and returning data. The executor runs those operations.',
    0,
  ],
  [
    'Sequential scan',
    'Read a table’s pages and test the rows against the filter. A good choice when you need much of a table.',
    1,
  ],
  [
    'Selectivity',
    'The fraction of rows that match a condition. If 10 out of 1,000 rows match, selectivity is 1%.',
    1,
  ],
  [
    'Nested loop',
    'For each row on one side, look for matching rows on the other side. Cheap lookups make a big difference.',
    2,
  ],
  [
    'Hash join',
    'Build a lookup table on one input, then check it for each row from the other input.',
    2,
  ],
  [
    'Merge join',
    'Walk two inputs in key order and combine matches. The inputs may need sorting first.',
    2,
  ],
  [
    'ANALYZE',
    'Sample a table and refresh the statistics Postgres uses when it estimates how many rows match.',
    3,
  ],
  [
    'EXPLAIN ANALYZE',
    'Run a statement and report both the estimate and measured work. A statement that changes data still changes it.',
    3,
  ],
  [
    'Cardinality',
    'The number of rows. An estimate of 22 and an actual count of 4,000 tell you that the model of the data is off.',
    3,
  ],
  [
    'Heap',
    'The table’s row storage. Its physical order can differ from the order of keys in a B-tree.',
    4,
  ],
  [
    'Tuple',
    'A stored row version. One logical user can have an old version and a new version on the same page.',
    4,
  ],
  [
    'CTID',
    'The physical page and slot of a row version. An update can move the row, so use a primary key for a permanent identifier.',
    4,
  ],
  [
    'HOT update',
    'A heap-only tuple update can reuse existing index entries when the new version fits on the same page and the changed columns allow it.',
    4,
  ],
  [
    'B-tree',
    'An ordered index. Separators guide a search to a leaf, which points to the table rows.',
    5,
  ],
  [
    'Buffer hit',
    'The requested block was already in shared buffers. A read means Postgres asked the OS for it. The OS may still have it cached.',
    6,
  ],
  [
    'TOAST',
    'Postgres can compress a large value or split it into chunks stored outside the main row.',
    7,
  ],
  [
    'MVCC',
    'Multiversion concurrency control lets different readers see different committed versions of the same row.',
    8,
  ],
  [
    'Snapshot',
    'The set of transactions a reader can see at a particular time. It determines which row versions are visible.',
    8,
  ],
  [
    'xmin and xmax',
    'Transaction IDs in the tuple header. xmin marks the creator. In a simple update, xmax identifies the transaction that retired the old version. Locks can also use xmax.',
    8,
  ],
  [
    'VACUUM',
    'Reclaims space from row versions that no reader needs. Ordinary vacuum usually keeps the space for reuse in the table.',
    9,
  ],
  [
    'Bloat',
    'Space occupied beyond what current live data needs. Some free space is useful for future updates.',
    9,
  ],
  [
    'Deadlock',
    'Two or more transactions wait in a cycle. Postgres aborts one to break the cycle.',
    10,
  ],
  [
    'WAL',
    'The write-ahead log records changes before the matching data pages are written to storage. Recovery can replay those changes.',
    11,
  ],
  [
    'Checkpoint',
    'A recovery milestone. Postgres flushes required page changes so later recovery can start from a more recent point in the log.',
    11,
  ],
  [
    'Replay lag',
    'A standby may have received the log but still be applying it. Reads can show an older balance until replay catches up.',
    12,
  ],
]
export const prompts = [
  'Which part of Postgres catches a misspelled column name?',
  'At what match rate does reading the whole table cost less?',
  'Which join would you choose for two users and three orders?',
  'Why would Postgres expect 20 orders and find 4 million?',
  'Where does the old version go when you update a row?',
  'Can Postgres rule out a missing key without opening the table?',
  'Does a miss in shared buffers always require a disk read?',
  'How can a 12 KiB value fit in a table with 8 KiB pages?',
  'Can two people read different names for the same user?',
  'Why can a vacuum finish without freeing any slots?',
  'Can changing the order of two locks prevent a deadlock?',
  'Can a committed update survive a crash before the page is saved?',
  'Why does a new deposit show up on one server first?',
]
export function Finder({
  close,
  open,
  start,
}: {
  close: () => void
  open: (n: number) => void
  start: string
}) {
  const ref = useRef<HTMLDialogElement>(null),
    [q, set] = useState(start)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const match = (x: string) => x.toLowerCase().includes(q.toLowerCase().trim())
  const lessons = titles.map((x, i) => ({ x, i })).filter(({ x }) => match(x))
  const items = terms.filter(([t, d]) => match(t) || match(d))
  return (
    <dialog
      className="finder"
      ref={ref}
      aria-label="Search lessons and definitions"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div>
        <div className="searchbox">
          <Search />
          <input
            autoFocus
            aria-label="Search lessons and terms"
            value={q}
            onChange={(e) => set(e.target.value)}
            placeholder="Search lessons and terms…"
          />
          <button onClick={close} title="Close search">
            <X />
          </button>
        </div>
        <div className="matches">
          {lessons.length > 0 && (
            <>
              <h4>Lessons</h4>
              <div className="lessonlist">
                {lessons.map(({ x, i }) => (
                  <button key={x} onClick={() => open(i)}>
                    <BookOpen />
                    {x}
                  </button>
                ))}
              </div>
            </>
          )}
          {items.length > 0 && <h4>Glossary</h4>}
          {items.map(([t, d, i]) => (
            <section key={t}>
              <b>{t}</b>
              <p>{d}</p>
              <button onClick={() => open(i)}>{titles[i]}</button>
            </section>
          ))}
          {!items.length && !lessons.length && <p>No match. Try “heap”, “buffer” or “WAL”.</p>}
        </div>
      </div>
    </dialog>
  )
}
