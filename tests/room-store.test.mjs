import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gzipSync } from 'node:zlib'
import { loadRoom, saveRoom } from '../lib/room/store.ts'

// 표 이름과 함수 이름별로 정해 둔 답을 돌려주는 가짜 DB
function fakeDb({ rooms = [], blocks = { data: [] }, rpc = { data: { ok: true, revision: 1 } } }) {
  const calls = []
  const reads = [...rooms]
  const answer = table => {
    if (table === 'rooms') return reads.length > 1 ? reads.shift() : reads[0] ?? { data: null }
    if (table === 'pages') return { data: [{ id: 'page' }] }
    return blocks
  }
  const chain = (table, op) => {
    const q = { then: (ok, no) => Promise.resolve(op === 'select' ? answer(table) : { error: null }).then(ok, no) }
    for (const f of ['select', 'eq', 'order', 'limit', 'lt', 'maybeSingle', 'single']) q[f] = () => q
    return q
  }
  return {
    calls,
    from: table => ({
      select: () => chain(table, 'select'),
      insert: rows => { calls.push(['insert', table, rows.length]); return chain(table, 'insert') },
      delete: () => { calls.push(['delete', table]); return chain(table, 'delete') },
    }),
    rpc: async (name, args) => { calls.push([name, args]); return rpc },
  }
}
const packed = state => [{ data: { v: 5, i: 0, n: 1, z: gzipSync(JSON.stringify(state)).toString('base64') } }]

test('DB를 읽지 못하면 방이 없다고 하지 않고 실패한다', async () => {
  // 방이 없다고 답하면 화면이 새 방을 만들어 진짜 방을 덮는다.
  await assert.rejects(loadRoom(fakeDb({ rooms: [{ data: null, error: { message: 'timeout' } }] }), 'u'), /timeout/)
  await assert.rejects(loadRoom(fakeDb({ blocks: { data: null, error: { message: 'down' } } }), 'u'), /down/)
  await assert.rejects(loadRoom(fakeDb({ blocks: { data: [{ data: { v: 1, i: 0, n: 2, z: 'x' } }] } }), 'u'), /옛 방/)
})

test('옛 위치의 방은 처음 열 때 새 표로 옮긴다', async () => {
  const db = fakeDb({ blocks: { data: packed({ room: 'old' }) } })
  assert.deepEqual(await loadRoom(db, 'u'), { state: { room: 'old' }, revision: 1 })
  assert.deepEqual(db.calls, [['save_room', { p_user: 'u', p_state: { room: 'old' }, p_base: 0, p_by: 'migrate' }]])
  assert.deepEqual(await loadRoom(fakeDb({}), 'u'), { state: null, revision: 0 })
  // 옮기는 사이 다른 기기가 먼저 옮겼으면 그 방을 쓴다.
  const raced = fakeDb({ rooms: [{ data: null }, { data: { state: { room: 'new' }, revision: 3 } }], blocks: { data: packed({ room: 'old' }) }, rpc: { data: { ok: false, conflict: true, revision: 3 } } })
  assert.deepEqual(await loadRoom(raced, 'u'), { state: { room: 'new' }, revision: 3 })
})

test('저장이 받아들여진 방만 되돌리기용 옛 위치에도 남긴다', async () => {
  const saved = fakeDb({})
  assert.deepEqual(await saveRoom(saved, 'u', { a: 1 }, 4, 'tab'), { ok: true, revision: 1 })
  assert.deepEqual(saved.calls[0], ['save_room', { p_user: 'u', p_state: { a: 1 }, p_base: 4, p_by: 'tab' }])
  assert.ok(saved.calls.some(c => c[0] === 'insert' && c[1] === 'blocks'))
  // 늦게 도착한 옛 저장은 새 표도, 옛 위치도 바꾸지 않는다.
  const late = fakeDb({ rpc: { data: { ok: true, revision: 7, skipped: true } } })
  assert.deepEqual(await saveRoom(late, 'u', { a: 0 }, 4, 'tab'), { ok: true, revision: 7, skipped: true })
  assert.equal(late.calls.length, 1)
  const clash = fakeDb({ rpc: { data: { ok: false, conflict: true, revision: 9 } } })
  const result = await saveRoom(clash, 'u', { a: 1 }, 4, 'tab')
  assert.equal(result.conflict, true)
  assert.equal(result.revision, 9)
  assert.equal(clash.calls.length, 1)
  for (const bad of [null, [], 'x', { a: 'x'.repeat(600_001) }]) {
    const db = fakeDb({})
    assert.equal((await saveRoom(db, 'u', bad, null, null)).ok, false)
    assert.equal(db.calls.length, 0)
  }
})
