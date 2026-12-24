// PeaPod로 쓰는 주소들. knock-snowy는 DNS 연결 전 확인용.
export const PP_HOSTS = ['peapod.kr', 'www.peapod.kr', 'knock-snowy.vercel.app']

export const isPeapodHost = (host: string | null) => PP_HOSTS.includes((host ?? '').toLowerCase().replace(/:\d+$/, ''))

/** 로그인한 사람은 소개 페이지를 거치지 않는다. 소개 페이지는 /index.html로 계속 볼 수 있다 */
export const startsInRoom = (host: string | null, path: string, signedIn: boolean) => signedIn && path === '/' && isPeapodHost(host)
