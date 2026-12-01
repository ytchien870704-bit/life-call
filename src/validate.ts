import { copy } from './copy'
import type { RemotePeriod, StoredPhoto } from './types'

export type Result = { ok: true } | { ok: false; error: string }

export function validateEntry(input: { date: string; text?: string; photo?: StoredPhoto }, today: string): Result {
  if (!input.text?.trim() && !input.photo) return { ok: false, error: copy.errEmpty }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return { ok: false, error: copy.errDate }
  if (input.date > today) return { ok: false, error: copy.errFuture }
  return { ok: true }
}

export function validateRemotePeriod(p: RemotePeriod): Result {
  if (p.end < p.start) return { ok: false, error: copy.errRemote }
  return { ok: true }
}
