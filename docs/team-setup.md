# 저장소 관리자 설정

1번부터 순서대로 합니다. 이 설정을 켜야 [협업 규칙](../CONTRIBUTING.md)이 실제로 강제됩니다.

## 1. 사람

- [ ] 팀원 세 명이 모두 협업자 초대를 수락했습니다. GitHub는 쓰기 권한이 있는 사람의 승인만 셉니다.
- [ ] 쓰기 권한이 있는 사람은 팀원뿐입니다. 인원이 바뀌면 main의 필수 승인 수를 **팀원 수 − 1**로 고칩니다.

## 2. 보호 규칙

협업 설정 PR에서 `knock-verify`가 한 번 성공한 뒤 [Settings → Branches](https://github.com/sansubaek/knock/settings/branches)에서 규칙을 두 개 만듭니다.

| 설정 | `develop` | `main` |
|---|---|---|
| Require a pull request before merging | 켬 | 켬 |
| Require approvals | 끔 | **2명 (작성자 외 전원)** |
| Dismiss stale pull request approvals when new commits are pushed | 끔 | 켬 |
| Require status checks to pass → `knock-verify` | 켬 | 켬 |
| Require branches to be up to date before merging | 켬 | **끔** |
| Require conversation resolution before merging | 끔 | 켬 |
| Require linear history | 끔 | 끔 |
| Do not allow bypassing the above settings | 켬 | 켬 |
| Allow force pushes / Allow deletions | 끔 | 끔 |

`knock-verify`는 PR에 담긴 코드로 실행됩니다. `scripts/`나 `.github/`를 고친 PR은 통과해도 사람이 바뀐 규칙을 확인합니다.

## 3. 저장소 설정

- [ ] Settings → General에서 **Allow squash merging**과 **Allow merge commits**를 켭니다.
- [ ] 보호 규칙을 만든 **다음에** **Automatically delete head branches**를 켭니다. 먼저 켜면 배포 PR을 합칠 때 develop이 지워질 수 있습니다.
- [ ] 기본 브랜치는 `main`으로 둡니다. 이슈 양식과 번호 발급은 main에 처음 배포된 뒤부터 작동합니다.

## 4. 개발용 DB

- [ ] 운영과 분리된 Supabase 프로젝트를 만들어 로컬과 Vercel Preview에 연결합니다. 그 전에는 미리보기에서 가입, 케이스 등록, 카드 발급을 시험하지 않습니다.
