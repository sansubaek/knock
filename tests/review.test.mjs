import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { missingDbNotes, missingSections, needsTechnicalReview, releaseProblem } from '../scripts/review.mjs'

const template = readFileSync('.github/pull_request_template.md', 'utf8')
const headings = ['무엇이 바뀌나요?', '어디서 확인하나요?', '무엇을 해 보나요?', '어떻게 되면 통과인가요?']
const example = ['가구 목록이 열린 채 유지돼요.', '팀 미리보기 /room', '목록 펴기를 한 번 눌러요.', '다른 가구를 고를 수 있어요.']
const filled = headings.map((name, i) => '## ' + name + '\n' + example[i]).join('\n')

test('양식 그대로 또는 빈 본문은 통과하지 않는다', () => {
  for (const input of [template, null, '']) assert.deepEqual(missingSections(input), headings)
})

test('실제 양식의 네 항목을 채우면 통과한다', () => {
  let body = template
  headings.forEach((h, i) => { body = body.replace('## ' + h, '## ' + h + '\n' + example[i]) })
  assert.deepEqual(missingSections(body.replaceAll('\n', '\r\n')), [])
})

test('주석, 빈 목록, 미정 표시나 다음 섹션으로 누락을 숨기지 않는다', () => {
  for (const blank of ['<!-- 예시 -->', '***', '1. ', '- [ ] ', '미정', '## 다른 질문\n통과']) {
    assert.deepEqual(missingSections(filled.replace(example[2], blank)), [headings[2]])
  }
})

test('변경 파일과 작성자의 표시를 함께 사용한다', () => {
  for (const path of ['public/pp/account.js', 'components/knock/visitor.tsx', 'app/(member)/login/LoginForm.tsx', 'app/(knock)/my/actions.ts', 'app/(shop)/order/PayButton.tsx', 'components/keepForm.ts', 'db/old.sql', 'app/api/pp/[op]/route.ts', 'app/(member)/signup/page.tsx', 'lib/room/pp.ts',
    'lib/supabase/admin.ts', '.github/workflows/verify.yml', 'package-lock.json']) {
    assert.equal(needsTechnicalReview(['README.md', path], ''), true, path)
  }
  assert.equal(needsTechnicalReview(['app/globals.css'], '- [x] 기술 확인 필요'), true)
  assert.equal(needsTechnicalReview(['README.md', 'app/globals.css'], template), false)
})

test('방 화면은 계정이나 저장 코드가 바뀐 줄이 있을 때만 기술 확인으로 분류한다', () => {
  const room = ['public/pp/room.html']
  const diff = line => ['--- a/public/pp/room.html', '+++ b/public/pp/room.html', '@@ -1 +1 @@', line].join('\n')
  for (const line of ["+ c.appendChild(el('span',null,'하늘색'))", '-.fold{height:40px}', '+ ST.room.wall=2;save();closeSheet()']) {
    assert.equal(needsTechnicalReview(room, '', diff(line)), false, line)
  }
  for (const line of ["+localStorage.removeItem(KEY)", "-if(!AUTH)return;", "+api('state',{state:ST})", '-function queue(){clearTimeout(syncT)}',
    '+save=function(){}', "+navigator.sendBeacon('/x')", '+function clean(s){return s}']) {
    assert.equal(needsTechnicalReview(room, '', diff(line)), true, line)
  }
  assert.equal(needsTechnicalReview([...room, 'lib/room/pp.ts'], '', diff('+.fold{}')), true)
  // git이 @@ 뒤에 적는 함수 이름으로 저장 함수 안쪽의 변경도 찾는다.
  assert.equal(needsTechnicalReview(room, '', '@@ -9 +9 @@ function clean(s){const d=defState()\n+ r.items=[]'), true)
  assert.equal(needsTechnicalReview(room, '', '@@ -9 +9 @@ function otp(e,up,p){\n+ if(t.length<4)return'), true)
  assert.equal(needsTechnicalReview(room, '', '@@ -9 +9 @@ function chrome(){\n+ r.items=[]'), false)
})

const repo = { full_name: 'team/knock' }
const pull = (head, base, headRepo = repo) => ({ head: { ref: head, repo: headRepo }, base: { ref: base, repo } })

test('main에는 같은 저장소의 develop에서 온 PR만 합칠 수 있다', () => {
  assert.equal(releaseProblem(pull('develop', 'main')), '')
  assert.equal(releaseProblem(pull('fix/1-room', 'develop')), '')
  for (const pr of [pull('fix/1-room', 'main'), pull('develop', 'main', { full_name: 'other/knock' }), pull('develop', 'main', null)]) {
    assert.match(releaseProblem(pr), /develop/)
  }
})

const dbLabels = ['별도 AI 리뷰 결과', 'DB 실행 순서', '개발 DB 결과', '운영 DB 실행 여부']
const dbNotes = '- 별도 AI 리뷰 결과: 지적 없음\n- DB 실행 순서: 004 → 005\n- 개발 DB 결과: 두 번 실행해도 같음\n- 운영 DB 실행 여부: 아직 안 함'

test('SQL이 바뀐 PR만 DB 항목 세 줄을 요구한다', () => {
  for (const label of dbLabels) assert.ok(template.includes('- ' + label + ':'), label)
  assert.deepEqual(missingDbNotes(template, ['db/004_shop_orders.sql']), dbLabels)
  assert.deepEqual(missingDbNotes(null, ['db/002_보강.sql']), dbLabels)
  assert.deepEqual(missingDbNotes(template, ['db/knock-DB-가이드.md', 'app/page.tsx']), [])
  assert.deepEqual(missingDbNotes(dbNotes.replaceAll('\n', '\r\n'), ['db/schema.sql']), [])
  for (const blank of ['', '**', '미정', '**미정**', '해당 없음', '<!-- 004 -->']) {
    assert.deepEqual(missingDbNotes(dbNotes.replace('004 → 005', blank), ['db/schema.sql']), [dbLabels[1]], blank)
  }
})

// 실제 검사와 같은 방식으로 스크립트를 실행한다. 이슈 코드가 없으면 조회 전에 멈추므로 네트워크는 쓰지 않는다.
function runReview(t, { head, base, file, body }) {
  const dir = mkdtempSync(join(tmpdir(), 'knock-review-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' }).trim()
  git('init', '-q')
  git('commit', '-q', '--allow-empty', '-m', 'base')
  const from = git('rev-parse', 'HEAD')
  mkdirSync(dirname(join(dir, file)), { recursive: true })
  writeFileSync(join(dir, file), 'x')
  git('add', '.')
  git('commit', '-q', '-m', 'change')
  const pr = pull(head, base)
  pr.base.sha = from
  pr.head.sha = git('rev-parse', 'HEAD')
  pr.body = body
  writeFileSync(join(dir, 'event.json'), JSON.stringify({ pull_request: pr }))
  return spawnSync(process.execPath, [resolve('scripts/review.mjs')], {
    cwd: dir, encoding: 'utf8',
    env: { ...process.env, GITHUB_EVENT_PATH: join(dir, 'event.json'), GITHUB_OUTPUT: join(dir, 'out'), GITHUB_REPOSITORY: repo.full_name },
  })
}

test('배포 PR은 이슈 코드 없이 통과하고 작업 PR은 코드가 필요하다', t => {
  const release = runReview(t, { head: 'develop', base: 'main', file: 'app/page.tsx', body: filled })
  assert.equal(release.status, 0, release.stderr)
  const work = runReview(t, { head: 'fix/1-room', base: 'develop', file: 'app/page.tsx', body: filled })
  assert.equal(work.status, 1)
  assert.match(work.stderr, /관련 코드/)
})

test('잘못된 대상, 빈 질문, 빠진 DB 항목은 배포 PR에서도 실패한다', t => {
  const direct = runReview(t, { head: 'fix/1-room', base: 'main', file: 'README.md', body: filled })
  assert.equal(direct.status, 1)
  assert.match(direct.stderr, /main에는/)
  const empty = runReview(t, { head: 'develop', base: 'main', file: 'app/page.tsx', body: '' })
  assert.equal(empty.status, 1)
  const sql = { head: 'develop', base: 'main', file: 'db/004.sql' }
  const missing = runReview(t, { ...sql, body: filled })
  assert.equal(missing.status, 1)
  assert.match(missing.stderr, /운영 DB 실행 여부/)
  assert.equal(runReview(t, { ...sql, body: filled + '\n' + dbNotes }).status, 0)
})
