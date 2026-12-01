// @vitest-environment happy-dom
import { test, expect, beforeEach, vi } from 'vitest'
import { renderHome, type HomeState } from '../src/ui/home'
import { renderEntryForm } from '../src/ui/entryForm'
import { copy } from '../src/copy'
import type { Entry } from '../src/types'

const e = (id: string, date: string, text: string): Entry => ({ id, personId: 'mom', date, text, createdAt: `${date}T10:00:00.000Z` })
const st: HomeState = {
  remaining: 1512, entryCount: 3, backupDays: 7,
  remotePeriods: [{ start: '2027-03-01', end: '2028-02-29' }],
  entries: [e('3', '2027-05-01', '視訊聊天'), e('2', '2026-12-01', '一起吃火鍋'), e('1', '2026-11-01', '逛市場')],
}
const h = { onAdd: vi.fn(), onEdit: vi.fn(), onSettings: vi.fn() }

beforeEach(() => { document.body.innerHTML = '' })

test('首頁顯示數字、紀錄數、備份提示', () => {
  renderHome(document.body, st, h)
  const t = document.body.textContent!
  expect(t).toContain('大約還能再見')
  expect(t).toContain('1,512')
  expect(t).toContain('已經一起留下 3 段紀錄')
  expect(t).toContain('上次備份：7 天前')
  expect(t).toContain('一起吃火鍋')
})

test('remaining 0 → 顯示 zeroState，不顯示 0 次', () => {
  renderHome(document.body, { ...st, remaining: 0 }, h)
  const t = document.body.textContent!
  expect(t).toContain(copy.zeroState)
  expect(t).not.toContain(copy.headline)
  expect(t).not.toMatch(/\b0\s*次/)
})

test('日期落在遠距期間的紀錄帶「遠距」標籤', () => {
  renderHome(document.body, st, h)
  const items = [...document.querySelectorAll('[data-entry-id]')]
  const badge = (id: string) => items.find((i) => i.getAttribute('data-entry-id') === id)!.textContent!.includes(copy.remoteBadge)
  expect(badge('3')).toBe(true)
  expect(badge('2')).toBe(false)
})

test('點新增和紀錄會呼叫對應 handler', () => {
  renderHome(document.body, st, h)
  ;[...document.querySelectorAll('button')].find((b) => b.textContent === copy.addButton)!.click()
  expect(h.onAdd).toHaveBeenCalled()
  ;(document.querySelector('[data-entry-id="2"]') as HTMLElement).click()
  expect(h.onEdit).toHaveBeenCalledWith(st.entries[1])
})

test('記錄表單：只填空白按儲存 → 顯示 errEmpty，onSave 未被呼叫', () => {
  const onSave = vi.fn()
  renderEntryForm(document.body, '2026-12-01', undefined, { onSave, onCancel: () => {} })
  ;(document.querySelector('[name=text]') as HTMLTextAreaElement).value = '   '
  ;(document.querySelector('form') as HTMLFormElement).requestSubmit()
  expect(document.body.textContent).toContain(copy.errEmpty)
  expect(onSave).not.toHaveBeenCalled()
})

test('記錄表單：填文字儲存 → onSave 收到完整紀錄，日期預設今天', () => {
  const onSave = vi.fn()
  renderEntryForm(document.body, '2026-12-01', undefined, { onSave, onCancel: () => {} })
  ;(document.querySelector('[name=text]') as HTMLTextAreaElement).value = '一起吃火鍋'
  ;(document.querySelector('form') as HTMLFormElement).requestSubmit()
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ personId: 'mom', date: '2026-12-01', text: '一起吃火鍋' }))
})

test('記錄表單：編輯時刪除要先在頁內確認', () => {
  const onDelete = vi.fn()
  renderEntryForm(document.body, '2026-12-01', st.entries[1], { onSave: () => {}, onDelete, onCancel: () => {} })
  const btn = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)!
  btn(copy.deleteEntry).click()
  expect(onDelete).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain(copy.deleteConfirm)
  btn(copy.deleteYes).click()
  expect(onDelete).toHaveBeenCalledWith('2')
})

test('記錄表單：日期被清空 → 擋下', () => {
  const onSave = vi.fn()
  renderEntryForm(document.body, '2026-12-01', undefined, { onSave, onCancel: () => {} })
  ;(document.querySelector('[name=date]') as HTMLInputElement).value = ''
  ;(document.querySelector('[name=text]') as HTMLTextAreaElement).value = 'hi'
  ;(document.querySelector('form') as HTMLFormElement).requestSubmit()
  expect(document.body.textContent).toContain(copy.errDate)
  expect(onSave).not.toHaveBeenCalled()
})

test('不是主畫面模式時，首頁上方顯示加入主畫面提示', () => {
  renderHome(document.body, { ...st, showInstallHint: true }, h)
  expect(document.body.textContent).toContain(copy.installHint)
  document.body.innerHTML = ''
  renderHome(document.body, st, h)
  expect(document.body.textContent).not.toContain(copy.installHint)
})
