import { readFileSync } from 'node:fs'

// The first table owns the spec IDs. The planning table repeats them.
const specTable = readFileSync(new URL('../docs/specifications.md', import.meta.url), 'utf8')
  .split(/^## /m).find(section => section.startsWith('확인할 동작')) ?? ''
const specs = new Set([...specTable.matchAll(/^\|\s*\[?([A-Z]+-\d{3,})(?=\]|\s*\|)/gm)].map(m => m[1]))
if (!specs.size) throw new Error('기능 명세표의 번호 열을 확인하세요.')

// 두 이슈 양식의 ‘어느 부분인가요?’ 선택지에서 ' · ' 앞부분과 같아야 한다.
export const areas = ['방', '케이스·QR', '회원', '주문·결제', '홈페이지·앱', '기타']
const tag = String.raw`(?:제안|버그|(?:REQ|BUG)-\d+|(?:(?:${areas.join('|')})(?: · )?)?(?:명세 확인 필요|${[...specs].join('|')})?)`
const oldTags = new RegExp(String.raw`^(?:\[(?!\])${tag}\]\s*)+`, 'i')

export function describeIssue(issue) {
  if (issue.pull_request) return null
  const body = (issue.body ?? '').replaceAll('\r', '')
  const request = /^### 누가, 언제 불편한가요\?$/m.test(body)
  const bug = /^### 어디에서 겪었나요\?$/m.test(body)
  if (request === bug) return null

  const code = (bug ? 'BUG-' : 'REQ-') + issue.number
  const sections = body.split(/^### /m).slice(1).filter(s => s.startsWith('관련 명세 코드\n'))
  const value = sections[0]?.slice('관련 명세 코드'.length).trim() ?? ''
  const spec = value === '_No response_' ? '' : value.toUpperCase()
  const invalid = sections.length > 1 || (!!spec && !specs.has(spec))
  const choice = /^### 어느 부분인가요\?\n+(.+)$/m.exec(body)?.[1].split(' · ')[0].trim()
  const area = areas.includes(choice) ? choice : ''
  const label = [area, invalid ? '명세 확인 필요' : spec].filter(Boolean).join(' · ')
  const original = issue.title.replace(oldTags, '')
  const title = ['[' + code + ']', label && '[' + label + ']', original].filter(Boolean).join(' ')
  return { code, spec, invalid, title }
}

// Only the same repository's issue endpoint is used. No event text goes into a shell.
export async function githubIssue(number, update) {
  if (!Number.isSafeInteger(number) || number < 1) throw new Error('잘못된 이슈 번호입니다.')
  const { GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env
  const result = await fetch('https://api.github.com/repos/' + GITHUB_REPOSITORY + '/issues/' + number, {
    method: update ? 'PATCH' : 'GET',
    headers: { Authorization: 'Bearer ' + GITHUB_TOKEN, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    body: update ? JSON.stringify(update) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (!result.ok) throw new Error('이슈 #' + number + ' 요청 실패 (' + result.status + '). 번호와 Actions 권한을 확인하세요.')
  return result.json()
}

export async function syncTitle(number, api = githubIssue) {
  const issue = await api(number)
  const info = describeIssue(issue)
  if (!info) return
  if (info.title !== issue.title) await api(number, { title: info.title })
  if (info.invalid) console.log('::warning::관련 명세 코드를 명세표에서 골라 수정하거나 비워 주세요.')
}

// Allow the initial tooling PR and documentation-only changes without a ticket.
// Unknown paths require a code. User-facing content/*.md is part of the product.
const tooling = [
  /^(docs|tests|\.github)\//,
  /^(README|CONTRIBUTING|AGENTS|CLAUDE)\.md$|^db\/[^/]+\.md$/,
  /^(\.gitignore|playwright\.config\.ts)$/,
  /^scripts\/(review|issue-codes)\.mjs$/,
]

export async function checkRelatedIssue(body, paths, api = githubIssue, initialSetup = false) {
  const text = (body ?? '').replace(/<!--[\s\S]*?(?:-->|$)/g, '')
  const fields = [...text.matchAll(/^[ \t]*관련 코드[ \t]*[:：](.*)$/gm)]
  const value = fields[0]?.[1].trim()
  const toolsOnly = paths.every(path => tooling.some(rule => rule.test(path)) ||
    (initialSetup && /^package(-lock)?\.json$/.test(path)))
  const references = [...text.matchAll(/\b(?:refs|close[sd]?|fix(?:es|ed)?|resolve[sd]?):?\s+#([0-9]+)\b/gi)]
  if (toolsOnly && fields.length < 2 && (!value || value === '해당 없음') && !references.length) return null

  const match = /^(REQ|BUG)-([1-9]\d*)(?:\s+(?:Refs|Closes)\s+#([1-9]\d*))?$/i.exec(value ?? '')
  if (fields.length !== 1 || !match || !Number.isSafeInteger(Number(match[2])) ||
      references.some(ref => ref[1] !== match[2])) {
    throw new Error('관련 코드 한 줄에 이슈 제목의 REQ-번호 또는 BUG-번호를 적어 주세요. 예) BUG-124 Refs #124')
  }
  const number = Number(match[2])
  const code = match[1].toUpperCase() + '-' + number
  const issue = await api(number)
  const info = describeIssue(issue)
  if (info?.invalid) throw new Error('이슈의 관련 명세 코드를 수정하거나 비운 뒤 다시 검사하세요.')
  // 제목의 분야와 명세는 main의 명세표로 만들어져 PR과 다를 수 있으므로 번호만 비교한다.
  if (info?.code !== code || !issue.title.startsWith('[' + code + ']')) {
    throw new Error('코드가 이슈와 일치하지 않습니다. 같은 저장소의 이슈 발급이 끝났는지 확인하세요.')
  }
  return { code, number, spec: info.spec }
}

if (import.meta.main) {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
  await syncTitle(event.issue.number)
}
