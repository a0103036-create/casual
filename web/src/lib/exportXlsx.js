// 제안 목록을 .xlsx로 만들어 내려받는다. exceljs는 누를 때만 불러온다.
export async function downloadProposalsXlsx(list) {
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('파트너사 제안')
  sheet.columns = [
    { header: '번호', key: 'no', width: 8 },
    { header: '파트너사', key: 'partner', width: 20 },
    { header: '제안 월', key: 'month', width: 10 },
    { header: '행사명', key: 'title', width: 30 },
    { header: '설명', key: 'note', width: 40 },
  ]
  list.forEach((p, i) => {
    sheet.addRow({ no: i + 1, partner: p.partner, month: p.month, title: p.title, note: p.note })
  })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'season-proposals.xlsx'
  a.click()
  URL.revokeObjectURL(url)
}
