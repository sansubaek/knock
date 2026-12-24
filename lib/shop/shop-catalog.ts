// PeaPod 주문에 쓰는 상품표. 화면과 서버가 같은 파일을 본다 (서버는 여기 값으로 금액을 다시 계산한다).
// 가격은 Vercel 환경변수로 넣는다. 비어 있으면 주문을 받지 않는다.

export type CaseType = 'basic' | 'mag'

// mag: 맥세이프(외장형)는 겉에 흰 자석 링이 붙는다. false 는 링이 QR을 가려서 안 찍히는 디자인 (2026-12-22 그림으로 시험).
export const DESIGNS = [
  { id: 'P2-04', name: '할 일 없음', line: '줄노트에 적은 오늘의 할 일: 아무것도 안 하기', qr: '줄노트 위 파란 펜 QR', mag: true },
  { id: 'P2-01', name: '물감 파도', line: '두껍게 바른 물감 결, 잔잔한 파도', qr: '폴라로이드 라벨 QR', mag: true },
  { id: 'P2-03', name: '혼잣말 칠판', line: '칠판에 휘갈긴 오늘의 혼잣말', qr: '분필로 그린 QR', mag: true },
  { id: 'P2-02', name: '큰 체리', line: '크림 바탕에 커다란 체리 두 알', qr: '체리색 물감 점으로 그린 QR', mag: true },
  { id: 'P2-06', name: '신문냥', line: '신문 읽는 치즈냥', qr: '신문 기사 칸 속에 숨은 QR', mag: false },
  { id: 'P2-05', name: '진주 새틴', line: '분홍 새틴 위로 굴러가는 진주', qr: '짙은 자주색 QR', mag: false },
] as const

/** 상세페이지 글. 그림에 실제로 있는 것만 적는다. */
export const DETAIL: Record<string, { see: string[]; room: string }> = {
  'P2-04': { see: ['할 일 목록에는 nothing, nap, text back (maybe), stay in이 적혀 있고 stay in에만 표시가 되어 있어요.', '왼쪽 아래에 커피잔 자국이 있어요.', 'QR도 목록과 같은 파란 펜 색이에요.'], room: '벽이 줄노트로 바뀌고 소파와 침대가 파란 펜 색이 돼요.' },
  'P2-01': { see: ['연보라색과 크림색 물감을 두껍게 바른 파도예요.', '위쪽 물결에 작은 종이배가 떠 있어요. 아이폰 15 프로와 16 프로 계열에서는 카메라에 가려져요.', 'QR은 폴라로이드 모양 흰 라벨 안에 있고, 아래에 drift with me라고 적혀 있어요.'], room: '벽에 물감 파도가 번지고 소파와 침대가 연보라색이 돼요.' },
  'P2-03': { see: ['checked my phone 47 times, nobody texted, it\'s fine, come in anyway라고 적혀 있어요.', '글씨 사이에 달, 별, 유령, 커피잔 낙서가 있어요.', 'QR은 화살표가 가리키는 자리에 흰 분필 점으로 찍혀 있어요.'], room: '벽이 칠판이 되고 케이스에 있던 달, 별, 유령, 커피잔이 벽에 그려져요.' },
  'P2-02': { see: ['크림색 바탕에 체리 두 알을 손으로 칠한 듯 크게 그렸어요.', '초록 잎이 오른쪽 위에서 내려와요.', 'QR은 체리와 같은 짙은 빨강이에요.'], room: '벽지가 체리 무늬로 바뀌고 소파와 침대가 체리색이 돼요.' },
  'P2-06': { see: ['치즈색 고양이가 안락의자에 앉아 신문을 읽고 있어요.', '신문 이름은 THE PEAPOD TIMES예요.', 'QR은 신문 기사 칸 안에 있어요.'], room: '벽이 THE PEAPOD TIMES 신문지로 덮이고 기사 사진 자리에 고양이가 나와요.' },
  'P2-05': { see: ['구겨진 분홍 새틴 천 위에 크고 작은 진주가 놓여 있어요.', '천의 주름이 케이스를 비스듬히 지나가요.', 'QR은 아래쪽 빈 천 위에 짙은 자주색으로 찍혀 있어요.'], room: '벽이 분홍 새틴으로 바뀌고 진주가 박혀요.' },
}

/** 상품정보제공고시(기타 재화)에 적을 값. 비어 있으면 주문을 받지 않는다. */
export const SPEC = {
  material: '에폭시, TPU', // 모먼트디자인 상세페이지 표기 (2026-12-22 확인)
  origin: '중국', // 같은 곳에 Made in China 로 적혀 있음. 인쇄는 어디서 하는지 업체에 물어보고 필요하면 덧붙인다
  maker: '', // 제조자와 수입자. 업체에 확인해서 적는다
}

// 모먼트디자인 에폭시 실버 범퍼 기종표(2026-12-22) 기준. open 만 주문을 받는다.
// 기종 하나를 열 때마다 디자인 6종의 인쇄 파일이 필요하다.
export const MODEL_GROUPS: { group: string; open: boolean; models: string[] }[] = [
  { group: '아이폰 18', open: true, models: ['아이폰 18 프로', '아이폰 18 프로맥스'] },
  { group: '아이폰 17', open: true, models: ['아이폰 17', '아이폰 17 프로', '아이폰 17 프로맥스', '아이폰 에어'] },
  { group: '아이폰 16', open: true, models: ['아이폰 16', '아이폰 16 플러스', '아이폰 16 프로', '아이폰 16 프로맥스', '아이폰 16e'] },
  { group: '아이폰 15', open: true, models: ['아이폰 15', '아이폰 15 플러스', '아이폰 15 프로', '아이폰 15 프로맥스'] },
  { group: '아이폰 14 이하', open: false, models: [] },
  { group: '갤럭시', open: false, models: [] },
]

/** 기종별 그림 폴더 이름. 그림은 artifacts 의 '피팟_케이스이미지_생성기' 로 만든다. */
export const MODEL_KEY: Record<string, string> = {
  '아이폰 18 프로': '18pro', '아이폰 18 프로맥스': '18promax',
  '아이폰 17': '17', '아이폰 17 프로': '17pro', '아이폰 17 프로맥스': '17promax', '아이폰 에어': 'air',
  '아이폰 16': '16', '아이폰 16 플러스': '16plus', '아이폰 16 프로': '16pro', '아이폰 16 프로맥스': '16promax', '아이폰 16e': '16e',
  '아이폰 15': '15', '아이폰 15 플러스': '15plus', '아이폰 15 프로': '15pro', '아이폰 15 프로맥스': '15promax',
}
export const DEFAULT_MODEL = '아이폰 16 프로'
/** 카메라 자리가 가로로 길어서 그림 윗부분이 덜 보이는 기종 */
export const WIDE_CAMERA = ['아이폰 18 프로', '아이폰 18 프로맥스', '아이폰 17 프로', '아이폰 17 프로맥스']
export const shopImg = (design: string, model?: string) => `/shop/m/${MODEL_KEY[model ?? ''] ?? MODEL_KEY[DEFAULT_MODEL]}/${design}.webp`
export const MAG_RING = '/shop/m/ring.webp'

export const OPEN_MODELS = MODEL_GROUPS.filter((g) => g.open).flatMap((g) => g.models)

export const TYPES: { id: CaseType; name: string; desc: string }[] = [
  { id: 'basic', name: '일반', desc: '에폭시 실버 범퍼' },
  { id: 'mag', name: '맥세이프', desc: '그림 위에 흰 자석 링이 보여요' },
]

const won = (v: string | undefined) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : null
}

export const PRICE: Record<CaseType, number | null> = {
  basic: won(process.env.NEXT_PUBLIC_SHOP_PRICE_BASIC),
  mag: won(process.env.NEXT_PUBLIC_SHOP_PRICE_MAG),
}
export const SHIP_FEE = won(process.env.NEXT_PUBLIC_SHOP_SHIP_FEE) ?? 3000
export const MAX_QTY = 5
export const MAX_LINES = 5

// 사업자등록증이 나오면 그대로 옮겨 적는다. 하나라도 비면 주문을 받지 않는다. (tongsin 은 간이과세자면 비워도 된다)
export const BIZ = {
  name: '',
  owner: '',
  regNo: '',
  address: '',
  tel: '',
  email: '',
  tongsin: '',
}

const bizReady = [BIZ.name, BIZ.owner, BIZ.regNo, BIZ.address, BIZ.tel, BIZ.email, SPEC.material, SPEC.origin, SPEC.maker].every((v) => v.trim() !== '')
const priceReady = PRICE.basic !== null && PRICE.mag !== null

/** 내 컴퓨터에서만 켜지는 시험 모드. 배포본(production)에서는 절대 켜지지 않는다. */
export const PREVIEW = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_SHOP_PREVIEW === 'on'
export const SHOP_OPEN = priceReady && (PREVIEW || (bizReady && process.env.NEXT_PUBLIC_SHOP_OPEN === 'on'))

export type Line = { design: string; model: string; type: CaseType; qty: number }

/** 고른 것이 진짜 파는 것인지 보고 금액을 계산한다. 하나라도 이상하면 null. */
export function quote(lines: Line[]) {
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_LINES) return null
  let items = 0
  const out: (Line & { name: string; unit: number })[] = []
  for (const l of lines) {
    const d = DESIGNS.find((x) => x.id === l?.design)
    const unit = l?.type === 'basic' || l?.type === 'mag' ? PRICE[l.type] : null
    if (l?.type === 'mag' && !d?.mag) return null
    if (!d || unit === null || !OPEN_MODELS.includes(l.model)) return null
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_QTY) return null
    items += unit * l.qty
    out.push({ design: d.id, model: l.model, type: l.type, qty: l.qty, name: d.name, unit })
  }
  return { lines: out, items, ship: SHIP_FEE, total: items + SHIP_FEE }
}

export const fmt = (n: number) => n.toLocaleString('ko-KR') + '원'
export const typeName = (t: string) => TYPES.find((x) => x.id === t)?.name ?? t

export const SHOP_STATUS: Record<string, string> = {
  pending: '결제 대기',
  paid: '결제 완료',
  making: '제작 중',
  shipped: '발송',
  done: '배송 완료',
  canceled: '취소',
  refunded: '환불',
}

export type Unit = { no: number; design: string; name: string; model: string; type: CaseType }

/** 주문 줄(디자인 x 수량)을 케이스 한 개씩으로 펼친다. QR은 케이스마다 다르다. */
export function unitsOf(items: { design: string; name: string; model: string; type: CaseType; qty: number }[]): Unit[] {
  const out: Unit[] = []
  for (const l of items) for (let i = 0; i < l.qty; i++) out.push({ no: out.length + 1, design: l.design, name: l.name, model: l.model, type: l.type })
  return out
}

/** 포트원 콘솔에서 받는 값 두 개가 있어야 결제 버튼이 켜진다. */
export const PAY = {
  storeId: process.env.NEXT_PUBLIC_PORTONE_STORE_ID ?? '',
  channelKey: process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KEY ?? '',
}
export const PAY_READY = PAY.storeId !== '' && PAY.channelKey !== ''
