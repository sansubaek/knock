/** 브라우저에서 CSV 파일로 저장한다. 엑셀이 수식으로 읽지 않게 따옴표로 감싸고, 한글이 깨지지 않게 BOM을 붙인다. */
export function saveCsv(name: string, rows: (string | number)[][]) {
  const csv = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** 인쇄 파일 생성기(make_units.py)가 읽는 칸 이름. 바꾸면 생성기도 같이 바꾼다. */
export const MAKE_HEAD = ['주문번호', '케이스번호', '디자인', '기종', '종류', 'QR_ID']
