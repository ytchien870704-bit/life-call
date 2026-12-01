import { copy } from '../copy'
import { compressImage } from '../photo'
import { validateEntry } from '../validate'
import type { Entry, StoredPhoto } from '../types'
import { h } from './dom'
import { photoUrl } from './photoUrl'

export function renderEntryForm(
  root: HTMLElement, today: string, existing: Entry | undefined,
  handlers: { onSave(e: Entry): void; onDelete?(id: string): void; onCancel(): void },
): void {
  let photo: StoredPhoto | undefined = existing?.photo
  let busy = false

  const date = h('input', { type: 'date', name: 'date', max: today, required: true })
  date.value = existing?.date ?? today
  const text = h('textarea', { name: 'text', rows: '4', placeholder: copy.textPlaceholder })
  text.value = existing?.text ?? ''

  const fileInput = h('input', { type: 'file', name: 'photo', accept: 'image/*', class: 'visually-hidden', id: 'photo-input' })
  const preview = h('div', { class: 'photo-preview' })
  const showPreview = () => {
    preview.replaceChildren()
    if (!photo) {
      preview.append(h('label', { for: 'photo-input', class: 'photo-pick' }, copy.addPhoto))
      return
    }
    const remove = h('button', { type: 'button', class: 'link' }, copy.removePhoto)
    remove.addEventListener('click', () => { photo = undefined; fileInput.value = ''; showPreview() })
    preview.append(h('img', { src: photoUrl(photo), alt: copy.photoAlt }), remove)
  }
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    if (!file) return
    busy = true
    try { photo = await compressImage(file) } finally { busy = false }
    showPreview()
  })
  showPreview()

  const error = h('p', { class: 'error', role: 'alert' })
  const cancel = h('button', { type: 'button', class: 'secondary' }, copy.cancel)
  cancel.addEventListener('click', () => handlers.onCancel())

  let deleteArea: HTMLElement | null = null
  if (existing && handlers.onDelete) {
    const onDelete = handlers.onDelete
    deleteArea = h('div', { class: 'delete-area' })
    const askBtn = h('button', { type: 'button', class: 'link danger-quiet' }, copy.deleteEntry)
    askBtn.addEventListener('click', () => {
      const yes = h('button', { type: 'button', class: 'secondary' }, copy.deleteYes)
      const no = h('button', { type: 'button', class: 'secondary' }, copy.deleteNo)
      yes.addEventListener('click', () => onDelete(existing.id))
      no.addEventListener('click', () => deleteArea!.replaceChildren(askBtn))
      deleteArea!.replaceChildren(h('p', {}, copy.deleteConfirm), h('div', { class: 'row' }, no, yes))
    })
    deleteArea.append(askBtn)
  }

  const form = h('form', { class: 'entry-form', novalidate: true },
    h('h1', {}, existing ? copy.entryTitleEdit : copy.entryTitleNew),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, copy.dateLabel), date),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, copy.textLabel), text),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, copy.photoLabel), fileInput, preview),
    error,
    h('div', { class: 'row' }, cancel, h('button', { type: 'submit', class: 'primary' }, copy.save)),
    deleteArea)

  form.addEventListener('submit', (ev) => {
    ev.preventDefault()
    if (busy) return
    const trimmed = text.value.trim()
    const res = validateEntry({ date: date.value, text: trimmed, photo }, today)
    if (!res.ok) { error.textContent = res.error; return }
    const entry: Entry = {
      id: existing?.id ?? crypto.randomUUID(), personId: 'mom', date: date.value,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    }
    if (trimmed) entry.text = trimmed
    if (photo) entry.photo = photo
    handlers.onSave(entry)
  })

  root.append(form)
}
