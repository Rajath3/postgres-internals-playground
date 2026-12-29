import type { Config, Db } from './engine.ts'
import { run, scan } from './engine.ts'
export const titles = [
  'Query lifecycle',
  'Scan types',
  'Join algorithms',
  'Planner statistics',
  'Heap pages',
  'B-tree indexes',
  'Shared buffers',
  'TOAST',
  'MVCC & snapshots',
  'Vacuum & bloat',
  'Locks & deadlocks',
  'WAL & checkpoints',
  'Replication',
]
export const groups = [
  'Query processing',
  '',
  '',
  '',
  'Storage & memory',
  '',
  '',
  '',
  'Concurrency',
  '',
  '',
  'Durability',
  '',
]
export const docs = [
  'query-path',
  'using-explain',
  'planner-optimizer',
  'planner-stats',
  'storage-page-layout',
  'btree',
  'runtime-config-resource',
  'storage-toast',
  'transaction-iso',
  'routine-vacuuming',
  'explicit-locking',
  'wal-intro',
  'warm-standby',
]
export type Step = [string, string, string, string, string, string]
export type Lesson = {
  sub: string
  sql: string
  steps: Step[]
  trade: string
  test: [string, string[], number, string]
}
export function lesson(i: number, c: Config, db: Db, sql: string): Lesson {
  const { q, next, summary } = run(db, sql)
  const filter = q.id === null ? 'all rows' : 'id = ' + q.id,
    op = q.op,
    read = op === 'SELECT'
  const plan =
    op === 'INSERT'
      ? 'Insert on users\n  Values'
      : (read ? '' : op + ' on users\n  ') +
        'Seq Scan on users' +
        (q.id === null ? '' : '\n  Filter: ' + filter)
  const { rows, index, seq, plan: path } = scan(c),
    match = c.pct + '%',
    num = (n: number) => n.toLocaleString('en-US')
  const alg = ['Nested Loop', 'Hash Join', 'Merge Join'][c.join]
  const key = c.key,
    leaf = key < 30 ? '7   18   24' : key < 60 ? '30   42   52' : '60   65   83'
  const ids = [7, 18, 24, 30, 42, 52, 60, 65, 83],
    hit = ids.indexOf(key)
  const os = ['Storage', 'OS cache', 'Shared buffers'][c.warm]
  const old = c.snapshot ? 'Asha' : 'Raj',
    dead = c.blocked ? 240 : 0,
    auto = c.auto
  const bytes = c.kb * 1024,
    large = c.kb > 2,
    n = Math.ceil(bytes / 1996),
    cycle = !c.ordered
  const count = 4 - c.lag
  switch (i) {
    case 0:
      return {
        sub: 'Follow a SQL query from raw text to execution, one step at a time.',
        sql,
        steps: [
          [
            'Parser',
            'file',
            'Parsing the SQL',
            'Postgres breaks your query into words and symbols, then checks the grammar. Think of it as checking the structure of a sentence before asking what it means.',
            'Raw parse tree',
            op[0] +
              op.slice(1).toLowerCase() +
              'Stmt\n├─ relation   users\n├─ ' +
              (read ? 'target     ' + q.col : 'operation  ' + op) +
              '\n└─ ' +
              (op === 'INSERT'
                ? 'values     ' + q.id + ", '" + q.name + "'"
                : 'filter     ' + filter),
          ],
          [
            'Analyzer',
            'lens',
            'Resolving names',
            'The analyzer checks the catalog, like a directory of tables and columns. It connects users to a real relation and resolves the column types. A misspelled column would fail here.',
            'Catalog lookup',
            'public.users\n├─ id       integer · primary key\n└─ name     text\n' +
              (read ? 'Output: ' + q.col : 'Target: users'),
          ],
          [
            'Rewriter',
            'edit',
            'Applying rules',
            'A view works like a saved query. The rewriter can substitute its underlying query before planning. This example uses the table directly, so its meaning stays the same.',
            'Rewritten query',
            sql + '\n\nBase table · no view to expand',
          ],
          [
            'Planner',
            'tree',
            'Choosing a plan',
            op === 'INSERT'
              ? 'The planner prepares a new row for insertion. The executor will check the primary key while maintaining the unique index.'
              : 'Finding a word on a single sheet is often quicker than opening a separate index. Our tiny users table fits on one page, so this model chooses a sequential scan.',
            'Illustrative plan',
            plan,
          ],
          [
            'Executor',
            'db',
            'Executing the plan',
            read
              ? 'The executor checks which row versions are visible, applies the filter and returns the requested columns. Try changing the ID to find another user.'
              : 'The executor finds or creates the row and updates the heap and index as needed. This lab commits each successful statement automatically. Inspect the storage changes below.',
            'Query result',
            summary,
          ],
        ],
        trade:
          'The planner estimates work before reading the rows. An index can save many reads on a large table, but on a single page the extra lookup can cost more. This model splits syntax and name resolution into separate steps. The tree and plan are simplified.',
        test: [
          'Which stage would catch SELECT nickname FROM users if nickname does not exist?',
          ['Parser', 'Analyzer', 'Executor'],
          1,
          'The SQL grammar is valid. The catalog lookup fails when the analyzer tries to resolve nickname.',
        ],
      }
    case 1:
      return {
        sub: 'Change how many rows match and see when an index stops helping.',
        sql: 'EXPLAIN SELECT * FROM orders WHERE amount < ' + c.pct + ';',
        steps: [
          [
            'Filter',
            'lens',
            'Estimate the match',
            'Imagine 100,000 receipts spread across 1,000 pages. With amounts evenly distributed from 0 to 99, the filter matches ' +
              match +
              ' of the rows.',
            'Estimated rows',
            num(rows) + ' / 100,000\nSelectivity: ' + match,
          ],
          [
            'Table',
            'db',
            'Read every page',
            'A sequential scan checks each row as it reads the pages in order. The work stays about the same even when few rows match.',
            'Sequential cost',
            '1,000 pages × 1\n100,000 rows × 0.01\nTotal: ' + num(seq),
          ],
          [
            'Index',
            'tree',
            'Follow row pointers',
            c.indexed
              ? 'An index is a directory of matches. Fetching scattered rows can send you back to many heap pages. Increase the match rate to see the extra cost.'
              : 'The amount index is absent. The planner can only use the table scan in this experiment.',
            'Index cost',
            c.indexed
              ? '3 tree pages + ' +
                Math.min(1000, rows * 0.1) +
                ' heap pages\nRandom page cost: 4\nTotal: ' +
                num(index)
              : 'No index on amount',
          ],
          [
            'Plan',
            'file',
            'Compare the estimates',
            'The cheaper available path wins in this model. Try 1% and 40% with the index enabled.',
            'Chosen path',
            path + ' on orders\nEstimated rows: ' + num(rows),
          ],
        ],
        trade:
          'Toy cost model in relative units. A heap fetch touches one new page per ten matches, capped at 1,000 pages. Index CPU costs 0.015 per match. Real plans also account for caching, row order, bitmap scans and parallelism.',
        test: [
          'Why might a scan of the entire table beat an index?',
          [
            'Indexes cannot handle ranges',
            'Most heap pages are needed',
            'The table has a primary key',
          ],
          1,
          'Reading pages in order can be cheaper than jumping between the same pages through an index.',
        ],
      }
    case 2:
      return {
        sub: 'Join two small tables and compare how each algorithm finds a match.',
        sql: 'SELECT u.name, o.id FROM users u JOIN orders o ON u.id = o.user_id;',
        steps: [
          [
            'Inputs',
            'file',
            'Match users to orders',
            'Think of pairing people with their receipts. Each order has one user ID. A user can have several orders.',
            'Input tables',
            'users      7 Maya · 42 Asha\norders    11 → 42 · 12 → 7 · 13 → 42',
          ],
          [
            'Prepare',
            'tree',
            ['Choose an outer table', 'Build a hash table', 'Sort by the join key'][c.join],
            [
              'Read users one by one. For each user, look for matching orders. An index on orders.user_id could make each search cheaper.',
              'Put the smaller input into buckets keyed by user ID. This works much like placing name tags in numbered lockers.',
              'Sort both lists by user ID, like alphabetizing two guest lists. Existing index order can save the sort.',
            ][c.join],
            'Working state',
            [
              'Outer: Maya, Asha\nInner: 11, 12, 13',
              '7  → Maya\n42 → Asha',
              'users:    7, 42\norders:   7, 42, 42',
            ][c.join],
          ],
          [
            'Match',
            'lens',
            alg,
            [
              'Without an index, scan three orders for each of two users. Order 12 matches Maya. Orders 11 and 13 match Asha.',
              'Read each order once and probe its user bucket. Check equality inside each bucket before returning a match.',
              'Walk both inputs in order. When keys match, emit every pairing for that key, including both orders for user 42.',
            ][c.join],
            'Work in this example',
            [
              '2 × 3 = 6 comparisons',
              '2 build rows\n3 probes',
              '2 sorted inputs\n2 matching key groups',
            ][c.join],
          ],
          [
            'Output',
            'table',
            'Return matching pairs',
            'All three algorithms return the same pairs. Without ORDER BY, row order is never guaranteed.',
            'Example result',
            'name     order_id\n' +
              (c.join === 1 ? 'Asha     11\nMaya     12' : 'Maya     12\nAsha     11') +
              '\nAsha     13',
          ],
        ],
        trade:
          'Nested loops suit a small outer input with cheap lookups. Hash joins need memory and can spill to temporary files. Merge joins benefit from already sorted inputs. The selector compares algorithms directly.',
        test: [
          'Which join can reuse the sorted order of both inputs?',
          ['Hash join', 'Nested loop', 'Merge join'],
          2,
          'A merge join walks two ordered inputs, advancing the side with the smaller key.',
        ],
      }
    case 3:
      return {
        sub: 'See how a large merchant import can fool the query planner.',
        sql:
          (c.analyzed ? 'ANALYZE orders;  ' : '') +
          'EXPLAIN SELECT * FROM orders WHERE store_id = 9001;',
        steps: [
          [
            'Before',
            'db',
            'Start with an average',
            'There are 50 million orders across 2.5 million stores. Imagine assigning the same number of orders to every store.',
            'Old estimate',
            '50,000,000 ÷ 2,500,000\n= 20 orders per store',
          ],
          [
            'Import',
            'file',
            'One merchant changes the picture',
            'A single new store imports four million orders. This changes the total row count by just 8%, but makes that store unusually large.',
            'Actual distribution',
            'New total: 54,000,000\nStore 9001: 4,000,000\nShare: 7.41%',
          ],
          [
            'Statistics',
            'lens',
            c.analyzed ? 'Sample the new data' : 'Use the old sample',
            c.analyzed
              ? 'ANALYZE samples the table. A store this common is likely to appear in the list of most common values.'
              : 'The old sample has no entry for store 9001. The model still uses the old average. Automatic analysis depends on changes since the last analysis and configured thresholds.',
            'Statistics',
            c.analyzed
              ? 'Common value: 9001\nFrequency ≈ 7.41%'
              : 'Store 9001: unseen\nOld average: 20',
          ],
          [
            'Estimate',
            'tree',
            'Compare the row counts',
            'An underestimate can make millions of repeated lookups look cheap. Compare the row estimate in EXPLAIN with actual rows in EXPLAIN ANALYZE.',
            'Illustrative estimate',
            'Estimated: ' + (c.analyzed ? '≈ 4,000,000' : '20') + '\nActual:    4,000,000',
          ],
        ],
        trade:
          'ANALYZE consumes I/O and CPU. Real estimates depend on sampling, distinct counts and relation size. The lab holds the old estimate at 20 for clarity. EXPLAIN ANALYZE actually runs the statement.',
        test: [
          'Which command refreshes column statistics?',
          ['CHECKPOINT', 'ANALYZE', 'REINDEX'],
          1,
          'ANALYZE samples table data to update the statistics used by the planner.',
        ],
      }
    case 4:
      return {
        sub: 'Inspect the layout of a page as you insert, update and delete rows.',
        sql,
        steps: [
          [
            'Header',
            'file',
            'Open a heap page',
            'A heap is where the table stores row versions. Picture one 8 KiB page as a drawer. The header records where free space starts and ends.',
            'Page 0 · before',
            '8,192 bytes\n24-byte page header\n' + db.heap.length + ' occupied slots',
          ],
          [
            'Pointers',
            'tree',
            'Find a slot',
            'Each line pointer is a four-byte directory entry. The pair of page number and slot number forms a physical row address called a CTID.',
            'Line pointers',
            db.heap.map((x) => '(0,' + x.slot + ') → id ' + x.id).join('\n') || 'No occupied slots',
          ],
          [
            'Tuples',
            'table',
            'Look inside the row',
            'A tuple is one stored version of a row. Its header identifies the transaction that created it. An update leaves the old version and adds a new one.',
            'Tuple headers',
            'id   xmin   xmax\n' +
              next.heap.map((x) => x.id + '    ' + x.xmin + '    ' + (x.xmax || '—')).join('\n'),
          ],
          [
            'Page',
            'db',
            'Inspect the new layout',
            'Line pointers grow from the front of the page. Row data grows from the back. Old versions can remain in the middle of the used space until cleanup.',
            'After execution',
            summary +
              '\nOccupied: ' +
              next.heap.length +
              ' · retired: ' +
              next.heap.filter((x) => x.xmax).length,
          ],
        ],
        trade:
          'A stable slot lets Postgres move tuple bytes during compaction without changing every reference. CTIDs can change on update. This lab limits the page to 24 equal display slots and models non-HOT updates so index changes are visible.',
        test: [
          'Which address identifies a physical row version?',
          ['CTID', 'Table name', 'Primary key'],
          0,
          'Two versions of the same logical row may have the same primary key but different CTIDs.',
        ],
      }
    case 5:
      return {
        sub: 'Trace one lookup from the root of a B-tree to a row in the heap.',
        sql: 'SELECT * FROM users WHERE id = ' + key + ';',
        steps: [
          [
            'Root',
            'tree',
            'Choose a branch',
            'Like a book index, a B-tree keeps keys in order. This teaching tree has three leaf pages. Compare your ID with the two separators.',
            'Root separators',
            '      30       60\n < 30    30–59    ≥ 60',
          ],
          [
            'Leaf',
            'file',
            'Search the leaf',
            'Follow the branch for ' +
              (key < 30 ? 'IDs below 30' : key < 60 ? 'IDs from 30 to 59' : 'IDs of 60 or more') +
              '. Search the sorted entries on that page.',
            'Leaf keys',
            leaf +
              '\n' +
              (hit >= 0 ? 'Found ' + key + ' → (0,' + (hit + 1) + ')' : 'No matching entry'),
          ],
          [
            'Heap',
            'db',
            hit < 0 ? 'Stop the search' : 'Visit the heap',
            hit < 0
              ? 'The leaf has no matching key. No heap visit is needed.'
              : 'A leaf entry points to a tuple. Postgres fetches the row and checks visibility before returning its name.',
            'Result',
            hit < 0
              ? '0 rows'
              : 'id ' +
                key +
                ' · ' +
                ['Maya', 'Sam', 'Diya', 'Ali', 'Asha', 'Ram', 'Leo', 'Jo', 'Devi'][hit],
          ],
        ],
        trade:
          'The B-tree uses space and adds work to writes. A full page can split, and a split can propagate upward. This separate nine-key example forces the index path and simplifies separator keys. Leaf-level links support range scans.',
        test: [
          'Where does this index keep row pointers?',
          ['Root separators', 'Leaf entries', 'Table header'],
          1,
          'Leaf entries connect the ordered keys to physical row locations.',
        ],
      }
    case 6:
      return {
        sub: 'Compare a memory hit, an operating system cache hit and a storage read.',
        sql: 'SELECT * FROM users WHERE id = 42;',
        steps: [
          [
            'Request',
            'file',
            'Ask for a block',
            'The executor needs a page, like asking a librarian for one specific book. We follow one ordinary buffered table read.',
            'Requested block',
            'users · main fork · block 0',
          ],
          [
            'Buffers',
            'table',
            'Check shared buffers',
            c.warm === 2
              ? 'The book is already on the desk. Postgres pins the existing buffer while it uses the page.'
              : 'The page is missing from Postgres memory. A buffer must be reserved to receive the page.',
            'Shared buffers',
            c.warm === 2 ? 'Hit · no file read needed' : 'Miss · request file read',
          ],
          [
            'OS cache',
            'lens',
            c.warm === 2 ? 'Skip the file read' : 'Let the OS handle the read',
            c.warm === 2
              ? 'Postgres already has the page. The operating system does not need to supply it again.'
              : c.warm === 1
                ? 'The OS finds the page in its own memory and copies it to the shared buffer. No storage read is needed.'
                : 'The OS cache also misses. The file read must reach storage in this simplified model.',
            'OS page cache',
            ['Miss', 'Hit', 'Bypassed'][c.warm],
          ],
          [
            'Source',
            'db',
            'Read the tuple',
            'The executor can now use the page in shared buffers. A second read can reuse it until eviction.',
            'Page supplied by',
            os + '\nStorage reads: ' + Number(c.warm === 0),
          ],
        ],
        trade:
          'More shared buffers leave less memory for the OS cache, sorts and other processes. A shared read in EXPLAIN (BUFFERS) does not prove a physical disk read.',
        test: [
          'Can a shared buffer miss still avoid disk I/O?',
          ['Yes, via the OS cache', 'No, never'],
          0,
          'The operating system may already have the page in memory.',
        ],
      }

    case 7:
      return {
        sub: 'Change a text value’s size to see when Postgres moves it out of the row.',
        sql: "INSERT INTO notes (body) VALUES (repeat('x', " + bytes + '));',
        steps: [
          [
            'Value',
            'file',
            'Measure the value',
            'Think of an oversized attachment on an email. A single heap tuple must fit on a page. TOAST can compress long values or store them separately.',
            'Text size',
            num(bytes) + ' bytes · simulated EXTERNAL storage',
          ],
          [
            'Chunks',
            'table',
            large ? 'Split the value' : 'Keep the text inline',
            large
              ? 'With compression disabled for this column, the model splits this value into pieces that each fit inside a TOAST row.'
              : 'The value fits below the approximate 2 KiB threshold used here. It stays with the rest of the row.',
            'TOAST table',
            large ? n + ' chunks · up to 1,996 bytes each' : 'No external chunks',
          ],
          [
            'Pointer',
            'db',
            large ? 'Leave a pointer' : 'Read directly',
            large
              ? 'The main tuple contains a small reference. Reading the entire value requires finding its chunks and joining them in order.'
              : 'Reading the column takes no extra TOAST lookup.',
            'Main tuple',
            large ? '18-byte external pointer\n→ ' + n + ' chunks' : num(bytes) + ' bytes + header',
          ],
        ],
        trade:
          'External storage keeps heap scans compact but fetching large values takes extra work. This assumes an 8 KiB page and ALTER TABLE notes ALTER COLUMN body SET STORAGE EXTERNAL before insertion. Default EXTENDED storage could compress this repeated text dramatically. Actual thresholds depend on the full tuple.',
        test: [
          'What stays in the heap when a value moves out of line?',
          ['A full copy', 'A pointer', 'Nothing'],
          1,
          'The pointer tells Postgres where to retrieve the value.',
        ],
      }
    case 8:
      return {
        sub: 'Watch two sessions read different versions of the same row.',
        sql:
          'BEGIN ISOLATION LEVEL ' +
          (c.snapshot ? 'REPEATABLE READ' : 'READ COMMITTED') +
          '; SELECT name FROM users WHERE id = 42;',
        steps: [
          [
            'Reader A',
            'lens',
            'Take the first snapshot',
            'A snapshot is a view of committed data at a point in time. Session A reads Asha while transaction 104 has not yet started.',
            'Session A',
            'id 42 · Asha\nCreated by xid 102',
          ],
          [
            'Writer B',
            'edit',
            'Write a new version',
            "Session B runs UPDATE users SET name = 'Raj' WHERE id = 42 and commits. The old version can still be needed by an earlier snapshot.",
            'Versions after commit',
            'Asha · xmin 102 · xmax 104\nRaj  · xmin 104 · xmax —',
          ],
          [
            'Read again',
            'table',
            'Repeat the same SELECT',
            c.snapshot
              ? 'Repeatable Read reuses the snapshot taken by A’s first query. A still sees Asha, even after B commits.'
              : 'Read Committed takes a fresh snapshot for the next statement. A now sees the version written by B.',
            'Session A · second read',
            'name\n' + old,
          ],
          [
            'Commit',
            'db',
            'Release the snapshot',
            'After A commits, a new transaction sees Raj. Once no relevant snapshot needs Asha, cleanup can reclaim the old version.',
            'New transaction',
            'name\nRaj',
          ],
        ],
        trade:
          'Stable snapshots give consistent reads across statements, but a long-running transaction can delay cleanup. This example shows only committed writers. Real visibility checks also track in-progress transactions, aborts and the reader’s own writes.',
        test: [
          'Which level keeps the first snapshot for the next ordinary SELECT in this transaction?',
          ['Read Committed', 'Repeatable Read'],
          1,
          'Repeatable Read keeps the same snapshot for both reads in this example.',
        ],
      }
    case 9:
      return {
        sub: 'Test how an old snapshot changes the space VACUUM can reclaim.',
        sql: auto ? 'SHOW autovacuum_vacuum_scale_factor;' : 'VACUUM users;',
        steps: [
          [
            'Updates',
            'edit',
            'Create old versions',
            'Imagine replacing 240 index cards and keeping the originals for other readers. The table still has 1,000 live rows.',
            'Stored versions',
            '1,000 live + 240 retired\n1,240 total',
          ],
          [
            'Trigger',
            'lens',
            auto ? 'Check the worker threshold' : 'Start a manual vacuum',
            auto
              ? 'The model uses a base of 50 plus 10% of 1,000. The 240 updates make this table eligible. Scheduling is a separate step.'
              : 'Manual VACUUM skips the automatic trigger. It still has to respect every reader that may need an older version.',
            'Vacuum request',
            auto ? '240 > 150 · eligible\nAssume a worker starts now' : 'Manual request',
          ],
          [
            'Horizon',
            'tree',
            'Check the oldest snapshot',
            c.blocked
              ? 'A reader started before all 240 updates. Each of the retired versions must still be available.'
              : 'There are no old readers in this example. All 240 retired versions are now safe to remove.',
            'Removable versions',
            String(240 - dead),
          ],
          [
            'Reuse',
            'db',
            'Reuse the space',
            'Ordinary VACUUM can leave space inside the file for future rows. Free space inside a table does not always mean the file becomes smaller.',
            'After cleanup',
            'Retained versions: ' + (1000 + dead) + '\nReusable slots: ' + (240 - dead),
          ],
        ],
        trade:
          'Frequent vacuuming uses resources, but delaying it can increase bloat. The 10% setting here is an example configuration. Actual workers use statistics, configured thresholds and other triggers. VACUUM FULL rewrites the table under an exclusive lock.',
        test: [
          'A long reader needs every older version. How many of the 240 can VACUUM remove now?',
          ['240', '0', '120'],
          1,
          'The reader must still be able to see all 240 versions.',
        ],
      }
    case 10:
      return {
        sub: 'Change the order of row locks to create or prevent a deadlock.',
        sql: 'BEGIN; SELECT * FROM users WHERE id = 7 FOR UPDATE;',
        steps: [
          [
            'Session A',
            'file',
            'Lock row 7',
            'A takes a row lock and keeps it until its transaction ends. A competing writer on this row must wait.',
            'Granted locks',
            'A holds 7',
          ],
          [
            'Session B',
            'db',
            cycle ? 'Lock row 42' : 'Ask for row 7',
            cycle
              ? 'B starts from the other end. It takes row 42 while A holds row 7.'
              : 'B asks for the same first row as A. It waits without holding the second row.',
            'Lock state',
            cycle ? 'A holds 7 · B holds 42' : 'B waits for A',
          ],
          [
            'Wait graph',
            'tree',
            'Look for a cycle',
            cycle
              ? 'A requests 42 and B requests 7. Each transaction needs the other to release its lock.'
              : 'A can take row 42, finish its work and commit. Then B can acquire row 7 and row 42.',
            'Waiting transactions',
            cycle ? 'A → B → A\nDeadlock' : 'B → A\nNo cycle',
          ],
          [
            'Resolution',
            'table',
            cycle ? 'Abort one transaction' : 'Both can commit',
            cycle
              ? 'Postgres detects the cycle and aborts one participant. The application should be prepared to retry its entire transaction. The victim is not predictable.'
              : 'A consistent lock order avoids this particular cycle. The second session still has to wait.',
            'Outcome',
            cycle ? 'SQLSTATE 40P01\nOne transaction must retry' : 'A commits · B commits',
          ],
        ],
        trade:
          'A lock protects a change by making conflicting operations wait. Keep transactions short and acquire multiple locks in a consistent order. The diagram models conflicting row locks, not every table or transaction lock.',
        test: [
          'Is every lock wait a deadlock?',
          ['Yes', 'Only when a dependency cycle exists'],
          1,
          'A one-way wait can resolve when the holder commits. A cycle cannot resolve on its own.',
        ],
      }
    case 11:
      return {
        sub: 'Crash the server after commit and see how the log protects the change.',
        sql: "UPDATE users SET name = 'Raj' WHERE id = 42;",
        steps: [
          [
            'Buffer',
            'table',
            'Change the page',
            'The update creates a new version in memory. A dirty buffer is a page that differs from its copy on disk.',
            'Before commit',
            'Buffer: Raj\nHeap file: Asha',
          ],
          [
            'WAL',
            'file',
            'Make the log durable',
            'Like keeping a journal before filing the paperwork, Postgres must flush the relevant write-ahead log before writing the changed data page. A normal synchronous commit waits for durable local WAL.',
            'Durable log',
            'UPDATE 42 · COMMIT\nHeap file: Asha',
          ],
          [
            c.crash ? 'Crash' : 'Flush',
            c.crash ? 'bolt' : 'db',
            c.crash ? 'Lose the memory copy' : 'Write the changed page',
            c.crash
              ? 'The machine stops before the heap file is updated. Memory is gone but the committed change is still in WAL.'
              : 'During normal operation a writer may flush the page before a checkpoint. A checkpoint ensures earlier required page changes have reached disk.',
            'Heap file',
            c.crash ? 'Asha · WAL survives' : 'Raj · change persisted',
          ],
          [
            c.crash ? 'Replay' : 'Checkpoint',
            'db',
            c.crash ? 'Replay the log' : 'Limit future recovery work',
            c.crash
              ? 'Recovery starts from the last checkpoint’s redo location. It reapplies the necessary changes, so the committed version is visible.'
              : 'A completed checkpoint lets recovery start from a more recent redo location. The saved page already contains Raj.',
            'Visible after restart',
            'id 42 · Raj',
          ],
        ],
        trade:
          'Frequent checkpoints can increase writes but shorten recovery. This scenario assumes durable storage, fsync and synchronous local commit. WAL is a physical change log, not a list of SQL commands. Recovery also replays physical changes from transactions that did not commit. Visibility rules keep those rows hidden.',
        test: [
          'What must be durable before a normal synchronous local commit reports success?',
          ['Every heap page', 'The WAL through the commit record'],
          1,
          'Postgres can reconstruct changed pages from WAL even if the heap file is behind.',
        ],
      }
    default:
      return {
        sub: 'Adjust replay lag to see why a replica can return an older value.',
        sql: 'SELECT balance FROM accounts WHERE id = 42;',
        steps: [
          [
            'Primary',
            'db',
            'Commit four deposits',
            'The account starts at 100. Four separate transactions each add 10. The primary now returns 140.',
            'Primary balance',
            '100 + 4 × 10 = 140',
          ],
          [
            'Stream',
            'file',
            'Send WAL downstream',
            'Physical streaming replication sends WAL records to the standby. Think of shipping a journal to another branch.',
            'Sent to standby',
            'C1   C2   C3   C4\nFour changes received',
          ],
          [
            'Replay',
            'edit',
            'Apply received changes',
            'Receiving bytes and applying them are separate steps. Here the standby has replayed ' +
              count +
              ' of four transactions.',
            'Replay position',
            'Applied: ' + count + '\nPending: ' + c.lag,
          ],
          [
            'Read',
            'lens',
            'Read from the replica',
            c.lag
              ? 'The standby can answer reads before all changes are visible. A user may see an earlier balance right after a deposit.'
              : 'All four changes have been applied. The standby and primary now return the same balance.',
            'Visible balance',
            'Primary: 140\nStandby: ' + (100 + 10 * count),
          ],
        ],
        trade:
          'Asynchronous replication keeps the primary from waiting for replay but can return stale reads. Synchronous replication with remote_apply can wait for the selected synchronous standby to replay a commit. This example uses transaction counts instead of actual WAL positions.',
        test: [
          'A standby has received every record. Must its next read show the latest commit?',
          ['Yes', 'No, replay can lag'],
          1,
          'Only replayed commits can be visible to a new standby snapshot.',
        ],
      }
  }
}

export function signals(i: number, c: Config, db: Db, sql: string) {
  switch (i) {
    case 1: {
      const a = scan(c)
      return [
        a.rows.toLocaleString('en-US') + ' rows',
        a.seq + ' cost units',
        c.indexed ? a.index + ' cost units' : 'Disabled',
        a.plan,
      ]
    }
    case 2:
      return [
        '2 users · 3 orders',
        ['Outer loop', '2 buckets', 'Sorted lists'][c.join],
        ['6 comparisons', '3 probes', '2 key groups'][c.join],
        '3 pairs',
      ]
    case 3:
      return [
        '20 per store',
        '+4 million',
        c.analyzed ? 'Fresh sample' : 'Stale sample',
        c.analyzed ? '≈ 4 million' : '20 rows',
      ]
    case 4: {
      const a = run(db, sql).next
      return [
        '8 KiB',
        db.heap.length + ' slots',
        a.heap.length + ' versions',
        a.heap.filter((r) => r.xmax).length + ' retired',
      ]
    }
    case 5: {
      let match = [7, 18, 24, 30, 42, 52, 60, 65, 83].includes(c.key)
      return [
        'Search ' + c.key,
        c.key < 30 ? '7 · 18 · 24' : c.key < 60 ? '30 · 42 · 52' : '60 · 65 · 83',
        match ? '1 tuple' : 'No visit',
      ]
    }
    case 6:
      return [
        'Block 0',
        c.warm === 2 ? 'Hit' : 'Miss',
        ['Miss', 'Hit', 'Skipped'][c.warm],
        ['Storage', 'OS cache', 'Memory'][c.warm],
      ]
    case 7:
      return [
        c.kb + ' KiB',
        c.kb > 2 ? Math.ceil((c.kb * 1024) / 1996) + ' chunks' : '0 chunks',
        c.kb > 2 ? '18 bytes' : 'Inline',
      ]
    case 8:
      return ['Asha', 'Asha → Raj', c.snapshot ? 'Asha' : 'Raj', 'Raj']
    case 9:
      return [
        '240 retired',
        c.auto ? 'Worker' : 'Manual',
        c.blocked ? 'Reader active' : 'Safe to clean',
        c.blocked ? '0 slots' : '240 slots',
      ]
    case 10:
      return [
        'Locks 7',
        c.ordered ? 'Waits for 7' : 'Locks 42',
        c.ordered ? 'B → A' : 'A → B → A',
        c.ordered ? 'Both commit' : 'One aborts',
      ]
    case 11:
      return ['Raj', 'Durable', c.crash ? 'RAM copy lost' : 'Page saved', 'Raj']
    case 12:
      return ['140', '4 received', 4 - c.lag + ' applied', String(140 - c.lag * 10)]
  }
}
