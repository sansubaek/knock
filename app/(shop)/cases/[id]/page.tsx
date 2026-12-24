import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ShopFrame } from '@/app/(shop)/order/ShopFrame'
import { BIZ, DESIGNS, DETAIL, MODEL_GROUPS, PRICE, SHIP_FEE, SHOP_OPEN, SPEC, TYPES, fmt, shopImg } from '@/lib/shop/shop-catalog'
import { CaseImg } from '@/app/(shop)/order/CaseImg'
import { CaseTop } from './CaseTop'
import './detail.css'

type P = { params: Promise<{ id: string }> }
const find = (id: string) => DESIGNS.find((d) => d.id === id.toUpperCase())

export const dynamicParams = false
export const generateStaticParams = () => DESIGNS.map((d) => ({ id: d.id }))

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = find((await params).id)
  if (!d) return {}
  return {
    title: { absolute: `${d.name} 케이스 · PeaPod` },
    description: `${d.line}. QR을 찍으면 내 3D 방이 열리는 폰케이스`,
    robots: SHOP_OPEN ? undefined : { index: false },
    openGraph: { title: `${d.name} 케이스 · PeaPod`, images: [shopImg(d.id)] },
  }
}

export default async function CasePage({ params }: P) {
  const d = find((await params).id)
  if (!d) notFound()
  const t = DETAIL[d.id]
  const open = MODEL_GROUPS.filter((g) => g.open)
  const notice = [
    ['품명과 모델명', `PeaPod QR 폰케이스 ${d.name} (${d.id})`],
    ['소재', SPEC.material],
    ['인증, 허가', '해당 없음'],
    ['제조국', SPEC.origin],
    ['제조자, 수입자', SPEC.maker],
    ['A/S와 상담', [BIZ.owner, BIZ.tel].filter(Boolean).join(' ')],
  ].filter(([, v]) => v)

  return (
    <ShopFrame>
      <article className="case">
        <CaseTop id={d.id} name={d.name} line={d.line} open={SHOP_OPEN}>
            {SHOP_OPEN && (
              <dl className="case-price">
                {TYPES.filter((x) => x.id !== 'mag' || d.mag).map((x) => (
                  <div key={x.id}>
                    <dt>
                      {x.name} <span>{x.desc}</span>
                    </dt>
                    <dd>{fmt(PRICE[x.id]!)}</dd>
                  </div>
                ))}
                <div>
                  <dt>배송비</dt>
                  <dd>{fmt(SHIP_FEE)}</dd>
                </div>
              </dl>
            )}
        </CaseTop>

        <section>
          <h2>이 케이스로 열리는 방</h2>
          <img className="case-room" src={`/shop/room-${d.id}.webp`} width={860} height={676} alt={`${d.name} 테마를 입힌 3D 방`} loading="lazy" />
          <p>
            {t.room} 가구를 옮기거나 색을 바꾸는 건 내 마음대로 할 수 있고, 테마를 안 쓰고 기본 방으로 둬도 돼요.
          </p>
        </section>

        <section>
          <h2>그림 자세히 보기</h2>
          <ul>
            {t.see.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2>받으면 이렇게 해요</h2>
          <ol>
            <li>휴대폰 카메라로 케이스의 QR을 찍어요. 다른 휴대폰으로 찍거나, 케이스를 빼서 찍으면 돼요.</li>
            <li>이메일로 가입하고, 같이 온 카드의 숫자 6자리를 넣어요. 그러면 이 케이스의 주인이 돼요.</li>
            <li>방을 꾸며요. 친구가 케이스의 QR을 찍으면 내 방으로 들어와요.</li>
          </ol>
        </section>

        <section>
          <h2>케이스</h2>
          <ul>
            <li>뒷면은 볼록한 에폭시 마감이고 테두리는 은색이에요.</li>
            <li>케이스 1개와 등록 카드 1장이 들어 있어요. 케이스마다 QR이 달라요.</li>
            <li>위에 보이는 케이스와 카메라는 기종별 치수에 맞춰 그린 그림이에요. 실물과 색, 구멍 모양, QR 위치가 조금 다를 수 있어요.</li>
            <li>{d.mag ? '맥세이프를 고르면 그림 위에 흰 자석 링이 보여요.' : '이 디자인은 맥세이프 자석 링이 QR을 가려서 일반 케이스로만 만들어요.'}</li>
          </ul>
          <h3>만드는 기종</h3>
          <p>{open.map((g) => g.models.join(', ')).join(', ')}</p>
        </section>

        <section>
          <h2>자주 묻는 것</h2>
          <details>
            <summary>누구나 내 방을 볼 수 있나요?</summary>
            <p>QR을 찍은 사람은 닉네임, 아바타, 꾸민 방을 볼 수 있어요. 보여주기 싫을 때는 설정에서 &lsquo;나만&rsquo;으로 바꾸면 문이 잠겨요. 이름, 전화번호, 주소는 방에 나오지 않아요.</p>
          </details>
          <details>
            <summary>휴대폰을 잃어버리면요?</summary>
            <p>다른 기기로 로그인해서 분실 모드를 켜면, QR을 찍은 사람에게 방 대신 내가 적은 안내가 보여요. 그 사람이 남긴 말도 받을 수 있어요. 위치를 찾아 주는 기능은 아니에요.</p>
          </details>
          <details>
            <summary>휴대폰을 바꾸면 방도 없어지나요?</summary>
            <p>방은 케이스가 아니라 내 계정에 저장돼요. 새 케이스를 사서 같은 계정에 등록하면 그대로 이어져요.</p>
          </details>
          <details>
            <summary>교환과 환불은 어떻게 하나요?</summary>
            <p>만들기 전에는 바로 취소할 수 있어요. 받은 날부터 7일 안에는 돌려줄 수 있고, 단순 변심이면 반품 배송비는 고객이 내요. 인쇄가 잘못됐거나, 깨졌거나, QR이 안 찍히면 배송비 없이 다시 만들어 드리거나 환불해 드려요.</p>
          </details>
        </section>

        <section>
          <h2>상품 정보</h2>
          <dl className="case-notice">
            {notice.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <nav className="case-more" aria-label="다른 케이스">
          {DESIGNS.filter((x) => x.id !== d.id).map((x) => (
            <a key={x.id} href={`/cases/${x.id}`}>
              <CaseImg design={x.id} lazy />
              {x.name}
            </a>
          ))}
        </nav>
      </article>
    </ShopFrame>
  )
}
