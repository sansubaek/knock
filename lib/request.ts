import 'server-only'
import { headers } from 'next/headers'
import type { NextRequest } from 'next/server'
import { ipKey, visitorHash } from '@/lib/crypto'

/** 다른 사이트에서 보낸 요청을 거른다. 'null'처럼 주소가 아닌 출처도 막는다 */
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === req.nextUrl.host
  } catch {
    return false
  }
}

export async function requestInfo() {
  const h = await headers()
  // Vercel은 x-real-ip를 직접 채워준다 (사용자가 바꿀 수 없음)
  const ip = h.get('x-real-ip') || (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || '0.0.0.0'
  const ua = (h.get('user-agent') ?? '').slice(0, 300)
  return { ip, ua, visitor: visitorHash(ip, ua), rl: ipKey(ip) }
}
