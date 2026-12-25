import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loginUnknown } from '../lib/member/login-unknown.ts'

test('로그인 서버에 닿지 못한 것을 로그아웃으로 보지 않는다', () => {
  for (const status of [0, 429, 500, 503, 530]) assert.equal(loginUnknown({ status }), true, String(status))
  // 로그인하지 않았거나, 세션이 끝났거나, 지워진 계정이다.
  for (const error of [null, undefined, {}, { status: 400 }, { status: 401 }, { status: 403 }]) assert.equal(loginUnknown(error), false, JSON.stringify(error))
})

test('방 화면과 방 서버 창구는 로그인 확인을 두 번 하지 않는다', () => {
  // 로그인 갱신은 /api/pp 가 직접 한다. proxy까지 거치면 저장할 때마다 로그인 서버를 한 번 더 부른다.
  const matcher = new RegExp('^' + readFileSync('proxy.ts', 'utf8').match(/matcher: \['(.+)'\]/)[1].replaceAll('\\\\', '\\') + '$')
  for (const path of ['/room', '/api/pp/boot', '/api/pp/state']) assert.doesNotMatch(path, matcher, path)
  for (const path of ['/', '/my', '/admin', '/c/ABC234', '/login', '/rooms', '/api/beta']) assert.match(path, matcher, path)
})

test('옛 편집기는 숨겨 둔 옛 방 데이터를 불러오지 않는다', () => {
  // 편집기는 받은 블록을 모두 다시 저장하고, 모르는 종류의 내용은 비운다. 불러오면 아직 옮기지 않은 방이 지워진다.
  const page = readFileSync('app/(knock)/my/page/[id]/page.tsx', 'utf8')
  assert.match(page, /from\('blocks'\)[^\n]*\.neq\('type', 'pp_state'\)/)
})
