import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Entry, Settings } from './types'

interface LifeCallSchema extends DBSchema {
  settings: { key: string; value: Settings }
  entries: { key: string; value: Entry; indexes: { date: string } }
}

export type AppDb = IDBPDatabase<LifeCallSchema>

export function openAppDb(name = 'life-call'): Promise<AppDb> {
  return openDB<LifeCallSchema>(name, 1, {
    upgrade(db) {
      db.createObjectStore('settings', { keyPath: 'personId' })
      db.createObjectStore('entries', { keyPath: 'id' }).createIndex('date', 'date')
    },
  })
}

export function getSettings(db: AppDb): Promise<Settings | undefined> {
  return db.get('settings', 'mom')
}

export async function saveSettings(db: AppDb, s: Settings): Promise<void> {
  await db.put('settings', s)
}

export async function addEntry(db: AppDb, e: Entry): Promise<void> {
  await db.add('entries', e)
}

export async function updateEntry(db: AppDb, e: Entry): Promise<void> {
  await db.put('entries', e)
}

export async function deleteEntry(db: AppDb, id: string): Promise<void> {
  await db.delete('entries', id)
}

/** date 新→舊，同日 createdAt 新→舊 */
export async function listEntries(db: AppDb): Promise<Entry[]> {
  const all = await db.getAll('entries')
  return all.sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0)
}

export function countEntries(db: AppDb): Promise<number> {
  return db.count('entries')
}

/** 單一 transaction 清空再寫入 */
export async function replaceAll(db: AppDb, s: Settings, entries: Entry[]): Promise<void> {
  const tx = db.transaction(['settings', 'entries'], 'readwrite')
  const settingsStore = tx.objectStore('settings')
  const entryStore = tx.objectStore('entries')
  await Promise.all([
    settingsStore.clear(),
    entryStore.clear(),
    settingsStore.put(s),
    ...entries.map((e) => entryStore.put(e)),
    tx.done,
  ])
}
