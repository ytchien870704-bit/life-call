import { test, expect } from 'vitest'
import { validateEntry, validateRemotePeriod } from '../src/validate'
import { copy } from '../src/copy'

const today = '2026-12-01'

test('只有空白不能存', () =>
  expect(validateEntry({ date: today, text: '   ' }, today)).toEqual({ ok: false, error: copy.errEmpty }))
test('有文字可以存', () =>
  expect(validateEntry({ date: today, text: '一起吃火鍋' }, today)).toEqual({ ok: true }))
test('只有照片可以存', () =>
  expect(validateEntry({ date: today, photo: { type: 'image/jpeg', data: new ArrayBuffer(1) } }, today)).toEqual({ ok: true }))
test('未來日期擋下', () =>
  expect(validateEntry({ date: '2026-12-02', text: 'hi' }, today)).toEqual({ ok: false, error: copy.errFuture }))
test('過去日期可以補記', () =>
  expect(validateEntry({ date: '2020-01-01', text: '補記' }, today)).toEqual({ ok: true }))
test('遠距結束早於開始擋下', () =>
  expect(validateRemotePeriod({ start: '2027-03-01', end: '2027-02-01' })).toEqual({ ok: false, error: copy.errRemote }))
test('遠距同一天可以', () =>
  expect(validateRemotePeriod({ start: '2027-03-01', end: '2027-03-01' })).toEqual({ ok: true }))
