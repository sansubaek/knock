import assert from 'node:assert/strict'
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
