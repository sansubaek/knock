import { gunzipSync, gzipSync } from 'node:zlib'
import type { SupabaseClient } from '@supabase/supabase-js'

type State = Record<string, unknown>
type Part = { v: number; i: number; n: number; z: string }
export type Saved = { ok: boolean; revision?: number; conflict?: boolean; skipped?: boolean; msg?: string }

const MAX_JSON = 600_000
const isState = (v: unknown): v is State => !!v && typeof v === 'object' && !Array.isArray(v)

/** 방과 저장 번호. 읽지 못하면 던진다: 방이 없다고 답하면 화면이 새 방을 만들어 진짜 방을 덮는다 */
export async function loadRoom(db: SupabaseClient, userId: string): Promise<{ state: State | null; revision: number }> {
  const read = async () => {
    const { data, error } = await db.from('rooms').select('state, revision').eq('owner_id', userId).maybeSingle()
    if (error) throw new Error('방 읽기: ' + error.message)
    return data as { state: State; revision: number } | null
  }
  const room = await read()
  if (room) return { state: room.state, revision: room.revision }
  const old = await readOldRoom(db, userId)
  if (!old) return { state: null, revision: 0 }
  const { data, error } = await db.rpc('save_room', { p_user: userId, p_state: old, p_base: 0, p_by: 'migrate' })
  if (error) throw new Error('방 옮기기: ' + error.message)
  if (data.ok) return { state: old, revision: data.revision }
  const moved = await read()
  if (!moved) throw new Error('방 옮기기: 다시 읽지 못함')
  return { state: moved.state, revision: moved.revision }
}

export async function saveRoom(db: SupabaseClient, userId: string, state: unknown, base: number | null, by: string | null): Promise<Saved> {
  if (!isState(state)) return { ok: false, msg: '잘못된 요청이에요.' }
  if (JSON.stringify(state).length > MAX_JSON) return { ok: false, msg: '방에 담긴 것이 너무 많아요.' }
  const { data, error } = await db.rpc('save_room', { p_user: userId, p_state: state, p_base: base, p_by: by })
  if (error) {
    console.error('save_room', error.message)
    return { ok: false, msg: '저장하지 못했어요.' }
  }
  if (!data.ok) return { ok: false, conflict: true, revision: data.revision, msg: '다른 기기에서 먼저 저장했어요.' }
  // 늦게 도착한 옛 저장이다. 옛 위치도 옛 내용으로 되돌리면 안 된다
  if (data.skipped) return { ok: true, revision: data.revision, skipped: true }
  await copyToOldPlace(db, userId, state).catch((e) => console.error('옛 위치 저장', (e as Error).message))
  return { ok: true, revision: data.revision }
}

// ── 예전 저장 방식 ──
// 방을 gzip 해서 blocks 표에 숨김 블록(type 'pp_state')으로 나눠 담던 방식.
// 새 표로 옮길 때 읽고, 배포를 되돌려도 방이 남아 있도록 당분간 쓰기도 한다. 새 표가 자리 잡으면 이 아래를 지운다.

const CHUNK = 9000

async function oldPage(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await db.from('pages').select('id').eq('owner_id', userId).eq('line', 'bang').order('created_at').limit(1)
  if (error) throw new Error('페이지 읽기: ' + error.message)
  return (data?.[0]?.id as string | undefined) ?? null
}

async function readOldRoom(db: SupabaseClient, userId: string): Promise<State | null> {
  const pageId = await oldPage(db, userId)
  if (!pageId) return null
  const { data, error } = await db.from('blocks').select('data').eq('page_id', pageId).eq('type', 'pp_state')
  if (error) throw new Error('옛 방 읽기: ' + error.message)
  if (!data?.length) return null
  const byV = new Map<number, Part[]>()
  for (const r of data) {
    const d = r.data as Partial<Part> | null
    if (!d || typeof d.v !== 'number' || typeof d.i !== 'number' || typeof d.n !== 'number' || typeof d.z !== 'string') continue
    byV.set(d.v, [...(byV.get(d.v) ?? []), d as Part])
  }
  for (const v of [...byV.keys()].sort((a, b) => b - a)) {
    const parts = byV.get(v)!
    if (parts.length !== parts[0].n) continue // 올리다 만 것은 건너뛴다
    try {
      const z = parts.sort((a, b) => a.i - b.i).map((p) => p.z).join('')
      const state = JSON.parse(gunzipSync(Buffer.from(z, 'base64'), { maxOutputLength: MAX_JSON * 4 }).toString('utf8'))
      if (isState(state)) return state
    } catch {
      // 깨진 판은 건너뛰고 그 전 판을 본다
    }
  }
  throw new Error('옛 방이 있지만 읽을 수 있는 판이 없음')
}

async function copyToOldPlace(db: SupabaseClient, userId: string, state: State) {
  const pageId = await oldPage(db, userId)
  if (!pageId) return
  const z = gzipSync(Buffer.from(JSON.stringify(state), 'utf8')).toString('base64')
  const n = Math.ceil(z.length / CHUNK)
  const v = Date.now()
  const rows = Array.from({ length: n }, (_, i) => ({
    page_id: pageId, type: 'pp_state', position: 9000 + i, is_visible: false, data: { v, i, n, z: z.slice(i * CHUNK, (i + 1) * CHUNK) },
  }))
  const { error } = await db.from('blocks').insert(rows)
  if (error) throw new Error(error.message)
  // 새 판이 다 들어간 뒤에 '더 옛날' 판만 지운다 (저장 두 개가 동시에 와도 서로를 지우지 않게)
  await db.from('blocks').delete().eq('page_id', pageId).eq('type', 'pp_state').lt('data->>v', String(v))
}
