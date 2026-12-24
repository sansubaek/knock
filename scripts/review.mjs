import { checkRelatedIssue } from './issue-codes.mjs'
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'

const headings = ['무엇이 바뀌나요?', '어디서 확인하나요?', '무엇을 해 보나요?', '어떻게 되면 통과인가요?']

const withoutComments = body => (body ?? '').replace(/<!--[\s\S]*?(?:-->|$)/g, '')
const isBlank = value => /^(?:미정|TBD|TODO|없음|해당 없음|[.\s-]*)$/i.test(value.replace(/[*_~`]/g, '').trim())

export function missingSections(body) {
  const sections = new Set()
  let heading
  for (const line of withoutComments(body).split(/\r?\n/)) {
    const title = line.trim().match(/^#{1,6}\s+(.+)$/)
    if (title) {
      heading = title[1]
      continue
    }
    const value = line.trim().replace(/^(?:[-*+]\s*(?:\[[ xX]\])?|\d+\.)\s*/, '')
    if (!isBlank(value)) sections.add(heading)
  }
  return headings.filter(h => !sections.has(h))
}

// main에 합치면 운영에 배포된다. 포크에도 develop이 있을 수 있어 저장소까지 비교한다.
export function releaseProblem({ base, head }) {
  if (base.ref !== 'main' || (head.ref === 'develop' && head.repo?.full_name === base.repo.full_name)) return ''
  return 'main에는 이 저장소의 develop에서 온 PR만 합칩니다. PR의 대상 브랜치를 develop으로 바꿔 주세요.'
}

const dbLabels = ['별도 AI 리뷰 결과', 'DB 실행 순서', '개발 DB 결과', '운영 DB 실행 여부']

export function missingDbNotes(body, paths) {
  if (!paths.some(path => /^db\/.*\.sql$/.test(path))) return []
  const lines = withoutComments(body).split(/\r?\n/).map(line => line.trim().replace(/^[-*+]\s*/, ''))
  return dbLabels.filter(label => !lines.some(line => line.startsWith(label + ':') && !isBlank(line.slice(label.length + 1).trim())))
}

const technicalPaths = [
  /^(db|lib|scripts|tests|\.github\/workflows)\//,
  /^app\/(api|admin|c|\(member\)|\(knock\)\/my|\(shop\)\/order)\//,
  /^app\/.*actions\.ts$/,
  /^components\/(knock\/visitor\.tsx|keepForm\.ts)$/,
  /^public\/pp\/account\.js$/,
  /^(proxy\.ts|next\.config\.ts|vercel\.json|package(-lock)?\.json|playwright\.config\.ts)$/,
]

// 로그인·저장은 public/pp/account.js에 있지만 화면 파일에도 관련 코드가 남아 있어, 바뀐 줄에 이 이름이 있을 때만 개발자가 확인한다.
// 화면 코드 곳곳에서 부르는 save()는 제외하고 저장 방식을 정하는 코드만 찾는다.
// @@ 줄에는 바뀐 곳을 감싼 함수 이름이 있어 저장 함수 안쪽의 변경도 함께 찾는다.
const roomFiles = ['public/pp/room.html', 'public/pp/room.js']
const roomTechnical = new RegExp([
  /localStorage|sessionStorage|document\.cookie|sendBeacon|password|\/api\/|\b(?:fetch|api)\(/,
  /\b(?:applyBoot|AUTH|SYNCED|syncT|save0|flushNow)\b/,
  /\bfunction (?:save|push|queue|clean|loadState|acct|otp|pwReset|pwNew)\b|\b(?:save|loadState|wipe)=/,
].map(pattern => pattern.source).join('|'))

export function needsTechnicalReview(files, body, roomDiff = '') {
  return files.some(path => technicalPaths.some(pattern => pattern.test(path))) ||
    roomDiff.split('\n').some(line => /^(?:[+-]|@@)/.test(line) && roomTechnical.test(line)) ||
    /^\s*- \[x\] 기술 확인 필요/im.test(body ?? '')
}

if (import.meta.main) {
  const pr = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).pull_request
  const problem = releaseProblem(pr)
  if (problem) {
    console.error('::error::' + problem)
    process.exitCode = 1
  }
  const missing = missingSections(pr.body)
  if (missing.length) {
    // Only fixed labels, never untrusted PR text, go into Actions commands.
    console.error('::error::PR 본문에 다음 항목을 채워 주세요 — ' + missing.join(' / '))
    process.exitCode = 1
  }
  const base = pr.base.sha
  const head = pr.head.sha
  if (![base, head].every(sha => /^[a-f0-9]{40}$/.test(sha))) throw new Error('비교할 버전을 확인해 주세요.')
  const diff = (...args) => execFileSync('git', ['diff', '--no-renames', ...args],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const range = base + '...' + head
  const paths = diff('--name-only', '-z', range, '--').split('\0').filter(Boolean)
  const missingDb = missingDbNotes(pr.body, paths)
  if (missingDb.length) {
    console.error('::error::DB 파일이 바뀌었습니다. PR 본문의 개발자용 기록에 다음 항목을 채워 주세요 — ' + missingDb.join(' / '))
    process.exitCode = 1
  }
  const technicalCheck = needsTechnicalReview(paths, pr.body, diff('--text', '--unified=0', range, '--', ...roomFiles))
  appendFileSync(process.env.GITHUB_OUTPUT, 'technical=' + technicalCheck + '\n')
  const initialSetup = paths.includes('.github/workflows/issue-codes.yml') &&
    !!diff('--name-only', '--diff-filter=A', range, '--', '.github/workflows/issue-codes.yml').trim()
  // 배포 PR은 여러 이슈를 묶는다. 각 이슈 코드는 develop에 합칠 때 이미 확인했다.
  const ticket = pr.base.ref === 'main' ? null : await checkRelatedIssue(pr.body, paths, undefined, initialSetup)
  if (ticket) {
    const url = 'https://github.com/' + process.env.GITHUB_REPOSITORY + '/issues/' + ticket.number
    const link = '[' + ticket.code + '](' + url + ')' + (ticket.spec ? ' · ' + ticket.spec : '')
    appendFileSync(process.env.GITHUB_OUTPUT, 'ticket=' + link + '\n')
  }
  if (technicalCheck) console.log('::notice::개발자가 계정·저장·권한·검사 설정의 영향 여부를 추가로 확인해 주세요.')
}
