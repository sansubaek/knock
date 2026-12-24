import 'server-only'
import { randomUUID } from 'node:crypto'
import { hmacCode, newActivationCode, newQrId } from '@/lib/crypto'
import { DESIGNS, type CaseType } from '@/lib/shop/shop-catalog'
import type { createAdminClient } from '@/lib/supabase/admin'

type Db = ReturnType<typeof createAdminClient>

// 등록권: 카드에 적힌 숫자 6자리. 특정 케이스와 짝이 아니라 아직 등록되지 않은 케이스 하나에 한 번 쓴다.
// 쉬운 번호(123456 등)는 newActivationCode 가 빼고 뽑는다.

/** 띄어쓰기나 줄표를 넣어 적어도 받는다. 숫자 6자리가 아니면 null */
export function normTicket(raw: unknown) {
  const s = String(raw ?? '').normalize('NFKC').replace(/\D/g, '')
  return s.length === 6 ? s : null
}

export const showTicket = (c: string) => `${c.slice(0, 3)} ${c.slice(3)}`

/** 케이스와 짝인 예전 코드와 같은 비밀 값을 쓰지만 앞에 표시를 붙여 서로 섞이지 않게 한다 */
export const ticketHmac = (code: string) => hmacCode(`ticket|${code}`)

/** 등록권 방식 케이스의 code_hmac 칸은 쓰지 않는다. 비워 둘 수 없는 칸이라 아무 코드와도 맞지 않는 값을 넣는다. */
export const noCode = () => hmacCode(randomUUID())

const kstDay = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(2, 10).replace(/-/g, '')

/** 오늘의 다음 묶음 이름. 같은 순간에 둘이 만들면 DB의 겹침 막기에 걸려 한쪽만 다시 뽑는다. */
async function nextBatch(db: Db, table: 'qr_codes' | 'claim_tickets', prefix: string) {
  const day = `${prefix}${kstDay()}`
  const { data, error } = await db.from(table).select('batch').like('batch', `${day}-%`).order('created_at', { ascending: false }).limit(1000)
  if (error) throw new Error(MIGRATE)
  const max = Math.max(0, ...(data ?? []).map((r) => Number(String(r.batch).split('-')[1]) || 0))
  return `${day}-${max + 1}`
}
const MIGRATE = '등록권 표를 읽지 못했어요. db/007_claim_tickets.sql 을 Supabase 에서 실행했는지 확인해 주세요.'
const isDup = (m: string) => /duplicate|unique/i.test(m)

export type Ticket = { batch: string; seq: number; code: string }

/** 등록권 n장. 이미 만든 카드와 겹치는 번호는 DB가 건너뛰고, 모자란 만큼 다시 뽑는다. 코드 원문은 여기서만 나온다. */
export async function issueTickets(db: Db, n: number): Promise<Ticket[]> {
  let batch = await nextBatch(db, 'claim_tickets', 'C')
  const list: Ticket[] = []
  for (let t = 0; t < 12 && list.length < n; t++) {
    const codes = new Set<string>()
    while (codes.size < n - list.length) codes.add(newActivationCode())
    const rows = [...codes].map((code, i) => ({ batch, seq: list.length + i + 1, code, code_hmac: ticketHmac(code) }))
    const { data, error } = await db
      .from('claim_tickets')
      .upsert(rows.map((r) => ({ batch: r.batch, seq: r.seq, code_hmac: r.code_hmac })), { onConflict: 'code_hmac', ignoreDuplicates: true })
      .select('code_hmac')
    if (error) {
      // 다른 창에서 같은 묶음 이름을 먼저 썼다. 아직 한 장도 안 넣었을 때만 다음 이름으로 넘어간다
      if (!isDup(error.message) || list.length) throw new Error(error.message)
      batch = await nextBatch(db, 'claim_tickets', 'C')
      continue
    }
    const saved = new Set((data ?? []).map((r) => r.code_hmac as string))
    const okRows = rows.filter((r) => saved.has(r.code_hmac))
    // 중간 번호가 비면 다음 바퀴의 번호와 겹치므로, 들어간 줄에 1번부터 차례로 번호를 다시 매긴다
    for (const r of okRows) {
      const seq = list.length + 1
      if (seq !== r.seq) {
        const { error: e } = await db.from('claim_tickets').update({ seq }).eq('code_hmac', r.code_hmac)
        if (e) throw new Error(e.message)
      }
      list.push({ batch, seq, code: r.code })
    }
  }
  if (list.length < n) throw new Error('등록권을 다 만들지 못했어요. ' + batch + ' 묶음을 막고 다시 만들어 주세요.')
  return list
}

export type StockLine = { design: string; model: string; type: CaseType; qty: number }
export type StockQr = { batch: string; no: number; design: string; model: string; type: string; qr: string }

/** 주문 없이 미리 만들어 둘 케이스의 QR. 등록권 방식이라 카드와 짝을 맞추지 않아도 된다. */
export async function issueStock(db: Db, lines: StockLine[]): Promise<StockQr[]> {
  const units = lines.flatMap((l) => Array.from({ length: l.qty }, () => l))
  if (!units.length || units.some((u) => !DESIGNS.some((d) => d.id === u.design))) throw new Error('디자인과 수량을 확인해 주세요.')
  for (let t = 0; t < 6; t++) {
    const batch = await nextBatch(db, 'qr_codes', 'S')
    const ids = new Set<string>()
    while (ids.size < units.length) ids.add(newQrId(6))
    const list = [...ids].map((qr, i) => ({ batch, no: i + 1, design: units[i].design, model: units[i].model, type: units[i].type, qr }))
    const { error } = await db
      .from('qr_codes')
      .insert(list.map((x) => ({ id: x.qr, line: 'bang', claim_mode: 'ticket', code_hmac: noCode(), design: x.design, model: x.model, case_type: x.type, batch, batch_no: x.no })))
    if (!error) return list
    if (!isDup(error.message)) throw new Error(error.message)
  }
  throw new Error('QR을 만들지 못했어요. 다시 눌러 주세요.')
}

export type ClaimResult = 'ok' | 'taken' | 'no_case' | 'bad_code' | 'used' | 'void'

export async function claimWithTicket(db: Db, qr: string, userId: string, pageId: string, code: string): Promise<ClaimResult | null> {
  const { data, error } = await db.rpc('claim_case', { p_qr: qr, p_user: userId, p_page: pageId, p_code_hmac: ticketHmac(code) })
  if (error) {
    console.error('claim_case', error.message)
    return null
  }
  return data as ClaimResult
}
