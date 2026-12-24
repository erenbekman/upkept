import { Capacitor, registerPlugin } from '@capacitor/core'

const UpkeptHealth = registerPlugin<{
  isAvailable(): Promise<{ available: boolean }>
  requestAccess(): Promise<{ granted: boolean }>
  dayTotal(o: { metric: string; date: string }): Promise<{ total: number }>
}>('UpkeptHealth')

export const HEALTH_METRICS = [
  { id: 'steps', goal: 8000 },
  { id: 'exercise', goal: 30 },
  { id: 'energy', goal: 400 },
  { id: 'water', goal: 2 },
  { id: 'sleep', goal: 7 },
  { id: 'mindful', goal: 10 },
]

const WRITTEN_KEY = 'health_written'
const KEEP_DAYS = 7
let queue: Promise<boolean> = Promise.resolve(false)

function readWritten(): string[] {
  try {
    return JSON.parse(localStorage.getItem(WRITTEN_KEY) ?? '[]')
  } catch {
    return []
  }
}

export function useHealth() {
  const supported = Capacitor.getPlatform() === 'ios'
  const available = useState('health_available', () => false)
  const plus = usePlus()
  const habits = useHabits()
  const entries = useEntries()

  async function check() {
    if (!supported) return
    const r = await UpkeptHealth.isAvailable().catch(() => null)
    available.value = !!r?.available
  }

  const requestAccess = () => UpkeptHealth.requestAccess()

  async function applyOnce() {
    if (!supported || !plus.isPlus.value) return false
    const today = todayStr()
    const yesterday = shiftDate(today, -1)
    const oldest = shiftDate(today, -KEEP_DAYS)
    const written = readWritten().filter(k => k.slice(k.indexOf(':') + 1) >= oldest)
    const linked = (await habits.listActive()).filter(h => h.health_metric && h.goal)
    let changed = false
    for (const date of [yesterday, today]) {
      const marked = new Set((await entries.getForDate(date)).map(e => e.habit_id))
      for (const h of linked) {
        const key = `${h.id}:${date}`
        if (marked.has(h.id) || written.includes(key)) continue
        if (!scheduledOn(h.days, date) || date < localDay(h.created_at)) continue
        const r = await UpkeptHealth.dayTotal({ metric: h.health_metric!, date }).catch(() => null)
        if (!r || r.total < h.goal!) continue
        if ((await entries.getForDate(date)).some(e => e.habit_id === h.id)) continue
        await entries.upsert({ habit_id: h.id, date, status: 'done', amount: h.goal })
        written.push(key)
        changed = true
      }
    }
    localStorage.setItem(WRITTEN_KEY, JSON.stringify(written))
    return changed
  }

  function apply() {
    queue = queue.catch(() => false).then(applyOnce)
    return queue
  }

  return { supported, available, check, requestAccess, apply }
}
