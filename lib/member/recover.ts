type Result = Promise<{ error: { code?: string; message: string } | null }>
type Auth = {
  verifyOtp(args: { email: string; token: string; type: 'recovery' }): Result
  updateUser(args: { password: string }): Result
  signOut(args: { scope: 'local' }): Promise<unknown>
}

/** 메일로 받은 숫자를 확인하고 비밀번호를 바꾼다. 성공하면 빈 문자열, 아니면 화면에 보일 이유를 돌려준다 */
export async function recoverPassword(auth: Auth, email: string, token: string, password: string) {
  const { error } = await auth.verifyOtp({ email, token, type: 'recovery' })
  if (error) return /expired|invalid/i.test(error.message) ? '숫자가 맞지 않거나 시간이 지났어요. 가장 최근 메일의 숫자를 넣어 주세요.' : '확인하지 못했어요. 잠시 뒤에 다시 해 주세요.'
  const saved = await auth.updateUser({ password })
  if (!saved.error || saved.error.code === 'same_password') return ''
  // 숫자는 한 번만 쓸 수 있고 이때 이미 로그인된 상태다. 비밀번호를 못 바꾼 채 로그인만 남기지 않되, 다른 기기는 그대로 둔다
  await auth.signOut({ scope: 'local' })
  return (saved.error.code === 'weak_password' ? '비밀번호가 너무 쉬워요.' : '비밀번호를 저장하지 못했어요.') + ' 숫자를 다시 받아 새로 해 주세요.'
}
