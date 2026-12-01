import './style.css'
import { copy } from './copy'
import { lifetimeRemaining, toLocalDate } from './calc'
import {
  addEntry, countEntries, deleteEntry, getSettings, listEntries, openAppDb, saveSettings, updateEntry, type AppDb,
} from './db'
import { commitBackup, daysSinceBackup, exportBackup, markBackedUp, parseBackup } from './backup'
import { renderHome } from './ui/home'
import { renderEntryForm } from './ui/entryForm'
import { renderSettingsForm } from './ui/settingsForm'
import { renderBackupSection } from './ui/backupSection'
import { h } from './ui/dom'
import { revokeAll } from './ui/photoUrl'
import { isStandalone } from './standalone'
import type { Entry } from './types'

const app = document.querySelector<HTMLElement>('#app')!
const today = () => toLocalDate(new Date())
let screen: 'home' | 'other' = 'other'
let renderedFor = '' // 首頁是用哪一天算的

function clear(): void {
  revokeAll()
  app.replaceChildren()
  window.scrollTo(0, 0)
}

async function showHome(db: AppDb): Promise<void> {
  let settings = await getSettings(db)
  if (!settings) return showOnboarding(db)
  if (!settings.startDate) { // 舊版設定沒有起算日：從今天開始扣
    settings = { ...settings, startDate: today() }
    await saveSettings(db, settings)
  }
  const [entries, entryCount] = await Promise.all([listEntries(db), countEntries(db)])
  clear()
  screen = 'home'
  renderedFor = today()
  renderHome(app, {
    remaining: lifetimeRemaining(settings, entries.map((e) => e.date), today()),
    entryCount, entries, remotePeriods: settings.remotePeriods,
    backupDays: daysSinceBackup(settings.lastBackupAt, today()),
    showInstallHint: !isStandalone(),
  }, {
    onAdd: () => showEntry(db, undefined),
    onEdit: (e) => showEntry(db, e),
    onSettings: () => showSettings(db),
  })
}

function showOnboarding(db: AppDb): void {
  clear()
  screen = 'other'
  renderSettingsForm(app, undefined, async (s) => { await saveSettings(db, s); await showHome(db) }, today())
}

function showEntry(db: AppDb, existing: Entry | undefined): void {
  clear()
  screen = 'other'
  renderEntryForm(app, today(), existing, {
    onSave: async (e) => { await (existing ? updateEntry(db, e) : addEntry(db, e)); await showHome(db) },
    onDelete: existing ? async (id) => { await deleteEntry(db, id); await showHome(db) } : undefined,
    onCancel: () => showHome(db),
  })
}

/** 必須在點擊當下同步呼叫 navigator.share（iOS 需要使用者手勢） */
function shareOrDownload(file: File): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] })
  const url = URL.createObjectURL(file)
  const a = h('a', { href: url, download: file.name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return Promise.resolve()
}

async function showSettings(db: AppDb): Promise<void> {
  const [current, currentCount] = await Promise.all([getSettings(db), countEntries(db)])
  clear()
  screen = 'other'
  const back = h('button', { type: 'button', class: 'link' }, copy.back)
  back.addEventListener('click', () => showHome(db))
  app.append(h('header', { class: 'top top-left' }, back))
  renderSettingsForm(app, current, async (s) => { await saveSettings(db, s); await showHome(db) }, today())

  renderBackupSection(app, {
    backupDays: daysSinceBackup(current?.lastBackupAt, today()),
    currentCount,
    prepareExport: () => exportBackup(db, new Date()),
    shareFile: shareOrDownload,
    markBackedUp: () => markBackedUp(db, new Date()),
    parseImport: parseBackup,
    commitImport: (p) => commitBackup(db, p),
    onImported: () => setTimeout(() => showHome(db), 800),
  })
}

async function main(): Promise<void> {
  void navigator.storage?.persist?.()
  const db = await openAppDb()
  await showHome(db)
  // 回到 app 時，換日了才重新計算（同一天不重畫，保留捲動位置、不重讀照片）
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && screen === 'home' && renderedFor !== today()) void showHome(db)
  })
}

void main()
