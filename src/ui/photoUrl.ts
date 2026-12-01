import type { StoredPhoto } from '../types'

let live: string[] = []

/** 把存起來的照片變成可以顯示的網址；revokeAll 在重畫畫面前呼叫 */
export function photoUrl(p: StoredPhoto): string {
  const url = URL.createObjectURL(new Blob([p.data], { type: p.type }))
  live.push(url)
  return url
}

export function revokeAll(): void {
  live.forEach((u) => URL.revokeObjectURL(u))
  live = []
}
