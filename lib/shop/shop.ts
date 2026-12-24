import 'server-only'
import { randomInt } from 'node:crypto'
import { getSession } from '@/lib/member/auth'
import { str } from '@/lib/content'
import { hit } from '@/lib/ratelimit'
import { requestInfo } from '@/lib/request'
import { PREVIEW, quote, SHOP_OPEN, type Line } from '@/lib/shop/shop-catalog'
import { createAdminClient } from '@/lib/supabase/admin'

export type OrderResult = { ok: true; no: string; total: number } | { ok: false; message: string }
export type FoundOrder = {
  order_no: string
  status: string
  items: { name: string; model: string; type: string; qty: number; unit: number }[]
  total: number
  carrier: string | null
  tracking_no: string | null
  created_at: string
}

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
function newOrderNo() {
  const d = new Date(Date.now() + 9 * 3600_000).toISOString().slice(2, 10).replace(/-/g, '')
  return `PP${d}-${Array.from({ length: 6 }, () => ABC[randomInt(ABC.length)]).join('')}`
}
export const phoneDigits = (v: unknown) => String(v ?? '').replace(/\D/g, '')
const PHONE = /^01[016789]\d{7,8}$/

export async function createOrder(input: Record<string, unknown>): Promise<OrderResult> {
  if (!SHOP_OPEN) return { ok: false, message: '아직 판매 전이에요.' }
  if (String(input.website ?? '')) return { ok: false, message: '다시 시도해 주세요.' }
  // 금액은 화면에서 온 값을 믿지 않고 여기서 다시 계산한다
  const q = quote(input.lines as Line[])
  if (!q) return { ok: false, message: '고른 케이스를 다시 확인해 주세요.' }
  const name = str(input.name, 30).trim()
  const phone = phoneDigits(input.phone)
  const email = str(input.email, 120).trim()
  const zip = phoneDigits(input.zip)
  const addr1 = str(input.addr1, 120).trim()
  const addr2 = str(input.addr2, 80).trim()
  const memo = str(input.memo, 80).trim()
  if (!name) return { ok: false, message: '받는 분 이름을 적어 주세요.' }
  if (!PHONE.test(phone)) return { ok: false, message: '휴대폰 번호를 확인해 주세요.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: '이메일을 확인해 주세요.' }
  if (!/^\d{5}$/.test(zip) || !addr1) return { ok: false, message: '주소를 찾아서 넣어 주세요.' }
  if (input.agreeBuy !== true || input.agreePrivacy !== true || input.agreeAge !== true) return { ok: false, message: '필수 동의를 확인해 주세요.' }

  const { rl } = await requestInfo()
  if (!(await hit(`shop:${rl}`, 10, 3600))) return { ok: false, message: '잠시 뒤에 다시 주문해 주세요.' }
  const { user } = await getSession()
  const db = createAdminClient()
  for (let i = 0; i < 3; i++) {
    const no = newOrderNo()
    const { error } = await db.from('shop_orders').insert({
      order_no: no,
      user_id: user?.id ?? null,
      items: q.lines,
      item_total: q.items,
      ship_fee: q.ship,
      total: q.total,
      name,
      phone,
      email,
      zip,
      addr1,
      addr2: addr2 || null,
      memo: memo || null,
      agreed_at: new Date().toISOString(),
      is_test: PREVIEW,
    })
    if (!error) return { ok: true, no, total: q.total }
    if (!/duplicate|unique/i.test(error.message)) {
      console.error('shop order', error.message)
      break
    }
  }
  return { ok: false, message: '주문을 저장하지 못했어요. 잠시 뒤에 다시 해 주세요.' }
}

export async function findOrder(noRaw: unknown, phoneRaw: unknown): Promise<{ ok: true; order: FoundOrder } | { ok: false; message: string }> {
  const no = String(noRaw ?? '').trim().toUpperCase()
  const phone = phoneDigits(phoneRaw)
  const miss = { ok: false as const, message: '맞는 주문이 없어요. 주문번호와 휴대폰 번호를 확인해 주세요.' }
  if (!/^PP\d{6}-[A-Z2-9]{6}$/.test(no) || !PHONE.test(phone)) return miss
  const { rl } = await requestInfo()
  if (!(await hit(`shopf:${rl}`, 20, 3600))) return { ok: false, message: '잠시 뒤에 다시 해 주세요.' }
  const { data } = await createAdminClient()
    .from('shop_orders')
    .select('order_no, status, items, total, carrier, tracking_no, created_at')
    .eq('order_no', no)
    .eq('phone', phone)
    .maybeSingle()
  return data ? { ok: true, order: data as FoundOrder } : miss
}
