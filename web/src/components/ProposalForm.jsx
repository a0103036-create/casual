import { useEffect, useRef, useState } from 'react'

const EMPTY = { partner: '', title: '', note: '' }

// 제안 월은 App이 가진다(월 칸 클릭과 같은 값을 써야 해서).
// focusSignal이 바뀌면 파트너사명 칸에 커서를 둔다(월 칸을 눌렀을 때).
// onAdd(input) → { ok, missing? }. 성공하면 월만 남기고 입력 칸을 비운다.
export default function ProposalForm({ month, onMonthChange, onAdd, focusSignal }) {
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const partnerRef = useRef(null)

  useEffect(() => {
    if (focusSignal > 0) partnerRef.current?.focus()
  }, [focusSignal])

  const change = (key) => (e) => setForm({ ...form, [key]: e.target.value })

  function submit(e) {
    e.preventDefault()
    const result = onAdd({ ...form, month })
    if (result.ok) {
      setForm(EMPTY)
      setError('')
      partnerRef.current?.focus()
    } else {
      setError(`${result.missing.join(', ')}을(를) 입력해 주세요.`)
    }
  }

  return (
    <form className="proposal-form" onSubmit={submit} noValidate>
      <label>파트너사명
        <input ref={partnerRef} value={form.partner} onChange={change('partner')} />
      </label>
      <label>제안 월
        <select value={month} onChange={(e) => onMonthChange(e.target.value ? Number(e.target.value) : '')}>
          <option value="">선택</option>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>{i + 1}월</option>
          ))}
        </select>
      </label>
      <label>행사명
        <input value={form.title} onChange={change('title')} />
      </label>
      <label>설명 (선택)
        <input value={form.note} onChange={change('note')} />
      </label>
      <button type="submit" className="btn">제안 추가</button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  )
}
