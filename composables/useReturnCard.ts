import { goldWidth, numberSize, seamPaths, type Seam } from './useSeams.ts'

export type CardTheme = 'light' | 'dark'
export interface ReturnCard { number: string; caption: string; line: string; colors: string[]; seams: Seam[] }

const WIDTH = 1080
const HEIGHT = 1920
const MARGIN = 96
const VIEW = 350
const NUMBER_TOP = 640
const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif'
const TONES = {
  light: { bg: '#f3f4f6', ink: '#111114', sub: '#62656e', empty: '#e3e5ea', gold: '#d39a12' },
  dark: { bg: '#0e0f12', ink: '#f4f5f7', sub: '#a3a7b0', empty: '#2e3138', gold: '#f3b93f' },
}

const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}`

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d')! }
}

function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, y: number) {
  ctx.font = font(weight, size)
  const width = ctx.measureText(text).width
  if (width > WIDTH - MARGIN * 2) ctx.font = font(weight, Math.floor((size * (WIDTH - MARGIN * 2)) / width))
  ctx.fillText(text, MARGIN, y)
}

function drawNumber(card: ReturnCard, theme: CardTheme) {
  const tone = TONES[theme]
  const { fontSize, height, base } = numberSize(card.number.length)
  const { canvas, ctx } = surface(1, 1)
  ctx.font = font(900, fontSize)
  const spacing = -fontSize * 0.06
  const glyphs = [...card.number].map(c => ctx.measureText(c))
  const advances = glyphs.map(g => g.width + spacing)
  const total = advances.reduce((a, b) => a + b, 0)
  const left = (VIEW - total) / 2
  const inkLeft = left - glyphs[0].actualBoundingBoxLeft
  const inkRight = left + total - advances.at(-1)! + glyphs.at(-1)!.actualBoundingBoxRight
  const scale = Math.min((WIDTH - MARGIN * 2) / VIEW, (WIDTH - MARGIN * 2) / (inkRight - inkLeft))
  canvas.width = WIDTH - MARGIN * 2
  canvas.height = Math.ceil(height * scale)
  ctx.scale(scale, scale)
  ctx.translate(-inkLeft, 0)
  ctx.font = font(900, fontSize)
  ctx.fillStyle = tone.empty
  let x = left
  for (const [i, c] of [...card.number].entries()) {
    ctx.fillText(c, x, base)
    x += advances[i]
  }
  ctx.globalCompositeOperation = 'source-atop'
  const full = fontSize * 0.725 + 4
  for (let i = card.colors.length - 1; i >= 0; i--) {
    const top = base + 3 - (full * (i + 1)) / card.colors.length
    ctx.beginPath()
    ctx.moveTo(-VIEW, height + 10)
    for (let px = -VIEW; px <= VIEW * 2; px += 7) ctx.lineTo(px, i === card.colors.length - 1 ? -10 : top + Math.sin(px * 0.045 + i) * 3)
    ctx.lineTo(VIEW * 2, height + 10)
    ctx.fillStyle = card.colors[i]
    ctx.fill()
  }
  const gold = goldWidth(card.seams.length, fontSize) * Math.max(1, 1.7 - card.seams.length * 0.03)
  ctx.lineJoin = 'round'
  card.seams.forEach((seam, i) => {
    const paths = seamPaths(seam, i, card.number.length, VIEW, height, fontSize).map(d => new Path2D(d))
    for (const [color, width, alpha] of [[tone.bg, gold * 1.6, 0.9], [tone.gold, gold, 1]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.globalAlpha = alpha
      for (const path of paths) ctx.stroke(path)
    }
  })
  return canvas
}

async function drawBrand(ctx: CanvasRenderingContext2D, tone: typeof TONES.light) {
  const size = 92
  const y = 1500
  const radius = 22
  const icon = new Image()
  icon.src = '/icon-192.png'
  await icon.decode()
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(MARGIN + radius, y)
  ctx.arcTo(MARGIN + size, y, MARGIN + size, y + size, radius)
  ctx.arcTo(MARGIN + size, y + size, MARGIN, y + size, radius)
  ctx.arcTo(MARGIN, y + size, MARGIN, y, radius)
  ctx.arcTo(MARGIN, y, MARGIN + size, y, radius)
  ctx.clip()
  ctx.drawImage(icon, MARGIN, y, size, size)
  ctx.restore()
  ctx.fillStyle = tone.ink
  ctx.font = font(750, 40)
  ctx.fillText('Upkept', MARGIN + size + 26, y + 41)
  ctx.fillStyle = tone.sub
  ctx.font = font(500, 34)
  ctx.fillText('up-kept.app', MARGIN + size + 26, y + 84)
}

export async function drawReturnCard(card: ReturnCard, theme: CardTheme): Promise<Blob> {
  const tone = TONES[theme]
  const { canvas, ctx } = surface(WIDTH, HEIGHT)
  ctx.fillStyle = tone.bg
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const number = drawNumber(card, theme)
  ctx.drawImage(number, MARGIN, NUMBER_TOP)
  ctx.fillStyle = tone.sub
  fitText(ctx, card.caption, 650, 46, NUMBER_TOP - 56)
  ctx.fillStyle = tone.ink
  fitText(ctx, card.line, 850, 92, NUMBER_TOP + number.height + 130)
  await drawBrand(ctx, tone)
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'))
}

export async function shareImage(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((err) => { if (err?.name !== 'AbortError') throw err })
    return
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
