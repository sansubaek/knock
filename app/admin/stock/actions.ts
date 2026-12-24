'use server'

import { revalidatePath } from 'next/cache'
import { DESIGNS, OPEN_MODELS, type CaseType } from '@/lib/shop/shop-catalog'
import { issueStock, issueTickets, normTicket, ticketHmac, type StockQr, type Ticket } from '@/lib/room/ticket'
import { adminOrThrow, log } from '../guard'

export type Msg = { ok: boolean; message: string }
export type StockState = Msg & { items: StockQr[] }
export type TicketState = Msg & { items: Ticket[] }

const fail = (e: unknown) => ({ ok: false, message: (e as Error).message })
const count = (v: FormDataEntryValue | null, max: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : 0
}

/** 재고용 QR. 기종과 종류 하나를 고르고 디자인마다 몇 개씩 만들지 적는다. */
export async function makeStock(_prev: StockState, form: FormData): Promise<StockState> {
  try {
    const { user, db } = await adminOrThrow()
    const model = String(form.get('model') ?? '')
    const type: CaseType = form.get('type') === 'mag' ? 'mag' : 'basic'
    if (!OPEN_MODELS.includes(model)) return { ok: false, message: '기종을 골라 주세요.', items: [] }
    const lines = DESIGNS.map((d) => ({ design: d.id as string, model, type, qty: count(form.get(d.id), 100), mag: d.mag })).filter((l) => l.qty > 0)
    if (!lines.length) return { ok: false, message: '디자인별 수량을 적어 주세요.', items: [] }
    if (type === 'mag' && lines.some((l) => !l.mag)) return { ok: false, message: '신문냥과 진주 새틴은 맥세이프 링이 QR을 가려서 만들 수 없어요.', items: [] }
    const items = await issueStock(db, lines)
    await log(db, user.id, 'stock.issue', `${items[0].batch}: ${model} ${items.length}개`)
    revalidatePath('/admin/stock')
    return { ok: true, message: `${items[0].batch} 묶음으로 ${items.length}개를 만들었어요.`, items }
  } catch (e) {
    return { ...fail(e), items: [] }
  }
}

export async function makeTickets(_prev: TicketState, form: FormData): Promise<TicketState> {
  try {
    const { user, db } = await adminOrThrow()
    const n = count(form.get('count'), 500)
    if (!n) return { ok: false, message: '몇 장인지 적어 주세요.', items: [] }
    const items = await issueTickets(db, n)
    await log(db, user.id, 'ticket.issue', `${items[0].batch}: ${n}장`)
    // 화면을 새로 고치면 코드가 사라진다. 그래서 여기서는 새로 고치지 않는다
    return { ok: true, message: `${items[0].batch} 묶음으로 ${n}장을 만들었어요.`, items }
  } catch (e) {
    return { ...fail(e), items: [] }
  }
}

/** 고객이 불러 준 코드가 어떤 상태인지 본다 */
export async function checkTicket(_prev: Msg, form: FormData): Promise<Msg> {
  try {
    const { db } = await adminOrThrow()
    const code = normTicket(form.get('code'))
    if (!code) return { ok: false, message: '숫자 6자리를 모두 적어 주세요.' }
    const { data: t, error } = await db.from('claim_tickets').select('batch, seq, status, used_qr').eq('code_hmac', ticketHmac(code)).maybeSingle()
    if (error) throw new Error(error.message)
    if (!t) return { ok: false, message: '우리가 만든 코드가 아니에요. 숫자를 잘못 읽었는지 확인해 주세요.' }
    const where = `${t.batch} 묶음 ${t.seq}번`
    if (t.status === 'unused') return { ok: true, message: `${where}. 아직 안 쓴 카드예요.` }
    if (t.status === 'void') return { ok: false, message: `${where}. 막아 둔 카드예요.` }
    return { ok: false, message: `${where}. ${t.used_qr ?? '지워진'} 케이스에 이미 쓴 카드예요.` }
  } catch (e) {
    return fail(e)
  }
}

/** 카드 묶음을 통째로, 또는 한 장만 막는다. 이미 쓴 카드는 건드리지 않는다. */
export async function voidTickets(_prev: Msg, form: FormData): Promise<Msg> {
  try {
    const { user, db } = await adminOrThrow()
    const batch = String(form.get('batch') ?? '').trim().toUpperCase()
    const raw = String(form.get('seq') ?? '').trim()
    const seq = Number(raw)
    if (!/^C\d{6}-\d{1,4}$/.test(batch)) return { ok: false, message: '묶음 이름을 확인해 주세요. 예: C261222-1' }
    if (raw && (!Number.isInteger(seq) || seq < 1)) return { ok: false, message: '번호를 확인해 주세요.' }
    let q = db.from('claim_tickets').update({ status: 'void' }).eq('batch', batch).eq('status', 'unused')
    if (raw) q = q.eq('seq', seq)
    const { data, error } = await q.select('id')
    if (error) throw new Error(error.message)
    const n = data?.length ?? 0
    if (!n) return { ok: false, message: '막을 카드가 없어요. 이미 썼거나 막아 둔 카드예요.' }
    await log(db, user.id, 'ticket.void', `${batch}${raw ? ` ${seq}번` : ''}: ${n}장`)
    revalidatePath('/admin/stock')
    return { ok: true, message: `안 쓴 카드 ${n}장을 막았어요.` }
  } catch (e) {
    return fail(e)
  }
}

export async function releaseCase(_prev: Msg, form: FormData): Promise<Msg> {
  try {
    const { user, db } = await adminOrThrow()
    const id = String(form.get('qr') ?? '').trim().toUpperCase()
    const block = form.get('mode') === 'void'
    const { data, error } = await db.rpc('release_case', { p_qr: id, p_void: block })
    if (error) throw new Error(error.message)
    if (data === 'no_case') return { ok: false, message: '없는 QR이에요.' }
    if (data === 'not_owned') return { ok: false, message: '아직 등록되지 않은 케이스예요. 풀 것이 없어요.' }
    if (data === 'pair_case') return { ok: false, message: '카드와 짝이 있는 예전 케이스예요. 카드를 막는 대신 등록만 풀고 새 코드를 만들어 주세요.' }
    if (data !== 'ok') return { ok: false, message: '풀지 못했어요.' }
    await log(db, user.id, 'qr.release', `${id}${block ? ' 카드도 막음' : ''}`)
    revalidatePath('/admin/stock')
    revalidatePath('/admin/qr')
    return { ok: true, message: block ? `${id} 등록을 풀고 그 카드를 막았어요. 진짜 주인이 자기 카드로 등록하면 돼요.` : `${id} 등록을 풀었어요. 같은 카드로 다시 등록할 수 있어요.` }
  } catch (e) {
    return fail(e)
  }
}
