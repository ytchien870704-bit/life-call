import { test, expect } from 'vitest'
import { isStandalone } from '../src/standalone'

const mm = (matches: boolean) => () => ({ matches }) as MediaQueryList

test('iOS navigator.standalone 為 true → 主畫面模式', () =>
  expect(isStandalone({ standalone: true }, mm(false))).toBe(true))
test('display-mode standalone 成立 → 主畫面模式', () =>
  expect(isStandalone({}, mm(true))).toBe(true))
test('兩者都不成立 → 不是主畫面模式', () =>
  expect(isStandalone({ standalone: false }, mm(false))).toBe(false))
