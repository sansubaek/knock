import type { Metadata } from 'next'
import { ShopFrame } from '../ShopFrame'
import { FindForm } from './FindForm'

export const metadata: Metadata = { title: '주문 조회 · PeaPod', robots: { index: false } }

export default async function FindPage({ searchParams }: { searchParams: Promise<{ no?: string }> }) {
  const { no } = await searchParams
  return (
    <ShopFrame>
      <FindForm no={(no ?? '').slice(0, 20)} />
    </ShopFrame>
  )
}
