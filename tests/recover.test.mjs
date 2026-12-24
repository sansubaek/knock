import assert from 'node:assert/strict'
import { test } from 'node:test'
import { recoverPassword } from '../lib/member/recover.ts'

function fakeAuth({ verify = null, update = null } = {}) {
  const calls = []
  return {
    calls,
    verifyOtp: async args => { calls.push(['verify', args]); return { error: verify } },
    updateUser: async args => { calls.push(['update', args]); return { error: update } },
    signOut: async args => { calls.push(['signOut', args]); return { error: null } },
  }
}
const run = auth => recoverPassword(auth, 'garam@example.com', '123456', 'new-password')

test('메일 숫자를 확인한 뒤에만 비밀번호를 바꾼다', async () => {
  const auth = fakeAuth()
  assert.equal(await run(auth), '')
  assert.deepEqual(auth.calls, [
    ['verify', { email: 'garam@example.com', token: '123456', type: 'recovery' }],
    ['update', { password: 'new-password' }],
  ])
  for (const message of ['Token has expired or is invalid', 'network']) {
    const wrong = fakeAuth({ verify: { message } })
    assert.notEqual(await run(wrong), '')
    assert.deepEqual(wrong.calls.map(c => c[0]), ['verify'])
  }
})

test('지금 쓰는 비밀번호를 넣었으면 그대로 로그인한다', async () => {
  const auth = fakeAuth({ update: { code: 'same_password', message: 'same' } })
  assert.equal(await run(auth), '')
  assert.ok(!auth.calls.some(c => c[0] === 'signOut'))
})

test('숫자를 쓴 뒤 저장이 거절되면 로그아웃하고 숫자를 다시 받게 한다', async () => {
  for (const [code, text] of [['weak_password', /쉬워요/], ['unexpected', /저장하지 못했어요/]]) {
    const auth = fakeAuth({ update: { code, message: code } })
    const msg = await run(auth)
    assert.match(msg, text)
    assert.match(msg, /다시 받/)
    assert.deepEqual(auth.calls.at(-1), ['signOut', { scope: 'local' }])
  }
})
