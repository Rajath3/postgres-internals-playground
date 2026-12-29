import { scan, run } from './engine.ts'
import type { Config, Db } from './engine.ts'
export const diagramTitles = [
  '',
  'Estimated work',
  'Join keys',
  'Estimate vs. actual',
  'Page 0 · 24 demo slots',
  'Index lookup',
  'Where the page comes from',
  'Value storage',
  'Two sessions',
  'Row versions',
  'Who is waiting?',
  'Durable state',
  'Standby replay',
]
export function diagram(i: number, c: Config, db: Db, sql: string, s: number, dark = false) {
  const ink = dark ? '#eef4ff' : '#243450',
    dim = dark ? '#b1bed4' : '#536986',
    white = dark ? '#182437' : '#ffffff',
    edge = dark ? '#46516d' : '#ced9eb'
  const blue = dark ? '#8eb2ff' : '#285fe4',
    green = dark ? '#59dfb1' : '#008261',
    red = dark ? '#ffad87' : '#b8491c'
  const soft = dark ? '#233e6a' : '#e4eeff',
    mint = dark ? '#123e39' : '#d9f7ee',
    rose = dark ? '#512e28' : '#ffede4'
  let a = ''
  const rect = (x, y, w, h, f = white, b = edge, r = 9) =>
    (a +=
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" rx="' +
      r +
      '" fill="' +
      f +
      '" stroke="' +
      b +
      '" stroke-width="1.5"/>')
  const txt = (x, y, str: any, color = ink, size = 19, bold = 600, align = 'middle') =>
    (a +=
      '<text x="' +
      x +
      '" y="' +
      y +
      '" dominant-baseline="middle" fill="' +
      color +
      '" font-size="' +
      size +
      '" font-weight="' +
      bold +
      '" text-anchor="' +
      align +
      '">' +
      String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</text>')
  const line = (x, y, w, h, color = edge, width = 2, dash = '') =>
    (a +=
      '<path d="M' +
      x +
      ' ' +
      y +
      'L' +
      w +
      ' ' +
      h +
      '" stroke="' +
      color +
      '" stroke-width="' +
      width +
      '" stroke-linecap="round" stroke-dasharray="' +
      dash +
      '"/>')
  const arrow = (x, y, to, c = blue) => {
    line(x, y, to, y, c, 3)
    let dx = to > x ? -8 : 8
    line(to + dx, y - 6, to, y, c, 3)
    line(to + dx, y + 6, to, y, c, 3)
  }
  const label = (x, y, w, h, t, color = ink, bg = white, stroke = edge, size = 19) => {
    rect(x, y, w, h, bg, stroke)
    txt(x + w / 2, y + h / 2 + 1, t, color, size)
  }
  const num = (n: number) => n.toLocaleString('en-US')
  const graph = (a1: string, a2: string, v1: number, v2: number, hint: string, active: number) => {
    const scale = 388 / Math.max(v1, v2)
    ;[v1, v2].forEach((v, j) => {
      const y = 22 + 64 * j,
        col = j ? green : blue
      txt(25, y + 17, j ? a2 : a1, active === j ? col : ink, 19, 600, 'start')
      rect(175, y, 388, 32, white, edge, 6)
      if (v) rect(175, y, Math.max(2, v * scale), 32, col, col, Math.min(6, (v * scale) / 2))
      txt(695, y + 17, num(v), col, 22, 700, 'end')
    })
    label(30, 147, 660, 45, hint, ink, white, edge, 18)
  }
  switch (i) {
    case 1: {
      const m = scan(c)
      graph(
        'Table scan',
        c.indexed ? 'Index scan' : 'No index',
        m.seq,
        c.indexed ? m.index : 0,
        [
          num(m.rows) + ' matching rows out of 100,000',
          'A table scan reads 1,000 pages at any match rate.',
          c.indexed ? 'Index lookups may revisit many heap pages.' : 'No index is available.',
          m.plan + ' wins in this cost model.',
        ][s],
        s - 1,
      )
      break
    }
    case 2: {
      const sort = c.join === 2,
        ids = sort ? [7, 42, 42] : [42, 7, 42]
      txt(110, 18, 'users.id', dim)
      txt(605, 18, 'order → user', dim)
      const names = ['Maya · 7', 'Asha · 42']
      ids.forEach((id, j) => {
        const from = id === 7 ? 68 : 149,
          to = 56 + j * 53
        line(
          194,
          from,
          515,
          to,
          s < 2 ? edge : id === 7 ? blue : green,
          s < 2 ? 2 : 3,
          s < 2 ? '6 6' : '',
        )
        label(
          515,
          to - 20,
          181,
          40,
          (sort ? [12, 11, 13] : [11, 12, 13])[j] + ' → ' + id,
          s >= 2 ? (id === 7 ? blue : green) : ink,
        )
      })
      names.forEach((x, j) => label(22, 46 + j * 81, 172, 44, x, j ? green : blue, j ? mint : soft))
      label(
        242,
        87,
        229,
        40,
        s === 0
          ? 'Two tables'
          : s === 3
            ? '3 matching pairs'
            : ['Scan per user', 'Hash by user ID', 'Merge in order'][c.join],
      )
      break
    }
    case 3: {
      graph(
        'Estimate',
        'Actual',
        s === 0 ? 20 : c.analyzed && s >= 2 ? 4000000 : 20,
        s === 0 ? 20 : 4000000,
        s === 0
          ? 'Original average for an existing store'
          : s < 2
            ? 'New store · statistics still reflect the old data'
            : c.analyzed
              ? 'Fresh statistics · approximately 4 million rows'
              : 'Stale statistics · 200,000 times too low',
        s === 1 ? 1 : 0,
      )
      break
    }
    case 4: {
      const r = run(db, sql),
        heap = s < 2 ? db.heap : r.next.heap
      txt(20, 19, 'Header', s === 0 ? blue : dim, 18, 600, 'start')
      txt(195, 19, 'Pointers →', s === 1 ? blue : dim)
      txt(680, 19, '← Tuple data', s >= 2 ? blue : dim, 18, 600, 'end')
      rect(21, 39, 678, 42)
      rect(21, 39, 84, 42, soft, blue)
      rect(105, 39, heap.length * 6 + 4, 42, mint, green, 2)
      rect(
        699 - Math.max(2, heap.length * 17),
        39,
        Math.max(2, heap.length * 17),
        42,
        soft,
        blue,
        3,
      )
      txt(283, 61, 'Free', dim, 17)
      for (let j = 0; j < 24; j++) {
        const v = heap.find((x) => x.slot === j + 1)
        const col = !v ? dim : v.xmax ? red : blue
        label(
          23 + (j % 12) * 56,
          98 + Math.floor(j / 12) * 37,
          51,
          32,
          v ? v.id : '·',
          col,
          !v ? white : v.xmax ? rose : soft,
          edge,
          v?.id > 9999 ? 13 : 17,
        )
      }
      txt(
        360,
        188,
        'Slot contents by ID · ' +
          heap.filter((r) => !!r.xmax).length +
          ' retired · illustrative sizes',
        dim,
        17,
      )
      break
    }
    case 5: {
      const g = c.key < 30 ? 0 : c.key < 60 ? 1 : 2
      const ids = [
        [7, 18, 24],
        [30, 42, 52],
        [60, 65, 83],
      ]
      for (let j = 0; j < 3; j++) {
        const x = 125 + 235 * j
        line(360, 48, x, 101, j === g ? blue : edge, j === g ? 3 : 2)
        txt(
          x + (j === 0 ? -32 : j === 2 ? 36 : 55),
          78,
          ['< 30', '30 – 59', '≥ 60'][j],
          j === g ? blue : dim,
          17,
        )
        const on = g === j && s >= 1
        rect(x - 102, 101, 204, 48, on ? soft : white, on ? blue : edge)
        ids[j].forEach((id, k) => {
          const hi = on && id === c.key
          if (hi) rect(x - 96 + k * 65, 107, 60, 36, '#295ded', '#295ded', 6)
          txt(x - 66 + k * 65, 127, id, hi ? 'white' : ink, 20)
        })
      }
      label(243, 3, 234, 45, 'Root    30  |  60', blue, soft, blue)
      const hit = ids[g].indexOf(c.key)
      txt(
        360,
        181,
        s === 0
          ? 'Find key ' + c.key
          : s === 1
            ? 'Search leaf ' + (g + 1)
            : hit < 0
              ? 'No match · skip the heap'
              : 'Key ' + c.key + ' → heap slot (0,' + (g * 3 + hit + 1) + ')',
        s === 2 ? green : dim,
      )
      break
    }
    case 6: {
      const names = ['Shared buffers', 'OS cache', 'Storage'],
        source = 2 - c.warm
      for (let j = 0; j < 3; j++) {
        const x = 14 + j * 238,
          used = j <= source,
          hit = j === source
        rect(x, 28, 208, 119, hit ? mint : white, hit ? green : edge)
        txt(x + 104, 57, names[j], used ? ink : dim)
        for (let b = 0; b < 5; b++)
          rect(x + 18 + 35 * b, 82, 30, 38, b === 2 && hit ? green : used ? soft : white, edge, 4)
        txt(
          x + 104,
          174,
          hit ? 'Page found' : used ? 'Miss' : 'Skipped',
          hit ? green : used ? red : dim,
        )
        if (j < 2 && j < source) arrow(x + 211, 100, x + 233, blue)
        if (j === Math.min(s - 1, source)) line(x + 24, 15, x + 184, 15, blue, 4)
      }
      break
    }
    case 7: {
      const n = c.kb <= 2 ? 0 : Math.ceil((c.kb * 1024) / 1996)
      label(15, 82, 157, 50, c.kb + ' KiB', blue, soft, blue)
      arrow(176, 108, 219)
      rect(225, 17, 242, 168)
      txt(346, 43, n ? 'TOAST table' : 'Heap tuple')
      for (let k = 0; k < (n || 1); k++)
        rect(
          238 + (k % 9) * 24,
          66 + Math.floor(k / 9) * 24,
          n ? 19 : 215,
          n ? 18 : 68,
          n ? soft : mint,
          n ? blue : green,
          3,
        )
      txt(346, 168, n ? n + ' chunks' : 'Text stays inline', dim, 16)
      if (n) {
        arrow(524, 108, 473)
        label(530, 81, 175, 52, '18-byte pointer', s === 2 ? blue : ink, s === 2 ? soft : white)
      }
      break
    }
    case 8: {
      for (let j = 0; j < 2; j++) {
        const y = 45 + j * 108
        txt(12, y, 'Session ' + (j ? 'B' : 'A'), dim, 18, 600, 'start')
        line(122, y, 695, y, edge, 3)
      }
      label(125, 22, 136, 46, 'Read Asha', blue, soft, blue)
      if (s >= 1) {
        label(242, 130, 217, 46, 'Commit Raj', green, mint, green)
        line(352, 62, 352, 120, green, 2, '4 5')
      }
      if (s >= 2) {
        label(
          373,
          22,
          147,
          46,
          'Read ' + (c.snapshot ? 'Asha' : 'Raj'),
          c.snapshot ? blue : green,
          c.snapshot ? soft : mint,
        )
        if (c.snapshot) line(192, 81, 448, 81, blue, 3, '5 5')
      }
      if (s === 3) label(542, 22, 161, 46, 'New tx · Raj', green, mint, green)
      txt(599, 154, c.snapshot ? 'Repeatable Read' : 'Read Committed', dim, 17)
      break
    }
    case 9: {
      const free = s === 3 && !c.blocked
      for (let j = 0; j < 62; j++) {
        const old = j >= 50
        rect(
          20 + (j % 31) * 22,
          38 + Math.floor(j / 31) * 42,
          17,
          34,
          old ? (free ? white : rose) : soft,
          old ? (free ? edge : red) : blue,
          3,
        )
      }
      txt(28, 144, '1,000 live rows', blue, 20, 600, 'start')
      txt(
        691,
        144,
        free ? '240 reusable slots' : '240 retired versions',
        free ? green : red,
        20,
        600,
        'end',
      )
      txt(
        360,
        185,
        s === 2 && c.blocked
          ? 'An old reader still needs these rows.'
          : 'Each block represents 20 row versions.',
        dim,
        17,
      )
      break
    }
    case 10: {
      const order = c.ordered
      label(15, 53, 192, 74, 'Session A', blue, soft, blue)
      label(513, 53, 192, 74, 'Session B', green, mint, green)
      txt(110, 158, s === 3 ? 'Committed' : 'Locks row 7', dim, 18)
      txt(
        608,
        158,
        s === 0
          ? 'Idle'
          : s === 3
            ? order
              ? 'Committed'
              : 'Aborted here'
            : order
              ? 'Requests row 7'
              : 'Locks row 42',
        dim,
        18,
      )
      if (order && s === 1) {
        arrow(495, 88, 224, blue)
        txt(360, 65, 'Waits for 7', blue)
      }
      if (s === 2 && !order) {
        arrow(224, 66, 495, red)
        arrow(495, 119, 224, red)
        txt(360, 39, 'Waits for 42', red)
        txt(360, 146, 'Waits for 7', red)
      }
      if (s === 2 && order) txt(360, 91, 'A can finish', green)
      if (s === 3) txt(360, 90, order ? 'No cycle' : 'B rolls back', order ? green : red)
      break
    }
    case 11: {
      const lost = c.crash && s === 2
      const items = [
        ['RAM', lost ? 'Lost' : 'Raj'],
        ['Durable WAL', s >= 1 ? 'Commit 104' : 'Pending'],
        ['Heap file', s === 3 || (!c.crash && s >= 2) ? 'Raj' : 'Asha'],
      ]
      items.forEach(([name, value], j) => {
        const x = 22 + j * 235
        txt(x + 103, 32, name, dim)
        const good = ['Raj', 'Commit 104'].includes(value)
        label(x, 63, 205, 67, value, good ? green : red, good ? mint : rose, good ? green : red, 22)
      })
      txt(
        360,
        170,
        [
          'Update in memory',
          'The log can restore this commit.',
          lost ? 'Crash before the page flush' : 'Page written to storage',
          c.crash ? 'Recovery replays the log.' : 'Checkpoint complete.',
        ][s],
        ink,
      )
      break
    }
    case 12: {
      for (let j = 0; j < 2; j++) {
        const y = 20 + j * 74
        txt(12, y + 25, j ? 'Standby' : 'Primary', ink, 19, 600, 'start')
        for (let k = 0; k < 4; k++) {
          const pending = j === 1 && (k >= 4 - c.lag || s < 2)
          label(
            131 + k * 112,
            y,
            96,
            48,
            pending ? (s === 0 ? '·' : 'Queued') : '+10',
            pending ? dim : j ? green : blue,
            pending ? white : j ? mint : soft,
            edge,
            17,
          )
        }
        txt(641, y + 24, j ? (s < 2 ? 100 : 140 - c.lag * 10) : 140, j ? green : blue, 25)
      }
      txt(
        360,
        181,
        s < 2 ? 'Starting balance · 100' : c.lag + ' commits waiting for replay',
        dim,
        18,
      )
      break
    }
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 204" font-family="Arial, sans-serif">' +
    a +
    '</svg>'
  )
}
