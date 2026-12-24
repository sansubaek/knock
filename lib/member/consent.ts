import 'server-only'
import { legalVersion } from '@/lib/legal'
import type { createAdminClient } from '@/lib/supabase/admin'

/** 동의 화면을 마친 회원이 어떤 판에 언제 동의했는지 남긴다. 같은 판은 처음 동의한 시각을 유지한다 */
export async function recordConsent(db: ReturnType<typeof createAdminClient>, userId: string) {
  const rows = [
    { user_id: userId, doc: 'age14', version: '1' },
    { user_id: userId, doc: 'terms', version: legalVersion('terms') },
    { user_id: userId, doc: 'privacy', version: legalVersion('privacy') },
  ]
  const { error } = await db.from('consents').upsert(rows, { onConflict: 'user_id,doc,version', ignoreDuplicates: true })
  // 가입은 막지 않는다. 빠진 기록은 서버 로그로 찾는다
  if (error) console.error('consent', error.message)
}
