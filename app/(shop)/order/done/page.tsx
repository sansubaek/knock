import type { Metadata } from 'next'
import { settle } from '@/lib/shop/pay'
import { ShopFrame } from '../ShopFrame'

export const metadata: Metadata = { title: '결제 결과 · PeaPod', robots: { index: false } }
export const dynamic = 'force-dynamic'

/** 휴대폰에서는 카드사 앱에 다녀온 뒤 이 주소로 돌아온다. */
export default async function DonePage({ searchParams }: { searchParams: Promise<{ paymentId?: string; code?: string }> }) {
  const { paymentId = '', code } = await searchParams
  const no = String(paymentId).slice(0, 20)
  // 주소에 적힌 결과는 바꿔 쓸 수 있으므로 언제나 서버가 확인한다
  const r = await settle(no)
  const title = r.state === 'paid' ? '결제가 끝났어요' : r.state === 'check' ? '결제를 확인하고 있어요' : code ? '결제하지 않았어요' : '결제 결과를 확인하고 있어요'
  return (
    <ShopFrame>
      <div className="shop-narrow">
        <h1>{title}</h1>
        <section className="shop-card">
          {r.state !== 'none' && <p className="shop-no">{no}</p>}
          <p>{r.state === 'paid' ? '만들기 시작하면 주문 조회에 표시돼요.' : r.message}</p>
          <a className="shop-sub" href={`/order/find?no=${encodeURIComponent(no)}`}>
            {r.state === 'wait' ? '주문 조회에서 다시 결제하기' : '주문 조회로 가기'}
          </a>
        </section>
      </div>
    </ShopFrame>
  )
}
