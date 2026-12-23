# develop에서 검수하고 main으로 배포하기

[협업 규칙](../../../CONTRIBUTING.md) · 합의한 범위

main에 합치면 운영에 바로 배포된다. 검수할 자리를 따로 두고, 확정한 묶음만 main으로 올린다.

## 비교한 방식

| 방식 | 판단 |
|---|---|
| 작업 브랜치 → develop → main | 선택. 여러 변경을 모아 검수한 뒤 한 번에 배포한다. |
| 작업 브랜치 → main | 가장 단순하지만 합치는 순간 배포되어 함께 검수할 자리가 없다. |
| develop과 main 사이에 release 브랜치 추가 | 세 명이 관리하기에는 단계가 많다. |

| 번호 | 확인할 동작 |
|---|---|
| AC-01 | develop과 main 대상 PR 모두에서 knock-verify가 실행된다. |
| AC-02 | main 대상 PR은 같은 저장소의 develop에서 온 경우에만 통과한다. 포크의 develop과 긴급 수정 브랜치도 통과하지 않는다. |
| AC-03 | 배포 PR(develop → main)은 이슈 코드 한 건을 요구하지 않는다. 네 가지 질문은 똑같이 채운다. |
| AC-04 | db 폴더의 SQL이 바뀌면 별도 AI 리뷰 결과, 실행 순서, 개발 DB 결과, 운영 DB 실행 여부를 적어야 통과한다. |
| AC-05 | AGENTS.md에서 AI 도구가 브랜치 규칙과 건드리면 안 되는 것을 읽을 수 있다. |
| AC-06 | 관리자가 두 브랜치의 보호 규칙을 문서만 보고 설정할 수 있다. |
| AC-07 | main 배포 PR은 작성자를 뺀 팀원 전원의 GitHub 승인이 있어야 합칠 수 있다. 세 명 기준 2명이며, 내용이 바뀌면 다시 승인받는다. GitHub 보호 규칙으로 강제하고 별도 코드는 만들지 않는다. |

기본 브랜치는 main으로 유지한다. 이슈 양식과 번호 발급이 기본 브랜치의 파일로 동작하기 때문이다. develop에 합칠 때는 squash, main에 합칠 때는 merge commit을 쓴다. 오래 유지하는 브랜치를 squash하면 [같은 충돌이 반복될 수 있다](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges).

원격 푸시, PR 생성, GitHub 설정, DB 실행은 범위 밖이다. 검사는 SQL을 실행하거나 적힌 결과가 사실인지 판단하지 않는다.
