export interface Seam { seed: string; gap: number }

function randomFrom(seed: string) {
  let state = 2166136261
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let x = Math.imul(state ^ (state >>> 15), 1 | state)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

export const cutCount = (gap: number) => (gap >= 14 ? 3 : gap >= 3 ? 2 : 1)

export function numberSize(chars: number) {
  const fontSize = Math.min(300, Math.floor(345 / (Math.max(1, chars) * 0.6)))
  return { fontSize, height: Math.round(fontSize * 0.8), base: fontSize * 0.765 }
}

export const goldWidth = (seams: number, fontSize: number) => (Math.max(1.3, 2.6 - seams * 0.05) * fontSize) / 287

export function seamPaths(seam: Seam, index: number, chars: number, width: number, height: number, fontSize: number): string[] {
  const random = randomFrom(seam.seed)
  const advance = fontSize * 0.58
  const spread = ((index * 0.618034 + 0.12) % 1) * chars
  const start = Math.floor(spread)
  const offset = (spread - start - 0.5) * advance * 0.6
  const center = (digit: number) => width / 2 + ((digit % chars) - (chars - 1) / 2) * advance
  const line = (from: [number, number], to: [number, number], steps: number, jag: number) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
    const length = Math.hypot(dx, dy)
    let side = random() < 0.5 ? 1 : -1
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      const at = i === 0 || i === steps ? i / steps : (i + (random() - 0.5) * 0.7) / steps
      const off = side * jag * (0.25 + random() * 0.75)
      if (random() < 0.8) side = -side
      return `${(from[0] + dx * at - (dy / length) * off).toFixed(1)} ${(from[1] + dy * at + (dx / length) * off).toFixed(1)}`
    })
    return `M${points.join('L')}`
  }
  const down = (digit: number) => {
    const x = center(digit) + offset
    const lean = (random() - 0.5) * advance * 0.9
    return line([x - lean, -8], [x + lean, height + 8], 6, advance * 0.1)
  }
  const across = (digit: number) => {
    const y = height * (0.2 + ((index * 0.7548777 + 0.3) % 1) * 0.6)
    const lean = (random() - 0.5) * height * 0.5
    return line([center(digit) - advance * 0.62, y - lean], [center(digit) + advance * 0.62, y + lean], 5, height * 0.06)
  }
  const main = index % 3 === 2 ? [across, down] : [down, across]
  return [main[0](start), main[1](start), down(start + 1)].slice(0, cutCount(seam.gap))
}
