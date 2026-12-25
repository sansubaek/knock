'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getSession } from '@/lib/member/auth'
import { str } from '@/lib/content'
import { deleteAccountOf } from '@/lib/member/delete-account'
import { createAdminClient } from '@/lib/supabase/admin'

export async function setLostMode(form: FormData) {
  const qr = String(form.get('qr') ?? '')
  const on = form.get('on') === '1'
  const note = str(form.get('note'), 200).trim()
  const { supabase, user } = await getSession()
  if (!user) redirect('/login?next=/my')
  // RLS와 컬럼 권한 때문에 내 QR의 lost_mode, lost_note만 바뀐다
  // 끌 때는 적어둔 한마디를 지우지 않는다
  await supabase.from('qr_codes').update(on ? { lost_mode: true, lost_note: note || null } : { lost_mode: false }).eq('id', qr)
  revalidatePath('/my')
}

export async function updateNickname(form: FormData) {
  const nickname = str(form.get('nickname'), 20).trim()
  const { supabase, user } = await getSession()
  if (!user || !nickname) return
  await supabase.from('profiles').update({ nickname }).eq('id', user.id)
  revalidatePath('/my')
}

export async function deleteAccount(_prev: { message: string }, form: FormData) {
  if (String(form.get('confirm') ?? '').trim() !== '탈퇴') return { message: '확인란에 "탈퇴"라고 적어주세요.' }
  const { supabase, user } = await getSession()
  if (!user) redirect('/login')
  if (!(await deleteAccountOf(createAdminClient(), user.id))) return { message: '탈퇴 처리 중 문제가 생겼어요. 문의하기로 알려주세요.' }
  await supabase.auth.signOut()
  redirect('/?bye=1')
}
