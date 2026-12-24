import { kst } from '@/lib/admin-format'
import { requireAdmin } from '@/lib/member/auth'
import { fmt, SHOP_STATUS, typeName } from '@/lib/shop/shop-catalog'
import { createAdminClient } from '@/lib/supabase/admin'
import { Badge, Empty, PageHead } from '../ui'
import { updateShopOrder } from './actions'
import { IssueShop } from './IssueShop'

const TONE: Record<string, string> = { pending: 'red', paid: 'orange', making: 'blue', shipped: 'purple', done: 'green' }
type Item = { name: string; model: string; type: string; qty: number }

export default async function AdminShop() {
  await requireAdmin()
  const { data, error } = await createAdminClient().from('shop_orders').select('*').order('created_at', { ascending: false }).limit(300)
  const list = data ?? []
  const ids = list.map((o) => o.id as string)
  const { data: qrs } = ids.length ? await createAdminClient().from('qr_codes').select('shop_order_id').in('shop_order_id', ids) : { data: [] }
  const issued = new Map<string, number>()
  for (const q of qrs ?? []) issued.set(q.shop_order_id, (issued.get(q.shop_order_id) ?? 0) + 1)
  return (
    <>
      <PageHead title="케이스 주문" desc="결제가 끝나면 QR을 발급하고, 제작용 CSV로 인쇄 파일을 만들어요." />
      {error && <Empty title="주문표를 읽지 못했어요">db/004_shop_orders.sql 을 Supabase 에서 실행했는지 확인해 주세요.</Empty>}
      {!error && list.length === 0 && <Empty title="아직 주문이 없어요" />}
      <div className="adm-stack">
        {list.map((o) => (
          <article key={o.id} className="adm-card adm-order">
            <div className="adm-order-top">
              <div>
                <div className="adm-order-name">
                  {o.order_no}
                  {o.is_test && <Badge>시험</Badge>}
                </div>
                <dl className="adm-meta">
                  {(o.items as Item[]).map((l, i) => (
                    <div key={i}>
                      <dt>케이스</dt>
                      <dd>
                        {l.name} / {l.model} / {typeName(l.type)} / {l.qty}개
                      </dd>
                    </div>
                  ))}
                  <div>
                    <dt>받는 분</dt>
                    <dd>
                      {o.name} {o.phone}
                    </dd>
                  </div>
                  <div>
                    <dt>주소</dt>
                    <dd>
                      ({o.zip}) {o.addr1} {o.addr2}
                    </dd>
                  </div>
                  {o.memo && (
                    <div>
                      <dt>배송 메모</dt>
                      <dd>{o.memo}</dd>
                    </div>
                  )}
                  <div>
                    <dt>금액</dt>
                    <dd>{fmt(o.total)}</dd>
                  </div>
                  <div>
                    <dt>주문</dt>
                    <dd>{kst(o.created_at)}</dd>
                  </div>
                </dl>
              </div>
              <Badge tone={TONE[o.status]}>{SHOP_STATUS[o.status] ?? o.status}</Badge>
            </div>
            <form key={`${o.status}${o.carrier}${o.tracking_no}${o.admin_memo}`} action={updateShopOrder} className="adm-form adm-order-form">
              <input type="hidden" name="order" value={o.id} />
              <input type="hidden" name="was" value={o.status} />
              <label className="adm-field">
                <span>상태</span>
                <select className="adm-input" name="status" defaultValue={o.status}>
                  {Object.entries(SHOP_STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                <span>택배사</span>
                <input className="adm-input" name="carrier" defaultValue={o.carrier ?? ''} />
              </label>
              <label className="adm-field">
                <span>송장번호</span>
                <input className="adm-input" name="tracking" defaultValue={o.tracking_no ?? ''} />
              </label>
              <label className="adm-field grow">
                <span>메모</span>
                <input className="adm-input" name="memo" defaultValue={o.admin_memo ?? ''} />
              </label>
              <button className="adm-btn">저장</button>
            </form>
            <IssueShop orderId={o.id} issued={issued.get(o.id) ?? 0} total={(o.items as Item[]).reduce((a, l) => a + l.qty, 0)} open={['paid', 'making'].includes(o.status)} />
          </article>
        ))}
      </div>
    </>
  )
}
