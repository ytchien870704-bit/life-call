// @vitest-environment happy-dom
import { test, expect } from 'vitest'
import { parseSettingsForm, renderSettingsForm } from '../src/ui/settingsForm'
import { copy } from '../src/copy'

test('用年齡換算出生年', () =>
  expect(parseSettingsForm({ age: '55', meetingsPerYear: '52', endAge: '85', remotePeriods: [] }, '2026-12-01'))
    .toMatchObject({ ok: true, settings: { birthYear: 1971, meetingsPerYear: 52, endAge: 85, personName: '媽媽', personId: 'mom' } }))

test('遠距期間填錯擋下', () =>
  expect(parseSettingsForm({ birthYear: '1971', meetingsPerYear: '52', endAge: '85',
    remotePeriods: [{ start: '2027-03-01', end: '2027-02-01' }] }, '2026-12-01'))
    .toEqual({ ok: false, error: copy.errRemote }))

test('每年見面次數空白或 0 擋下', () => {
  for (const m of ['', '0'])
    expect(parseSettingsForm({ birthYear: '1971', meetingsPerYear: m, endAge: '85', remotePeriods: [] }, '2026-12-01'))
      .toEqual({ ok: false, error: copy.errMeetings })
})

test('首次設定時終點年齡預設 85', () => {
  document.body.innerHTML = ''
  renderSettingsForm(document.body, undefined, () => {})
  expect((document.querySelector('[name=endAge]') as HTMLInputElement).value).toBe('85')
})

test('終點年齡填小數 → 擋下（否則日期算不出來）', () =>
  expect(parseSettingsForm({ birthYear: '1971', meetingsPerYear: '52', endAge: '84.75', remotePeriods: [] }, '2026-12-01'))
    .toEqual({ ok: false, error: copy.errEndAge }))

test('首次設定存下 startDate = 今天；編輯時保留原本的 startDate', () => {
  const saved: any[] = []
  const fill = () => {
    ;(document.querySelector('[name=birthYear]') as HTMLInputElement).value = '1971'
    ;(document.querySelector('[name=meetingsPerYear]') as HTMLInputElement).value = '52'
    ;(document.querySelector('form') as HTMLFormElement).requestSubmit()
  }
  document.body.innerHTML = ''
  renderSettingsForm(document.body, undefined, (x) => saved.push(x), '2026-12-01'); fill()
  document.body.innerHTML = ''
  renderSettingsForm(document.body, { ...saved[0] }, (x) => saved.push(x), '2027-03-01'); fill()
  expect(saved.map((x) => x.startDate)).toEqual(['2026-12-01', '2026-12-01'])
})
