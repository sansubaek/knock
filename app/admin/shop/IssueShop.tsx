'use client'

import { useActionState } from 'react'
import { typeName } from '@/lib/shop/shop-catalog'
import { MAKE_HEAD, saveCsv } from '../csv'
import { issueShopQr, type ShopIssueState } from './actions'

const init: ShopIssueState = { ok: false, message: '', items: [] }

export function IssueShop({ orderId, issued, total, open }: { orderId: string; issued: number; total: number; open: boolean }) {
  const [state, action, pending] = useActionState(issueShopQr, init)
  const left = total - issued
  const it = state.items
  return (
    <div className="adm-order-issue">
      {it.length === 0 && (
        <form action={action}>
          <input type="hidden" name="order" value={orderId} />
          <button type="submit" className="adm-btn sm" disabled={pending || !open}>
            {pending ? '발급 중…' : !open ? (left <= 0 ? `QR ${total}개 발급 끝` : '결제 완료되면 QR 발급') : left <= 0 ? '제작용 CSV 다시 받기' : `QR ${left}개 발급`}
          </button>
        </form>
      )}
      {state.message && <p className={`adm-msg ${state.ok ? 'ok' : 'err'}`}>{state.message}</p>}
      {it.length > 0 && (
        <div className="adm-issue">
          <div className="adm-issue-acts">
            <button
              type="button"
              className="adm-btn primary"
              onClick={() => saveCsv(`${it[0].orderNo}_제작용.csv`, [MAKE_HEAD, ...it.map((u) => [u.orderNo, u.no, u.design, u.model, typeName(u.type), u.qr])])}
            >
              제작용 CSV (인쇄 파일 만들기)
            </button>
          </div>
          <p className="adm-hint">카드는 재고 · 등록권에서 뽑아 둔 것 중 아무거나 케이스마다 한 장씩 넣으면 돼요.</p>
          <table className="adm-table">
            <thead>
              <tr>
                <th>번호</th>
                <th>케이스</th>
                <th>QR</th>
              </tr>
            </thead>
            <tbody>
              {it.map((u) => (
                <tr key={u.qr}>
                  <td>{u.no}</td>
                  <td>
                    {u.name} / {u.model} / {typeName(u.type)}
                  </td>
                  <td>
                    <b className="mono">{u.qr}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
