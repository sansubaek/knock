'use server'

import { revalidatePath } from 'next/cache'
import { str } from '@/lib/content'
import { issueForShopOrder, type ShopQr } from '@/lib/shop/issue-shop'
import { SHOP_STATUS } from '@/lib/shop/shop-catalog'
import { adminOrThrow, log } from '../guard'

export async function updateShopOrder(form: FormData) {
  const { user, db } = await adminOrThrow()
  const id = String(form.get('order') ?? '')
  const status = String(form.get('status') ?? '')
  const patch: Record<string, string | null> = {
    admin_memo: str(form.get('memo'), 500),
    carrier: str(form.get('carrier'), 20).trim() || null,
    tracking_no: str(form.get('tracking'), 30).trim() || null,
  }
  // 화면을 연 뒤 상태가 바뀌었을 수 있다(결제, QR 발급). 관리자가 직접 바꿨을 때만 상태를 저장한다
  if (SHOP_STATUS[status] && status !== String(form.get('was') ?? '')) patch.status = status
  const { error } = await db.from('shop_orders').update(patch).eq('id', id)
  if (error) throw new Error('저장하지 못했어요')
  await log(db, user.id, 'shop.update', `${id} ${status}`)
  revalidatePath('/admin/shop')
}

export type ShopIssueState = { ok: boolean; message: string; items: ShopQr[] }

export async function issueShopQr(_prev: ShopIssueState, form: FormData): Promise<ShopIssueState> {
  try {
    const { user, db } = await adminOrThrow()
    const r = await issueForShopOrder(db, String(form.get('order') ?? ''))
    if (r.made === 0) return { ok: true, message: `이미 발급한 ${r.total}개예요. 제작용 CSV를 다시 받을 수 있어요.`, items: r.items }
    await log(db, user.id, 'shop.issue_qr', `${r.orderNo}: ${r.items.map((m) => m.qr).join(',')}`)
    return { ok: true, message: `${r.made}개를 발급했고 상태를 제작 중으로 바꿨어요.`, items: r.items }
  } catch (e) {
    return { ok: false, message: (e as Error).message, items: [] }
  }
}
