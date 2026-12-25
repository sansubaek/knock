import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'

/**
 * 탈퇴. 옛 화면(/my)과 방 앱이 함께 쓴다. 실패하면 false.
 * 계정을 지우면 방과 페이지도 DB에서 함께 지워지고, 케이스는 주인 없는 상태로 돌아가
 * 같은 카드로 다시 등록할 수 있다 (db/010_rooms.sql 의 guard_case). 계정과 케이스가 한 번에 바뀌므로
 * 중간에 실패해도 주인 없는 계정이나 폐기된 케이스가 남지 않는다.
 */
export async function deleteAccountOf(db: ReturnType<typeof createAdminClient>, userId: string) {
  // 올린 사진이 남아 있으면 계정이 지워지지 않을 수 있어 먼저 지운다
  const { data: files } = await db.storage.from('page-media').list(userId, { limit: 1000 })
  if (files?.length) await db.storage.from('page-media').remove(files.map((f) => `${userId}/${f.name}`))
  const { error } = await db.auth.admin.deleteUser(userId)
  if (error) console.error('delete account', error.message)
  return !error
}
