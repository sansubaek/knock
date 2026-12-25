/**
 * 로그인 서버가 답하지 못해 로그인했는지 알 수 없는 오류. 로그아웃으로 보면 안 된다:
 * 방 화면이 손님으로 바뀌고, 꾸미던 사람에게 로그인이 풀렸다고 알린다. status 0은 연결 실패다.
 */
export function loginUnknown(error: { status?: number } | null | undefined) {
  const s = error?.status
  return s === 0 || s === 429 || (s !== undefined && s >= 500)
}
