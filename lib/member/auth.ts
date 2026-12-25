import 'server-only'
import { redirect } from 'next/navigation'
import { loginUnknown } from '@/lib/member/login-unknown'
import { createClient } from '@/lib/supabase/server'

export type Profile = {
  id: string
  nickname: string | null
  role: 'user' | 'admin'
  is_over_14: boolean
  created_at: string
}

/** down: 로그인이나 회원 정보를 확인하지 못했다. user와 profile이 비어 있어도 로그아웃이나 첫 가입이 아닐 수 있다 */
export async function getSession() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()
  const user = data.user
  if (!user) return { supabase, user: null, profile: null as Profile | null, down: loginUnknown(error) }
  const { data: profile, error: unread } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()
  return { supabase, user, profile: (profile as Profile | null) ?? null, down: !!unread }
}

/** 로그인 + 첫 설정(닉네임, 만 14세 확인)까지 끝난 사용자만 통과 */
export async function requireMember(next: string) {
  const s = await getSession()
  if (s.down) throw new Error('로그인을 확인하지 못했어요')
  if (!s.user) redirect(`/login?next=${encodeURIComponent(next)}`)
  if (!s.profile?.is_over_14) redirect(`/onboarding?next=${encodeURIComponent(next)}`)
  return s as typeof s & { user: NonNullable<typeof s.user>; profile: Profile }
}

export async function requireAdmin() {
  const s = await requireMember('/admin')
  if (s.profile.role !== 'admin') redirect('/my')
  return s
}
