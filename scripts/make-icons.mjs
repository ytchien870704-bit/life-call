// 產生 app 圖示：溫暖底色上兩個交疊的圓（兩個人相聚），不用文字
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const BG = [242, 230, 214], A = [196, 140, 106], B = [143, 165, 140]
const circles = [ // cx, cy, r（以 0..1 比例）, color, alpha
  { cx: 0.43, cy: 0.50, r: 0.22, c: A, a: 1 },
  { cx: 0.63, cy: 0.54, r: 0.16, c: B, a: 0.9 },
]

function crc32(buf) {
  let c, crc = 0xffffffff
  for (const b of buf) { c = (crc ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c }
  return (crc ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(size) {
  const SS = 4, raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0]
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const px = (x + (sx + 0.5) / SS) / size, py = (y + (sy + 0.5) / SS) / size
        let col = [...BG]
        for (const k of circles) if ((px - k.cx) ** 2 + (py - k.cy) ** 2 <= k.r ** 2)
          col = col.map((v, i) => v * (1 - k.a) + k.c[i] * k.a)
        col.forEach((v, i) => (acc[i] += v))
      }
      const o = y * (size * 3 + 1) + 1 + x * 3
      acc.forEach((v, i) => (raw[o + i] = Math.round(v / (SS * SS))))
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]])
  writeFileSync(`public/${name}`, png(size))
