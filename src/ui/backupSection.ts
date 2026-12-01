import { copy } from '../copy'
import { BackupError, type ParsedBackup } from '../backup'
import { h } from './dom'

export interface BackupDeps {
  backupDays: number | null
  currentCount: number
  prepareExport(): Promise<{ blob: Blob; filename: string }>
  /** 必須在點擊當下呼叫（iOS 分享選單需要使用者手勢）；取消時丟 AbortError */
  shareFile(file: File): Promise<void>
  markBackedUp(): Promise<void>
  parseImport(file: Blob): Promise<ParsedBackup>
  commitImport(p: ParsedBackup): Promise<void>
  onImported(): void
}

export function renderBackupSection(root: HTMLElement, d: BackupDeps): void {
  const hint = h('p', { class: 'field-hint' }, copy.backupHint(d.backupDays))
  const message = h('p', { class: 'backup-message', role: 'status' })
  const actions = h('div', { class: 'row' })

  const exportBtn = h('button', { type: 'button', class: 'secondary' }, copy.exportButton)
  const importLabel = h('label', { for: 'import-input', class: 'button secondary' }, copy.importButton)
  const importInput = h('input', { type: 'file', accept: '.zip,application/zip', class: 'visually-hidden', id: 'import-input' })
  const resetActions = () => actions.replaceChildren(exportBtn, importLabel)

  // 第一步：整理備份檔（可能要幾秒）
  exportBtn.addEventListener('click', async () => {
    exportBtn.disabled = true
    message.textContent = copy.exportPreparing
    let file: File
    try {
      const { blob, filename } = await d.prepareExport()
      file = new File([blob], filename, { type: 'application/zip' })
    } catch (err) {
      console.error(err)
      message.textContent = copy.exportError
      exportBtn.disabled = false
      return
    }
    exportBtn.disabled = false
    // 第二步：在新的一次點擊裡同步呼叫分享
    const shareBtn = h('button', { type: 'button', class: 'primary' }, copy.shareBackup)
    shareBtn.addEventListener('click', () => {
      shareBtn.disabled = true
      d.shareFile(file).then(async () => {
        await d.markBackedUp()
        message.textContent = copy.exportDone
        hint.textContent = copy.backupHint(0)
        resetActions()
      }, (err: unknown) => {
        shareBtn.disabled = false
        message.textContent = (err as DOMException)?.name === 'AbortError' ? copy.exportReady : copy.exportError
      })
    })
    message.textContent = copy.exportReady
    actions.replaceChildren(shareBtn)
  })

  importInput.addEventListener('change', async () => {
    const f = importInput.files?.[0]
    importInput.value = ''
    if (!f) return
    let parsed: ParsedBackup
    try {
      parsed = await d.parseImport(f)
    } catch (err) {
      if (!(err instanceof BackupError)) console.error(err)
      message.textContent = copy.importError
      return
    }
    const yes = h('button', { type: 'button', class: 'primary' }, copy.importYes)
    const no = h('button', { type: 'button', class: 'secondary' }, copy.importNo)
    no.addEventListener('click', () => { message.textContent = ''; resetActions() })
    yes.addEventListener('click', async () => {
      yes.disabled = true
      try {
        await d.commitImport(parsed)
      } catch (err) {
        console.error(err)
        message.textContent = copy.importError
        resetActions()
        return
      }
      message.textContent = copy.importDone
      d.onImported()
    })
    message.textContent = copy.importConfirm(parsed.settings.lastBackupAt, parsed.entries.length, d.currentCount)
    actions.replaceChildren(no, yes)
  })

  resetActions()
  root.append(h('section', { class: 'backup' }, h('h2', {}, copy.backupTitle), hint, actions, importInput, message))
}
