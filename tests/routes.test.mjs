import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import config from '../next.config.ts'
import { AFTER_LOGIN, ROOM, safeNext } from '../lib/next-path.ts'

test('인쇄된 knockqr.kr QR은 같은 코드의 peapod.kr로 넘어간다', async () => {
  const rule = (await config.redirects()).find(r => r.source === '/c/:id')
  assert.deepEqual(rule, {
    source: '/c/:id', has: [{ type: 'host', value: 'knockqr.kr' }], destination: 'https://peapod.kr/c/:id', permanent: false,
  })
})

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

test('로그인·가입 화면에는 knock 이름이 보이지 않는다', () => {
  for (const file of ['app/login/page.tsx', 'app/signup/page.tsx', 'app/onboarding/page.tsx', 'app/onboarding/actions.ts',
    'app/account/password/page.tsx', 'app/account/password/PasswordForm.tsx', 'app/auth/recovery/page.tsx']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /knock/i, file)
  }
})
