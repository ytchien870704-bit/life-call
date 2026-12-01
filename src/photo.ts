import type { StoredPhoto } from './types'

export function fitWithin(w: number, h: number, max = 1600): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h))
  return { w: Math.round(w * scale), h: Math.round(h * scale) }
}

/** 瀏覽器專用：壓成長邊最多 1600px 的 JPEG（品質 0.85） */
export async function compressImage(file: Blob): Promise<StoredPhoto> {
  const bitmap = await createImageBitmap(file)
  const { w, h } = fitWithin(bitmap.width, bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.85))
  return { type: 'image/jpeg', data: await blob.arrayBuffer() }
}
