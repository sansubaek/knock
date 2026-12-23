# 협업 규칙

**비개발자는 [Issues](https://github.com/sansubaek/knock/issues)와 PR만 보면 됩니다.** 브랜치와 코드는 볼 필요가 없습니다.

~~~text
기능 제안 / 버그 발견
        ↓
GitHub Issue 등록          [REQ-123] [방] 처럼 번호와 분야 자동 표시
        ↓
기능 명세 확정 및 담당자 지정
        ↓
작업 브랜치 생성            develop에서, 이슈 하나에 하나
        ↓
개발 및 자체 검증           npm run verify
        ↓
Pull Request → develop
        ↓
자동 검사
        ↓
develop 병합               운영은 아직 그대로
        ↓
배포할 내용을 모아 직접 확인
        ↓
배포 PR (develop → main)   작성자 외 전원 승인
        ↓
main 병합                  운영 배포
        ↓
배포 확인 및 이슈 종료
~~~

## 이슈

- 버그와 요구사항은 모두 Issue에 올립니다. 톡이나 회의에서 나온 이야기도 옮깁니다. 한 글에 한 가지만 적습니다. 할 일, 하지 않을 일, 통과 기준을 합의하고 담당자를 지정한 뒤 시작합니다.
- 관련 기능 번호를 알면 [명세표](docs/specifications.md)에서 골라 적습니다. 모르면 비웁니다.
- 저장소는 공개입니다. 실제 QR, 카드 코드, 고객 정보, 키를 올리지 않습니다. **개인정보 노출, 보안 문제, 기록 유실은 Issue 대신 팀 비공개 채널로 바로 알립니다.**
- AI도 버그를 발견하면 [정해 둔 기준](AGENTS.md#버그를-발견하면-이슈로-올립니다)에 맞을 때 직접 올립니다. 우선순위와 담당자는 사람이 정합니다.

## 브랜치

- **이슈 하나 = 브랜치 하나 = PR 하나.** 이름은 `feat/123-room-name`, `fix/124-room-list`처럼 이슈 번호를 넣습니다. 이슈 없는 문서 작업만 `docs/이름`을 씁니다.
- 만들기 전에 같은 이슈의 브랜치나 PR이 있는지 찾고, 있으면 이어서 씁니다.
- 여러 AI 세션은 서로 다른 이슈를 맡깁니다. 세션별·백업·실험 브랜치는 GitHub에 올리지 않습니다.
- `main`과 `develop`에 직접 푸시하지 않습니다. 병합한 작업 브랜치는 지웁니다.

## PR

- 대상은 `develop`입니다. GitHub가 먼저 보여 주는 `main`을 바꿔 주세요.
- 이슈 해결에 필요한 파일만 넣습니다. AI가 만든 계획·메모·보고서, 백업, 캡처, 빌드 결과는 넣지 않습니다.
- 화면이 바뀌면 PR에 **전후 사진**을 넣습니다. 저장소에 파일로 커밋하지 않고 PR 본문에 끌어다 넣습니다.
- **`knock-verify`가 통과하면 승인 없이 develop에 합칩니다.** 사람은 배포 전에 모아서 확인합니다.
- 계정, 저장, 권한, DB 변경은 합치기 전에 작성에 쓰지 않은 별도 AI 세션의 리뷰를 받고 결과를 PR에 남깁니다.
- **Squash and merge**로 합칩니다. 이슈는 `Refs #124`로 연결합니다. `Closes`를 쓰면 운영 확인 전에 닫힐 수 있습니다.

## 배포 PR을 올릴 때

1. `develop` → `main` PR에 배포할 기능과 이슈 번호를 모아 적습니다. 관련 코드는 `해당 없음`으로 둡니다.
2. 전원이 PR의 네 질문대로 눌러 보고 **확인됨 / 아직 안 됨 / 미확인**을 댓글로 남깁니다.
3. **작성자를 뺀 전원이 Files changed → Review changes → Approve를 누릅니다.** 댓글이나 메신저 동의는 세지 않습니다. 승인 중에는 develop에 다른 PR을 합치지 않습니다.
4. SQL이 있으면 승인 뒤, 병합 전에 담당자가 운영 DB에 실행합니다. 개발 DB에서 먼저 확인합니다.
5. **Create a merge commit**으로 합칩니다. 여기서 squash를 쓰면 [충돌이 반복될 수 있습니다](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges).
6. 실제 서비스에서 확인한 뒤 이슈를 닫습니다. 장애가 나면 Vercel에서 이전 배포로 먼저 되돌립니다.
