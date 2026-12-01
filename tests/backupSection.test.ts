// @vitest-environment happy-dom
import { test, expect, vi, beforeEach } from 'vitest'
import { renderBackupSection, type BackupDeps } from '../src/ui/backupSection'
import { BackupError } from '../src/backup'
import { copy } from '../src/copy'
import type { Settings } from '../src/types'

const flush = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0)) }
const btn = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === label)
const settings: Settings = { personId: 'mom', personName: '媽媽', birthYear: 1971, meetingsPerYear: 52, endAge: 85,
  remotePeriods: [], lastBackupAt: '2026-06-01' }

function deps(over: Partial<BackupDeps> = {}): BackupDeps {
  return {
    backupDays: 7, currentCount: 30,
    prepareExport: vi.fn(async () => ({ blob: new Blob(['zip']), filename: '人生BBCall備份-2026-12-01.zip' })),
    shareFile: vi.fn(async () => {}),
    markBackedUp: vi.fn(async () => {}),
    parseImport: vi.fn(async () => ({ settings, entries: [] })),
    commitImport: vi.fn(async () => {}),
    onImported: vi.fn(),
    ...over,
  }
}
async function prepared(d: BackupDeps) {
  renderBackupSection(document.body, d)
  btn(copy.exportButton)!.click()
  await flush()
}
const pickFile = async () => {
  const input = document.querySelector('input[type=file]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [new File(['x'], 'b.zip')], configurable: true })
  input.dispatchEvent(new Event('change'))
  await flush()
}

beforeEach(() => { document.body.innerHTML = '' })

test('分享在點擊當下同步呼叫（iOS 需要使用者手勢）', async () => {
  const d = deps()
  await prepared(d)
  btn(copy.shareBackup)!.click()
  expect(d.shareFile).toHaveBeenCalledTimes(1)
})

test('分享成功才記錄備份時間', async () => {
  const d = deps()
  await prepared(d)
  btn(copy.shareBackup)!.click(); await flush()
  expect(d.markBackedUp).toHaveBeenCalledTimes(1)
  expect(document.body.textContent).toContain(copy.exportDone)
})

test('取消分享 → 不記錄備份時間', async () => {
  const d = deps({ shareFile: vi.fn(async () => { throw new DOMException('cancel', 'AbortError') }) })
  await prepared(d)
  btn(copy.shareBackup)!.click(); await flush()
  expect(d.markBackedUp).not.toHaveBeenCalled()
  expect(document.body.textContent).not.toContain(copy.exportDone)
})

test('分享失敗 → 顯示錯誤，不記錄備份時間', async () => {
  const d = deps({ shareFile: vi.fn(async () => { throw new DOMException('no', 'NotAllowedError') }) })
  await prepared(d)
  btn(copy.shareBackup)!.click(); await flush()
  expect(d.markBackedUp).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain(copy.exportError)
})

test('匯入要先確認才會取代資料', async () => {
  const d = deps()
  renderBackupSection(document.body, d)
  await pickFile()
  expect(d.commitImport).not.toHaveBeenCalled()
  expect(document.body.textContent).toContain(copy.importConfirm('2026-06-01', 0, 30))
  btn(copy.importYes)!.click(); await flush()
  expect(d.commitImport).toHaveBeenCalledTimes(1)
  expect(d.onImported).toHaveBeenCalled()
})

test('匯入取消 → 不動資料', async () => {
  const d = deps()
  renderBackupSection(document.body, d)
  await pickFile()
  btn(copy.importNo)!.click(); await flush()
  expect(d.commitImport).not.toHaveBeenCalled()
})

test('匯入壞檔 → 顯示 importError，不動資料', async () => {
  const d = deps({ parseImport: vi.fn(async () => { throw new BackupError() }) })
  renderBackupSection(document.body, d)
  await pickFile()
  expect(document.body.textContent).toContain(copy.importError)
  expect(d.commitImport).not.toHaveBeenCalled()
})
