import { copy } from './copy'
import type { RemotePeriod, StoredPhoto } from './types'

export type Result = { ok: true } | { ok: false; error: string }

export function validateEntry(input: { date: string; text?: string; photo?: StoredPhoto }, today: string): Result {
  if (!input.text?.trim() && !input.photo) return { ok: false, error: copy.errEmpty }
  if (input.date > today) return { ok: false, error: copy.errFuture }
  return { ok: true }
}

export function validateRemotePeriod(p: RemotePeriod): Result {
  if (p.end < p.start) return { ok: false, error: copy.errRemote }
  return { ok: true }
}
