import { test, expect } from 'vitest'
import { fitWithin } from '../src/photo'

test('橫圖縮到長邊 1600', () => expect(fitWithin(4032, 3024)).toEqual({ w: 1600, h: 1200 }))
test('直圖縮到長邊 1600', () => expect(fitWithin(3024, 4032)).toEqual({ w: 1200, h: 1600 }))
test('小圖不放大', () => expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 }))
