import 'server-only'
import { PEAPOD_TEST_IDS } from '@/lib/room/peapod-test'
import { hostName, keepsOldPage } from '@/lib/room/pp-hosts'
import { createAdminClient } from '@/lib/supabase/admin'

/** knockqr.kr로 찍힌 QR이 갈 PeaPod 주소. 옛 페이지에 남아야 하거나 확인하지 못하면 null */
export async function peapodAddress(host: string | null, id: string): Promise<string | null> {
  if (hostName(host) !== 'knockqr.kr') return null
  const db = createAdminClient()
  const q = await db.from('qr_codes').select('line, owner_id, lost_mode, page_id, claim_mode').eq('id', id).maybeSingle()
  if (q.error || !q.data) return null
  const { owner_id: owner, lost_mode: lost, page_id: page } = q.data
  const none = { data: [], error: null }
  const [p, room, blocks] = await Promise.all([
    page ? db.from('pages').select('visibility').eq('id', page).limit(1) : none,
    owner ? db.from('rooms').select('owner_id').eq('owner_id', owner).limit(1) : none,
    page ? db.from('blocks').select('type').eq('page_id', page).limit(200) : none,
  ])
  if (p.error || room.error || blocks.error) return null
  const types = blocks.data.map((b) => b.type as string)
  const stays = keepsOldPage({
    id, line: q.data.line, peapodOnly: q.data.claim_mode === 'ticket' || PEAPOD_TEST_IDS.has(id), owned: !!owner, lost, visibility: (p.data[0]?.visibility as string | undefined) ?? null,
    hasRoom: room.data.length > 0 || types.includes('pp_state'), hasOldContent: types.some((t) => t !== 'pp_state'),
  })
  return stays ? null : `https://peapod.kr/c/${id}`
}
