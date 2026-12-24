import { kstDate } from '@/lib/admin-format'
import { requireAdmin } from '@/lib/member/auth'
import { DESIGNS, typeName } from '@/lib/shop/shop-catalog'
import { createAdminClient } from '@/lib/supabase/admin'
import { Empty, PageHead } from '../ui'
import { CheckForm, ReleaseForm, StockCsv, StockForm, TicketForm, VoidForm, type StockItem } from './StockForms'

const nameOf = (id: string) => DESIGNS.find((d) => d.id === id)?.name ?? id

export default async function AdminStock() {
  await requireAdmin()
  const db = createAdminClient()
  const [stock, tickets] = await Promise.all([
    db.from('qr_codes').select('id, design, model, case_type, batch, batch_no, owner_id, created_at').not('batch', 'is', null).order('created_at', { ascending: false }).order('batch_no').limit(1000),
    db.from('claim_tickets').select('batch, status, created_at').order('id', { ascending: false }).limit(1000),
  ])
  const sb = new Map<string, { at: string; items: StockItem[]; used: number }>()
  for (const q of stock.data ?? []) {
    const b = sb.get(q.batch) ?? { at: q.created_at as string, items: [], used: 0 }
    b.items.push({ batch: q.batch, no: q.batch_no, design: q.design, model: q.model, type: q.case_type, qr: q.id })
    if (q.owner_id) b.used++
    sb.set(q.batch, b)
  }
  const tb = new Map<string, { at: string; n: Record<string, number> }>()
  for (const t of tickets.data ?? []) {
    const b = tb.get(t.batch) ?? { at: t.created_at as string, n: {} }
    b.n[t.status] = (b.n[t.status] ?? 0) + 1
    tb.set(t.batch, b)
  }
  const mix = (items: StockItem[]) => {
    const m = new Map<string, number>()
    for (const i of items) m.set(nameOf(i.design), (m.get(nameOf(i.design)) ?? 0) + 1)
    return [...m].map(([k, n]) => `${k} ${n}`).join(', ')
  }
  return (
    <>
      <PageHead title="재고 · 등록권" desc="케이스와 카드는 짝이 아니에요. 포장할 때 아무 카드나 한 장 넣으면 돼요." />
      {(stock.error || tickets.error) && <Empty title="등록권 표를 읽지 못했어요">db/007_claim_tickets.sql 을 Supabase 에서 실행했는지 확인해 주세요.</Empty>}
      <div className="adm-stack">
        <section className="adm-card no-print">
          <h2 className="adm-card-h">재고 케이스 QR 만들기</h2>
          <p className="adm-hint">주문이 들어오기 전에 미리 만들어 둘 케이스예요. 받은 CSV를 인쇄 파일 생성기에 넣으면 돼요.</p>
          <StockForm />
          {sb.size > 0 && (
            <div className="adm-scroll">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>묶음</th>
                    <th>만든 날</th>
                    <th>케이스</th>
                    <th>등록됨</th>
                    <th>제작용</th>
                  </tr>
                </thead>
                <tbody>
                  {[...sb].map(([k, b]) => (
                    <tr key={k}>
                      <td>
                        <b className="mono">{k}</b>
                      </td>
                      <td>{kstDate(b.at)}</td>
                      <td>
                        {b.items[0].model} / {typeName(b.items[0].type)}
                        <div className="adm-sub">{mix(b.items)}</div>
                      </td>
                      <td>
                        {b.used} / {b.items.length}
                      </td>
                      <td>
                        <StockCsv items={b.items} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="adm-card">
          <h2 className="adm-card-h no-print">등록권 카드 만들기</h2>
          <p className="adm-hint no-print">한 장으로 아직 등록되지 않은 케이스 하나를 등록할 수 있어요. 카드를 잃어버린 고객에게는 1장을 새로 만들어 코드를 보내면 돼요.</p>
          <TicketForm />
          {tb.size > 0 && (
            <div className="adm-scroll no-print">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>묶음</th>
                    <th>만든 날</th>
                    <th>안 씀</th>
                    <th>씀</th>
                    <th>막음</th>
                  </tr>
                </thead>
                <tbody>
                  {[...tb].map(([k, b]) => (
                    <tr key={k}>
                      <td>
                        <b className="mono">{k}</b>
                      </td>
                      <td>{kstDate(b.at)}</td>
                      <td>{b.n.unused ?? 0}</td>
                      <td>{b.n.used ?? 0}</td>
                      <td>{b.n.void ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="adm-card no-print">
          <h2 className="adm-card-h">문의가 왔을 때</h2>
          <details className="adm-details">
            <summary>코드가 안 먹힌대요</summary>
            <CheckForm />
          </details>
          <details className="adm-details">
            <summary>남이 먼저 등록했대요 (등록 풀기)</summary>
            <p className="adm-hint">구매 내역을 확인한 뒤에 풀어 주세요. 등록했던 사람의 방은 지워지지 않고 케이스만 빠져요.</p>
            <ReleaseForm />
          </details>
          <details className="adm-details">
            <summary>카드 뭉치를 잃어버렸거나 코드가 새어 나갔어요</summary>
            <VoidForm />
          </details>
        </section>
      </div>
    </>
  )
}
