import './style.css'
import { copy } from './copy'
import { remainingMeetings, toLocalDate } from './calc'
import {
  addEntry, countEntries, deleteEntry, getSettings, listEntries, openAppDb, saveSettings, updateEntry, type AppDb,
} from './db'
import { BackupError, daysSinceBackup, exportBackup, importBackup } from './backup'
import { renderHome } from './ui/home'
import { renderEntryForm } from './ui/entryForm'
import { renderSettingsForm } from './ui/settingsForm'
import { h } from './ui/dom'
import { revokeAll } from './ui/photoUrl'
import { isStandalone } from './standalone'
import type { Entry } from './types'

const app = document.querySelector<HTMLElement>('#app')!
const today = () => toLocalDate(new Date())
let screen: 'home' | 'other' = 'other'

function clear(): void {
  revokeAll()
  app.replaceChildren()
  window.scrollTo(0, 0)
}

async function showHome(db: AppDb): Promise<void> {
  const settings = await getSettings(db)
  if (!settings) return showOnboarding(db)
  const [entries, entryCount] = await Promise.all([listEntries(db), countEntries(db)])
  clear()
  screen = 'home'
  renderHome(app, {
    remaining: remainingMeetings(settings, today()),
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

async function shareOrDownload(blob: Blob, filename: string): Promise<void> {
  const file = new File([blob], filename, { type: 'application/zip' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }) } catch (err) {
      if ((err as DOMException).name !== 'AbortError') throw err
    }
    return
  }
  const url = URL.createObjectURL(blob)
  const a = h('a', { href: url, download: filename })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

async function showSettings(db: AppDb): Promise<void> {
  const current = await getSettings(db)
  clear()
  screen = 'other'
  const back = h('button', { type: 'button', class: 'link' }, copy.back)
  back.addEventListener('click', () => showHome(db))
  app.append(h('header', { class: 'top top-left' }, back))
  renderSettingsForm(app, current, async (s) => { await saveSettings(db, s); await showHome(db) }, today())

  const message = h('p', { class: 'backup-message', role: 'status' })
  const exportBtn = h('button', { type: 'button', class: 'secondary' }, copy.exportButton)
  exportBtn.addEventListener('click', async () => {
    const { blob, filename } = await exportBackup(db, new Date())
    await shareOrDownload(blob, filename)
    const s = await getSettings(db)
    message.textContent = copy.backupHint(daysSinceBackup(s?.lastBackupAt, today()))
  })
  const importInput = h('input', { type: 'file', accept: '.zip,application/zip', class: 'visually-hidden', id: 'import-input' })
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0]
    importInput.value = ''
    if (!file) return
    try {
      await importBackup(db, file)
      message.textContent = copy.importDone
      setTimeout(() => showHome(db), 800)
    } catch (err) {
      if (!(err instanceof BackupError)) console.error(err)
      message.textContent = copy.importError
    }
  })
  app.append(h('section', { class: 'backup' },
    h('h2', {}, copy.backupTitle),
    h('p', { class: 'field-hint' }, copy.backupHint(daysSinceBackup(current?.lastBackupAt, today()))),
    h('div', { class: 'row' }, exportBtn, h('label', { for: 'import-input', class: 'button secondary' }, copy.importButton)),
    importInput, message))
}

async function main(): Promise<void> {
  void navigator.storage?.persist?.()
  const db = await openAppDb()
  await showHome(db)
  // 每次回到 app 都重新計算（日子過了數字就會變）
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && screen === 'home') void showHome(db)
  })
}

void main()
