'use client'

import { useState, useTransition } from 'react'
import { fmt, SHOP_STATUS, typeName } from '@/lib/shop/shop-catalog'
import { findAction } from '../actions'
import { PayButton } from '../PayButton'

type R = Awaited<ReturnType<typeof findAction>>

export function FindForm({ no }: { no: string }) {
  const [res, setRes] = useState<R | null>(null)
  const [phone, setPhone] = useState('')
  const [busy, start] = useTransition()
  return (
    <div className="shop-narrow">
      <h1>주문 조회</h1>
      <form
        className="shop-card shop-fields"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          setPhone(String(f.get('phone')))
          start(async () => setRes(await findAction(String(f.get('no')), String(f.get('phone')))))
        }}
      >
        <label>
          <span>주문번호</span>
          <input name="no" defaultValue={no} placeholder="PP261222-ABC234" required />
        </label>
        <label>
          <span>휴대폰 번호</span>
          <input name="phone" inputMode="tel" autoComplete="tel" required />
        </label>
        <button className="shop-btn" disabled={busy}>
          {busy ? '찾는 중' : '조회하기'}
        </button>
        {res && !res.ok && (
          <p className="shop-err" role="alert">
            {res.message}
          </p>
        )}
      </form>
      {res?.ok && (
        <section className="shop-card" aria-live="polite">
          <p className="shop-status">{SHOP_STATUS[res.order.status] ?? res.order.status}</p>
          <ul className="shop-lines">
            {res.order.items.map((l, i) => (
              <li key={i}>
                <div>
                  <b>{l.name}</b>
                  <span>
                    {l.model} · {typeName(l.type)} · {l.qty}개
                  </span>
                </div>
                <em>{fmt(l.unit * l.qty)}</em>
              </li>
            ))}
          </ul>
          <p className="shop-total">
            <span>배송비 포함</span>
            <b>{fmt(res.order.total)}</b>
          </p>
          {res.order.status === 'pending' && <PayButton no={res.order.order_no} phone={phone} />}
          {res.order.tracking_no && (
            <p>
              {res.order.carrier} {res.order.tracking_no}
            </p>
          )}
        </section>
      )}
    </div>
  )
}
