export const ROOM = '/room'
/** 로그인·가입 뒤 기본으로 가는 곳. 만 14세 확인과 약관 동의를 마친 회원은 첫 설정 화면이 바로 방으로 넘긴다 */
export const AFTER_LOGIN = `/onboarding?next=${ROOM}`

/** 외부 주소로 튕겨 나가지 않게 next 값을 검사 */
export function safeNext(next: string | null | undefined, fallback = AFTER_LOGIN) {
  if (!next || !next.startsWith('/') || /[\x00-\x20\\]/.test(next)) return fallback
  try {
    const base = 'https://knock.invalid'
    const u = new URL(next, base)
    if (u.origin !== base) return fallback
    return u.pathname + u.search
  } catch {
    return fallback
  }
}
