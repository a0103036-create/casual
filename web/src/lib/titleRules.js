// 월 → 행사 타이틀 계산. 화면과 분리된 순수 함수.
import { MONTH_RULES } from '../config/seasonRules.js'

// 예: "벚꽃 나들이 · 포근한 날씨 기획전"
export function buildMonthTitle(month) {
  const { theme, weather } = MONTH_RULES[month]
  return `${theme} · ${weather} 기획전`
}

export function buildYearTitles() {
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1
    return { month, title: buildMonthTitle(month) }
  })
}
