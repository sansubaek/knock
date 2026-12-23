import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { areas, checkRelatedIssue, describeIssue, syncTitle } from '../scripts/issue-codes.mjs'

// Read the labels the two forms actually render into the issue body.
function form(name, number, spec = '') {
  const yaml = readFileSync('.github/ISSUE_TEMPLATE/' + name + '.yml', 'utf8')
  const headings = [...yaml.matchAll(/^      label: (.+)$/gm)].map(m => m[1])
  assert.ok(headings.includes('관련 명세 코드'))
  const body = headings.map(h => '### ' + h + '\n\n' + (h === '관련 명세 코드' ? spec : '내용')).join('\n\n')
  return { number, title: (name === 'bug' ? '[버그] ' : '[제안] ') + '가구 목록', body }
}

test('기능 제안과 버그는 같은 명세에 연결해도 서로 다른 번호를 받는다', () => {
  assert.equal(describeIssue(form('feature', 123, 'ROOM-002')).title, '[REQ-123] [ROOM-002] 가구 목록')
  assert.equal(describeIssue(form('bug', 124, ' room-002 ')).title, '[BUG-124] [ROOM-002] 가구 목록')
})

test('명세를 모르면 빈 값과 GitHub 기본 문구를 허용한다', () => {
  for (const value of ['', '_No response_']) {
    const issue = form('feature', 1, value)
    issue.body = issue.body.replaceAll('\n', '\r\n')
    assert.equal(describeIssue(issue).title, '[REQ-1] 가구 목록')
  }
})

test('미등록 명세는 제목에 입력값을 노출하지 않고 수정해도 같은 번호를 쓴다', () => {
  const bad = describeIssue(form('bug', 8, 'ROOM-999'))
  assert.equal(bad.title, '[BUG-8] [명세 확인 필요] 가구 목록')
  const corrected = { ...form('bug', 8, 'AUTH-001'), title: bad.title }
  const good = describeIssue(corrected)
  assert.equal(good.title, '[BUG-8] [AUTH-001] 가구 목록')
  assert.equal(describeIssue({ ...corrected, title: good.title }).title, good.title)
  assert.equal(describeIssue({ ...corrected, title: '[버그] [BUG-8] [AUTH-001] 가구 목록' }).title, good.title)
})

test('일반 글·PR·이미 발급된 글은 수정하지 않고 새 글은 제목만 수정한다', async () => {
  const changes = []
  const original = form('bug', 21, 'ROOM-001')
  for (const issue of [{ ...original, body: '본문' }, { ...original, pull_request: {} }, original,
    { ...original, title: '[BUG-21] [ROOM-001] 가구 목록' }]) {
    await syncTitle(21, async (number, update) => {
      assert.equal(number, 21)
      if (update) changes.push(update)
      return issue
    })
  }
  assert.deepEqual(changes, [{ title: '[BUG-21] [ROOM-001] 가구 목록' }])
})

test('쓰기 권한이 거부되면 성공으로 보고하지 않는다', async () => {
  await assert.rejects(syncTitle(3, async (_, update) => {
    if (update) throw new Error('403')
    return form('bug', 3)
  }), /403/)
})

const product = ['docs/guide.md', 'app/page.tsx']
function issued(name, number, spec) {
  const issue = form(name, number, spec)
  return { ...issue, title: describeIssue(issue).title }
}

test('PR의 코드가 실제 같은 번호·종류의 이슈와 맞을 때만 연결한다', async () => {
  for (const [type, code] of [['bug', 'BUG-124'], ['feature', 'REQ-124']]) {
    const result = await checkRelatedIssue('관련 코드: ' + code + ' Refs #124', product, async number => {
      assert.equal(number, 124)
      return issued(type, number, 'ROOM-002')
    })
    assert.deepEqual(result, { code, number: 124, spec: 'ROOM-002' })
  }
})

test('다른 종류, 미발급 제목, PR 번호, 잘못된 명세와 조회 실패를 구분한다', async () => {
  const check = api => checkRelatedIssue('관련 코드: BUG-5', product, api)
  for (const issue of [issued('feature', 5), form('bug', 5), issued('bug', 6), { ...issued('bug', 5), pull_request: {} }]) {
    await assert.rejects(check(async () => issue), /이슈와 일치/)
  }
  await assert.rejects(check(async () => issued('bug', 5, 'ROOM-999')), /명세 코드/)
  await assert.rejects(check(async () => { throw new Error('404') }), /404/)
})

test('관련 번호가 다르거나 비었거나 같은 줄이 두 번 나오면 조회 전에 중단한다', async () => {
  for (const body of ['관련 코드: BUG-1 Refs #2', '관련 코드: BUG-1\nCloses #2', '관련 코드: BUG-1\nFixes: #2', '관련 코드: BUG-0', '관련 코드: BUG-001', '관련 코드: ROOM-001',
    '관련 코드: BUG-1\n관련 코드: BUG-2', '<!-- 관련 코드: REQ-2 -->', '관련 코드: 해당 없음', '']) {
    await assert.rejects(checkRelatedIssue(body, product, () => assert.fail()), /관련 코드/)
  }
})

test('문서·협업 설정만 바꿀 때만 코드 없이 진행한다', async () => {
  const template = readFileSync('.github/pull_request_template.md', 'utf8')
  assert.match(template, /^관련 코드:/m)
  const docs = ['README.md', 'db/knock-DB-가이드.md', '.github/workflows/verify.yml', 'scripts/review.mjs', 'tests/review.test.mjs']
  assert.equal(await checkRelatedIssue(template, docs, () => assert.fail()), null)
  await assert.rejects(checkRelatedIssue(template, ['package.json', 'package-lock.json'], () => assert.fail()), /관련 코드/)
  assert.equal(await checkRelatedIssue(template, [...docs, 'package.json'], () => assert.fail(), true), null)
  for (const path of ['app/page.tsx', 'public/pp/room.html', 'content/terms.md', 'db/004.sql']) {
    await assert.rejects(checkRelatedIssue(template, [...docs, path], () => assert.fail()), /관련 코드/)
  }
})

test('AI가 쓰는 이슈 본문은 버그 양식의 필수 질문을 모두 담고 번호를 받는다', () => {
  const yaml = readFileSync('.github/ISSUE_TEMPLATE/bug.yml', 'utf8')
  const required = yaml.split(/^  - type: /m).filter(field => /required: true/.test(field)).map(field => /^      label: (.+)$/m.exec(field)[1])
  assert.ok(required.includes('얼마나 불편한가요?'))
  const body = /^~~~markdown\n([\s\S]*?)^~~~$/m.exec(readFileSync('AGENTS.md', 'utf8'))?.[1] ?? ''
  for (const label of required) assert.ok(body.includes('### ' + label + '\n'), label)
  assert.equal(describeIssue({ number: 124, title: '[버그] 가구 목록이 닫혀요', body }).title, '[BUG-124] [방 · ROOM-002] 가구 목록이 닫혀요')
})

// 양식에서 고른 분야까지 채운 이슈. GitHub는 고른 항목의 글자를 그대로 본문에 넣는다.
function withArea(name, option, spec = '') {
  const issue = form(name, 7, spec)
  return { ...issue, body: issue.body.replace('### 어느 부분인가요?\n\n내용', '### 어느 부분인가요?\n\n' + option) }
}

test('두 양식에서 고를 수 있는 모든 분야가 제목에 붙는다', () => {
  for (const [name, code] of [['feature', 'REQ-7'], ['bug', 'BUG-7']]) {
    const yaml = readFileSync('.github/ISSUE_TEMPLATE/' + name + '.yml', 'utf8')
    const field = yaml.split(/^  - type: /m).find(f => f.includes('label: 어느 부분인가요?'))
    assert.match(field, /^dropdown[\s\S]*required: true/)
    const options = [...field.matchAll(/^        - (.+)$/gm)].map(m => m[1])
    assert.deepEqual(options.map(o => o.split(' · ')[0]), areas)
    options.forEach((option, i) => {
      assert.equal(describeIssue(withArea(name, option)).title, '[' + code + '] [' + areas[i] + '] 가구 목록')
    })
  }
})

test('분야와 명세를 함께 표시하고 나중에 고쳐도 앞머리가 쌓이지 않는다', () => {
  const steps = [
    [withArea('feature', '케이스·QR · 스캔'), '[REQ-7] [케이스·QR] 가구 목록'],
    [withArea('feature', '케이스·QR · 스캔', 'ROOM-999'), '[REQ-7] [케이스·QR · 명세 확인 필요] 가구 목록'],
    [withArea('feature', '방 · 꾸미기', 'ROOM-002'), '[REQ-7] [방 · ROOM-002] 가구 목록'],
    [withArea('feature', '없는 분야', 'ROOM-002'), '[REQ-7] [ROOM-002] 가구 목록'],
  ]
  let title = '[제안] 가구 목록'
  for (const [issue, expected] of steps) {
    title = describeIssue({ ...issue, title }).title
    assert.equal(title, expected)
    assert.equal(describeIssue({ ...issue, title }).title, expected)
  }
  assert.equal(describeIssue({ ...withArea('bug', '방 · 꾸미기'), title: '[버그] [아이폰] 화면이 멈춰요' }).title, '[BUG-7] [방] [아이폰] 화면이 멈춰요')
})

test('명세표에 없는 대괄호 내용은 제목에 남긴다', () => {
  assert.equal(describeIssue({ ...withArea('bug', '방 · 꾸미기'), title: '[버그] [HTTP-404] 화면이 멈춰요' }).title, '[BUG-7] [방] [HTTP-404] 화면이 멈춰요')
})

test('main에 없던 명세를 추가하는 PR도 번호가 같으면 통과한다', async () => {
  // 이슈 제목은 main의 명세표로, PR 검사는 PR의 명세표로 만들어져 앞머리가 다를 수 있다.
  const issue = { ...withArea('feature', '방 · 꾸미기', 'ROOM-002'), title: '[REQ-7] [방 · 명세 확인 필요] 가구 목록' }
  assert.deepEqual(await checkRelatedIssue('관련 코드: REQ-7', product, async () => issue), { code: 'REQ-7', number: 7, spec: 'ROOM-002' })
})
