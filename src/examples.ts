export const examples = [
  {
    title: 'Stale statistics',
    question: 'How can a query return thousands of rows when Postgres expects about 20?',
    intro:
      'Each of 2,500 stores has 20 orders. We collected statistics, then added 4,000 orders for a new store. Compare the estimate before and after ANALYZE.',
    sql: 'SELECT * FROM orders WHERE store_id = 9001;',
    action: 'Run ANALYZE',
    change: 'ANALYZE orders;',
    takeaway:
      'ANALYZE samples the new distribution. It can fix a bad estimate even when the chosen scan stays the same. The real sample can vary.',
  },
  {
    title: 'Missing index',
    question: 'How many pages does Postgres touch to find a single payment?',
    intro:
      'One receipt belongs to each order. Compare the work needed to find one of 54,000 receipts before and after adding an index.',
    sql: "SELECT * FROM orders WHERE receipt = 'R-43102';",
    action: 'Create index',
    change: 'CREATE INDEX orders_receipt_idx ON orders (receipt);',
    takeaway:
      'The index adds a short path to this row. Compare the buffer counts to see what the lookup saved. Maintaining that index costs extra space and write work.',
  },
  {
    title: 'Join strategy',
    question: 'Does one more index change how Postgres joins these tables?',
    intro:
      'The database needs two stores and all their orders. The stores table already has a primary key. Add an index to the orders side and compare the child nodes.',
    sql: 'SELECT s.name, o.amount\nFROM stores s JOIN orders o ON s.id = o.store_id\nWHERE s.id IN (7, 42);',
    action: 'Index orders',
    change: 'CREATE INDEX orders_store_idx ON orders (store_id);',
    takeaway:
      'A nested loop can be cheap when each outer row needs only a small index lookup. Try removing the WHERE clause and compare the plan for all stores.',
  },
  {
    title: 'Row versions',
    question: 'What changes when you update a row without changing its ID?',
    intro:
      'Read the physical address (ctid) and the creating transaction (xmin). Update the name, then compare the original and current versions.',
    sql: 'SELECT ctid, xmin, id, name FROM users WHERE id = 42;',
    action: 'Update name',
    change: "UPDATE users SET name = 'Raj' WHERE id = 42;",
    takeaway:
      'A new tuple has its own physical address and creating transaction. The logical ID stays the same. A later update or table rewrite can change the address again.',
  },
]
export const seed = `
 CREATE TABLE users (id integer PRIMARY KEY, name text NOT NULL);
 INSERT INTO users VALUES (7,'Maya'), (18,'Sam'), (42,'Asha'), (65,'Leo');
 CREATE TABLE stores(id integer PRIMARY KEY, name text NOT NULL);
 INSERT INTO stores SELECT n,'Store '||n FROM generate_series(1,2500) n;
 INSERT INTO stores VALUES (9001,'New store');
 CREATE TABLE orders(id integer PRIMARY KEY, store_id integer NOT NULL, receipt text NOT NULL, amount integer NOT NULL) WITH (autovacuum_enabled=false);
 INSERT INTO orders SELECT n, (n-1)%2500+1,'R-'||n, n%100 FROM generate_series(1,50000) n;
 ANALYZE users; ANALYZE stores; ANALYZE orders;
 INSERT INTO orders SELECT n,9001,'R-'||n,n%100 FROM generate_series(50001,54000) n;
`
export function flat(node: any, level = 0): any[] {
  return [{ ...node, level }, ...(node.Plans || []).flatMap((n: any) => flat(n, level + 1))]
}
export const fmt = (n: number) => n?.toLocaleString('en-US') ?? '–'
export function factor(p: any) {
  const a = p['Actual Rows'],
    e = p['Plan Rows']
  if (p['Actual Loops'] === 0) return 'Not run'
  if (a === e) return 'Exact'
  if (!a || !e) return !a ? 'No matches' : 'Unexpected rows'
  const n = Math.max(a / e, e / a)
  return (
    (n < 2
      ? ((Math.abs(e - a) / a) * 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%'
      : n.toLocaleString('en-US', { maximumFractionDigits: 1 }) + '×') +
    ' ' +
    (e < a ? 'low' : 'high')
  )
}
