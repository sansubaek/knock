import type { Metadata } from 'next'
import { DESIGNS, MODEL_KEY } from '@/lib/shop/shop-catalog'
import { OrderFlow } from './OrderFlow'
import { ShopFrame } from './ShopFrame'

export const metadata: Metadata = {
  title: '케이스 주문 · PeaPod',
  description: '찍으면 내 방이 열리는 폰케이스',
  robots: { index: false },
}

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ design?: string; model?: string }> }) {
  const { design, model } = await searchParams
  return (
    <ShopFrame>
      <OrderFlow first={DESIGNS.find((d) => d.id === design)?.id ?? DESIGNS[0].id} firstModel={Object.keys(MODEL_KEY).find((m) => MODEL_KEY[m] === model) ?? ''} />
    </ShopFrame>
  )
}
