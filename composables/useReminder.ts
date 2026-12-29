import type { Habit } from './useHabits'
import { Capacitor } from '@capacitor/core'
import { LocalNotifications, type ActionPerformed } from '@capacitor/local-notifications'

const KEY = 'reminder_time'
const HABIT_KEY = 'habit_reminders'
const MAX_PENDING = 60
const REMIND_TYPE = 'remind'
const CLEAR_TYPE = 'clear'
export const DEFAULT_REMINDER = '21:00'

type HabitTimes = Record<string, string>

let queue: Promise<void> = Promise.resolve()

function readHabitTimes(): HabitTimes {
  try {
    return JSON.parse(localStorage.getItem(HABIT_KEY) ?? '{}')
  } catch {
    return {}
  }
}

function at(day: Date, hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(day)
  d.setHours(h, m, 0, 0)
  return d
}

export function useReminder() {
  const supported = Capacitor.isNativePlatform()
  const time = useState<string | null>('reminder_time', () =>
    import.meta.client ? localStorage.getItem(KEY) : null)
  const habitTimes = useState<HabitTimes>('habit_reminders', () =>
    import.meta.client ? readHabitTimes() : {})
  const habits = useHabits()
  const entries = useEntries()
  const returns = useReturns()

  async function permitted() {
    let perm = await LocalNotifications.checkPermissions()
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions()
    return perm.display === 'granted'
  }

  function storeTime(next: string | null) {
    time.value = next
    if (next) localStorage.setItem(KEY, next)
    else localStorage.removeItem(KEY)
  }

  function storeHabitTimes(next: HabitTimes) {
    habitTimes.value = next
    localStorage.setItem(HABIT_KEY, JSON.stringify(next))
  }

  function reschedule() {
    if (!supported) return Promise.resolve()
    queue = queue.catch(() => {}).then(rescheduleOnce)
    return queue
  }

  async function rescheduleOnce() {
    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) })

    await LocalNotifications.registerActionTypes({
      types: [
        { id: REMIND_TYPE, actions: [{ id: 'small', title: t('returns.small'), foreground: true }, { id: 'done', title: t('returns.full'), foreground: true }] },
        { id: CLEAR_TYPE, actions: [{ id: 'done', title: t('status.clear'), foreground: true }] },
      ],
    })
    const typeOf = (h: Habit) => (h.kind === 'quit' ? CLEAR_TYPE : REMIND_TYPE)
    const { gap } = await returns.read()
    const list = await habits.listActive()
    const today = todayStr()
    const status = Object.fromEntries((await entries.getForDate(today)).map(e => [e.habit_id, e.status]))
    const timed = list.filter(h => habitTimes.value[h.id])
    const active = list.filter(h => scheduledOn(h.days, today) && status[h.id] !== 'rest')
    const dayDone = active.length === 0 || active.every(h => status[h.id] === 'done')
    const windowDays = Math.max(1, Math.min(7, Math.floor(MAX_PENDING / (timed.length + 1))))
    const weekStarted = (await entries.getRange(shiftDate(today, -6), today)).some(e => e.status === 'done' || e.status === 'partial')
    const now = Date.now()
    const start = new Date()
    const notifications = []

    for (let d = 0; d < windowDays; d++) {
      const day = new Date(start)
      day.setDate(start.getDate() + d)
      const date = todayStr(day)
      const anyPlanned = list.some(h => scheduledOn(h.days, date))
      if (time.value && anyPlanned && !(d === 0 && dayDone)) {
        const when = at(day, time.value)
        const focus = list.find(h => h.kind !== 'quit' && scheduledOn(h.days, date) && !(d === 0 && status[h.id]))
        const nudge = !focus ? null : d === 0 && gap ? 'returns.push' : d > 1 ? 'returns.pushLater' : null
        const weekly = weekStarted && weekdayOf(date) === 0 && when.getHours() >= REVIEW_HOUR
        if (when.getTime() > now) {
          notifications.push({
            id: 1 + d,
            title: t('reminder.title'),
            body: nudge ? t(nudge, { name: focus!.name, small: smallLabel(focus!) }) : t(weekly ? 'reminder.weekBody' : 'reminder.body'),
            ...(nudge ? { actionTypeId: REMIND_TYPE, extra: { habitId: focus!.id, date } } : {}),
            schedule: { at: when, allowWhileIdle: true },
          })
        }
      }
      for (const h of timed) {
        if (!scheduledOn(h.days, date)) continue
        if (d === 0 && (status[h.id] === 'done' || status[h.id] === 'rest')) continue
        const when = at(day, habitTimes.value[h.id])
        if (when.getTime() <= now) continue
        notifications.push({
          id: 1000 + h.id * 10 + d,
          title: [h.icon, h.name].filter(Boolean).join(' '),
          body: t('reminder.habitBody'),
          actionTypeId: typeOf(h),
          extra: { habitId: h.id, date },
          schedule: { at: when, allowWhileIdle: true },
        })
      }
    }
    if (notifications.length) await LocalNotifications.schedule({ notifications })
  }

  async function applyAction({ actionId, notification }: ActionPerformed): Promise<boolean> {
    const { habitId, date } = notification.extra ?? {}
    if ((actionId !== 'small' && actionId !== 'done') || !habitId || !date) return false
    const habit = (await habits.listActive()).find(h => h.id === habitId)
    if (!habit) return false
    const current = (await entries.getForDate(date)).find(e => e.habit_id === habitId)?.status
    if (current === 'done' || (current === 'partial' && actionId === 'small')) return false
    const full = { status: 'done' as const, amount: habit.kind === 'quit' ? null : habit.goal }
    await entries.upsert({ habit_id: habitId, date, ...(actionId === 'small' ? smallEntry(habit) : full) })
    return true
  }

  function onAction(handle: (action: ActionPerformed) => void) {
    return supported ? LocalNotifications.addListener('localNotificationActionPerformed', handle) : null
  }

  async function enable(hhmm: string): Promise<boolean> {
    if (!supported || !(await permitted())) return false
    await changeTime(hhmm)
    return true
  }

  const disable = () => changeTime(null)

  async function changeTime(next: string | null) {
    const before = time.value
    storeTime(next)
    try {
      await reschedule()
    } catch (err) {
      storeTime(before)
      throw err
    }
  }

  async function setHabitTime(id: number, hhmm: string | null): Promise<boolean> {
    if (!supported) return false
    if (hhmm && !(await permitted())) return false
    const before = habitTimes.value
    const next = { ...before }
    if (hhmm) next[id] = hhmm
    else delete next[id]
    storeHabitTimes(next)
    try {
      await reschedule()
    } catch (err) {
      storeHabitTimes(before)
      throw err
    }
    return true
  }

  return { supported, time, habitTimes, enable, disable, setHabitTime, reschedule, applyAction, onAction }
}
