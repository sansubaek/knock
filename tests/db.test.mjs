import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

// 메모리 안의 PostgreSQL에 db 폴더의 SQL을 순서대로 실행한다. 실제 DB에는 연결하지 않는다.
let db
const rows = async (q, args) => (await db.query(q, args)).rows
const one = async (q, args) => (await rows(q, args))[0]
const U = n => '00000000-0000-0000-0000-' + String(n).padStart(12, '0')
let seq = 0
async function member() {
  const id = U(++seq)
  await db.query('insert into auth.users values($1)', [id])
  const page = (await one("insert into pages(owner_id, line) values($1, 'bang') returning id", [id])).id
  return { id, page }
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
async function qr(mode = 'ticket') {
  const n = ++seq
  const id = 'QQQQ' + LETTERS[Math.floor(n / 31)] + LETTERS[n % 31]
  await db.query("insert into qr_codes(id, line, code_hmac, claim_mode) values($1, 'bang', 'x', $2)", [id, mode])
  return id
}
async function card() {
  const code = 'card' + ++seq
  await db.query("insert into claim_tickets(code_hmac, batch, seq) values($1, 'T', $2)", [code, seq])
  return code
}
const claim = async (q, m, code) => (await one('select claim_case($1, $2, $3, $4) r', [q, m.id, m.page, code])).r
const caseOf = id => one('select status, owner_id, page_id, code_used_at from qr_codes where id = $1', [id])
const events = async id => (await rows('select event, user_id from case_events where qr_id = $1 order by id', [id]))
const save = async (m, state, base = null, by = 'phone') => (await one('select save_room($1, $2, $3, $4) r', [m.id, JSON.stringify(state), base, by])).r

before(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } })
  // Supabase가 미리 만들어 두는 것 중 SQL이 쓰는 것만 흉내 낸다.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    create schema storage; create table storage.buckets(id text primary key, name text, public bool, file_size_limit int, allowed_mime_types text[]);
    create table storage.objects(id int, bucket_id text, name text);
    create function storage.foldername(t text) returns text[] language sql as $$ select string_to_array(t, '/') $$;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`)
  const files = ['schema.sql', ...readdirSync('db').filter(f => /^\d{3}_.*\.sql$/.test(f)).sort()]
  for (const file of files) await db.exec(readFileSync('db/' + file, 'utf8'))
  // 첫 스키마를 빼면 어떤 파일을 다시 실행해도 안전해야 한다.
  for (const file of files.slice(1)) await db.exec(readFileSync('db/' + file, 'utf8'))
})
after(() => db.close())

test('카드 한 장은 케이스 하나에만 쓰이고 케이스 주인은 한 명이다', async () => {
  const [a, b, q1, q2, c1, c2] = [await member(), await member(), await qr(), await qr(), await card(), await card()]
  assert.equal(await claim(q1, a, c1), 'ok')
  assert.equal(await claim(q2, b, c1), 'used')
  assert.equal(await claim(q1, b, c2), 'taken')
  assert.equal((await caseOf(q1)).owner_id, a.id)
  assert.equal((await caseOf(q2)).owner_id, null)
})

test('한 회원이 케이스를 여러 개 등록해도 방은 하나다', async () => {
  const a = await member()
  const cases = [await qr(), await qr(), await qr('pair')]
  for (const q of cases.slice(0, 2)) assert.equal(await claim(q, a, await card()), 'ok')
  await db.query("update qr_codes set status = 'active', owner_id = $1, page_id = $2, code_used_at = now() where id = $3", [a.id, a.page, cases[2]])
  await save(a, { room: 'one' }, 0)
  // 어느 케이스를 찍어도 주인의 같은 방이 나온다.
  const seen = await rows("select r.state->>'room' room from qr_codes q join rooms r on r.owner_id = q.owner_id where q.id = any($1)", [cases])
  assert.deepEqual(seen.map(r => r.room), ['one', 'one', 'one'])
  // 등록 요청이 겹쳐도 방의 뼈대가 두 개 생기지 않는다.
  await assert.rejects(db.query("insert into pages(owner_id, line) values($1, 'bang')", [a.id]), /pages_one_bang/)
  // 탈퇴하면 모두 다시 등록할 수 있다.
  await db.query('delete from auth.users where id = $1', [a.id])
  for (const q of cases) assert.equal((await caseOf(q)).status, 'issued')
})

test('탈퇴하면 케이스가 주인 없는 상태로 돌아가고 같은 카드로 다시 등록된다', async () => {
  const [a, b, q, c] = [await member(), await member(), await qr(), await card()]
  await claim(q, a, c)
  await db.query("insert into lost_messages(qr_id, message, finder_contact) values($1, '카페에 맡겼어요', '010')", [q])
  // 관리 화면에서 계정만 지워도 케이스가 꼬이지 않아야 한다.
  await db.query('delete from auth.users where id = $1', [a.id])
  assert.deepEqual(await caseOf(q), { status: 'issued', owner_id: null, page_id: null, code_used_at: null })
  assert.equal(await claim(q, b, c), 'ok')
  // 전 주인에게 온 말과 연락처가 새 주인에게 보이면 안 된다.
  assert.equal((await rows('select 1 from lost_messages where qr_id = $1', [q])).length, 0)
  assert.deepEqual((await events(q)).map(e => [e.event, e.user_id]), [['claimed', null], ['released', null], ['claimed', b.id]])
})

test('주인과 상태, 방이 어긋난 케이스는 저장되지 않는다', async () => {
  const [a, b, q] = [await member(), await member(), await qr('pair')]
  await assert.rejects(db.query('update qr_codes set owner_id = $1, page_id = $2 where id = $3', [a.id, a.page, q]), /사용 중/)
  await assert.rejects(db.query("update qr_codes set status = 'active', owner_id = $1, page_id = $2 where id = $3", [a.id, b.page, q]), /다른 회원의 방/)
  await assert.rejects(db.query("update qr_codes set status = 'active' where id = $1", [q]), /주인/)
  await db.query("update qr_codes set status = 'active', owner_id = $1, page_id = $2, code_used_at = now() where id = $3", [a.id, a.page, q])
  assert.equal((await caseOf(q)).status, 'active')
})

test('폐기하면 주인이 풀리고 이력이 남으며 다시 등록되지 않는다', async () => {
  const [a, q, c] = [await member(), await qr(), await card()]
  await claim(q, a, c)
  await db.query("update qr_codes set status = 'retired', lost_mode = false where owner_id = $1", [a.id])
  assert.equal((await caseOf(q)).owner_id, null)
  assert.deepEqual((await events(q)).map(e => e.event), ['claimed', 'retired'])
  assert.equal(await claim(q, a, c), 'no_case')
  // 등록 화면이 확인을 마친 직후 관리자가 폐기한 경우
  await assert.rejects(db.query("update qr_codes set status = 'active', owner_id = $1, page_id = $2 where id = $3 and owner_id is null", [a.id, a.page, q]), /폐기된/)
})

test('등록된 채로 만든 케이스도 이력이 남고, 회원은 방의 뼈대를 지울 수 없다', async () => {
  const a = await member()
  await db.query("insert into qr_codes(id, line, code_hmac, status, owner_id, page_id) values('ZZZZZ2', 'bang', 'x', 'active', $1, $2)", [a.id, a.page])
  assert.deepEqual(await events('ZZZZZ2'), [{ event: 'claimed', user_id: a.id }])
  await db.exec(`set role authenticated; set test.uid = '${a.id}'`)
  await assert.rejects(db.query('delete from pages where id = $1', [a.page]), /permission denied/)
  await db.exec("reset role; set test.uid = ''")
})

test('두 기기에서 고치면 덮지 않고 양쪽을 모두 남긴다', async () => {
  const m = await member()
  assert.deepEqual(await save(m, { room: 'a' }, 0, 'phone'), { ok: true, revision: 1 })
  assert.deepEqual(await save(m, { room: 'phone' }, 1, 'phone'), { ok: true, revision: 2 })
  assert.deepEqual(await save(m, { room: 'laptop' }, 1, 'laptop'), { ok: false, conflict: true, revision: 2 })
  assert.equal((await one('select state from rooms where owner_id = $1', [m.id])).state.room, 'phone')
  // 방이 없는 줄 알고 처음 저장하는 다른 기기도 덮지 않는다.
  assert.equal((await save(m, { room: 'new' }, 0, 'tablet')).conflict, true)
  // 노트북이 자기 것으로 저장하기로 하면 휴대폰의 방은 이전 방으로 남는다.
  assert.deepEqual(await save(m, { room: 'laptop' }, 2, 'laptop'), { ok: true, revision: 3 })
  const kept = (await rows('select reason, state from room_versions where owner_id = $1 order by id', [m.id])).map(v => v.reason + ':' + v.state.room)
  assert.deepEqual(kept, ['before:a', 'conflict:laptop', 'conflict:new', 'before:phone'])
})

test('같은 화면이 응답을 못 받고 이어서 저장한 것은 충돌이 아니다', async () => {
  const m = await member()
  await save(m, { _t: 1, room: 'a' }, 0)
  // 화면을 닫으며 보낸 저장. 화면은 새 번호를 모른다.
  assert.deepEqual(await save(m, { _t: 2, room: 'b' }, 1), { ok: true, revision: 2 })
  assert.deepEqual(await save(m, { _t: 3, room: 'c' }, 1), { ok: true, revision: 3 })
  // 같은 내용을 다시 보내거나 늦게 도착한 옛 저장은 지금 방을 바꾸지 않는다.
  assert.deepEqual(await save(m, { _t: 3, room: 'c' }, 1), { ok: true, revision: 3, skipped: true })
  assert.deepEqual(await save(m, { _t: 2, room: 'b' }, 1), { ok: true, revision: 3, skipped: true })
  assert.equal((await one('select state from rooms where owner_id = $1', [m.id])).state.room, 'c')
})

test('이전 방은 한 시간 간격으로 다섯 개까지 남는다', async () => {
  const m = await member()
  await save(m, { n: 0 })
  for (let n = 1; n <= 3; n++) await save(m, { n })
  assert.equal((await rows('select 1 from room_versions where owner_id = $1', [m.id])).length, 1)
  for (let n = 4; n <= 12; n++) {
    await db.query("update room_versions set saved_at = saved_at - interval '2 hours' where owner_id = $1", [m.id])
    await save(m, { n })
  }
  for (let n = 0; n < 5; n++) await save(m, { other: n }, 0, 'laptop')
  const kept = async reason => (await rows('select state from room_versions where owner_id = $1 and reason = $2 order by id desc', [m.id, reason])).map(v => v.state)
  assert.deepEqual((await kept('before')).map(v => v.n), [11, 10, 9, 8, 7])
  assert.deepEqual((await kept('conflict')).map(v => v.other), [4, 3, 2])
})

test('공개 범위와 분실 설정은 방 내용에서만 정해진다', async () => {
  const m = await member()
  const read = () => one('select visibility, lost_on, lost_note from rooms where owner_id = $1', [m.id])
  await save(m, { set: { vis: 'friends' } })
  assert.deepEqual(await read(), { visibility: 'all', lost_on: false, lost_note: null })
  await save(m, { set: { vis: 'me', lost: { on: true, msg: '가'.repeat(200) } } })
  assert.deepEqual(await read(), { visibility: 'me', lost_on: true, lost_note: '가'.repeat(80) })
  await assert.rejects(db.query("update rooms set visibility = 'all' where owner_id = $1", [m.id]))
  await assert.rejects(save(m, []), /rooms_state/)
})

test('방 표와 이력은 본인과 서버만 다룰 수 있다', async () => {
  const [a, b] = [await member(), await member()]
  await save(a, { room: 1 })
  await db.query("insert into consents(user_id, doc, version) values($1, 'terms', '2027-01-01')", [a.id])
  const as = async (role, uid, q) => {
    await db.exec(`set role ${role}; set test.uid = '${uid}'`)
    try { return (await db.query(q)).rows.length } catch { return 'denied' } finally { await db.exec("reset role; set test.uid = ''") }
  }
  for (const table of ['rooms', 'consents']) {
    assert.equal(await as('authenticated', a.id, 'select 1 from ' + table), 1, table)
    assert.equal(await as('authenticated', b.id, 'select 1 from ' + table), 0, table)
    assert.equal(await as('anon', '', 'select 1 from ' + table), 'denied', table)
  }
  for (const table of ['room_versions', 'case_events', 'db_changes']) assert.equal(await as('authenticated', a.id, 'select 1 from ' + table), 'denied', table)
  assert.equal(await as('authenticated', a.id, "update rooms set state = '{}'"), 'denied')
  assert.equal(await as('authenticated', a.id, `select save_room('${a.id}', '{}', null, 'x')`), 'denied')
})

test('찍힌 적이 있는 QR은 지울 수 없다', async () => {
  const [scanned, fresh] = [await qr(), await qr()]
  await db.query('insert into scan_logs(qr_id) values($1)', [scanned])
  await assert.rejects(db.query('delete from qr_codes where id = $1', [scanned]), /scan_logs/)
  await db.query('delete from qr_codes where id = $1', [fresh])
})

test('어떤 SQL을 실행했는지 남는다', async () => {
  assert.deepEqual((await rows('select name from db_changes order by name')).map(r => r.name), ['009_missing_tables', '010_rooms', '011_limit_blocks'])
})

test('블록이 40개인 옛 페이지도 다시 저장되고 41개째는 막는다', async () => {
  const a = await member()
  const add = id => db.query("insert into blocks(id, page_id, type) values($1, $2, 'text') on conflict (id) do update set position = 1", [id, a.page])
  const ids = Array.from({ length: 40 }, (_, i) => U(900000 + i))
  for (const id of ids) await add(id)
  // 편집기는 있던 블록도 insert ... on conflict 로 다시 넣는다.
  for (const id of ids) await add(id)
  await assert.rejects(add(U(900040)), /too many blocks/)
  // 동시에 저장해 41개가 된 페이지도 있던 블록은 고칠 수 있다.
  await db.exec('alter table blocks disable trigger blocks_limit')
  await add(U(900041))
  await db.exec('alter table blocks enable trigger blocks_limit')
  await add(ids[0])
})
