import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { hit } from '@/lib/ratelimit'
import { requestInfo } from '@/lib/request'
import { phoneDigits } from '@/lib/shop/shop'
import { PAY, PAY_READY, SHOP_OPEN } from '@/lib/shop/shop-catalog'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * 포트원(PortOne) V2 결제.
 * 원칙: 브라우저가 "결제됐다"고 해도 믿지 않는다. 포트원 서버에 직접 물어보고, 우리 주문표의 금액과 같을 때만 결제 완료로 바꾼다.
 * 결제 번호(paymentId)로 주문번호를 그대로 쓴다. 이미 승인된 번호로는 결제가 다시 되지 않아 한 주문이 두 번 결제되지 않는다.
 */
const NO_RE = /^PP\d{6}-[A-Z2-9]{6}$/
// 시험 서버로 바꿔 끼우는 것은 내 컴퓨터에서만 된다
const API = (process.env.NODE_ENV !== 'production' && process.env.PORTONE_API_BASE) || 'https://api.portone.io'
// 시험 채널로 결제한 것을 진짜 결제로 받지 않는다. 연동 시험을 할 때만 켠다.
const ALLOW_TEST = process.env.PORTONE_ALLOW_TEST === 'on'

type Payment = {
  status: string
  id: string
  transactionId?: string
  storeId?: string
  currency?: string
  amount?: { total: number }
  channel?: { type: string; pgProvider: string }
  paidAt?: string
}

export type PayStart =
  | { ok: true; no: string; total: number; orderName: string; customer: { fullName: string; phoneNumber: string; email: string } }
  | { ok: false; message: string }

export async function startPay(noRaw: unknown, phoneRaw: unknown): Promise<PayStart> {
  const no = String(noRaw ?? '')
  if (!SHOP_OPEN || !PAY_READY || !process.env.PORTONE_API_SECRET) return { ok: false, message: '결제를 준비하고 있어요.' }
  if (!NO_RE.test(no)) return { ok: false, message: '주문을 찾지 못했어요.' }
  const { rl } = await requestInfo()
  if (!(await hit(`payst:${rl}`, 30, 3600))) return { ok: false, message: '잠시 뒤에 다시 해 주세요.' }
  const { data: o } = await createAdminClient()
    .from('shop_orders')
    .select('order_no, status, items, total, name, phone, email')
    .eq('order_no', no)
    .eq('phone', phoneDigits(phoneRaw))
    .maybeSingle()
  if (!o) return { ok: false, message: '주문을 찾지 못했어요.' }
  if (o.status !== 'pending') return { ok: false, message: '이미 결제했거나 취소된 주문이에요.' }
  const qty = (o.items as { qty: number }[]).reduce((a, l) => a + l.qty, 0)
  return { ok: true, no: o.order_no, total: o.total, orderName: `PeaPod 케이스 ${qty}개`, customer: { fullName: o.name, phoneNumber: o.phone, email: o.email } }
}

export type Settled = { ok: boolean; state: 'paid' | 'wait' | 'check' | 'closed' | 'none'; message: string }
const R = (state: Settled['state'], message: string): Settled => ({ ok: state === 'paid', state, message })

/** 결제창이 닫힌 뒤, 휴대폰에서 돌아왔을 때, 포트원이 알려 줄 때 모두 이 함수 하나로 확인한다. 여러 번 불려도 결과가 같다. */
export async function settle(no: string, fromWebhook = false): Promise<Settled> {
  const secret = process.env.PORTONE_API_SECRET
  if (!secret || !PAY.storeId) return R('none', '결제를 준비하고 있어요.')
  if (!NO_RE.test(no)) return R('none', '주문을 찾지 못했어요.')
  if (!fromWebhook) {
    const { rl } = await requestInfo()
    if (!(await hit(`payck:${rl}`, 60, 3600))) return R('wait', '잠시 뒤에 주문 조회에서 확인해 주세요.')
  }
  const db = createAdminClient()
  const { data: o, error: unread } = await db.from('shop_orders').select('id, status, total, is_test, admin_memo').eq('order_no', no).maybeSingle()
  if (unread) {
    console.error('pay read', no, unread.message)
    if (fromWebhook) throw new Error('read') // 주문이 없다고 답하면 포트원이 다시 알려 주지 않아 결제가 묻힌다
    return R('wait', '결제 결과를 확인하고 있어요. 잠시 뒤에 주문 조회에서 봐 주세요.')
  }
  if (!o) return R('none', '주문을 찾지 못했어요.')
  if (o.status !== 'pending' && !fromWebhook) return ['canceled', 'refunded'].includes(o.status) ? R('closed', '취소된 주문이에요.') : R('paid', '결제가 끝났어요.')

  let p: Payment
  try {
    const res = await fetch(`${API}/payments/${encodeURIComponent(no)}`, { headers: { Authorization: `PortOne ${secret}` }, cache: 'no-store', signal: AbortSignal.timeout(10_000) })
    if (res.status === 404) return R('wait', '아직 결제하지 않았어요.')
    if (!res.ok) throw new Error(`portone ${res.status}`)
    p = (await res.json()) as Payment
  } catch (e) {
    console.error('pay check', no, (e as Error).message)
    if (fromWebhook) throw e // 포트원이 나중에 다시 알려 주도록 실패로 답한다
    return R('wait', '결제 결과를 확인하고 있어요. 잠시 뒤에 주문 조회에서 봐 주세요.')
  }

  // 저장하지 못한 채 정상이라고 답하면 포트원이 다시 알려 주지 않아, 확인할 결제를 아무도 모른다
  const saved = (error: { message: string } | null) => {
    if (!error) return
    console.error('pay save', no, error.message)
    if (fromWebhook) throw new Error('save')
  }
  const flag = async (why: string) => {
    console.error('pay mismatch', no, why)
    // 관리자가 적어 둔 메모는 지우지 않고 앞에 붙인다. 같은 표시는 한 번만 남긴다
    const old = String(o.admin_memo ?? '')
    const mark = `[결제 확인 필요] ${why}`
    if (!old.includes(mark)) saved((await db.from('shop_orders').update({ admin_memo: `${mark} ${old}`.trim().slice(0, 480) }).eq('id', o.id)).error)
    return R('check', '결제 내용을 확인하고 있어요. 문의로 주문번호를 알려 주세요.')
  }

  if (p.id !== no || p.storeId !== PAY.storeId) return flag('다른 상점이나 다른 번호의 결제')
  if (p.status === 'CANCELLED') {
    if (['shipped', 'done'].includes(o.status)) return flag('발송한 뒤 결제가 취소됨. 반품 확인하기')
    if (['paid', 'making'].includes(o.status)) {
      const { data, error } = await db.from('shop_orders').update({ status: 'refunded' }).eq('id', o.id).in('status', ['paid', 'making']).select('id')
      // 그사이 발송으로 바뀌었으면 한 건도 바뀌지 않는다. 다시 알림을 받아 반품 확인 표시를 남긴다
      saved(error ?? (data?.length ? null : { message: '주문 상태가 그사이 바뀜' }))
    }
    return R('closed', '취소된 결제예요.')
  }
  if (p.status !== 'PAID') return R('wait', '아직 결제가 끝나지 않았어요.')
  if (p.currency !== 'KRW' || p.amount?.total !== o.total) return flag(`금액이 다름: 주문 ${o.total}원, 결제 ${p.amount?.total} ${p.currency}`)
  if (p.channel?.type !== 'LIVE' && !ALLOW_TEST && !o.is_test) return flag('시험 채널로 결제됨')
  if (o.status === 'canceled') return flag('취소한 주문이 결제됨. 환불해야 함')
  if (o.status !== 'pending') return R('paid', '결제가 끝났어요.')

  const { error } = await db
    .from('shop_orders')
    .update({
      status: 'paid',
      paid_at: p.paidAt ?? new Date().toISOString(),
      pg_provider: p.channel?.pgProvider ?? 'portone',
      pg_key: p.transactionId ?? null,
      ...(p.channel?.type !== 'LIVE' ? { is_test: true } : {}),
    })
    .eq('id', o.id)
    .eq('status', 'pending')
  if (error) {
    saved(error)
    return R('wait', '결제는 됐는데 저장이 늦어지고 있어요. 잠시 뒤에 주문 조회에서 봐 주세요.')
  }
  return R('paid', '결제가 끝났어요.')
}

/** 포트원 웹훅 서명 확인 (Standard Webhooks 방식). 5분 지난 요청은 버린다. */
export function webhookOk(payload: string, h: Headers) {
  const secret = process.env.PORTONE_WEBHOOK_SECRET
  const id = h.get('webhook-id')
  const ts = h.get('webhook-timestamp')
  const sig = h.get('webhook-signature')
  if (!secret || !id || !ts || !sig || !/^\d+$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false
  const want = createHmac('sha256', Buffer.from(secret.replace(/^whsec_/, ''), 'base64')).update(`${id}.${ts}.${payload}`).digest()
  return sig.split(' ').some((s) => {
    const [v, b] = s.split(',')
    const got = Buffer.from(b ?? '', 'base64')
    return v === 'v1' && got.length === want.length && timingSafeEqual(got, want)
  })
}
