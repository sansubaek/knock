import { expect, test, type Page } from '@playwright/test'

test.beforeEach(async ({ context, baseURL }) => {
  // Don't load external resources or allow a browser test to send a real form.
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== baseURL || request.method() !== 'GET' || url.pathname.startsWith('/api/')) {
      return route.abort()
    }
    return route.continue()
  })
})

test.afterEach(async ({ page }) => {
  expect((await page.pageErrors()).map(error => error.message)).toEqual([])
})

test('예시 페이지에서 테마를 바꿔도 프로필이 유지된다', async ({ page }) => {
  await page.goto('/demo/bang')
  const links = page.getByRole('navigation').getByRole('link')
  const theme = page.locator('.kp-bang')
  const before = await theme.evaluate(node => getComputedStyle(node).getPropertyValue('--bg'))
  expect(before).toBeTruthy()
  const next = links.nth(1)
  const destination = await next.getAttribute('href')
  expect(destination).toMatch(/^\/demo\/bang\?t=.+/)
  await next.click()
  await expect(page).toHaveURL(destination!)
  await expect(next).toHaveAttribute('aria-current', 'page')
  await expect.poll(() => theme.evaluate(node => getComputedStyle(node).getPropertyValue('--bg'))).not.toBe(before)
  await expect(page.getByRole('main')).toContainText('지우')
})

test('없는 예시 유형은 열리지 않는다', async ({ page }) => {
  expect((await page.goto('/demo/invalid'))?.status()).toBe(404)
})

const code = 'ABC234'
async function openRoom(page: Page, state: 'new' | 'lost' | 'locked', failOnce = false) {
  let calls = 0
  await page.route('**/api/pp/boot?c=' + code, route => {
    if (failOnce && calls++ < 2) return route.fulfill({ status: 503, json: { ok: false } })
    return route.fulfill({ json: { ok: true, me: null, case: { code, state, msg: '안내 데스크에 맡겨 주세요.' } } })
  })
  await page.goto('/room?c=' + code)
  await expect(page.locator('#load')).toHaveCount(0)
}

type Saved = { me: object; room: { wall?: number; items: { k: string; x: number; z: number }[] } }
// 서버처럼 마지막으로 받은 방을 기억했다가 다시 열 때 돌려준다.
async function mockServer(page: Page, { signedIn = true, failSaves = 0 } = {}) {
  const server = {
    expired: false,
    signedIn,
    failSaves,
    rev: 1,
    by: 'before',
    logins: [] as unknown[],
    saved: { me: { nick: '가람', at: 1 }, room: { items: [{ k: 'desk', x: 0, z: -2 }] } } as Saved,
  }
  await page.route('**/api/pp/*', route => {
    const op = new URL(route.request().url()).pathname.split('/').pop()
    if (op === 'boot') {
      const me = { nick: '가람', cases: [{ code, theme: null, at: 1 }], state: server.saved, rev: server.rev }
      return route.fulfill({ json: { ok: true, me: server.signedIn ? me : null, case: null } })
    }
    const body = route.request().postDataJSON()
    if (op === 'auth') {
      server.logins.push(body)
      server.signedIn = true
    } else if (op === 'state') {
      if (server.expired) return route.fulfill({ status: 401, json: { ok: false, auth: 0 } })
      if (server.failSaves-- > 0) return route.fulfill({ status: 503, json: { ok: false } })
      if (body.rev !== server.rev && body.by !== server.by) return route.fulfill({ status: 409, json: { ok: false, conflict: 1, rev: server.rev } })
      server.saved = body.state
      server.by = body.by
      return route.fulfill({ json: { ok: true, rev: ++server.rev } })
    } else {
      return route.abort()
    }
    return route.fulfill({ json: { ok: true } })
  })
  return server
}
const furniture = (saved: Saved) => saved.room.items.map(item => item.k)
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

test.describe('정식 방 · 모바일 화면과 모의 서버 응답', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('새 케이스는 필수 항목에 동의한 뒤에만 가입 화면으로 넘어간다', async ({ page }) => {
    await openRoom(page, 'new')
    await page.getByRole('button', { name: '시작하기', exact: true }).click()
    const next = page.getByRole('button', { name: '다음', exact: true })
    await expect(next).toBeDisabled()
    const required = [/만 14세 이상/, /이용약관/, /개인정보 수집/].map(name => page.getByRole('button', { name }))
    for (const item of required) await item.click()
    for (const item of required) {
      await item.click()
      await expect(next).toBeDisabled({ timeout: 2000 })
      await item.click()
    }
    await next.click()
    await expect(page.getByPlaceholder('이메일', { exact: true })).toBeVisible()
  })

  test('연결 실패 후 다시 시도하면 분실 안내에서 메시지 입력창을 열 수 있다', async ({ page }) => {
    await openRoom(page, 'lost', true)
    await page.getByRole('button', { name: '다시 시도' }).click()
    await expect(page.getByText('안내 데스크에 맡겨 주세요.')).toBeVisible()
    await page.getByRole('button', { name: '주인에게 알리기' }).click()
    await expect(page.getByRole('textbox')).toBeVisible()
  })

  test('잠긴 방에서는 방문 대신 잠금 안내를 보여 준다', async ({ page }) => {
    await openRoom(page, 'locked')
    await expect(page.getByText(/방을 닫아뒀어요/)).toBeVisible()
    await expect(page.getByRole('button', { name: '주인에게 알리기' })).toHaveCount(0)
  })

  test('이메일로 로그인하면 내 방이 열린다', async ({ page }) => {
    const server = await mockServer(page, { signedIn: false })
    await page.goto('/room')
    await press(page, '이미 계정이 있어요')
    await page.getByPlaceholder('이메일', { exact: true }).fill('garam@example.com')
    await page.getByPlaceholder('비밀번호', { exact: true }).fill('test-password')
    await press(page, '로그인')
    await expect(page.getByRole('button', { name: /가람네 방/ })).toBeVisible()
    await expect(page.getByRole('button', { name: '꾸미기', exact: true })).toBeVisible()
    expect(server.logins).toEqual([{ mode: 'login', email: 'garam@example.com', password: 'test-password' }])
  })

  test('비밀번호를 잊으면 메일 숫자와 새 비밀번호로 내 방에 들어간다', async ({ page }) => {
    const server = await mockServer(page, { signedIn: false })
    await page.goto('/room')
    await press(page, '이미 계정이 있어요')
    await press(page, '비밀번호를 잊었어요')
    await page.getByPlaceholder('가입한 이메일').fill('garam@example.com')
    await press(page, '메일로 숫자 받기')
    await page.getByPlaceholder('메일 속 숫자').fill('123456')
    await page.getByPlaceholder(/새 비밀번호/).fill('new-password')
    await press(page, '바꾸고 로그인')
    await expect(page.getByRole('button', { name: /가람네 방/ })).toBeVisible()
    expect(server.logins).toEqual([
      { mode: 'reset', email: 'garam@example.com' },
      { mode: 'recover', email: 'garam@example.com', token: '123456', password: 'new-password' },
    ])
  })

  test('로그인·저장 파일을 못 받으면 방을 열지 않고 다시 시도하게 한다', async ({ page }) => {
    await mockServer(page)
    await page.route('**/pp/account.js', route => route.abort())
    await page.goto('/room')
    const retry = page.getByRole('button', { name: '다시 시도', exact: true })
    await expect(retry).toBeVisible()
    await page.waitForTimeout(3000)
    await expect(page.getByRole('button', { name: '꾸미기', exact: true })).toHaveCount(0)
    await page.unroute('**/pp/account.js')
    await retry.click()
    await expect(page.getByRole('button', { name: /가람네 방/ })).toBeVisible()
  })

  test('놓은 가구가 저장되고 다른 기기에서 열어 고쳐도 사라지지 않는다', async ({ page }) => {
    const server = await mockServer(page)
    await page.goto('/room')
    await press(page, '꾸미기')
    await press(page, '벤치')
    await press(page, '완료')
    await expect.poll(() => furniture(server.saved)).toEqual(['desk', 'benchCushion'])

    // 브라우저 보관본을 지워 서버에 저장된 방만으로 다시 연다.
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await press(page, '꾸미기')
    await press(page, '벽지·바닥')
    await page.locator('#ssbox .grid').first().getByRole('button').nth(1).click()
    await expect.poll(() => server.saved.room.wall).toBe(1)
    expect(furniture(server.saved)).toEqual(['desk', 'benchCushion'])
  })

  test('저장이 실패하면 다시 시도해 꾸민 내용을 올린다', async ({ page }) => {
    const server = await mockServer(page, { failSaves: 1 })
    await page.goto('/room')
    await press(page, '꾸미기')
    await press(page, '벤치')
    await expect.poll(() => furniture(server.saved), { timeout: 30_000 }).toEqual(['desk', 'benchCushion'])
  })

  // 노트북이 먼저 저장한 뒤 이 휴대폰에서 벤치를 놓는다.
  async function saveOnTwoDevices(page: Page) {
    const server = await mockServer(page)
    await page.goto('/room')
    await press(page, '꾸미기')
    server.saved = { ...server.saved, room: { items: [{ k: 'stoolBar', x: 2, z: 2 }] } }
    server.rev++
    server.by = 'laptop'
    await press(page, '벤치')
    await expect(page.getByText('다른 기기에서도 방을 바꿨어요')).toBeVisible({ timeout: 30_000 })
    expect(furniture(server.saved)).toEqual(['stoolBar'])
    return server
  }

  test('다른 기기가 먼저 저장했으면 덮지 않고, 고르면 지금 방을 저장한다', async ({ page }) => {
    const server = await saveOnTwoDevices(page)
    await press(page, '지금 이 방 쓰기')
    await expect.poll(() => furniture(server.saved), { timeout: 30_000 }).toEqual(['desk', 'benchCushion'])
    await expect(page.locator('#ppclash')).toHaveCount(0)
    // 묻느라 가렸던 가구 목록이 돌아와 이어서 꾸밀 수 있다.
    await expect(page.locator('#sheet')).toHaveClass(/\bon\b/)
    await press(page, '벽지·바닥')
  })

  test('못 올린 변경은 새로고침한 뒤에도 묻지 않고 버리지 않는다', async ({ page }) => {
    const server = await mockServer(page, { failSaves: 1000 })
    await page.goto('/room')
    await press(page, '꾸미기')
    await press(page, '벤치')
    await expect.poll(() => server.failSaves, { timeout: 30_000 }).toBeLessThan(1000)
    server.saved = { ...server.saved, room: { items: [{ k: 'stoolBar', x: 2, z: 2 }] } }
    server.rev++
    server.by = 'laptop'
    server.failSaves = 0
    await page.reload()
    await expect(page.getByText('다른 기기에서도 방을 바꿨어요')).toBeVisible({ timeout: 30_000 })
    expect(furniture(server.saved)).toEqual(['stoolBar'])
    await press(page, '지금 이 방 쓰기')
    await expect.poll(() => furniture(server.saved), { timeout: 30_000 }).toEqual(['desk', 'benchCushion'])
  })

  test('다른 기기의 방을 고르면 그 방을 받고 덮지 않는다', async ({ page }) => {
    const server = await saveOnTwoDevices(page)
    await press(page, '다른 기기에서 저장한 방 쓰기')
    await expect(page.locator('#ppclash')).toHaveCount(0)
    await press(page, '꾸미기')
    await press(page, '벤치')
    await expect.poll(() => furniture(server.saved), { timeout: 30_000 }).toEqual(['stoolBar', 'benchCushion'])
  })

  test('로그인이 이미 풀린 방에서도 로그아웃되고, 못 올린 방은 다음 로그인 때 올라간다', async ({ page }) => {
    const server = await mockServer(page)
    await page.goto('/room')
    await press(page, '꾸미기')
    server.expired = true
    server.signedIn = false
    await press(page, '벤치')
    await expect(page.getByText('로그인이 풀렸어요')).toBeVisible({ timeout: 30_000 })
    await press(page, '나중에')
    await press(page, '완료')
    await press(page, '설정')
    await press(page, '로그아웃')
    await page.locator('#sheet').getByRole('button', { name: '로그아웃', exact: true }).click()
    await expect(page.getByRole('button', { name: '이미 계정이 있어요' })).toBeVisible({ timeout: 30_000 })
    server.expired = false
    server.signedIn = true
    await page.reload()
    await expect.poll(() => furniture(server.saved), { timeout: 30_000 }).toEqual(['desk', 'benchCushion'])
  })

  test('방 데이터는 스크립트를 기다리지 않고 한 번만 요청한다', async ({ page }) => {
    await mockServer(page)
    const seen: string[] = []
    page.on('request', request => seen.push(new URL(request.url()).pathname))
    await page.goto('/room?c=' + code)
    await expect(page.getByRole('button', { name: '꾸미기', exact: true })).toBeVisible()
    expect(seen.filter(path => path === '/api/pp/boot')).toHaveLength(1)
    await expect(page.locator('#load')).toHaveCount(0)
  })

  test('로그아웃이 서버에 닿지 않으면 로그아웃한 것처럼 보이지 않는다', async ({ page }) => {
    await mockServer(page)
    await page.goto('/room')
    await page.route('**/api/pp/auth', route => route.abort())
    await press(page, '설정')
    await press(page, '로그아웃')
    await page.locator('#sheet').getByRole('button', { name: '로그아웃', exact: true }).click()
    await expect(page.getByText(/로그아웃하지 못했어/)).toBeVisible()
    await expect(page.getByRole('button', { name: /가람네 방/ })).toBeVisible()
  })
})
