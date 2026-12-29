import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import { tile, svgUrl } from './art.ts'
import { Lesson } from './lessons.ts'
export async function saveArt(
  kind: string,
  title: string,
  info: Lesson,
  step: number,
  diagram?: (j: number) => string,
) {
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')!,
    gif = kind === 'GIF' ? GIFEncoder() : null
  const scale = gif ? 1 : 2
  canvas.width = 1440 * scale
  canvas.height = 900 * scale
  ctx.scale(scale, scale)
  await document.fonts.ready
  const draw = (
    s: string,
    x: number,
    y: number,
    weight = 500,
    size = 24,
    color = '#22324e',
    center = false,
    font = 'Inter',
  ) => {
    ctx.font = weight + ' ' + size + 'px ' + font
    ctx.textAlign = center ? 'center' : 'left'
    ctx.fillStyle = color
    ctx.fillText(s, x, y)
  }
  const wrap = (
    s: string,
    x: number,
    y: number,
    width: number,
    size: number,
    limit: number,
    mono = false,
  ) => {
    const f = mono ? 'monospace' : 'Inter'
    ctx.font = '450 ' + size + 'px ' + f
    let lines: string[] = []
    for (let raw of s.split('\n')) {
      let row = ''
      for (let word of raw.split(' ')) {
        const plus = row ? row + ' ' + word : word
        if (row && ctx.measureText(plus).width > width) {
          lines.push(row)
          row = word
        } else row = plus
      }
      lines.push(row)
    }
    lines
      .slice(0, limit)
      .forEach((l, j) =>
        draw(
          j === limit - 1 && lines.length > limit ? l + ' …' : l,
          x,
          y + j * (size + 10),
          450,
          size,
          '#394c6a',
          false,
          f,
        ),
      )
  }
  const n = info.steps.length
  for (const at of gif ? info.steps.map((_, j) => j) : [step]) {
    const s = info.steps[at]
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 1440, 900)
    draw('Postgres Lab', 64, 62, 700, 26, '#275ade')
    draw('Step ' + (at + 1) + ' of ' + n, 1210, 62, 600, 23)
    draw(title, 62, 130, 730, 51)
    wrap(info.sql, 64, 187, 1300, 23, 2, true)
    ctx.fillStyle = '#f4f7ff'
    ctx.fillRect(0, 245, 1440, 315)
    if (diagram) {
      const img = new Image()
      img.src = svgUrl(diagram(at))
      await img.decode()
      ctx.drawImage(img, 180, 248, 1080, 306)
    } else
      for (let j = 0; j < n; j++) {
        const x = 64 + (1312 * (j + 0.5)) / n,
          img = new Image()
        img.src = svgUrl(tile(info.steps[j][1], j, at === j))
        await img.decode()
        ctx.drawImage(img, x - 100, 263, 200, 203)
        draw(info.steps[j][0], x, 505, 650, 26, j === at ? '#245bed' : '#4f607c', true)
        if (j === at) {
          ctx.fillStyle = '#245bed'
          ctx.fillRect(x - 70, 526, 140, 5)
        }
        if (j < n - 1) draw('→', x + 656 / n, 390, 500, 42, '#8195b7', true, 'sans-serif')
      }
    draw(s[2], 64, 636, 660, 31)
    wrap(s[3], 64, 688, 682, 24, 6)
    draw(s[4], 811, 636, 630, 27, '#295ded')
    wrap(s[5], 811, 688, 574, 21, 7, true)
    if (gif) {
      const pixels = ctx.getImageData(0, 0, 1440, 900).data,
        palette = quantize(pixels, 256)
      gif.writeFrame(applyPalette(pixels, palette), 1440, 900, { palette, delay: 4200 })
      await new Promise((r) => setTimeout(r, 10))
    }
  }
  if (gif) gif.finish()
  const blob = gif
    ? new Blob([gif.bytes()], { type: 'image/gif' })
    : await new Promise<Blob>((r) => canvas.toBlob(r))
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'postgres-' + title.toLowerCase().replace(/[^a-z]+/g, '-') + '.' + kind.toLowerCase()
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
