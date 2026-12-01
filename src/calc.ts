import type { RemotePeriod, Settings } from './types'

const DAY_MS = 86_400_000

function utc(date: string): number {
  return Date.parse(`${date}T00:00:00Z`)
}

/** to − from，以天為單位，可為負 */
export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / DAY_MS)
}

export function isInRemote(date: string, periods: RemotePeriod[]): boolean {
  return periods.some((p) => p.start <= date && date <= p.end)
}

/** 遠距期間（含頭含尾）與 [from, to) 重疊的天數 */
function overlapDays(p: RemotePeriod, from: string, to: string): number {
  const start = p.start > from ? p.start : from
  const endExclusive = utc(p.end) + DAY_MS < utc(to) ? utc(p.end) + DAY_MS : utc(to)
  return Math.max(0, Math.round((endExclusive - utc(start)) / DAY_MS))
}

export function remainingMeetings(s: Settings, today: string): number {
  const endDate = `${s.birthYear + s.endAge}-01-01`
  const daysLeft = Math.max(0, daysBetween(today, endDate))
  const remoteDays = s.remotePeriods.reduce((sum, p) => sum + overlapDays(p, today, endDate), 0)
  return Math.max(0, Math.floor(((daysLeft - remoteDays) / 365.25) * s.meetingsPerYear))
}

function remoteDaysIn(periods: RemotePeriod[], from: string, to: string): number {
  return periods.reduce((sum, p) => sum + overlapDays(p, from, to), 0)
}

/**
 * 這一輩子大約還能再見幾次：
 * - 從 startDate 起，依時間估算出一包次數（remainingMeetings）
 * - 時間切成一格一格（365.25 / 每年次數 天，遠距期間不算時間）
 * - 每記錄一次見面就少 1；一整格都沒記錄，那一格結束時少 1；同一格有記錄就不重複扣
 * - startDate 之前補記的紀錄、遠距期間的紀錄都不扣
 */
export function lifetimeRemaining(s: Settings, entryDates: string[], today: string): number {
  const start = s.startDate && s.startDate <= today ? s.startDate : today
  const base = remainingMeetings(s, start)
  const slotLen = 365.25 / s.meetingsPerYear
  const effDay = (d: string) => daysBetween(start, d) - remoteDaysIn(s.remotePeriods, start, d)

  const elapsed = effDay(today)
  const currentSlot = Math.floor(elapsed / slotLen)
  const perSlot = new Map<number, number>()
  for (const d of entryDates) {
    if (d < start || d > today || isInRemote(d, s.remotePeriods)) continue
    const slot = Math.floor(effDay(d) / slotLen)
    perSlot.set(slot, (perSlot.get(slot) ?? 0) + 1)
  }

  let used = perSlot.get(currentSlot) ?? 0
  for (let k = 0; k < currentSlot; k++) used += Math.max(1, perSlot.get(k) ?? 0)
  return Math.max(0, base - used)
}

/** 本地日曆日期 YYYY-MM-DD（台灣 UTC+8，不能用 toISOString 截斷） */
export function toLocalDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
