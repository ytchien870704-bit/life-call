/** 是否從 iPhone 主畫面打開（沒有網址列的 app 模式） */
export function isStandalone(
  nav: { standalone?: boolean } = navigator as Navigator & { standalone?: boolean },
  matchMediaFn: (q: string) => MediaQueryList = (q) => window.matchMedia(q),
): boolean {
  return nav.standalone === true || matchMediaFn('(display-mode: standalone)').matches
}
