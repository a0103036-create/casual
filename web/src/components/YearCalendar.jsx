import { buildYearTitles } from '../lib/titleRules.js'

// 연도와 12개 월 칸. 월 칸은 버튼이라 누르면 그 월로 제안을 받는다.
const MONTHS = buildYearTitles()
const pad = (n) => String(n).padStart(2, '0')

export default function YearCalendar({ year, counts, selectedMonth, onSelect }) {
  return (
    <section className="calendar-section" aria-labelledby="calendar-heading">
      <div className="hero">
        <h2 id="calendar-heading" className="year">{year}</h2>
        <p className="hero-lead">월을 눌러 파트너사의 행사 제안을 입력하세요</p>
      </div>
      <ol className="calendar">
        {MONTHS.map(({ month, title }) => {
          const selected = month === selectedMonth
          const count = counts[month]
          return (
            <li key={month}>
              <button
                type="button"
                className={`month${selected ? ' is-selected' : ''}`}
                aria-pressed={selected}
                onClick={() => onSelect(month)}
              >
                <span className="month-num" aria-label={`${month}월`}>{pad(month)}</span>
                <span className="month-title">{title}</span>
                {count > 0 && <span className="month-count">제안 {count}건</span>}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
