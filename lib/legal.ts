import 'server-only'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { BIZ, SHOP_OPEN } from '@/lib/shop/shop-catalog'

/**
 * 약관과 처리방침에 들어가는 값. 공개하기 전에 여기만 채우면 된다.
 * 비어 있는 값이 든 줄은 화면에 나오지 않는다. "[ ]" 같은 빈칸이 손님에게 보이는 일을 막는다.
 */
export const LEGAL: Record<string, string> = {
  시행일: '',
  '문의 이메일': BIZ.email || 'hello.knock.team@gmail.com',
  '데이터베이스 위치': '대한민국(서울)', // Supabase 프로젝트 설정의 Region 이 ap-northeast-2 인지 공개 전에 한 번 본다
  '메일 발송 업체': '', // Supabase > Authentication > SMTP 에 실제로 켜 둔 업체. Gmail 이면 Google LLC
  '메일 업체 연락처': '',
  '메일 업체 나라': '',
  결제대행사: '',
  택배사: '',
  상호: BIZ.name,
  사업자등록번호: BIZ.regNo,
  통신판매업: BIZ.tongsin,
  주소: BIZ.address,
  전화: BIZ.tel,
}

const OPTIONAL = new Set(['통신판매업'])

export function fillLegal(source: string, open: boolean, values: Record<string, string>) {
  const missing = new Set<string>()
  const out: string[] = []
  let block: string | null = null
  for (const line of source.replace(/\r/g, '').split('\n')) {
    const mark = /^:::(.*)$/.exec(line.trim())
    if (mark) {
      block = mark[1].trim() || null
      continue
    }
    if ((block === '판매' && !open) || (block === '판매전' && open)) continue
    let blank = false
    const text = line.replace(/\{\{([^}]+)\}\}/g, (_, k: string) => {
      const v = (values[k] ?? '').trim()
      if (!v) {
        blank = true
        if (!OPTIONAL.has(k)) missing.add(k)
      }
      return v
    })
    if (!blank) out.push(text)
  }
  return { text: out.join('\n'), missing: [...missing] }
}

export function legalDoc(name: 'terms' | 'privacy') {
  const source = readFileSync(path.join(process.cwd(), 'content', `${name}.md`), 'utf8')
  const { text, missing } = fillLegal(source, SHOP_OPEN, LEGAL)
  if (missing.length) console.warn(`[약관] content/${name}.md 에 아직 안 채운 값: ${missing.join(', ')} (lib/legal.ts)`)
  return text
}

/** 동의 기록에 남길 판 이름. 글자가 하나라도 바뀌면 달라진다. 예) 2027-01-10 3fa9c1d2 */
export function legalVersion(name: 'terms' | 'privacy') {
  const hash = createHash('sha256').update(legalDoc(name)).digest('hex').slice(0, 8)
  return `${LEGAL['시행일'] || '초안'} ${hash}`
}
