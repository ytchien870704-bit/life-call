import { copy } from '../copy'
import { toLocalDate } from '../calc'
import { validateRemotePeriod } from '../validate'
import type { RemotePeriod, Settings } from '../types'
import { h } from './dom'

export interface SettingsFormInput {
  birthYear?: string; age?: string // 二擇一，兩者都有時用 birthYear
  meetingsPerYear: string; endAge: string; remotePeriods: RemotePeriod[]
}

type ParseResult = { ok: true; settings: Settings } | { ok: false; error: string }

const num = (s: string | undefined) => (s === undefined || s.trim() === '' ? NaN : Number(s.trim()))

export function parseSettingsForm(f: SettingsFormInput, today: string): ParseResult {
  const thisYear = Number(today.slice(0, 4))
  const by = num(f.birthYear)
  const age = num(f.age)
  const birthYear = Number.isFinite(by) ? by : thisYear - age
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > thisYear) return { ok: false, error: copy.errBirth }

  const meetingsPerYear = num(f.meetingsPerYear)
  if (!Number.isFinite(meetingsPerYear) || meetingsPerYear <= 0) return { ok: false, error: copy.errMeetings }

  const endAge = num(f.endAge)
  if (!Number.isInteger(endAge) || endAge <= 0) return { ok: false, error: copy.errEndAge }

  for (const p of f.remotePeriods) {
    if (!p.start || !p.end) return { ok: false, error: copy.errRemote }
    const r = validateRemotePeriod(p)
    if (!r.ok) return r
  }

  return {
    ok: true,
    settings: {
      personId: 'mom', personName: '媽媽', birthYear, meetingsPerYear, endAge,
      remotePeriods: f.remotePeriods.map((p) => ({ start: p.start, end: p.end })),
    },
  }
}

function field(label: string, input: HTMLInputElement, hint?: string): HTMLElement {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input,
    hint ? h('span', { class: 'field-hint' }, hint) : null)
}

/** current 為 undefined 時就是首次設定 */
export function renderSettingsForm(
  root: HTMLElement, current: Settings | undefined, onSave: (s: Settings) => void, today?: string,
): void {
  const todayStr = today ?? toLocalDate(new Date())
  const birthYear = h('input', { name: 'birthYear', type: 'number', inputmode: 'numeric', min: '1900', max: todayStr.slice(0, 4) })
  const age = h('input', { name: 'age', type: 'number', inputmode: 'numeric', min: '0' })
  const meetings = h('input', { name: 'meetingsPerYear', type: 'number', inputmode: 'decimal', min: '0' })
  const endAge = h('input', { name: 'endAge', type: 'number', inputmode: 'numeric', min: '1' })
  birthYear.value = current ? String(current.birthYear) : ''
  meetings.value = current ? String(current.meetingsPerYear) : ''
  endAge.value = String(current?.endAge ?? 85)

  const rows = h('div', { class: 'remote-rows' })
  const addRow = (p?: RemotePeriod) => {
    const start = h('input', { type: 'date', name: 'remoteStart' })
    const end = h('input', { type: 'date', name: 'remoteEnd' })
    start.value = p?.start ?? ''
    end.value = p?.end ?? ''
    const remove = h('button', { type: 'button', class: 'link' }, copy.removeRemote)
    const row = h('div', { class: 'remote-row' },
      h('label', {}, h('span', { class: 'field-label' }, copy.remoteStart), start),
      h('label', {}, h('span', { class: 'field-label' }, copy.remoteEnd), end), remove)
    remove.addEventListener('click', () => row.remove())
    rows.append(row)
  }
  current?.remotePeriods.forEach(addRow)
  const addBtn = h('button', { type: 'button', class: 'link' }, copy.addRemote)
  addBtn.addEventListener('click', () => addRow())

  const error = h('p', { class: 'error', role: 'alert' })
  const form = h('form', { class: 'settings-form', novalidate: true },
    h('h1', {}, current ? copy.settingsTitle : copy.onboardingTitle),
    field(copy.birthYearLabel, birthYear), field(copy.ageLabel, age),
    field(copy.meetingsLabel, meetings, copy.meetingsHint),
    field(copy.endAgeLabel, endAge, copy.endAgeHint),
    h('fieldset', {}, h('legend', {}, copy.remoteTitle), h('p', { class: 'field-hint' }, copy.remoteHint), rows, addBtn),
    error,
    h('button', { type: 'submit', class: 'primary' }, copy.save))

  form.addEventListener('submit', (ev) => {
    ev.preventDefault()
    const remotePeriods = [...rows.querySelectorAll('.remote-row')].map((r) => ({
      start: (r.querySelector('[name=remoteStart]') as HTMLInputElement).value,
      end: (r.querySelector('[name=remoteEnd]') as HTMLInputElement).value,
    }))
    const res = parseSettingsForm({ birthYear: birthYear.value, age: age.value, meetingsPerYear: meetings.value,
      endAge: endAge.value, remotePeriods }, todayStr)
    if (!res.ok) { error.textContent = res.error; return }
    error.textContent = ''
    const saved: Settings = { ...res.settings, startDate: current?.startDate ?? todayStr }
    if (current?.lastBackupAt) saved.lastBackupAt = current.lastBackupAt
    onSave(saved)
  })

  root.append(form)
}
