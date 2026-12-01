import JSZip from 'jszip'
import { getSettings, listEntries, replaceAll, saveSettings, type AppDb } from './db'
import { daysBetween, toLocalDate } from './calc'
import type { Entry, RemotePeriod, Settings } from './types'

export class BackupError extends Error {
  constructor(message = 'invalid backup') {
    super(message)
    this.name = 'BackupError'
  }
}

type BackupEntry = Omit<Entry, 'photo'> & { photoFile?: string }
interface BackupData { version: 1; settings: Settings; entries: BackupEntry[] }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export async function exportBackup(db: AppDb, now: Date): Promise<{ blob: Blob; filename: string }> {
  const today = toLocalDate(now)
  const current = await getSettings(db)
  if (!current) throw new Error('no settings to back up')
  const settings: Settings = { ...current, lastBackupAt: today }

  const zip = new JSZip()
  const entries: BackupEntry[] = (await listEntries(db)).map(({ photo, ...rest }) => {
    if (!photo) return rest
    const photoFile = `photos/${rest.id}.jpg`
    zip.file(photoFile, photo.data)
    return { ...rest, photoFile }
  })
  const data: BackupData = { version: 1, settings, entries }
  zip.file('data.json', JSON.stringify(data, null, 2))

  const bytes = await zip.generateAsync({ type: 'uint8array' })
  return { blob: new Blob([bytes as BlobPart], { type: 'application/zip' }), filename: `人生BBCall備份-${today}.zip` }
}

/** 備份檔真的交出去（分享成功）之後才呼叫 */
export async function markBackedUp(db: AppDb, now: Date): Promise<void> {
  const current = await getSettings(db)
  if (current) await saveSettings(db, { ...current, lastBackupAt: toLocalDate(now) })
}

export interface ParsedBackup { settings: Settings; entries: Entry[] }

const isStr = (v: unknown): v is string => typeof v === 'string'
const isDate = (v: unknown): v is string => isStr(v) && DATE_RE.test(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isPosInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0

function checkSettings(s: any): Settings {
  const ok = s && s.personId === 'mom' && isStr(s.personName) && isPosInt(s.birthYear) && isNum(s.meetingsPerYear) && s.meetingsPerYear > 0
    && isPosInt(s.endAge) && Array.isArray(s.remotePeriods)
    && s.remotePeriods.every((p: any) => p && isDate(p.start) && isDate(p.end))
    && (s.lastBackupAt === undefined || isDate(s.lastBackupAt))
    && (s.startDate === undefined || isDate(s.startDate))
  if (!ok) throw new BackupError('bad settings')
  const out: Settings = {
    personId: 'mom', personName: s.personName, birthYear: s.birthYear, meetingsPerYear: s.meetingsPerYear,
    endAge: s.endAge, remotePeriods: s.remotePeriods.map((p: RemotePeriod) => ({ start: p.start, end: p.end })),
  }
  if (s.lastBackupAt !== undefined) out.lastBackupAt = s.lastBackupAt
  if (s.startDate !== undefined) out.startDate = s.startDate
  return out
}

/** 先完整解析並驗證，全部成功後才寫入資料庫；任何問題都丟 BackupError 且不動資料庫 */
export async function importBackup(db: AppDb, file: Blob): Promise<void> {
  await commitBackup(db, await parseBackup(file))
}

export async function commitBackup(db: AppDb, p: ParsedBackup): Promise<void> {
  await replaceAll(db, p.settings, p.entries)
}

/** 只解析、驗證並讀出照片，不碰資料庫 */
export async function parseBackup(file: Blob): Promise<ParsedBackup> {
  let zip: JSZip
  let data: any
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer())
    const json = zip.file('data.json')
    if (!json) throw new BackupError('missing data.json')
    data = JSON.parse(await json.async('string'))
  } catch (e) {
    throw e instanceof BackupError ? e : new BackupError('unreadable file')
  }
  if (!data || data.version !== 1 || !Array.isArray(data.entries)) throw new BackupError('bad version')

  const settings = checkSettings(data.settings)
  const ids = new Set<string>()
  const entries: Entry[] = []
  for (const raw of data.entries) {
    const ok = raw && isStr(raw.id) && !ids.has(raw.id) && raw.personId === 'mom' && isDate(raw.date)
      && isStr(raw.createdAt) && (raw.text === undefined || isStr(raw.text))
      && (raw.photoFile === undefined || isStr(raw.photoFile))
    if (!ok) throw new BackupError('bad entry')
    ids.add(raw.id)
    const e: Entry = { id: raw.id, personId: 'mom', date: raw.date, createdAt: raw.createdAt }
    if (raw.text !== undefined) e.text = raw.text
    if (raw.photoFile !== undefined) {
      const f = zip.file(raw.photoFile)
      if (!f) throw new BackupError('missing photo')
      e.photo = { type: 'image/jpeg', data: await f.async('arraybuffer') }
    }
    entries.push(e)
  }
  return { settings, entries }
}

export function daysSinceBackup(lastBackupAt: string | undefined, today: string): number | null {
  return lastBackupAt === undefined ? null : daysBetween(lastBackupAt, today)
}
