// PeaPod로 쓰는 주소들. knock-snowy는 DNS 연결 전 확인용.
export const PP_HOSTS = ['peapod.kr', 'www.peapod.kr', 'knock-snowy.vercel.app']

export const hostName = (host: string | null) => (host ?? '').toLowerCase().replace(/:\d+$/, '')

export const isPeapodHost = (host: string | null) => PP_HOSTS.includes(hostName(host))

/** 로그인한 사람은 소개 페이지를 거치지 않는다. 소개 페이지는 /index.html로 계속 볼 수 있다 */
export const startsInRoom = (host: string | null, path: string, signedIn: boolean) => signedIn && path === '/' && isPeapodHost(host)

/**
 * 예전 주소(knockqr.kr)로 찍힌 QR을 옛 페이지에 남길지. 나머지는 peapod.kr로 보낸다.
 * PeaPod는 옛 분실 모드와 잠금·비공개를 읽지 않으므로, 그 설정을 쓰는 케이스를 넘기면 잠근 페이지가 열린다.
 */
export function keepsOldPage(c: { id: string; line: string; peapodOnly: boolean; owned: boolean; lost: boolean; visibility: string | null; hasRoom: boolean; hasOldContent: boolean }) {
  if (c.peapodOnly) return false
  if (c.id.length !== 6) return true // PeaPod 코드는 6자리뿐이다
  if (c.line === 'dot') return true // 명함 케이스. PeaPod에는 명함 페이지가 없다
  if (!c.owned) return false
  return c.lost || c.visibility === 'locked' || c.visibility === 'private' || (!c.hasRoom && c.hasOldContent)
}
