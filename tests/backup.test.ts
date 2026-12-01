// @vitest-environment node
import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import JSZip from 'jszip'
import { openAppDb, saveSettings, addEntry, listEntries, getSettings, countEntries, type AppDb } from '../src/db'
import { exportBackup, importBackup, parseBackup, markBackedUp, daysSinceBackup, BackupError } from '../src/backup'
import type { Settings } from '../src/types'

const settings: Settings = { personId: 'mom', personName: '媽媽', birthYear: 1971, meetingsPerYear: 52, endAge: 85,
  startDate: '2026-12-01', remotePeriods: [{ start: '2027-03-01', end: '2028-02-29' }] }
const now = new Date(2026, 11, 1, 12, 0, 0) // 本地 2026-12-01 中午

async function seeded(): Promise<AppDb> {
  const db = await openAppDb(crypto.randomUUID())
  await saveSettings(db, settings)
  await addEntry(db, { id: 'a', personId: 'mom', date: '2026-11-20', text: '吃火鍋', createdAt: '2026-11-20T10:00:00.000Z' })
  await addEntry(db, { id: 'b', personId: 'mom', date: '2026-12-01', createdAt: '2026-12-01T10:00:00.000Z',
    photo: { type: 'image/jpeg', data: new Uint8Array([1, 2, 3]).buffer } })
  return db
}

const zipBlob = async (files: Record<string, string>) => {
  const z = new JSZip()
  for (const [k, v] of Object.entries(files)) z.file(k, v)
  return z.generateAsync({ type: 'blob' })
}

test('匯出再匯入到新資料庫，資料完全一樣', async () => {
  const src = await seeded()
  const { blob } = await exportBackup(src, now)
  const dst = await openAppDb(crypto.randomUUID())
  await importBackup(dst, blob)
  const [a, b] = [await listEntries(src), await listEntries(dst)]
  expect(b.map(({ photo, ...rest }) => rest)).toEqual(a.map(({ photo, ...rest }) => rest))
  expect([...new Uint8Array(b[0].photo!.data)]).toEqual([1, 2, 3])
  expect(b[0].photo!.type).toBe('image/jpeg')
  expect(b[1].photo).toBeUndefined()
  expect(await getSettings(dst)).toEqual({ ...(await getSettings(src)), lastBackupAt: '2026-12-01' })
})

test('匯出本身不改 lastBackupAt，markBackedUp 才會', async () => {
  const db = await seeded()
  const { filename } = await exportBackup(db, now)
  expect(filename).toBe('人生BBCall備份-2026-12-01.zip')
  expect((await getSettings(db))!.lastBackupAt).toBeUndefined()
  await markBackedUp(db, now)
  expect((await getSettings(db))!.lastBackupAt).toBe('2026-12-01')
})

test('parseBackup 回報備份日期與筆數，且不動資料庫', async () => {
  const src = await seeded()
  const { blob } = await exportBackup(src, now)
  const dst = await openAppDb(crypto.randomUUID())
  const parsed = await parseBackup(blob)
  expect(parsed.settings.lastBackupAt).toBe('2026-12-01')
  expect(parsed.entries).toHaveLength(2)
  expect(await countEntries(dst)).toBe(0)
})

test('備份裡的終點年齡不是整數、或每年次數 ≤ 0 → BackupError', async () => {
  const db = await seeded()
  for (const bad of [{ endAge: 84.75 }, { meetingsPerYear: 0 }, { birthYear: 1971.5 }])
    await expect(importBackup(db, await zipBlob({ 'data.json': JSON.stringify({ version: 1, settings: { ...settings, ...bad }, entries: [] }) })))
      .rejects.toBeInstanceOf(BackupError)
  expect(await countEntries(db)).toBe(2)
})

test('壞檔案不會動到原資料', async () => {
  const db = await seeded()
  await expect(importBackup(db, new Blob(['not a zip']))).rejects.toBeInstanceOf(BackupError)
  expect(await countEntries(db)).toBe(2)
})

test('zip 裡沒有 data.json 或 version 不是 1', async () => {
  const db = await seeded()
  await expect(importBackup(db, await zipBlob({ 'hello.txt': 'hi' }))).rejects.toBeInstanceOf(BackupError)
  await expect(importBackup(db, await zipBlob({ 'data.json': JSON.stringify({ version: 2, settings, entries: [] }) })))
    .rejects.toBeInstanceOf(BackupError)
  expect(await countEntries(db)).toBe(2)
  expect(await getSettings(db)).toEqual(settings)
})

test('daysSinceBackup', () => {
  expect(daysSinceBackup(undefined, '2026-12-01')).toBeNull()
  expect(daysSinceBackup('2026-11-24', '2026-12-01')).toBe(7)
})
