// @vitest-environment node
import 'fake-indexeddb/auto'
import { test, expect } from 'vitest'
import {
  openAppDb, getSettings, saveSettings, addEntry, updateEntry, deleteEntry,
  listEntries, countEntries, replaceAll,
} from '../src/db'
import type { Entry, Settings } from '../src/types'

const settings: Settings = { personId: 'mom', personName: '媽媽', birthYear: 1971, meetingsPerYear: 52, endAge: 85, remotePeriods: [] }
const entry = (id: string, date: string, createdAt: string, extra: Partial<Entry> = {}): Entry =>
  ({ id, personId: 'mom', date, createdAt, text: id, ...extra })
const fresh = () => openAppDb(crypto.randomUUID())

test('settings 存取', async () => {
  const db = await fresh()
  await saveSettings(db, settings)
  expect(await getSettings(db)).toEqual(settings)
})

test('listEntries 排序', async () => {
  const db = await fresh()
  await addEntry(db, entry('nov', '2026-11-01', '2026-11-01T10:00:00.000Z'))
  await addEntry(db, entry('dec-early', '2026-12-01', '2026-12-01T08:00:00.000Z'))
  await addEntry(db, entry('dec-late', '2026-12-01', '2026-12-01T20:00:00.000Z'))
  expect((await listEntries(db)).map((e) => e.id)).toEqual(['dec-late', 'dec-early', 'nov'])
})

test('照片 ArrayBuffer 能存回來', async () => {
  const db = await fresh()
  await addEntry(db, entry('p', '2026-12-01', '2026-12-01T08:00:00.000Z',
    { photo: { type: 'image/jpeg', data: new Uint8Array([1, 2, 3]).buffer } }))
  const [got] = await listEntries(db)
  expect([...new Uint8Array(got.photo!.data)]).toEqual([1, 2, 3])
})

test('update / delete / count', async () => {
  const db = await fresh()
  await addEntry(db, entry('a', '2026-12-01', '2026-12-01T08:00:00.000Z'))
  await addEntry(db, entry('b', '2026-12-01', '2026-12-01T09:00:00.000Z'))
  await updateEntry(db, entry('a', '2026-12-01', '2026-12-01T08:00:00.000Z', { text: '新的' }))
  expect((await listEntries(db)).find((e) => e.id === 'a')!.text).toBe('新的')
  expect(await countEntries(db)).toBe(2)
  await deleteEntry(db, 'b')
  expect(await countEntries(db)).toBe(1)
})

test('replaceAll 會清掉舊資料', async () => {
  const db = await fresh()
  await saveSettings(db, settings)
  await addEntry(db, entry('a', '2026-12-01', '2026-12-01T08:00:00.000Z'))
  await addEntry(db, entry('b', '2026-12-01', '2026-12-01T09:00:00.000Z'))
  const next = { ...settings, meetingsPerYear: 12 }
  await replaceAll(db, next, [entry('c', '2026-10-01', '2026-10-01T08:00:00.000Z')])
  expect(await countEntries(db)).toBe(1)
  expect(await getSettings(db)).toEqual(next)
})
