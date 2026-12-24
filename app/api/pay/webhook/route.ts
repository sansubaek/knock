import { settle, webhookOk } from '@/lib/shop/pay'

export const dynamic = 'force-dynamic'

/** 결제창을 닫아 버리거나 인터넷이 끊겨도, 포트원이 여기로 결제 결과를 알려 준다. */
export async function POST(req: Request) {
  const raw = await req.text()
  if (raw.length > 20_000 || !webhookOk(raw, req.headers)) return new Response('bad signature', { status: 401 })
  let id: unknown
  try {
    id = JSON.parse(raw)?.data?.paymentId
  } catch {
    return new Response('bad body', { status: 400 })
  }
  if (typeof id !== 'string') return new Response('ok')
  try {
    // 알림 내용은 믿지 않고, 번호만 받아서 포트원에 다시 물어본다
    await settle(id, true)
    return new Response('ok')
  } catch {
    return new Response('retry', { status: 500 })
  }
}
