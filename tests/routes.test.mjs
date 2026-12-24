import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { AFTER_LOGIN, ROOM, safeNext } from '../lib/member/next-path.ts'
import { startsInRoom } from '../lib/room/pp-hosts.ts'

test('갈 곳을 정하지 않은 로그인은 첫 설정을 확인하고 내 방으로 간다', () => {
  assert.equal(ROOM, '/room')
  assert.equal(AFTER_LOGIN, '/onboarding?next=/room')
  for (const next of [undefined, null, '', 'https://evil.example', '//evil.example', '/\\evil.example']) {
    assert.equal(safeNext(next), AFTER_LOGIN)
    // 첫 설정 화면은 자기 자신으로 다시 보내면 안 된다.
    assert.equal(safeNext(next, ROOM), ROOM)
  }
  for (const next of ['/my', '/c/ABC234', '/room?c=ABC234']) assert.equal(safeNext(next), next)
})

test('회원과 문의 화면에는 knock 이름이 보이지 않는다', () => {
  for (const file of ['app/(member)/login/page.tsx', 'app/(member)/signup/page.tsx', 'app/(member)/onboarding/page.tsx', 'app/(member)/onboarding/actions.ts',
    'app/(member)/account/password/page.tsx', 'app/(member)/account/password/PasswordForm.tsx', 'app/(member)/auth/recovery/page.tsx', 'app/(info)/support/page.tsx']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /knock/i, file)
  }
})

test('PeaPod 첫 화면은 로그인한 사람에게만 내 방으로 바뀐다', () => {
  for (const host of ['peapod.kr', 'WWW.peapod.kr', 'peapod.kr:443']) {
    assert.equal(startsInRoom(host, '/', true), true, host)
    assert.equal(startsInRoom(host, '/', false), false, host)
  }
  // 소개 페이지, 케이스 구경, QR은 로그인해도 그대로 열린다.
  for (const path of ['/index.html', '/cases', '/room.html', '/c/ABC234']) assert.equal(startsInRoom('peapod.kr', path, true), false, path)
  for (const host of ['knockqr.kr', 'peapod.kr.evil.example', null]) assert.equal(startsInRoom(host, '/', true), false, String(host))
})
