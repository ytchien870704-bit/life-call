import { copy } from '../copy'
import { isInRemote } from '../calc'
import type { Entry, RemotePeriod } from '../types'
import { h } from './dom'
import { photoUrl } from './photoUrl'

export interface HomeState {
  remaining: number; entryCount: number; entries: Entry[]; remotePeriods: RemotePeriod[]; backupDays: number | null
  showInstallHint?: boolean
}

function formatDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number)
  return `${y} 年 ${m} 月 ${day} 日`
}

function entryItem(e: Entry, remote: boolean, onEdit: (e: Entry) => void): HTMLElement {
  const item = h('li', { class: 'entry', 'data-entry-id': e.id, role: 'button', tabindex: '0' },
    h('div', { class: 'entry-meta' },
      h('time', { datetime: e.date }, formatDate(e.date)),
      remote ? h('span', { class: 'badge' }, copy.remoteBadge) : null),
    e.photo ? h('img', { class: 'entry-photo', src: photoUrl(e.photo), alt: copy.photoAlt, loading: 'lazy' }) : null,
    e.text ? h('p', { class: 'entry-text' }, e.text) : null)
  item.addEventListener('click', () => onEdit(e))
  item.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') onEdit(e) })
  return item
}

export function renderHome(
  root: HTMLElement, st: HomeState, handlers: { onAdd(): void; onEdit(e: Entry): void; onSettings(): void },
): void {
  const settingsBtn = h('button', { type: 'button', class: 'link settings-btn' }, copy.settingsButton)
  settingsBtn.addEventListener('click', () => handlers.onSettings())

  const hero = st.remaining > 0
    ? h('section', { class: 'hero' },
        h('p', { class: 'headline' }, copy.headline),
        h('p', { class: 'number' }, h('span', { class: 'big' }, st.remaining.toLocaleString('zh-TW')),
          h('span', { class: 'unit' }, copy.unit)))
    : h('section', { class: 'hero' }, h('p', { class: 'zero' }, copy.zeroState))

  const addBtn = h('button', { type: 'button', class: 'primary add-btn' }, copy.addButton)
  addBtn.addEventListener('click', () => handlers.onAdd())

  const list = h('ol', { class: 'timeline' },
    ...st.entries.map((e) => entryItem(e, isInRemote(e.date, st.remotePeriods), handlers.onEdit)))

  root.append(h('main', { class: 'home' },
    st.showInstallHint ? h('p', { class: 'install-hint', role: 'note' }, copy.installHint) : null,
    h('header', { class: 'top' }, settingsBtn),
    hero,
    h('p', { class: 'count' }, copy.entryCount(st.entryCount)),
    addBtn,
    st.entries.length ? h('h2', { class: 'timeline-title' }, copy.timelineTitle) : null,
    list,
    h('footer', { class: 'backup-hint' }, copy.backupHint(st.backupDays))))
}
