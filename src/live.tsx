import {
  Lightbulb,
  Pin,
  X,
  Play,
  RotateCcw,
  SquareTerminal,
  Database,
  Check,
  LoaderCircle,
  BookOpen,
  CheckCircle2,
} from 'lucide-react'
import React, { useState, useRef, useEffect } from 'react'
import { cases, grade, explainChange, buffers } from './cases.ts'

import { examples, factor, flat, fmt } from './examples.ts'

function show(v: any) {
  return v === null
    ? 'NULL'
    : typeof v === 'object'
      ? JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x))
      : String(v)
}
function predictionCorrect(n: number, j: number, a: any, b: any) {
  if (n === 3) return j === 0 && a.data.rows[0][0] !== b.data.rows[0][0]
  const x = a.plan.Plan,
    y = b.plan.Plan
  const yes = [
    Math.abs(y['Plan Rows'] - 4000) < Math.abs(x['Plan Rows'] - 4000),
    buffers(y) < buffers(x),
    x['Node Type'] !== y['Node Type'],
  ][n]
  return yes === (j === 0)
}
function Data({ data }: { data: any }) {
  return (
    <>
      {data.fields.length > 0 && (
        <div className="scroller">
          <table>
            <thead>
              <tr>
                {data.fields.map((f, j) => (
                  <th key={j}>{f}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j}>{show(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="hint">
        {data.fields.length
          ? (data.count > 100 ? 'First 100 of ' + fmt(data.count) : fmt(data.count)) + ' returned'
          : data.affected == null
            ? 'Statement completed'
            : fmt(data.affected) + ' affected'}
      </div>
    </>
  )
}
function Plan({ result }: { result: any }) {
  const p = result.Plan
  const [idx, setIdx] = useState(0)
  const nodes = flat(p),
    cur = nodes[idx] || p
  const blocks = (p['Shared Hit Blocks'] || 0) + (p['Shared Read Blocks'] || 0)

  return (
    <>
      <h2>{p['Node Type']}</h2>
      <div className="hbars">
        {['Plan Rows', 'Actual Rows'].map((k, j) => (
          <div key={k}>
            <span>{j ? 'Actual' : 'Estimated'}</span>
            <div>
              <i
                className={j ? 'green' : ''}
                style={{
                  width: (p[k] / Math.max(p['Actual Rows'], p['Plan Rows'], 1)) * 100 + '%',
                }}
              />
            </div>
            <strong>{fmt(p[k])}</strong>
          </div>
        ))}
      </div>
      <div className="facts">
        <div>
          <span>Estimate</span>
          <b>{factor(p)}</b>
        </div>
        <div>
          <span>Buffer accesses</span>
          <b>{fmt(blocks)}</b>
        </div>
        <div>
          <span>Execution</span>
          <b>{result['Execution Time']} ms</b>
        </div>
      </div>
      <div className="nodes">
        {nodes.map((m, j) => (
          <button
            className={idx === j ? 'pick' : ''}
            key={j}
            onClick={() => setIdx(j)}
            style={{ paddingLeft: 12 + Math.min(m.level, 6) * 14 }}
          >
            <span>
              {m.level ? '↳ ' : ''}
              {m['Node Type']} {m['Relation Name'] || ''}
            </span>
            <b>
              {fmt(m['Actual Rows'])} {m['Actual Rows'] === 1 ? 'row' : 'rows'}
            </b>
          </button>
        ))}
      </div>
      <div className="explainNode">
        {cur['Index Name'] && <div>Index · {cur['Index Name']}</div>}
        {[
          'Index Cond',
          'Filter',
          'Hash Cond',
          'Merge Cond',
          'Sort Key',
          'Sort Method',
          'Join Filter',
          'Rows Removed by Filter',
        ].map((k) =>
          cur[k] != null ? (
            <div key={k}>
              {k} · {Array.isArray(cur[k]) ? cur[k].join(', ') : cur[k]}
            </div>
          ) : null,
        )}
        <div>
          {fmt(cur['Shared Hit Blocks'] || 0)} buffer hits · {fmt(cur['Shared Read Blocks'] || 0)}{' '}
          reads
        </div>
        <div>
          {fmt(cur['Actual Loops'])} {cur['Actual Loops'] === 1 ? 'loop' : 'loops'} ·{' '}
          {fmt(cur['Plan Rows'])} rows expected per loop
        </div>
      </div>
      <details>
        <summary>Raw EXPLAIN output</summary>
        <pre>{JSON.stringify(result, null, 2)}</pre>
      </details>
    </>
  )
}
function Output({ r, label }: { r: any; label: string }) {
  return (
    <div className="panel outputLive">
      <h4>{label}</h4>
      {r.plan ? <Plan result={r.plan} /> : <Data data={r.data} />}
    </div>
  )
}
const predictions = [
  ['Closer to 4,000', 'Still about 20'],
  ['Fewer accesses', 'Same or more'],
  ['The join will change', 'The join will stay'],
  ['Physical address and xmin', 'Only the name'],
]
const changes = [
  'How close will the new estimate get to 4,000?',
  'Will the new index cut the number of buffer accesses?',
  'Will the planner choose a different join?',
  'Which values will change if the ID stays the same?',
]
export function Live({
  back,
  initial,
  initialSQL,
  onSolve,
  solved,
}: {
  back: (to?: number) => void
  initial: number
  initialSQL: string
  onSolve: (k: number) => void
  solved: number[]
}) {
  const [choice, choose] = useState(-1),
    [showHint, hints] = useState(false),
    [pin, pinPlan] = useState<any>(null),
    [history, setHistory] = useState<string[]>([])
  const [predict, prediction] = useState(-1)

  const [n, setExperiment] = useState(initial),
    [v, setVersion] = useState(''),
    [err, setError] = useState(''),
    [first, setFirst] = useState<any>(),
    [second, setSecond] = useState<any>(),
    [busy, setBusy] = useState(''),
    [sql, setDraft] = useState(initialSQL || 'SELECT * FROM users ORDER BY id;'),
    [ran, setLastQuery] = useState(''),
    [confirm, setPrompt] = useState<number | null>(null)
  const worker = useRef<Worker | null>(null),
    timer = useRef<number>(0),
    e = examples[n],
    custom = n < 0
  const incident = n >= 4,
    issue = cases[n - 4],
    success = incident && first && second && grade(n - 4, first.plan.Plan, second.plan.Plan)
  const before = pin && first?.plan ? pin.output : first,
    after = pin && first?.plan ? first : second
  const change =
    before?.plan && after?.plan ? explainChange(before.plan.Plan, after.plan.Plan) : null
  function dispose() {
    window.clearTimeout(timer.current)
    worker.current?.terminate()
    worker.current = null
  }
  function cancel(msg: string) {
    dispose()
    setBusy('')
    setVersion('')
    setError(msg)
    setFirst(null)
    setSecond(null)
    pinPlan(null)
  }
  function request(mode: string, num = n, attempt = -1) {
    setError('')
    if (mode === 'attempt') {
      choose(-1)
      setSecond(null)
    }
    setBusy(mode)
    window.clearTimeout(timer.current)
    try {
      if (!worker.current)
        worker.current = new Worker(new URL('pgworker.js', document.baseURI), { type: 'module' })
      const w = worker.current
      w.onmessage = ({ data }) => {
        if (w !== worker.current) return
        window.clearTimeout(timer.current)
        setBusy('')
        setVersion(data.version || '')
        if (data.error) {
          if (custom) setFirst(null)
          setError(data.error + ' ' + (data.detail || ''))
          return
        }
        if (num < 0 && mode === 'reset') return
        if (mode === 'attempt') {
          setSecond(data)
          choose(data.choice)
          if (grade(n - 4, first.plan.Plan, data.plan.Plan)) onSolve(n - 4)
        } else if (mode === 'change') setSecond(data)
        else {
          setFirst(data)
          setSecond(null)
        }
        if (num < 0) {
          setLastQuery(sql)
          setHistory((old) => [sql, ...old.filter((x) => x !== sql)].slice(0, 10))
        }
      }
      w.onerror = () =>
        cancel('The database could not start. Reset to retry or return to the walkthroughs.')
      w.postMessage({ mode, n: num, sql, choice: attempt })
      timer.current = window.setTimeout(
        () => cancel('Time limit reached. Reset to start a fresh in-memory database.'),
        mode === 'reset' ? 60000 : 20000,
      )
    } catch {
      cancel('This browser could not open a database worker. Try a recent browser.')
    }
  }
  function init(j: number) {
    setPrompt(null)
    setError('')
    setFirst(null)
    setSecond(null)
    setExperiment(j)
    setLastQuery('')
    choose(-1)
    hints(false)
    pinPlan(null)
    prediction(-1)
    if (n < 0 || j < 0) {
      dispose()
      setVersion('')
    }
    request('reset', j)
  }
  useEffect(() => {
    init(initial)
    return dispose
  }, [])
  const other = (j: number) => {
    if (custom && v) setPrompt(j)
    else init(j)
  }
  return (
    <div className="live">
      <div className="flex heading">
        <h1>{incident ? 'Debugging cases' : 'SQL lab'}</h1>
        <div className="engine">
          <Database />
          {v
            ? 'PostgreSQL ' + v.split('.')[0] + ' · PGlite'
            : busy
              ? 'Starting PGlite'
              : 'Local database'}
        </div>
      </div>
      <p className="sub">
        {incident
          ? 'Read the plan, choose one change and measure its effect. Each attempt starts from the original data.'
          : 'Run PostgreSQL in your browser. Each experiment starts with a fresh dataset.'}
      </p>
      <div className="labNav">
        {incident
          ? cases.map((x, j) => (
              <button
                disabled={!!busy}
                className={j === n - 4 ? 'pick' : ''}
                key={j}
                onClick={() => {
                  if (n !== 4 + j) init(4 + j)
                }}
              >
                {x.title}
                {solved.includes(j) && <CheckCircle2 />}
              </button>
            ))
          : [...examples.map((e) => e.title), 'SQL editor'].map((s, j) => {
              const k = j === 4 ? -1 : j
              return (
                <button
                  key={s}
                  disabled={!!busy}
                  className={k === n ? 'pick' : ''}
                  onClick={() => {
                    if (k !== n) other(k)
                  }}
                >
                  {k < 0 && <SquareTerminal />}
                  {s}
                </button>
              )
            })}
      </div>
      {confirm !== null && (
        <div className="prompt panel">
          Discard your temporary database and start fresh?
          <button className="primary" onClick={() => init(confirm)}>
            Continue
          </button>
          <button className="outline" onClick={() => setPrompt(null)}>
            Cancel
          </button>
        </div>
      )}
      <section className="panel livebox">
        {incident ? (
          <>
            <h2>{issue.goal}</h2>
            <p>{issue.why}</p>
            <div className="codebox">
              <span>SQL</span>
              <pre>{issue.query}</pre>
            </div>
            {first && (
              <div className="evidence">
                <b>Original plan</b>
                <span>{first.plan.Plan['Node Type']}</span>
                <span>{fmt(first.plan.Plan['Plan Rows'])} expected</span>
                <span>{fmt(first.plan.Plan['Actual Rows'])} returned</span>
                <span>{fmt(buffers(first.plan.Plan))} buffer accesses</span>
              </div>
            )}
            <div className="flex">
              <h3>Which change would you try?</h3>
              <button className="hintBtn" onClick={() => hints(!showHint)}>
                <Lightbulb />
                {showHint ? 'Hide hint' : 'Hint'}
              </button>
            </div>
            {showHint && <p className="hint">{issue.hint}</p>}
            <div className="fixes">
              {issue.fixes.map(([name, q], j) => (
                <button
                  className={choice === j ? 'chosen' : ''}
                  key={name}
                  disabled={!!busy || !first}
                  onClick={() => request('attempt', n, j)}
                >
                  <b>{name}</b>
                  <code>{q}</code>
                </button>
              ))}
            </div>
          </>
        ) : !custom ? (
          <>
            <h2>{e.question}</h2>
            <p>{e.intro}</p>
            <div className="codebox">
              <span>{n === 3 ? 'SQL' : 'EXPLAIN (ANALYZE, BUFFERS, TIMING OFF)'}</span>
              <pre>{e.sql}</pre>
            </div>
            {first && !second && (
              <div className="predict">
                <b>{changes[n]}</b>
                <div>
                  {predictions[n].map((str, j) => (
                    <button
                      className={predict === j ? 'marked' : ''}
                      onClick={() => prediction(j)}
                      key={str}
                    >
                      {str}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="labAction">
              {second ? (
                <span className="success">
                  <CheckCircle2 />
                  Change applied
                </span>
              ) : (
                <button
                  className="primary"
                  disabled={!!busy || !first}
                  onClick={() => request('change')}
                >
                  <Play fill="currentColor" />
                  {e.action}
                </button>
              )}
              <code>{e.change}</code>
              <button className="outline reset" disabled={!!busy} onClick={() => init(n)}>
                <RotateCcw />
                Reset
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Write your own SQL</h2>
            <p>
              Run one statement at a time. PostgreSQL uses a fresh dataset and can choose a
              different plan from the lesson simulation. Changes last until you leave the lab,
              switch experiments, reset or reload. Pin a plan to compare it with a later run. The
              walkthroughs use separate data.
            </p>
            <details className="schema" open>
              <summary>Starting tables</summary>
              <code>users (id, name) · 4 rows</code>
              <code>stores (id, name) · 2,501 rows</code>
              <code>orders (id, store_id, receipt, amount) · 54,000 rows</code>
            </details>
            <div className="snips">
              {[...examples, { title: 'All users', sql: 'SELECT * FROM users ORDER BY id;' }].map(
                (s) => (
                  <button key={s.title} onClick={() => setDraft(s.sql)}>
                    {s.title}
                  </button>
                ),
              )}
            </div>
            <textarea
              value={sql}
              spellCheck="false"
              aria-label="PostgreSQL statement"
              onChange={(ev) => setDraft(ev.target.value)}
              onKeyDown={(ev) => {
                if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter' && sql.trim() && !busy && v)
                  request('sql')
              }}
            />
            <div className="labAction">
              <button
                disabled={!v || !!busy || !sql.trim()}
                className="primary"
                onClick={() => request('sql')}
              >
                <Play />
                Run SQL
              </button>
              <button
                className="outline"
                disabled={!v || !!busy || !sql.trim()}
                onClick={() => request('plan')}
              >
                Explain SELECT
              </button>
              <button className="outline reset" disabled={!!busy} onClick={() => other(-1)}>
                <RotateCcw />
                Reset
              </button>
            </div>
            {history.length > 0 && (
              <details>
                <summary>Recent statements ({history.length})</summary>
                <div className="previous">
                  {history.map((x) => (
                    <button key={x} onClick={() => setDraft(x)}>
                      {x}
                    </button>
                  ))}
                </div>
              </details>
            )}
            {pin && (
              <div className="pinned">
                <Pin />
                Pinned plan · <code>{pin.sql}</code>
                <button onClick={() => pinPlan(null)} title="Unpin plan">
                  <X />
                </button>
              </div>
            )}
            <div className="hint">
              Use Ctrl or ⌘ + Enter to run. Explain runs the SELECT. Use LIMIT for large tables. The
              result view shows up to 100 rows.
            </div>
          </>
        )}
        {busy && (
          <div className="load" role="status">
            <LoaderCircle />
            {busy === 'reset' ? 'Preparing 54,000 orders…' : 'Executing…'}
            <button onClick={() => cancel('Stopped. Reset to start a fresh database.')}>
              Stop
            </button>
          </div>
        )}
        {err && (
          <p role="alert" className="error">
            {err}{' '}
            {incident && (
              <button className="outline" onClick={() => init(n)}>
                Retry case
              </button>
            )}
          </p>
        )}
      </section>
      {incident && second && (
        <div className={'review ' + (success ? 'good' : 'retry')} role="status">
          <h3>{success ? 'Goal reached' : 'Goal not reached'}</h3>
          <p>{issue.fixes[choice][2]}</p>
          {success && <p>{issue.takeaway}</p>}
        </div>
      )}
      {change && (
        <div className="review" role="status">
          <h3>What changed?</h3>
          <p>
            {change.op} {change.btext} {change.rows}
          </p>
          {custom && ran !== pin?.sql && (
            <p>
              These statements differ. Check that they return equivalent results before comparing
              work.
            </p>
          )}
          {!custom && !incident && <p>{e.takeaway}</p>}
        </div>
      )}
      {!custom && !incident && second && (
        <div className="reaction">
          <b>
            {predict < 0
              ? 'Result'
              : predictionCorrect(n, predict, first, second)
                ? 'Correct prediction'
                : 'Check your prediction'}
          </b>
          {n === 3
            ? e.takeaway
            : predict < 0
              ? 'Compare the two plans below.'
              : 'You predicted “' + predictions[n][predict] + '”.'}
        </div>
      )}
      {custom && first?.plan && (
        <button className="outline pin" onClick={() => pinPlan({ output: first, sql: ran })}>
          <Pin />
          {pin ? 'Replace pinned plan' : 'Pin this plan'}
        </button>
      )}
      {first && (
        <div className={'results ' + (after ? 'pair' : '')}>
          <Output
            key={JSON.stringify(before.plan?.Plan)}
            label={
              custom
                ? after
                  ? 'Pinned · ' + pin.sql
                  : 'Result · ' + ran
                : incident
                  ? 'Original'
                  : 'Before'
            }
            r={before}
          />
          {after && (
            <Output
              key={'after-' + JSON.stringify(after.plan?.Plan)}
              label={custom ? 'Current · ' + ran : incident ? 'Your change' : 'After'}
              r={after}
            />
          )}
        </div>
      )}
      {first?.plan && (
        <p className="hint">
          Select a plan node to inspect it. Rows are averages per loop. Buffer accesses include
          repeated visits. A read may come from the OS cache. Timings depend on this device.
        </p>
      )}
      <footer>
        <button className="outline" onClick={() => back()}>
          Back to lesson
        </button>
        {!custom && (
          <button className="blue" onClick={() => back([3, 1, 2, 4, 3, 5, 5][n])}>
            <BookOpen />
            Related lesson
          </button>
        )}
      </footer>
    </div>
  )
}
