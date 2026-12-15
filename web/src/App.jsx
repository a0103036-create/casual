import './App.css'
import { useState } from 'react'
import YearCalendar from './components/YearCalendar.jsx'
import ProposalForm from './components/ProposalForm.jsx'
import { loadProposals, addProposal, saveProposals, countByMonth } from './lib/proposalStore.js'
import { downloadProposalsXlsx } from './lib/exportXlsx.js'

export default function App() {
  const [initial] = useState(loadProposals)
  const [year] = useState(() => new Date().getFullYear())
  const [proposals, setProposals] = useState(initial.list)
  const [selectedMonth, setSelectedMonth] = useState('')
  const [focusSignal, setFocusSignal] = useState(0)
  const [exportError, setExportError] = useState('')
  const counts = countByMonth(proposals)

  // 월 칸을 누르면 그 월을 고르고 입력 칸으로 커서를 보낸다
  function handleSelectMonth(month) {
    setSelectedMonth(month)
    setFocusSignal((n) => n + 1)
  }

  async function handleDownload() {
    try {
      setExportError('')
      await downloadProposalsXlsx(proposals)
    } catch (err) {
      console.error('엑셀 파일 만들기 실패:', err)
      setExportError('엑셀 파일을 만들지 못했습니다. 다시 시도해 주세요.')
    }
  }

  function handleAdd(input) {
    const result = addProposal(proposals, input)
    if (result.ok) {
      saveProposals(result.list)
      setProposals(result.list)
    }
    return result
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="brand">
          <span className="brand-en" aria-hidden="true">Casual Season Calendar</span>
          <span className="brand-ko">캐주얼 시즌 캘린더</span>
        </h1>
        <div className="download">
          {proposals.length === 0 && <span className="hint">내려받을 제안이 없습니다.</span>}
          <button type="button" className="btn" onClick={handleDownload} disabled={proposals.length === 0}>
            엑셀 다운로드
          </button>
        </div>
      </header>
      {exportError && <p className="form-error" role="alert">{exportError}</p>}
      <main>
        <YearCalendar
          year={year}
          counts={counts}
          selectedMonth={selectedMonth}
          onSelect={handleSelectMonth}
        />
        <section className="proposals" aria-labelledby="proposal-heading">
          <h2 id="proposal-heading">
            {selectedMonth ? `${selectedMonth}월 행사 제안` : '파트너사 행사 제안'}
          </h2>
          {initial.recovered && (
            <p className="notice" role="status">저장된 제안을 읽지 못해 예시 데이터로 되돌렸습니다.</p>
          )}
          <ProposalForm
            month={selectedMonth}
            onMonthChange={setSelectedMonth}
            onAdd={handleAdd}
            focusSignal={focusSignal}
          />
        </section>
      </main>
    </div>
  )
}
