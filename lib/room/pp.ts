import 'server-only'
import { randomUUID } from 'node:crypto'
import { getTemplate } from '@/lib/content'
import { codeMatches, hmacCode } from '@/lib/crypto'
import { PEAPOD_TEST_IDS, peapodCodeMatches } from '@/lib/room/peapod-test'
import { unitsOf } from '@/lib/shop/shop-catalog'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * PeaPod 정식 구조의 서버 쪽 (2026-11-25).
 * - 케이스: 기존 qr_codes 표를 그대로 쓴다 (주인 owner_id, 등록 시각 code_used_at).
 * - 계정: 기존 Supabase Auth + profiles (닉네임, 만 14세 확인).
 * - 방: rooms 표. 읽기와 저장은 lib/room/store.ts 에 있다.
 */

type Db = ReturnType<typeof createAdminClient>

export const PP_ID_RE = /^[A-HJKMNP-Z2-9]{6}$/
const NICK_RE = /^[가-힣a-zA-Z0-9]{2,10}$/
const RESERVED = ['운영자', '관리자', '운영팀', '피팟', 'peapod', 'admin', 'root', 'system', '손님']

// 2차 실물 테스트 케이스 6개의 방 테마 (qr_codes 에는 테마 칸이 없다)
const TEST_THEME: Record<string, string> = {
  '2UG37J': 'sunset',
  '857MJ2': 'sunset',
  NZWXKN: 'doodle',
  WSFRSU: 'doodle',
  U2J6JT: 'door',
  C8KT6P: 'door',
  Y6ZCN9: 'doodle',
  BQ5H2G: 'doodle',
}

export function ppId(raw: unknown) {
  const s = String(raw ?? '').trim().toUpperCase()
  return PP_ID_RE.test(s) ? s : null
}

// 파는 케이스는 디자인 하나에 방 테마 하나. 테마 그림은 public/pp/room.html 의 THM 에 있다
const DESIGN_THEME: Record<string, string> = { 'P2-01': 'wave', 'P2-02': 'cherry', 'P2-03': 'chalk', 'P2-04': 'todo', 'P2-05': 'satin', 'P2-06': 'news' }

/** 케이스 번호 -> 방 테마. 주문표를 읽지 못해도 방은 열려야 하므로 오류는 테마 없음으로 넘긴다. */
export async function themesOf(db: Db, ids: string[]): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>(ids.map((id) => [id, TEST_THEME[id] ?? null]))
  const rest = ids.filter((id) => !TEST_THEME[id])
  if (!rest.length) return out
  // 새로 만드는 케이스는 QR 줄에 디자인이 적혀 있다 (재고도 마찬가지). 007 을 실행하기 전이면 아래 주문표 쪽으로 넘어간다
  const { data: own } = await db.from('qr_codes').select('id, design').in('id', rest).not('design', 'is', null)
  for (const r of own ?? []) out.set(r.id, DESIGN_THEME[r.design] ?? null)
  const left = rest.filter((id) => !own?.some((r) => r.id === id))
  if (!left.length) return out
  const { data: q, error } = await db.from('qr_codes').select('id, shop_order_id, shop_unit').in('id', left).not('shop_order_id', 'is', null)
  if (error || !q?.length) return out
  const { data: os } = await db.from('shop_orders').select('id, items').in('id', [...new Set(q.map((r) => r.shop_order_id as string))])
  const items = new Map((os ?? []).map((o) => [o.id as string, unitsOf(o.items)]))
  for (const r of q) {
    const u = items.get(r.shop_order_id)?.find((x) => x.no === r.shop_unit)
    if (u) out.set(r.id, DESIGN_THEME[u.design] ?? null)
  }
  return out
}

export function nickErr(n: string) {
  if (!NICK_RE.test(n)) return '한글·영문·숫자만, 2~10자로 지어 주세요.'
  const lo = n.toLowerCase()
  if (RESERVED.some((w) => lo.includes(w))) return '그 이름은 쓸 수 없어요.'
  return ''
}

export type CaseRow = {
  id: string
  status: string
  owner_id: string | null
  page_id: string | null
  code_hmac: string
  code_used_at: string | null
  /** pair: 이 케이스와 짝인 6자리 숫자. ticket: 아무 카드에나 적힌 6자리 등록권 */
  claim_mode?: 'pair' | 'ticket'
}

const CASE_COLS = 'id, status, owner_id, page_id, code_hmac, code_used_at'

/** 케이스 한 줄. 2차 테스트 케이스는 처음 찍힐 때 줄을 만든다. 읽지 못하면 던진다: 없다고 답하면 등록되지 않은 QR로 보인다 */
export async function caseRow(db: Db, id: string): Promise<CaseRow | null> {
  let { data, error } = await db.from('qr_codes').select(`${CASE_COLS}, claim_mode`).eq('id', id).maybeSingle()
  // 007 을 실행하기 전이면 claim_mode 칸이 없다. 이미 나간 케이스가 멈추지 않게 예전 칸만 다시 읽는다
  if (error?.code === '42703') ({ data, error } = (await db.from('qr_codes').select(CASE_COLS).eq('id', id).maybeSingle()) as { data: typeof data; error: typeof error })
  if (error) throw new Error('케이스 읽기: ' + error.message)
  if (data) return data as CaseRow
  if (!PEAPOD_TEST_IDS.has(id)) return null
  // 테스트 케이스의 코드 확인은 lib/peapod-test 목록으로 한다. code_hmac 에는 아무도 모르는 값을 넣어 둔다.
  await db.from('qr_codes').insert({ id, line: 'bang', code_hmac: hmacCode(randomUUID()) })
  const { data: again } = await db.from('qr_codes').select(CASE_COLS).eq('id', id).maybeSingle()
  return (again as CaseRow | null) ?? null
}

export function caseCodeOk(row: CaseRow, code: string) {
  return PEAPOD_TEST_IDS.has(row.id) ? peapodCodeMatches(row.id, code) : codeMatches(code, row.code_hmac)
}

export async function pageOf(db: Db, userId: string): Promise<string | null> {
  const { data } = await db.from('pages').select('id').eq('owner_id', userId).eq('line', 'bang').order('created_at').limit(1)
  return data && data.length ? (data[0].id as string) : null
}

export async function ensurePage(db: Db, userId: string): Promise<string | null> {
  const have = await pageOf(db, userId)
  if (have) return have
  const { data } = await db
    .from('pages')
    .insert({ owner_id: userId, line: 'bang', template: getTemplate('bang', null).key })
    .select('id')
    .single()
  // 등록과 저장이 겹쳐 다른 요청이 먼저 만들었으면 그것을 쓴다 (한 회원에 하나만 생긴다)
  return (data?.id as string | undefined) ?? pageOf(db, userId)
}

/** 손님에게 보여 줄 만큼만 고른다. 편지·코인·커플룸 같은 건 내보내지 않는다. */
export function ownerView(state: Record<string, unknown> | null) {
  const s = (state ?? {}) as Record<string, any>
  const set = s.set && typeof s.set === 'object' ? s.set : {}
  const room = s.room && typeof s.room === 'object' ? s.room : null
  return {
    vis: set.vis === 'me' ? 'me' : set.vis === 'all' ? 'all' : 'friends',
    lost: set.lost && set.lost.on ? String(set.lost.msg ?? '').slice(0, 80) : null,
    look: s.look && typeof s.look === 'object' ? s.look : null,
    status: typeof s.status === 'string' ? s.status.slice(0, 20) : 'rest',
    room: room
      ? {
          wall: room.wall,
          floor: room.floor,
          spot: room.spot,
          items: Array.isArray(room.items) ? room.items.slice(0, 120) : [],
          deco: Array.isArray(room.deco) ? room.deco.slice(0, 60) : [],
          notes: Array.isArray(room.notes) ? room.notes.slice(0, 40) : [],
          theme: room.theme ?? null,
          pet: room.pet ?? undefined,
          pets: Array.isArray(room.pets) ? room.pets.slice(0, 3) : undefined,
          sz: room.sz === 1 ? 1 : undefined,
          mbox: Array.isArray(room.mbox) ? room.mbox.slice(0, 2) : undefined,
        }
      : null,
  }
}

/** 한국 날짜의 오늘 0시 (UTC 시각 문자열) */
export function kstDayStart() {
  const now = new Date(Date.now() + 9 * 3600e3)
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 9 * 3600e3
  return new Date(start).toISOString()
}
