import {
  Workflow,
  ScanSearch,
  Combine,
  ChartNoAxesColumn,
  Layers3,
  Network,
  MemoryStick,
  PackageOpen,
  CopyPlus,
  BrushCleaning,
  LockKeyhole,
  ScrollText,
  Copy,
  BookOpen,
  PanelLeft,
  ChevronRight,
  ExternalLink,
  Sun,
  Moon,
  Download,
  FileImage,
  Film,
  ChevronDown,
  Play,
  Pause,
  RotateCcw,
  StepBack,
  StepForward,
  Check,
  Terminal,
  Database,
  GraduationCap,
  X,
  Settings2,
  Table2,
  SquareTerminal,
  Info,
  Menu,
  CheckCircle2,
  Expand,
  Shrink,
  GitFork,
  Braces,
  Search,
  Bug,
  CaseSensitive,
  FlaskConical,
  Trophy,
} from 'lucide-react'
import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'

import { fresh, run, presets, settings, Config, Db, vacuum, checkpoint } from './engine.ts'
import { titles, groups, lesson, docs, signals } from './lessons.ts'
import { tile, svgUrl } from './art.ts'
import { saveArt } from './export.ts'
import './styles/base.css'
import './styles/lab.css'
import './styles/reader.css'
import { Finder, prompts, terms } from './guide.tsx'

import { Live } from './live.tsx'
import { diagram, diagramTitles } from './diagrams.ts'
import { tasks, passed } from './missions.ts'
const icons = [
  Workflow,
  ScanSearch,
  Combine,
  ChartNoAxesColumn,
  Layers3,
  Network,
  MemoryStick,
  PackageOpen,
  CopyPlus,
  BrushCleaning,
  LockKeyhole,
  ScrollText,
  Copy,
]
const load = (k: string, v: any) => {
  try {
    return JSON.parse(localStorage.getItem('pglab2.' + k) ?? 'null') ?? v
  } catch {
    return v
  }
}
function save(k: string, v: any) {
  try {
    localStorage.setItem('pglab2.' + k, JSON.stringify(v))
  } catch {}
}
function SQL({ sql }: { sql: string }) {
  return (
    <>
      {sql
        .split(
          /('[^']*'|\b(?:SELECT|EXPLAIN|UPDATE|WHERE|INTO|VALUES|INSERT|FROM|SET|DELETE|JOIN|ON|ANALYZE|BEGIN|VACUUM|SHOW|FOR|ISOLATION|LEVEL|REPEATABLE|READ|COMMITTED)\b|\b\d+\b)/gi,
        )
        .map((x, j) =>
          j % 2 ? (
            <strong className={x.startsWith("'") ? 'str' : /^\d/.test(x) ? 'num' : 'kw'} key={j}>
              {x}
            </strong>
          ) : (
            x
          ),
        )}
    </>
  )
}
function Controls({ i, c, set }: { i: number; c: Config; set: (k: string, v: any) => void }) {
  const toggle = (k: keyof Config, name: string, a: string, b: string) => (
    <>
      <span>{name}</span>
      <div className="switch">
        {[a, b].map((x, j) => (
          <button key={x} className={+c[k] === j ? 'chosen' : ''} onClick={() => set(k, !!j)}>
            {x}
          </button>
        ))}
      </div>
    </>
  )
  const list = (k: keyof Config, name: string, a: string[]) => (
    <>
      <span>{name}</span>
      <div className="switch">
        {a.map((x, j) => (
          <button key={x} className={c[k] === j ? 'chosen' : ''} onClick={() => set(k, j)}>
            {x}
          </button>
        ))}
      </div>
    </>
  )
  const range = (k: keyof Config, name: string, min: number, max: number, suffix = '') => (
    <label>
      {name}
      <input
        type="range"
        min={min}
        max={max}
        value={+c[k]}
        onChange={(e) => set(k, +e.target.value)}
      />
      <b>
        {c[k]}
        {suffix}
      </b>
    </label>
  )
  return (
    <div className="config">
      <Settings2 size={17} />
      {
        [
          null,
          <>
            {range('pct', 'Matching rows', 1, 100, '%')}
            {toggle('indexed', 'Index', 'Off', 'On')}
          </>,
          list('join', 'Join method', ['Nested loop', 'Hash', 'Merge']),
          toggle('analyzed', 'Statistics', 'Stale', 'After ANALYZE'),
          null,
          <>
            {range('key', 'Search ID', 1, 90)}
            <div className="switch">
              {[7, 42, 60, 78].map((n) => (
                <button
                  key={n}
                  className={n === c.key ? 'chosen' : ''}
                  onClick={() => set('key', n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </>,
          list('warm', 'Page starts in', ['Storage', 'OS cache', 'Shared buffers']),
          range('kb', 'Text size', 1, 64, ' KiB'),
          toggle('snapshot', 'Isolation', 'Read Committed', 'Repeatable Read'),
          <>
            {toggle('blocked', 'Old snapshot', 'Off', 'On')}
            {toggle('auto', 'Trigger', 'Manual', 'Automatic')}
          </>,
          toggle('ordered', 'Lock order', 'Opposite', 'Same'),
          toggle('crash', 'After commit', 'Normal flush', 'Crash'),
          range('lag', 'Pending commits', 0, 4),
        ][i]
      }
    </div>
  )
}
function Inspector({ db, set }: { db: Db; set: (d: Db) => void }) {
  const [tab, setTab] = useState(0),
    [ask, setResetPrompt] = useState(false)
  const rows = tab === 2 ? db.disk : db.heap,
    index = [...db.heap].sort((a, b) => a.id - b.id)
  return (
    <section className="panel inspect">
      <div className="flex bar">
        <h3>
          <Database />
          Storage inspector
        </h3>
        <button className="muted" onClick={() => setResetPrompt(true)}>
          <RotateCcw />
          Reset table
        </button>
      </div>
      {ask && (
        <div className="prompt">
          Restore the four original rows and clear the log?
          <button
            className="primary"
            onClick={() => {
              set(fresh())
              setResetPrompt(false)
            }}
          >
            Restore
          </button>
          <button className="outline" onClick={() => setResetPrompt(false)}>
            Cancel
          </button>
        </div>
      )}
      <div className="tabs">
        {['Heap in memory', 'Primary index', 'Heap on disk', 'WAL'].map((x, j) => (
          <button className={tab === j ? 'on' : ''} key={x} onClick={() => setTab(j)}>
            {x}
          </button>
        ))}
      </div>
      <div className="inside">
        {tab === 3 ? (
          <>
            <p>Recent log summaries, oldest first. Each successful write commits locally.</p>
            <pre>{db.wal.join('\n') || 'No new records yet. Try an INSERT or UPDATE.'}</pre>
          </>
        ) : tab === 1 ? (
          <>
            <p>Ordered keys point to heap slots. Old entries can stay until cleanup.</p>
            <div className="keys">
              {index.map((r) => (
                <code key={r.slot} className={r.xmax ? 'ret' : ''}>
                  {r.id} → (0,{r.slot})
                </code>
              ))}
              {!index.length && 'Index empty'}
            </div>
          </>
        ) : (
          <>
            <div className="flex">
              <b>Page 0 · {rows.length} of 24 demo slots</b>
              <span>
                {tab === 2
                  ? 'Last flush ' + db.flushed
                  : db.flushed === db.tx
                    ? 'Clean page'
                    : 'Dirty page'}
              </span>
            </div>
            <div className="slots">
              {Array.from({ length: 24 }, (_, j) => {
                const r = rows.find((r) => r.slot === j + 1)
                return (
                  <div className={r?.xmax ? 'ret' : r ? 'used' : ''} key={j}>
                    {r?.id}
                  </div>
                )
              })}
            </div>
            <div className="scroller">
              <table>
                <thead>
                  <tr>
                    {['CTID', 'id', 'name', 'xmin', 'xmax', 'Version'].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.slot}>
                      <td>(0,{r.slot})</td>
                      <td>{r.id}</td>
                      <td>{r.name}</td>
                      <td>{r.xmin}</td>
                      <td>{r.xmax || '—'}</td>
                      <td>{r.xmax ? 'Retired' : 'Live'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="ops">
          <button
            className="outline"
            disabled={!db.heap.some((r) => r.xmax)}
            onClick={() => {
              set(vacuum(db))
              setTab(0)
            }}
          >
            Vacuum
          </button>
          <button
            className="outline"
            disabled={db.tx === db.flushed}
            onClick={() => {
              set(checkpoint(db))
              setTab(2)
            }}
          >
            Checkpoint
          </button>
          <span>Vacuum frees retired slots. Checkpoint flushes the page.</span>
        </div>
        <p className="small">
          Shared by Query lifecycle and Heap pages. This model assumes no open readers, non-HOT
          updates and no background page writes. Other lessons use separate examples.
        </p>
      </div>
    </section>
  )
}
function App() {
  const [i, setLesson] = useState(() =>
    Math.max(
      0,
      titles.findIndex((x) => slug(x) === location.hash.slice(1)),
    ),
  )
  const [db, setDatabase] = useState<Db>(() => load('db', fresh())),
    [before, setBaseline] = useState<Db>(db)
  const [sql, setSQL] = useState(presets[0]),
    [draft, setDraft] = useState(sql)
  const [c, setConfig] = useState<Config>(settings),
    [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(1)
  const [menu, setMenu] = useState(''),
    [tab, setTab] = useState(0),
    [ans, setAnswer] = useState(-1)
  const [dark, setDark] = useState(() => load('dark', false)),
    [done, setCompleted] = useState<number[]>(() => load('done', []))
  const [drawer, setDrawer] = useState(false),
    [collapse, setCollapsed] = useState(false),
    [expanded, setExpanded] = useState(false),
    [error, setError] = useState(''),
    [busy, setExportMessage] = useState('')
  const [editing, setEditing] = useState(false),
    input = useRef<HTMLInputElement>(null)
  const [zoom, setZoom] = useState(false),
    [won, setTaskWon] = useState(false)
  const main = i === 0 || i === 4,
    info = lesson(i, c, before, sql),
    steps = info.steps,
    end = steps.length - 1,
    current = steps[step] || steps[0],
    test = info.test
  const [live, setLive] = useState(['#sql-lab', '#cases'].includes(location.hash)),
    [ex, setExperiment] = useState(location.hash === '#cases' ? 4 : 0)
  const [search, setSearch] = useState<string | null>(null),
    [big, setLargeText] = useState(() => load('big', false)),
    [solved, setSolved] = useState<number[]>(() => load('solved', []))
  const [initialSQL, setInitialSQL] = useState('')
  const [casesMode, setCasesMode] = useState(location.hash === '#cases')
  const returnTo = useRef(-1)

  useEffect(() => {
    document.documentElement.classList.toggle('large', big)
    save('big', big)
  }, [big])
  function solve(k: number) {
    const a = [...new Set([...solved, k])]
    setSolved(a)
    save('solved', a)
  }

  const [fig, setFigure] = useState(true),
    [missions, setMissions] = useState<number[]>(() => load('tasks', [])),
    [active, setActiveTask] = useState(false),
    [hint, setHint] = useState(false)
  const labels = signals(i, c, before, sql),
    drawing = i > 0 && fig
  const visual = (j: number, night = false) => diagram(i, c, before, sql, j, night)
  const example = [0, 1, 2, 0, 3, 1, 1, 3, 3, 3, 2, 3, 0][i]
  function openLive(j: number) {
    if (!live) returnTo.current = i
    if (live && casesMode === j >= 4) {
      setDrawer(false)
      return
    }
    setInitialSQL(j < 0 ? draft : '')
    setExperiment(j)
    setMenu('')
    location.hash = j >= 4 ? 'cases' : 'sql-lab'
  }
  function practice() {
    setTaskWon(false)
    setPlaying(false)
    setStep(0)
    setTab(0)
    setActiveTask(true)
    setHint(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const success =
    active && (won || (draft === sql && !error && passed(i, c, step, end, before, sql)))
  useEffect(() => {
    if (success) setTaskWon(true)
    if (success && !missions.includes(i)) {
      const m = [...missions, i]
      setMissions(m)
      save('tasks', m)
    }
  }, [success, i])

  function slug(x: string) {
    return x.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  }
  function go(j: number) {
    setLive(false)
    setZoom(false)
    setActiveTask(false)
    setHint(false)
    setFigure(true)
    setLesson(j)
    setMenu('')
    setDrawer(false)
    setExpanded(false)
    setAnswer(-1)
    setTab(0)
    setPlaying(false)
    setStep(0)
    setError('')
    setSQL(presets[0])
    setDraft(presets[0])
    setBaseline(db)
    setEditing(false)
    window.scrollTo(0, 0)
  }
  function goto(j: number) {
    if (j === i && !live) {
      setDrawer(false)
      setMenu('')
      return
    }
    location.hash = slug(titles[j])
  }
  function change(d: Db) {
    setDatabase(d)
    save('db', d)
  }
  function move(j: number) {
    if (main && draft !== sql) {
      start(draft, false)
      return
    }
    setStep(j)
    setPlaying(false)
    setMenu('')
    setTab(0)
    if (j === end && main && db === before) {
      const r = run(before, sql)
      if (r.writing) change(r.next)
    }
  }
  function start(s: string, autoplay = true) {
    try {
      run(db, s)
    } catch (e) {
      setError(e.message)
      setPlaying(false)
      setMenu('')
      return
    }
    setSQL(s.trim())
    setDraft(s.trim())
    setError('')
    setBaseline(db)
    setStep(0)
    setPlaying(autoplay)
    setMenu('')
    setEditing(false)
    setTab(0)
  }
  function play() {
    setTab(0)
    if (playing) {
      setPlaying(false)
      return
    }
    if (main && draft !== sql) {
      start(draft)
      return
    }
    if (step === end) setStep(0)
    setPlaying(true)
  }
  function update(k: string, v: any) {
    setConfig({ ...c, [k]: v })
    setPlaying(false)
    setTab(0)
  }
  function complete() {
    let a = [...new Set([...done, i])]
    setCompleted(a)
    save('done', a)
  }
  useEffect(() => {
    const handle = () => {
      if (['#sql-lab', '#cases'].includes(location.hash)) {
        const isCase = location.hash === '#cases'
        setCasesMode(isCase)
        if (isCase && ex < 4) setExperiment(4)
        if (!isCase && ex >= 4) setExperiment(0)
        setPlaying(false)
        setExpanded(false)
        setDrawer(false)
        setLive(true)
        window.scrollTo(0, 0)
      } else {
        const j = Math.max(
          0,
          titles.findIndex((x) => slug(x) === location.hash.slice(1)),
        )
        if (live && returnTo.current === j) {
          setLive(false)
          setDrawer(false)
          setMenu('')
          window.scrollTo(0, 0)
        } else go(j)
        returnTo.current = -1
      }
    }
    const out = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.pop')) setMenu('')
    }
    const keyboard = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch('')
        setPlaying(false)
        return
      }
      if (search !== null) return
      if (e.key === 'Escape') {
        setMenu('')
        setDrawer(false)
        setExpanded(false)
        setEditing(false)
      }
      if (
        live ||
        (e.target as Element).closest('input,button,a,textarea,summary') ||
        drawer ||
        menu
      )
        return
      if (e.key === 'ArrowRight') move(Math.min(end, step + 1))
      if (e.key === 'ArrowLeft') move(Math.max(0, step - 1))
      if (e.key === ' ') {
        e.preventDefault()
        play()
      }
    }
    window.addEventListener('hashchange', handle)
    window.addEventListener('click', out)
    window.addEventListener('keydown', keyboard)
    return () => {
      window.removeEventListener('hashchange', handle)
      window.removeEventListener('click', out)
      window.removeEventListener('keydown', keyboard)
    }
  })
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => {
      if (step + 1 >= end) move(end)
      else if (active && i === 8 && step === 1) move(2)
      else setStep(step + 1)
    }, 3800 / speed)
    return () => clearTimeout(t)
  }, [playing, step, speed, i])
  useEffect(() => {
    document.title =
      (live ? (casesMode ? 'Debugging cases' : 'SQL lab') : titles[i]) + ' · Postgres Lab'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    save('dark', dark)
  }, [dark, i, live, casesMode])
  useEffect(() => {
    if (editing) input.current?.focus()
  }, [editing])
  async function download(kind: string) {
    setMenu('')
    setPlaying(false)
    setExportMessage('Preparing ' + kind)
    try {
      await saveArt(kind, titles[i], info, step, drawing ? visual : undefined)
      setExportMessage(kind + ' ready')
    } catch {
      setExportMessage('Export failed. Try again.')
    }
    setTimeout(() => setExportMessage(''), 2800)
  }
  const pop = (k: string) => setMenu(menu === k ? '' : k)
  return (
    <div
      className={
        'app ' +
        (collapse ? 'collapse ' : '') +
        (drawer ? 'drawer ' : '') +
        (expanded ? 'expanded' : '')
      }
    >
      {drawer && (
        <button className="shade" aria-label="Close navigation" onClick={() => setDrawer(false)} />
      )}
      {search !== null && (
        <Finder
          start={search}
          close={() => setSearch(null)}
          open={(j) => {
            setSearch(null)
            goto(j)
          }}
        />
      )}
      <aside>
        <div className="brand">
          <svg width="34" height="36" viewBox="0 0 36 36" fill="none">
            {[0, 1, 2].map((j) => (
              <path
                key={j}
                d="M3 9.5L17 2.5Q18 2 19 2.5L33 9.5Q34 10 33 10.6L19 17.7Q18 18.2 17 17.7L3 10.6Q2 10 3 9.5Z"
                transform={'translate(0 ' + (14 - j * 7) + ')'}
                stroke="var(--side)"
                strokeWidth="1.8"
                fill={['#163cc4', '#3062fa', '#548bff'][j]}
              />
            ))}
          </svg>
          Postgres Lab<small className="version">v3</small>
          <button className="mobile" aria-label="Close" onClick={() => setDrawer(false)}>
            <X />
          </button>
        </div>
        <nav>
          <div className="tools">
            <button className={live && !casesMode ? 'active' : ''} onClick={() => openLive(0)}>
              <SquareTerminal />
              SQL lab
            </button>
            <button className={live && casesMode ? 'active' : ''} onClick={() => openLive(4)}>
              <Bug />
              Debugging cases<span className="solved">{solved.length}/3</span>
            </button>
          </div>
          {titles.map((t, j) => {
            let Icon = icons[j]
            return (
              <React.Fragment key={t}>
                {groups[j] && <h4>{groups[j]}</h4>}
                <button
                  className={!live && j === i ? 'active' : ''}
                  aria-current={!live && j === i ? 'page' : undefined}
                  onClick={() => goto(j)}
                >
                  <Icon />
                  {t}
                  {done.includes(j) && missions.includes(j) ? (
                    <CheckCircle2 className="done" aria-label="Quiz and task complete" />
                  ) : done.includes(j) || missions.includes(j) ? (
                    <span
                      className="partial"
                      title={done.includes(j) ? 'Quiz complete' : 'Task complete'}
                    />
                  ) : null}
                </button>
              </React.Fragment>
            )
          })}
        </nav>
        <div className="progress">
          <div className="flex">
            <b>Learning progress</b>
            <span>{done.length + missions.length + solved.length}/29</span>
          </div>
          <div className="meter">
            <div
              style={{ width: (100 * (done.length + missions.length + solved.length)) / 29 + '%' }}
            />
          </div>
          <small>
            {done.length} {done.length === 1 ? 'quiz' : 'quizzes'} · {missions.length}{' '}
            {missions.length === 1 ? 'task' : 'tasks'} · {solved.length}{' '}
            {solved.length === 1 ? 'case' : 'cases'}
          </small>
        </div>
      </aside>
      <main>
        <header>
          <div className="path">
            <button
              title="Toggle lessons"
              className="desktop"
              onClick={() => setCollapsed(!collapse)}
            >
              <PanelLeft />
            </button>
            <button className="mobile" aria-label="Open lessons" onClick={() => setDrawer(true)}>
              <Menu />
            </button>
            <i />
            <span>
              {live
                ? 'Practice'
                : groups
                    .slice(0, i + 1)
                    .filter(Boolean)
                    .at(-1)}
            </span>
            <ChevronRight />
            <b>{live ? (casesMode ? 'Debugging cases' : 'SQL lab') : titles[i]}</b>
          </div>
          <div className="topright">
            <button
              className="find"
              title="Search lessons and terms"
              onClick={() => {
                setPlaying(false)
                setSearch('')
              }}
            >
              <Search />
              <span>Search</span>
              <kbd>⌘ K</kbd>
            </button>
            <i />
            <button
              title={big ? 'Standard text' : 'Larger text'}
              aria-pressed={big}
              onClick={() => setLargeText(!big)}
            >
              <CaseSensitive />
            </button>
            <button title="Toggle theme" onClick={() => setDark(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            <a
              title="PostgreSQL documentation"
              href={
                'https://www.postgresql.org/docs/' +
                (live ? '17/using-explain' : 'current/' + docs[i]) +
                '.html'
              }
              target="_blank"
              rel="noreferrer"
            >
              <BookOpen />
              <span>Docs</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </header>
        <article>
          {live ? (
            <Live
              key={casesMode ? 'cases' : 'sql'}
              back={(j) => goto(j ?? i)}
              initial={ex}
              initialSQL={initialSQL}
              solved={solved}
              onSolve={solve}
            />
          ) : (
            <>
              <div className="flex heading">
                <h1>{titles[i]}</h1>
                <div className="headActions">
                  <button
                    aria-label="Start hands-on task"
                    title="Try a hands-on task"
                    className="outline startTask"
                    disabled={active}
                    onClick={practice}
                  >
                    <Trophy />
                    {active ? 'Task active' : missions.includes(i) ? 'Retry task' : 'Try a task'}
                  </button>
                  <div className="pop">
                    <button title="Export" className="outline export" onClick={() => pop('export')}>
                      <Download />
                      <span>Export</span>
                      <ChevronDown />
                    </button>
                    {menu === 'export' && (
                      <div className="menu">
                        <button onClick={() => download('PNG')}>
                          <FileImage />
                          Current step · PNG
                        </button>
                        <button onClick={() => download('GIF')}>
                          <Film />
                          All steps · GIF
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <p className="sub">{prompts[i]}</p>
              {active && (
                <div className={'task ' + (success ? 'successBox' : '')} role="status">
                  <div>
                    <b>{success ? 'Task complete' : 'Hands-on task'}</b> {tasks[i][0]}
                    {hint && !success && <div>{tasks[i][1]}</div>}
                  </div>
                  {!success && (
                    <button onClick={() => setHint(!hint)}>{hint ? 'Hide hint' : 'Hint'}</button>
                  )}
                  <button title="Close task" onClick={() => setActiveTask(false)}>
                    <X />
                  </button>
                </div>
              )}
              {main && (
                <div className="queryTabs">
                  <div>
                    {['Select', 'Insert', 'Update', 'Delete'].map((x, j) => (
                      <button
                        key={x}
                        className={
                          draft.trim().toLowerCase().startsWith(x.toLowerCase()) ? 'pick' : ''
                        }
                        onClick={() => {
                          let q = presets[[0, 2, 3, 4][j]]
                          if (j === 1) {
                            let id = 83
                            while (db.heap.some((v) => v.id === id && !v.xmax)) id++
                            q = q.replace('83', String(id))
                          }
                          setDraft(q)
                          start(q, false)
                        }}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                  <span>
                    <Table2 />
                    users · {db.heap.filter((v) => !v.xmax).length} rows
                  </span>
                </div>
              )}
              <section className={'panel query ' + (main ? 'editQuery' : '')}>
                {main ? (
                  <>
                    <div className="pop examples">
                      <button title="Choose a SQL example" onClick={() => pop('sql')}>
                        <SquareTerminal />
                        <span>SQL</span>
                        <ChevronDown />
                      </button>
                      {menu === 'sql' && (
                        <div className="menu">
                          {presets.map((x, j) => (
                            <button
                              key={x}
                              onClick={() => {
                                setDraft(x)
                                start(x, false)
                              }}
                            >
                              <code>
                                <SQL sql={x} />
                              </code>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="editor">
                      {editing ? (
                        <input
                          ref={input}
                          aria-label="SQL query"
                          value={draft}
                          onBlur={() => setEditing(false)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') start(draft)
                          }}
                          onChange={(e) => {
                            setDraft(e.target.value)
                            setPlaying(false)
                            setError('')
                          }}
                        />
                      ) : (
                        <code
                          role="button"
                          tabIndex={0}
                          title="Edit SQL"
                          onClick={() => {
                            setEditing(true)
                            setPlaying(false)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') setEditing(true)
                          }}
                        >
                          <SQL sql={draft} />
                        </code>
                      )}
                    </div>
                    <button className="primary run" onClick={() => start(draft)}>
                      <Play fill="currentColor" />
                      Trace query
                    </button>
                  </>
                ) : (
                  <>
                    <Terminal />
                    <code className="sample">
                      <SQL sql={info.sql} />
                    </code>
                  </>
                )}
              </section>
              {error ? (
                <div role="alert" className="warning">
                  {error} <button onClick={() => openLive(-1)}>Open SQL editor</button>
                </div>
              ) : main && draft !== sql ? (
                <div className="warning">Trace the edited query to update the diagram.</div>
              ) : null}
              {!main && <Controls i={i} c={c} set={update} />}
              <section className="panel simulation">
                <div className="flex simtop">
                  <h3>
                    <span className="simMark">Simulation</span>
                    {i === 0 ? 'Query flow' : drawing ? diagramTitles[i] : 'Walkthrough'}
                  </h3>
                  <div className="simopts">
                    {i !== 0 && (
                      <button
                        className="viewchange"
                        onClick={() => {
                          setZoom(false)
                          setFigure(!fig)
                        }}
                      >
                        {drawing ? 'Show flow' : 'Diagram'}
                      </button>
                    )}
                    <button title="Restart trace" onClick={() => move(0)}>
                      <RotateCcw />
                    </button>
                    <button
                      title={expanded ? 'Exit full screen' : 'Focus view'}
                      onClick={() => setExpanded(!expanded)}
                    >
                      {expanded ? <Shrink /> : <Expand />}
                    </button>
                  </div>
                </div>
                {drawing ? (
                  <div className="drawBox">
                    <div className={'zoomPane ' + (zoom ? 'magnified' : '')}>
                      <button
                        className="artZoom"
                        type="button"
                        title={zoom ? 'Fit diagram' : 'Zoom diagram'}
                        onClick={() => setZoom(!zoom)}
                      >
                        <img
                          className="diagram"
                          key={i + '-' + step}
                          src={svgUrl(visual(step, dark))}
                          alt={diagramTitles[i] + '. ' + labels.join(', ')}
                        />
                      </button>
                    </div>
                    <div className="mobileSummary">
                      <strong>
                        {steps[step][0]} · {labels[step]}
                      </strong>
                      <button onClick={() => setZoom(!zoom)}>
                        {zoom ? 'Fit diagram' : 'Zoom in'}
                      </button>
                    </div>
                    <div className="miniSteps">
                      {steps.map(([name], j) => (
                        <button
                          key={j}
                          className={step === j ? 'pick' : ''}
                          onClick={() => move(j)}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="stage">
                    <div className="flow">
                      {steps.map(([name, type], j) => (
                        <button
                          key={j}
                          aria-current={step === j ? 'step' : undefined}
                          className={'node ' + (step === j ? 'now' : j < step ? 'past' : '')}
                          onClick={() => move(j)}
                        >
                          <div className="art">
                            <img alt="" src={svgUrl(tile(type, j, j === step))} />
                          </div>
                          <span className="label">{name}</span>
                          {labels && <span className="signal">{labels[j]}</span>}
                          {j < end && (
                            <span className="wire">
                              <span className="packet" />
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="player">
                  <button title={playing ? 'Pause' : 'Play'} onClick={play} className="play">
                    {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
                  </button>
                  <button
                    title="Previous step"
                    disabled={step === 0}
                    onClick={() => move(step - 1)}
                  >
                    <StepBack fill="currentColor" />
                  </button>
                  <button title="Next step" disabled={step === end} onClick={() => move(step + 1)}>
                    <StepForward fill="currentColor" />
                  </button>
                  <div className="track">
                    <div style={{ width: (step / end) * 100 + '%' }} />
                    {steps.map((x, j) => (
                      <button
                        key={j}
                        aria-label={'Step ' + (j + 1) + ' ' + x[0]}
                        className={j <= step ? 'lit' : ''}
                        style={{ left: (j / end) * 100 + '%' }}
                        onClick={() => move(j)}
                      />
                    ))}
                  </div>
                  <span className="count">
                    Step {step + 1} of {steps.length}
                  </span>
                  <div className="pop">
                    <button title="Playback speed" className="speed" onClick={() => pop('speed')}>
                      {speed}× <ChevronDown />
                    </button>
                    {menu === 'speed' && (
                      <div className="menu">
                        {[0.5, 1, 1.5, 2].map((s) => (
                          <button
                            key={s}
                            onClick={() => {
                              setSpeed(s)
                              setMenu('')
                            }}
                          >
                            {s}× {s === speed && <Check />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
              <section className="panel notes">
                <div className="tabs">
                  {[BookOpen, Braces, GraduationCap].map((Icon, j) => (
                    <button
                      className={tab === j ? 'on' : ''}
                      key={j}
                      onClick={() => {
                        setTab(j)
                        if (j !== 0) setPlaying(false)
                      }}
                    >
                      <Icon />
                      {['Step details', 'Under the hood', 'Practice'][j]}
                      {j === 2 && done.includes(i) && <Check />}
                    </button>
                  ))}
                </div>
                {tab === 0 ? (
                  <div className="detail" key={i + '-' + step}>
                    <div aria-live="polite">
                      <h2>
                        <span>{step + 1}</span>
                        {current[2]}
                      </h2>
                      <p>{current[3]}</p>
                      <div className="terms">
                        {terms
                          .filter((t) => t[2] === i)
                          .map((t) => (
                            <button
                              key={t[0]}
                              onClick={() => {
                                setPlaying(false)
                                setSearch(t[0])
                              }}
                            >
                              {t[0]}
                            </button>
                          ))}
                      </div>
                    </div>
                    <div className="output">
                      <h5>
                        <GitFork />
                        {current[4]}
                      </h5>
                      <pre>{current[5]}</pre>
                    </div>
                  </div>
                ) : tab === 1 ? (
                  <div className="inside">
                    <h2>How it works in Postgres</h2>
                    <p>{info.trade}</p>
                    <a
                      className="blue"
                      href={
                        'https://www.postgresql.org/docs/current/' +
                        (live ? 'using-explain' : docs[i]) +
                        '.html'
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      Read the PostgreSQL documentation <ExternalLink />
                    </a>
                  </div>
                ) : (
                  <div className="inside">
                    <div className="mission">
                      <div>
                        <b>{missions.includes(i) ? 'Task completed' : 'Try it yourself'}</b>
                        <p>{tasks[i][0]}</p>
                      </div>
                      <button className="primary" onClick={practice}>
                        {missions.includes(i) ? 'Retry task' : 'Start task'}
                      </button>
                    </div>
                    <h2>{test[0]}</h2>
                    <div className="options">
                      {test[1].map((x, j) => (
                        <button
                          className={
                            'outline ' +
                            (ans === j ? (j === test[2] ? 'correct' : 'incorrect') : '')
                          }
                          key={j}
                          onClick={() => {
                            setAnswer(j)
                            if (j === test[2]) complete()
                          }}
                        >
                          {x}
                        </button>
                      ))}
                    </div>
                    {ans >= 0 && (
                      <p role="status">
                        {ans === test[2]
                          ? 'Correct. ' + test[3]
                          : 'Try again. Replay the steps and check what changed.'}
                      </p>
                    )}
                  </div>
                )}
              </section>
              <div className="practice">
                {main ? (
                  <button onClick={() => openLive(-1)}>
                    <SquareTerminal />
                    Open this SQL in the editor
                  </button>
                ) : (
                  <button onClick={() => openLive(4)}>
                    <Bug />
                    Investigate a case
                  </button>
                )}
                {[0, 1, 2, 3, 4, 5, 6, 8].includes(i) && (
                  <button onClick={() => openLive(example)}>
                    <FlaskConical />
                    Related SQL experiment
                  </button>
                )}
              </div>
              {main && (
                <Inspector
                  db={db}
                  set={(d) => {
                    change(d)
                    setPlaying(false)
                    setBaseline(d)
                    setStep(0)
                    setSQL(presets[0])
                    setDraft(presets[0])
                    setError('')
                  }}
                />
              )}
              <footer>
                <span>
                  <Info />
                  Educational simulation ·{' '}
                  {main ? 'The SQL lab uses a separate database.' : 'Illustrative data'}
                </span>
                <button className="outline" onClick={() => goto((i + 1) % titles.length)}>
                  {i === titles.length - 1 ? 'Back to start' : 'Next lesson'}
                </button>
              </footer>
            </>
          )}
        </article>
      </main>
      {busy && (
        <div className="toast" role="status">
          {busy}
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
