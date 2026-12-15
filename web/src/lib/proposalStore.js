// 파트너사 제안 저장·검사. 저장소는 브라우저 localStorage.
import { MOCK_PROPOSALS } from '../data/mockProposals.js'

export const STORAGE_KEY = 'season-calendar.proposals'

export function saveProposals(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
}

// 저장값이 없으면 목업으로 채운다. 깨져 있으면 목업으로 되돌리고 recovered를 true로 알린다.
export function loadProposals() {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw !== null) {
    try {
      const list = JSON.parse(raw)
      if (Array.isArray(list)) return { list, recovered: false }
      throw new Error('제안 목록이 배열이 아닙니다')
    } catch (err) {
      console.error('저장된 제안을 읽지 못했습니다:', err)
      saveProposals(MOCK_PROPOSALS)
      return { list: [...MOCK_PROPOSALS], recovered: true }
    }
  }
  saveProposals(MOCK_PROPOSALS)
  return { list: [...MOCK_PROPOSALS], recovered: false }
}

// 월별 제안 건수. 표 대신 월 칸에 "제안 N건"으로 보여주려고 센다.
export function countByMonth(list) {
  const counts = {}
  for (let m = 1; m <= 12; m++) counts[m] = 0
  for (const p of list) {
    if (counts[p.month] !== undefined) counts[p.month] += 1
  }
  return counts
}

// 필수값(파트너사명, 제안 월, 행사명)을 검사하고 목록 맨 아래에 추가한다.
export function addProposal(list, input) {
  const partner = String(input.partner ?? '').trim()
  const title = String(input.title ?? '').trim()
  const month = Number(input.month)
  const missing = []
  if (!partner) missing.push('파트너사명')
  if (!(month >= 1 && month <= 12)) missing.push('제안 월')
  if (!title) missing.push('행사명')
  if (missing.length) return { ok: false, missing }

  const nextNum = list.reduce((max, p) => Math.max(max, Number(String(p.id).replace('p-', '')) || 0), 0) + 1
  const proposal = { id: `p-${nextNum}`, partner, month, title, note: String(input.note ?? '').trim() }
  return { ok: true, list: [...list, proposal] }
}
