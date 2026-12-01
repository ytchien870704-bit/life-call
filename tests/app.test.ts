// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { test, expect, vi } from 'vitest'
import { copy } from '../src/copy'

const flush = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setTimeout(r, 0)) }
const btn = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)!
const input = (name: string) => document.querySelector(`[name=${name}]`) as HTMLInputElement
const submit = () => (document.querySelector('form') as HTMLFormElement).requestSubmit()
const text = () => document.body.textContent!

test('完整流程：首次設定 → 首頁 → 新增 → 編輯 → 刪除 → 改設定', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 1, 9, 0, 0))
  document.body.innerHTML = '<div id="app"></div>'
  await import('../src/main')
  await flush()

  expect(text()).toContain(copy.onboardingTitle)
  input('age').value = '55'
  input('meetingsPerYear').value = '52'
  submit(); await flush()
  expect(text()).toContain('1,512')
  expect(text()).toContain(copy.entryCount(0))

  btn(copy.addButton).click(); await flush()
  input('text').value = '一起吃火鍋'
  submit(); await flush()
  expect(text()).toContain('一起吃火鍋')
  expect(text()).toContain(copy.entryCount(1))
  expect(text()).toContain('1,511') // 記錄一次就少 1

  ;(document.querySelector('[data-entry-id]') as HTMLElement).click(); await flush()
  input('text').value = '一起吃麻辣火鍋'
  submit(); await flush()
  expect(text()).toContain('一起吃麻辣火鍋')
  expect(text()).toContain(copy.entryCount(1))

  ;(document.querySelector('[data-entry-id]') as HTMLElement).click(); await flush()
  btn(copy.deleteEntry).click(); btn(copy.deleteYes).click(); await flush()
  expect(text()).toContain(copy.entryCount(0))
  expect(text()).toContain('1,512')

  btn(copy.settingsButton).click(); await flush()
  expect(input('birthYear').value).toBe('1971')
  input('meetingsPerYear').value = '12'
  submit(); await flush()
  expect(text()).toContain('349') // floor(10623 / 365.25 × 12)

  // 從背景回來：同一天不重畫（保留捲動位置、不重讀照片）；換日才重算
  const before = document.querySelector('main')
  document.dispatchEvent(new Event('visibilitychange')); await flush()
  expect(document.querySelector('main')).toBe(before)
  vi.setSystemTime(new Date(2026, 11, 2, 9, 0, 0))
  document.dispatchEvent(new Event('visibilitychange')); await flush()
  expect(document.querySelector('main')).not.toBe(before)
  vi.useRealTimers()
})
