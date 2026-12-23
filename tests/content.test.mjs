import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { cleanBlockData, cleanTheme, defaultBlocks, getTemplate, safeHref, templatesFor } from '../lib/content.ts'

test('방과 명함은 다른 기본 내용을 사용하고 잘못된 테마는 같은 종류의 기본값으로 돌아간다', () => {
  for (const [line, first] of [['bang', 'profile'], ['dot', 'card']]) {
    const block = defaultBlocks(line, '가람')[0]
    assert.equal(block.type, first)
    assert.equal(block.data.name, '가람')
    assert.deepEqual(getTemplate(line, 'unknown'), templatesFor(line)[0])
    assert.equal(getTemplate(line, 'unknown').line, line)
  }
})

test('프로필은 허용된 항목과 길이만 저장한다', () => {
  assert.deepEqual(cleanBlockData('profile', { name: '가'.repeat(25), bio: '  안녕 ', extra: '제외' }),
    { name: '가'.repeat(20), bio: '안녕' })
  assert.deepEqual(cleanBlockData('unknown', { name: '가람' }), {})
})

test('정상 링크와 색상은 유지하고 잘못된 값은 제외한다', () => {
  assert.equal(safeHref('example.org'), 'https://example.org/')
  assert.equal(safeHref('잘못된 주소'), null)
  assert.deepEqual(cleanTheme({ accent: '#aB12f3' }), { accent: '#aB12f3' })
  assert.deepEqual(cleanTheme({ accent: '#123' }), {})
})

test('방 앱이 부르는 파일은 이름의 해시와 내용이 같다', () => {
  // 이 파일들은 1년 동안 캐시된다. 내용을 바꾸고 이름을 그대로 두면 사용자는 옛 파일을 계속 쓴다.
  const room = readFileSync('public/pp/room.html', 'utf8')
  const files = [...room.matchAll(/<script src="\/pp\/assets\/([\w.]+)"><\/script>/g)].map(m => m[1])
  assert.equal(files.length, 3)
  for (const file of files) {
    const hash = createHash('sha256').update(readFileSync('public/pp/assets/' + file)).digest('hex')
    assert.equal(file.split('.')[1], hash.slice(0, 10), file)
  }
})

test('방 앱의 코드는 정해진 순서로 한 번씩 불러온다', () => {
  // account.js는 앞 파일의 함수를 감싸서 바꾸므로 순서가 바뀌면 저장과 로그인이 옛 동작으로 돌아간다.
  const room = readFileSync('public/pp/room.html', 'utf8')
  const names = [...room.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1].replace(/\.[0-9a-f]{10}\.js$/, '.js'))
  assert.deepEqual(names, ['/pp/assets/three.js', '/pp/assets/models.js', '/pp/assets/body.js', '/pp/room.js', '/pp/account.js'])
  assert.match(room, /<link rel="stylesheet" href="\/pp\/room\.css">/)
})
