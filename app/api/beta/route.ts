import { NextResponse, type NextRequest } from 'next/server'
import { submitBeta } from '@/lib/forms'
import { sameOrigin } from '@/lib/request'

// 정적 홈페이지(home.html)의 베타 신청 폼이 여기로 보낸다
export async function POST(req: NextRequest) {
  const body: Record<string, unknown> | null = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ ok: false, message: '잘못된 요청이에요.' }, { status: 400 })
  }
  if (!sameOrigin(req)) {
    return NextResponse.json({ ok: false, message: '잘못된 요청이에요.' }, { status: 403 })
  }
  const res = await submitBeta({ get: (k: string) => (typeof body[k] === 'boolean' ? (body[k] ? 'on' : '') : body[k]) })
  return NextResponse.json(res, { status: res.ok ? 200 : 400 })
}
