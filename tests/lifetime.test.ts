import { test, expect } from 'vitest'
import { lifetimeRemaining, remainingMeetings } from '../src/calc'
import type { Settings } from '../src/types'

// 每年 52 次 → 一格約 7.02 天；從 2026-12-01 開始算
const s: Settings = { personId: 'mom', personName: '媽媽', birthYear: 1971, meetingsPerYear: 52, endAge: 85,
  remotePeriods: [], startDate: '2026-12-01' }

test('剛開始、還沒記錄 → 等於時間估算', () =>
  expect(lifetimeRemaining(s, [], '2026-12-01')).toBe(1512))
test('記錄一次 → 當下少 1', () =>
  expect(lifetimeRemaining(s, ['2026-12-01'], '2026-12-01')).toBe(1511))
test('一整週沒見面 → 時間到了少 1', () =>
  expect(lifetimeRemaining(s, [], '2026-12-09')).toBe(1511))
test('那一週有記錄 → 週末不再重複扣', () =>
  expect(lifetimeRemaining(s, ['2026-12-01'], '2026-12-09')).toBe(1511))
test('一週見兩次 → 少 2', () =>
  expect(lifetimeRemaining(s, ['2026-12-01', '2026-12-03'], '2026-12-09')).toBe(1510))
test('上週一次、這週一次 → 少 2', () =>
  expect(lifetimeRemaining(s, ['2026-12-01', '2026-12-09'], '2026-12-09')).toBe(1510))
test('開始之前補記的紀錄不扣', () =>
  expect(lifetimeRemaining(s, ['2026-11-20'], '2026-12-01')).toBe(1512))
test('照頻率見面一年 → 少的次數跟時間估算一致', () => {
  const dates = Array.from({ length: 52 }, (_, k) =>
    new Date(Date.UTC(2026, 11, 1) + Math.floor(k * 7.024) * 86_400_000).toISOString().slice(0, 10))
  const n = lifetimeRemaining(s, dates, '2027-12-01')
  expect(Math.abs(n - remainingMeetings(s, '2027-12-01'))).toBeLessThanOrEqual(1)
})
test('遠距期間的紀錄不扣，遠距期間時間也不扣', () => {
  const r = { ...s, remotePeriods: [{ start: '2026-12-01', end: '2026-12-31' }] }
  const n0 = remainingMeetings(r, '2026-12-01')
  expect(lifetimeRemaining(r, ['2026-12-05'], '2026-12-05')).toBe(n0)
  expect(lifetimeRemaining(r, [], '2026-12-30')).toBe(n0)
})
test('沒有 startDate → 從今天開始算', () => {
  const { startDate, ...noStart } = s
  expect(lifetimeRemaining(noStart, [], '2027-06-01')).toBe(remainingMeetings(noStart, '2027-06-01'))
})
test('超過終點年齡 → 0，不是負數', () =>
  expect(lifetimeRemaining({ ...s, birthYear: 1930 }, ['2026-12-01'], '2026-12-01')).toBe(0))
