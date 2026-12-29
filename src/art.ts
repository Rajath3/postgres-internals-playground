const colors = [
  ['#235aeb', '#5393ff', '#d3e6ff', '#163db6'],
  ['#6842d7', '#9b82ff', '#e2ddff', '#4224aa'],
  ['#058f91', '#39c8bf', '#bef7eb', '#006c72'],
  ['#cf7404', '#ffb23d', '#ffedc8', '#a54e08'],
  ['#2458cc', '#5788ff', '#d4e6ff', '#1939a1'],
]
export function tile(type: string, i: number, active: boolean) {
  const [c, m, l, d] = colors[i % 5],
    p = 'g' + i + type
  const ref = (n: string) => 'url(#' + p + n + ')'
  const grad = (n: string, x: string, y: string, across = false) =>
    '<linearGradient id="' +
    p +
    n +
    '" x2="' +
    (across ? 1 : 0) +
    '" y2="' +
    (across ? 0 : 1) +
    '"><stop stop-color="' +
    x +
    '"/><stop offset="1" stop-color="' +
    y +
    '"/></linearGradient>'
  const A = ref('a'),
    B = ref('b'),
    C = ref('c'),
    G = ref('g')
  const slab = (y: number, bottom: string, top: string, rim: string, height = 9) =>
    `<g transform="translate(0 ${y})"><path d="M15 87V${87 + height}q0 3 5 6l44 22q6 3 12 0l44-22q5-3 5-6V87Z" fill="${bottom}" stroke="${rim}" stroke-linejoin="round"/><path d="M20 81l44-22q6-3 12 0l44 22q10 6 0 12l-44 22q-6 3-12 0L20 93q-10-6 0-12Z" fill="${top}" stroke="${rim}" stroke-width="1.3"/><path d="M21 93l44 22q5 2 10 0l44-22" fill="none" stroke="white" stroke-opacity=".75" stroke-width="1.6"/></g>`
  const sheet = (x: number, y: number, front: string) =>
    `<g transform="translate(${x} ${y}) skewY(-15)"><path d="M0 3l6-3h34l12 13v50l-6 3-46-3Z" fill="${B}" stroke="${d}"/><path d="M0 3h34l12 13v50H3q-3 0-3-3Z" fill="${front}" stroke="${c}" stroke-width="1.4"/><path d="M34 3v13h12" fill="${l}" stroke="${c}"/><path d="M7 17h17M7 24h29M7 31h25M7 38h28M7 45h11M7 52h21" stroke="${front === A ? c : 'white'}" stroke-width="3" stroke-linecap="round"/></g>`
  const box = (x: number, y: number, w = 21) =>
    `<g transform="translate(${x} ${y})"><rect x="4" y="-3" width="${w}" height="17" rx="3" fill="${m}" stroke="${d}"/><rect width="${w}" height="17" rx="3" fill="${B}" stroke="${d}"/><path d="M4 4h${w - 8}" stroke="${l}" stroke-width="2" stroke-linecap="round"/></g>`
  let art = ''
  switch (type) {
    case 'file':
      art =
        sheet(42, 34, B) +
        `<g transform="translate(69 67) skewY(-15)"><rect width="38" height="24" rx="5" fill="white" stroke="${m}"/><path d="M11 8l-5 4 5 4m16-8 5 4-5 4M21 5l-5 14" stroke="${c}" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.7" fill="none"/></g>`
      break
    case 'lens':
      art = `<path d="M79 63l24 27" stroke="${d}" stroke-width="14" stroke-linecap="round"/><path d="M79 61l24 27" stroke="${B}" stroke-width="10" stroke-linecap="round"/><g transform="translate(64 47) skewY(-12)"><ellipse cx="5" rx="28" ry="31" fill="${C}" stroke="${d}"/><ellipse rx="27" ry="31" fill="${B}" stroke="${d}" stroke-width="1.5"/><ellipse rx="20" ry="23" fill="${A}" stroke="white" stroke-width="2"/><path d="M-13 0a15 16 0 0 1 13-16" stroke="white" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M-9 4l6 6L11-6" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`
      break
    case 'edit':
      art =
        sheet(53, 28, B) +
        sheet(35, 39, A) +
        `<g transform="translate(98,37) rotate(30)"><path d="M0 0h13v47l-6 14-7-14Z" fill="${C}" stroke="${d}" stroke-width="1.5"/><path d="M0 9h13M0 47h13l-6 14-7-14" stroke="${d}" stroke-width="2" fill="white"/><path d="M4 55h6l-3 7Z" fill="${d}"/><path d="M3 12v32" stroke="white" stroke-opacity=".8" stroke-width="2"/></g>`
      break
    case 'tree':
      art = `<g transform="skewY(-9) translate(0 10)"><path d="M68 38V58M33 73V58H103V73M68 58V73" fill="none" stroke="${d}" stroke-width="4" stroke-linejoin="round"/>${box(52, 20, 33)}${box(22, 70)}${box(57, 70)}${box(92, 70)}</g>`
      break
    case 'table':
      art = `<g transform="translate(31 39) skewY(-12)"><rect x="5" y="-3" width="74" height="62" fill="${C}" stroke="${d}" rx="5"/><rect width="74" height="62" fill="${A}" stroke="${c}" rx="4"/><rect width="74" height="16" fill="${B}" rx="3"/><path d="M0 31h74M0 46h74M24 16v46M50 16v46" stroke="${m}" stroke-width="2"/></g>`
      break
    case 'bolt':
      art = `<path d="M81 13L35 62h25l-6 36 50-57H76Z" fill="${B}" stroke="${d}" stroke-width="2"/>`
      break
    default:
      for (let y of [68, 49, 30])
        art += `<g transform="translate(70 ${y})"><path d="M-32 0v17a32 13 0 0 0 64 0V0" fill="${C}" stroke="${d}" stroke-width="1.2"/><ellipse rx="32" ry="13" fill="${B}" stroke="${d}"/><ellipse rx="27" ry="10" fill="none" stroke="${l}" stroke-opacity=".65"/><circle cx="-20" cy="17" r="2.4" fill="white"/><path d="M-13 19l8 1" stroke="${l}" stroke-width="2" stroke-linecap="round"/></g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 142" fill="none"><defs>${grad('a', '#fff', l)}${grad('b', m, c)}${grad('c', m, d, true)}${grad('g', '#fafcff', '#dae4f4')}${grad('r', '#e0e9fb', '#a2b4d2', true)}</defs><ellipse cx="70" cy="110" rx="55" ry="22" fill="${c}" opacity=".09"/>${slab(9, active ? C : ref('r'), G, active ? c : '#a4b4cd', 7)}${slab(0, active ? B : ref('r'), active ? A : G, active ? c : '#a6b7d1', 7)}<path d="M32 90l38 19 38-19" stroke="${m}" opacity=".6" stroke-width="1.5"/>${art}</svg>`
}
export const svgUrl = (s: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)
