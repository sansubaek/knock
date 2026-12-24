'use client'

import { useState, useTransition } from 'react'
import { PAY, PAY_READY } from '@/lib/shop/shop-catalog'
import { payDoneAction, payStartAction } from './actions'

type PayResponse = { code?: string; message?: string; paymentId?: string } | undefined
declare global {
  interface Window {
    PortOne?: { requestPayment: (o: Record<string, unknown>) => Promise<PayResponse> }
  }
}
const SDK = (process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_PORTONE_SDK) || 'https://cdn.portone.io/v2/browser-sdk.js'

function loadSdk() {
  return new Promise<void>((ok, no) => {
    if (window.PortOne) return ok()
    const s = document.createElement('script')
    s.src = SDK
    s.onload = () => ok()
    s.onerror = () => no(new Error('sdk'))
    document.head.appendChild(s)
  })
}

export function PayButton({ no, phone }: { no: string; phone: string }) {
  const [busy, start] = useTransition()
  const [msg, setMsg] = useState('')
  const [paid, setPaid] = useState(false)

  const pay = () =>
    start(async () => {
      setMsg('')
      const s = await payStartAction(no, phone)
      if (!s.ok) return setMsg(s.message)
      try {
        await loadSdk()
      } catch {
        return setMsg('결제창을 불러오지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.')
      }
      // 금액은 서버가 준 값만 쓴다. 바뀌어도 서버가 포트원에 다시 물어봐서 걸러 낸다.
      const r = await window.PortOne!.requestPayment({
        storeId: PAY.storeId,
        channelKey: PAY.channelKey,
        paymentId: s.no,
        orderName: s.orderName,
        totalAmount: s.total,
        currency: 'CURRENCY_KRW',
        payMethod: 'CARD',
        customer: s.customer,
        redirectUrl: `${location.origin}/order/done`,
      })
      if (r?.code !== undefined) return setMsg(r.message || '결제가 취소됐어요. 다시 누르면 이어서 결제할 수 있어요.')
      const d = await payDoneAction(s.no)
      setPaid(d.ok)
      setMsg(d.message)
    })

  if (paid)
    return (
      <p className="shop-paid" role="status">
        {msg} 만들기 시작하면 주문 조회에 표시돼요.
      </p>
    )
  return (
    <>
      <button type="button" className="shop-btn" onClick={pay} disabled={busy || !PAY_READY}>
        {!PAY_READY ? '결제 준비 중' : busy ? '결제하는 중' : '결제하기'}
      </button>
      {msg && (
        <p className="shop-err" role="alert">
          {msg}
        </p>
      )}
    </>
  )
}
