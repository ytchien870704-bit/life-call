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

/** 本地日曆日期 YYYY-MM-DD（台灣 UTC+8，不能用 toISOString 截斷） */
export function toLocalDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
