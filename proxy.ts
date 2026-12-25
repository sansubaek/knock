import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { ROOM } from '@/lib/member/next-path'
import { startsInRoom } from '@/lib/room/pp-hosts'

// 로그인 세션을 요청마다 갱신한다 (Supabase 권장 방식). 로그인한 사람의 첫 화면도 여기서 내 방으로 바꾼다
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return response

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  const { data } = await supabase.auth.getUser()
  if (!startsInRoom(request.headers.get('host'), request.nextUrl.pathname, !!data.user)) return response
  const toRoom = NextResponse.redirect(new URL(ROOM, request.url))
  // 방금 갱신한 로그인 쿠키를 옮기지 않으면 방에서 로그아웃된 것처럼 보인다
  response.cookies.getAll().forEach((cookie) => toRoom.cookies.set(cookie))
  // 사람마다 다른 응답이고 로그인 쿠키가 들어 있다. 중간 캐시에 남으면 안 된다
  toRoom.headers.set('Cache-Control', 'private, no-store')
  return toRoom
}

// 방 화면은 정적 파일이고 /api/pp 는 스스로 로그인을 확인하고 갱신한다. 여기서 또 확인하면 저장할 때마다 느려진다
export const config = {
  matcher: ['/((?!_next/static|_next/image|room$|api/pp/|img/|themes/|pp/|home.html|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
}
