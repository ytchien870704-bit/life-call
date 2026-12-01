import { test, expect } from 'vitest'
import { remainingMeetings, isInRemote } from '../src/calc'
import type { Settings } from '../src/types'

const base: Settings = { personId: 'mom', personName: '媽媽', birthYear: 1971, meetingsPerYear: 52, endAge: 85, remotePeriods: [] }

test('基本計算', () => expect(remainingMeetings(base, '2026-12-01')).toBe(1512))
test('扣掉未來的遠距期間', () => expect(remainingMeetings(
  { ...base, remotePeriods: [{ start: '2027-03-01', end: '2028-02-29' }] }, '2026-12-01')).toBe(1460))
test('遠距期間部分在過去，只扣今天以後', () => expect(remainingMeetings(
  { ...base, remotePeriods: [{ start: '2026-11-01', end: '2026-12-31' }] }, '2026-12-01')).toBe(1507))
test('超過終點年齡回傳 0，不是負數', () => expect(remainingMeetings(
  { ...base, birthYear: 1930 }, '2026-12-01')).toBe(0))
test('isInRemote 含頭含尾', () => {
  const p = [{ start: '2027-03-01', end: '2027-03-31' }]
  expect(isInRemote('2027-03-01', p)).toBe(true)
  expect(isInRemote('2027-03-31', p)).toBe(true)
  expect(isInRemote('2027-04-01', p)).toBe(false)
})
