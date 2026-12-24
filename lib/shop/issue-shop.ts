import 'server-only'
import { newQrId } from '@/lib/crypto'
import { unitsOf, type Unit } from '@/lib/shop/shop-catalog'
import type { createAdminClient } from '@/lib/supabase/admin'
import { noCode } from '@/lib/room/ticket'

export type ShopQr = Unit & { orderNo: string; qr: string }

/** 주문 한 건의 케이스마다 QR 번호를 만든다. 등록 코드는 케이스와 짝이 아니라서 여기서 만들지 않는다 (등록권 카드는 재고 화면에서 뽑는다).
 *  이미 만든 케이스는 있던 번호를 그대로 돌려준다. 그래서 제작용 CSV는 언제든 다시 받을 수 있다. */
export async function issueForShopOrder(db: ReturnType<typeof createAdminClient>, orderId: string) {
  const { data: o } = await db.from('shop_orders').select('id, order_no, status, items').eq('id', orderId).maybeSingle()
  if (!o) throw new Error('주문을 찾지 못했어요.')
  if (!['paid', 'making'].includes(o.status)) throw new Error('결제 완료된 주문만 QR을 발급할 수 있어요.')
  const units = unitsOf(o.items)
  const { data: have, error } = await db.from('qr_codes').select('id, shop_unit').eq('shop_order_id', o.id)
  if (error) throw new Error(error.message)
  const done = new Map((have ?? []).map((q) => [q.shop_unit as number, q.id as string]))
  const items: ShopQr[] = []
  let made = 0
  for (const u of units) {
    const old = done.get(u.no)
    if (old) {
      items.push({ ...u, orderNo: o.order_no, qr: old })
      continue
    }
    for (let t = 0; ; t++) {
      const qr = newQrId(6)
      const { error: e } = await db.from('qr_codes').insert({ id: qr, line: 'bang', claim_mode: 'ticket', code_hmac: noCode(), design: u.design, model: u.model, case_type: u.type, shop_order_id: o.id, shop_unit: u.no })
      if (!e) {
        items.push({ ...u, orderNo: o.order_no, qr })
        made++
        break
      }
      if (/shop_unit/.test(e.message)) throw new Error('다른 창에서 먼저 발급했어요. 새로고침한 뒤 다시 눌러 주세요.')
      if (t >= 8 || !/duplicate|unique/i.test(e.message)) throw new Error(e.message)
    }
  }
  if (made && o.status === 'paid') await db.from('shop_orders').update({ status: 'making' }).eq('id', o.id).eq('status', 'paid')
  return { items, made, total: units.length, orderNo: o.order_no as string }
}
