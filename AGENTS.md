<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 이 저장소에서 일하는 규칙

절차는 [CONTRIBUTING.md](CONTRIBUTING.md)를 따릅니다. 기능을 고치기 전에 [기능 명세표](docs/specifications.md)와 `docs/superpowers/specs/`의 관련 명세를 읽습니다. 합의가 바뀌면 새 파일을 만들지 말고 해당 명세를 고칩니다.

## 브랜치와 PR

- 이슈 하나 = 브랜치 하나 = PR 하나입니다. 만들기 전에 `git fetch` 후 `git branch -a`로 같은 이슈 번호의 브랜치를 찾고, 있으면 이어서 씁니다. 다른 세션이 쓰는 중이면 새로 만들지 말고 담당자에게 알립니다.
- `develop`에서 `feat/이슈번호-이름` 또는 `fix/이슈번호-이름`으로 만들고 PR도 `develop`으로 엽니다. 이슈 없는 문서 작업만 `docs/이름`을 씁니다. 세션별·백업·실험 브랜치는 푸시하지 않습니다.
- 푸시, PR 생성, 병합, GitHub 설정 변경은 담당자가 요청했을 때만 합니다. 아래 기준에 맞는 이슈 등록만 예외입니다. 배포 PR은 승인하거나 병합하지 않습니다.
- 요청에 필요한 파일만 커밋합니다. 계획, 메모, 보고서, 백업, 캡처, 빌드 결과를 커밋하지 않습니다. 새 문서보다 기존 문서를 고칩니다.
- PR 전에 `npm run verify`를 실행합니다. 못 한 검사는 못 했다고 적습니다. PR 글은 양식의 질문에만 짧게 답합니다. 화면이 바뀌었는데 전후 사진을 직접 넣지 못하면 ‘사진 필요’라고 적고 담당자에게 알립니다.

## 버그를 발견하면 이슈로 올립니다

**네 가지를 모두 만족하면 묻지 않고 올리고, 링크를 담당자에게 알립니다.**

1. **확인했다** · 직접 재현했거나, 어떤 입력에서 어떻게 실패하는지 코드 위치로 설명할 수 있습니다. 추측은 올리지 않습니다.
2. **영향이 있다** · 사용자, 저장 데이터, 배포 중 하나가 실제로 잘못됩니다.
3. **지금 작업의 범위 밖이다** · 범위 안이면 이슈를 만들지 말고 지금 PR에서 고칩니다.
4. **같은 글이 없다** · `gh issue list -R sansubaek/knock --state all --search "핵심어"`로 닫힌 글까지 찾습니다. 있으면 새로 확인한 사실이 있을 때만 그 글에 댓글을 답니다.

**올리지 않습니다**

- **보안 취약점, 개인정보 노출, 기록 유실** · 저장소가 공개라 피해가 커집니다. 작업을 멈추고 담당자에게만 바로 알립니다.
- 리팩터링, 코드 취향, 이름, 확인하지 않은 성능 문제, AI가 떠올린 새 기능. 요구사항은 팀원이 올려 달라고 했을 때만 기능 제안 양식의 질문으로 올립니다.
- 한 작업에서 네 번째부터. 세 건까지만 올리고 나머지는 목록으로 담당자에게 보여 줍니다.

`git fetch` 후 `git cat-file -e origin/main:.github/workflows/issue-codes.yml`이 실패하면 아직 번호 발급 전이므로 올리지 말고 담당자에게 알립니다.

제목은 `[버그] 사용자가 겪는 문제 한 줄`로 쓰고, 아래 본문을 임시 파일에 채워 `gh issue create -R sansubaek/knock --title "…" --body-file 파일`로 올립니다. `###` 질문은 바꾸지 않습니다. 번호 발급이 이 문구를 읽습니다. 라벨, 담당자, 우선순위는 정하지 않고 다른 글을 수정하거나 닫지 않습니다.

~~~markdown
### 어느 부분인가요?

방

### 관련 명세 코드

ROOM-002

### 어디에서 겪었나요?

아이폰 사파리, 방 꾸미기 화면

### 어떤 순서로 했고, 무슨 일이 생겼나요?

목록을 접고 의자를 고른 뒤 ‘목록 펴기’를 눌렀는데 바로 다시 접혔어요.

### 어떻게 되길 기대했나요?

다른 가구를 고를 때까지 목록이 열려 있어야 해요.

### 얼마나 불편한가요?

불편 · 다른 방법으로는 할 수 있어요

### 더 알려 주고 싶은 점이 있나요? (선택)

AI가 발견 · 직접 재현함 또는 코드로 확인함 · 확인한 커밋과 파일:줄
~~~

‘어느 부분인가요?’에는 `방`, `케이스·QR`, `회원`, `주문·결제`, `홈페이지·앱`, `기타` 중 하나만 적습니다. 명세 번호를 모르면 그 칸은 비웁니다.

## 건드리면 안 되는 것

- **운영 `KNOCK_CODE_SECRET`** · 바꾸면 인쇄한 카드 코드가 모두 무효가 됩니다.
- **운영 DB** · 로컬에서 연결하지 않습니다. 비밀값이 달라 발급한 카드가 운영에서 안 먹히고 실제 기록이 섞입니다. SQL은 담당자가 실행합니다.
- **`/c/코드` 주소** · 인쇄된 QR이 엽니다. `knockqr.kr/c/코드`도 계속 열려야 합니다.
- **`scan_logs`** · 합의한 1년 보관 규칙 외에는 지우지 않습니다.
- 키, 실제 QR·카드 코드, 고객 정보를 커밋, PR, 로그에 남기지 않습니다. 저장소는 공개입니다.

`public/pp/room.html`, `app/api/pp/`, `app/c/`, `lib/pp.ts`, `app/admin/`, `db/`는 여러 사람이 고칩니다. 수정 전에 팀에 알립니다.
