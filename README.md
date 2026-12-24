# PeaPod · knock 웹앱

케이스의 QR을 찍으면 내 방이 열리는 서비스입니다. Next.js와 Supabase를 쓰고 Vercel로 배포합니다. knock은 이전 이름이며 PeaPod로 옮기는 중입니다.

| 하고 싶은 일 | 보는 곳 |
|---|---|
| 버그를 알리거나 기능을 제안한다 | [Issue 쓰기](https://github.com/sansubaek/knock/issues/new/choose) |
| 일하는 순서와 PR·배포 규칙을 본다 | [협업 규칙](CONTRIBUTING.md) |
| 기능별 성공 기준을 본다 | [기능 명세표](docs/specifications.md) |
| AI로 작업한다 | [AI 작업 규칙](AGENTS.md) |
| 저장소를 관리한다 | [관리자 설정](docs/team-setup.md) |

## 로컬 실행

Node.js 24를 씁니다.

```sh
npm ci --ignore-scripts
cp -n .env.example .env.local   # 개발용 DB 값만 채우기
npm run dev
```

**운영 DB의 키를 넣지 않습니다.** 이유는 [AI 작업 규칙](AGENTS.md#건드리면-안-되는-것)에 있습니다. PR을 올리기 전에는 검사를 실행합니다.

```sh
npx --no-install playwright install --only-shell chromium   # 처음 한 번
npm run verify
```

## 주소

| 주소 | 화면 |
|---|---|
| `/` | `peapod.kr`에서는 별도 Vercel 프로젝트의 홈, 그 외에는 `public/home.html` ([설정](next.config.ts)) |
| `/room` | PeaPod 방 앱 (`public/pp/`: 화면 `room.js`·`room.css`, 로그인·저장 `account.js`. 서버는 `app/api/pp`) |
| `/c/코드` | QR이 여는 주소. PeaPod 케이스는 `/room`으로, 이전 케이스는 knock 페이지로 연결 |
| `/login`, `/signup`, `/onboarding` | 로그인, 가입, 첫 설정 |
| `/my` | 이전 knock의 내 페이지와 꾸미기 |
| `/beta`, `/support`, `/vote` | 베타 신청, 문의, 투표 |
| `/admin` | 주문, QR 발급, 문의, 회원 관리 |
| `/terms`, `/privacy` | 약관, 개인정보처리방침 (`content/`) |

## 폴더

괄호로 묶은 폴더는 분류용이라 주소에 나타나지 않습니다.

| 기능 | 화면 (`app/`) | 서버 코드 (`lib/`) |
|---|---|---|
| 방 | `c/`, `api/pp/`, `public/pp/` | `room/` |
| 회원 | `(member)/` 로그인·가입·첫 설정·비밀번호 | `member/` |
| 주문 | `(shop)/` 케이스 구경·주문, `api/pay/` | `shop/` |
| 관리자 | `admin/` | 각 기능의 폴더 |
| 안내 | `(info)/` 약관·개인정보·문의 | `legal.ts`, `forms.ts` |
| 옛 knock | `(knock)/` 내 페이지·베타·투표·예시 | `knock/`, `components/knock/` |

여러 기능이 함께 쓰는 코드만 `lib/` 바로 아래에 둡니다. 새 코드를 옛 knock 폴더에 넣지 않습니다.

## 개발용 환경을 새로 만들 때

1. 빈 Supabase 프로젝트에서 `db/schema.sql` → `db/002_보강.sql` 순서로 실행합니다. 그다음 `004`부터 있는 파일을 번호 순서로 실행합니다. `003`의 함수는 `002`에 들어 있습니다. 표 구조는 [DB 가이드](db/knock-DB-가이드.md)에 있습니다.
2. Supabase의 Redirect URLs에 `http://localhost:3000/auth/callback`과 `http://localhost:3000/auth/recovery`를 넣습니다.
3. [메일 템플릿](docs/email-templates.md)을 넣고 SMTP를 연결합니다.
4. 가입한 뒤 SQL Editor에서 `profiles`의 내 `role`을 `admin`으로 바꾸면 `/admin`이 열립니다.
