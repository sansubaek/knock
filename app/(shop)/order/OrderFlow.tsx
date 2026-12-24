'use client'

import { useRef, useState, useTransition } from 'react'
import { DEFAULT_MODEL, DESIGNS, fmt, MAX_LINES, MAX_QTY, OPEN_MODELS, PRICE, quote, SHIP_FEE, SHOP_OPEN, TYPES, typeName, WIDE_CAMERA, type CaseType, type Line } from '@/lib/shop/shop-catalog'
import { orderAction } from './actions'
import { CaseImg } from './CaseImg'
import { ModelSelect } from './ModelSelect'
import { PayButton } from './PayButton'

type Postcode = { open: () => void }
declare global {
  interface Window {
    kakao?: { Postcode: new (o: { oncomplete: (d: { zonecode: string; roadAddress: string; jibunAddress: string }) => void }) => Postcode }
    daum?: Window['kakao']
  }
}

const POSTCODE_SRC = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js'

function loadPostcode() {
  return new Promise<void>((ok, no) => {
    if (window.kakao?.Postcode || window.daum?.Postcode) return ok()
    const s = document.createElement('script')
    s.src = POSTCODE_SRC
    s.onload = () => ok()
    s.onerror = () => no(new Error('postcode'))
    document.head.appendChild(s)
  })
}

export function OrderFlow({ first, firstModel }: { first: string; firstModel: string }) {
  const [design, setDesign] = useState(first)
  const [model, setModel] = useState(firstModel)
  const [type, setType] = useState<CaseType>('basic')
  const [qty, setQty] = useState(1)
  const [cart, setCart] = useState<Line[]>([])
  const [step, setStep] = useState<'pick' | 'ship' | 'done'>('pick')
  const [err, setErr] = useState('')
  const [zip, setZip] = useState('')
  const [addr1, setAddr1] = useState('')
  const [manual, setManual] = useState(false)
  const [done, setDone] = useState<{ no: string; total: number; phone: string } | null>(null)
  const [busy, start] = useTransition()
  const top = useRef<HTMLDivElement>(null)

  const d = DESIGNS.find((x) => x.id === design)!
  const q = cart.length ? quote(cart) : null

  const pickDesign = (id: string) => {
    setDesign(id)
    if (!DESIGNS.find((x) => x.id === id)?.mag) setType('basic')
  }

  const go = (s: 'pick' | 'ship' | 'done') => {
    setErr('')
    setStep(s)
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' }))
  }

  const add = () => {
    if (!OPEN_MODELS.includes(model)) return setErr('쓰는 휴대폰 기종을 골라 주세요.')
    const same = cart.findIndex((l) => l.design === design && l.model === model && l.type === type)
    if (same >= 0) {
      if (cart[same].qty + qty > MAX_QTY) return setErr(`같은 케이스는 ${MAX_QTY}개까지 담을 수 있어요.`)
      setCart(cart.map((l, i) => (i === same ? { ...l, qty: l.qty + qty } : l)))
    } else {
      if (cart.length >= MAX_LINES) return setErr(`한 번에 ${MAX_LINES}종류까지 담을 수 있어요.`)
      setCart([...cart, { design, model, type, qty }])
    }
    setErr('')
    setQty(1)
  }

  const findAddr = async () => {
    try {
      await loadPostcode()
      const P = (window.kakao?.Postcode ?? window.daum?.Postcode)!
      new P({
        oncomplete: (r) => {
          setZip(r.zonecode)
          setAddr1(r.roadAddress || r.jibunAddress)
          document.getElementById('addr2')?.focus()
        },
      }).open()
    } catch {
      setManual(true)
      setErr('주소 찾기를 열지 못했어요. 직접 적어 주세요.')
    }
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const g = (k: string) => String(f.get(k) ?? '')
    start(async () => {
      const r = await orderAction({
        lines: cart,
        name: g('name'),
        phone: g('phone'),
        email: g('email'),
        zip,
        addr1,
        addr2: g('addr2'),
        memo: g('memo'),
        website: g('website'),
        agreeBuy: f.get('agreeBuy') === 'on',
        agreePrivacy: f.get('agreePrivacy') === 'on',
        agreeAge: f.get('agreeAge') === 'on',
      })
      if (!r.ok) return setErr(r.message)
      setDone({ no: r.no, total: r.total, phone: g('phone') })
      go('done')
    })
  }

  const cartList = (
    <ul className="shop-lines">
      {cart.map((l, i) => (
        <li key={`${l.design}${l.model}${l.type}`}>
          <CaseImg design={l.design} model={l.model} type={l.type} />
          <div>
            <b>{DESIGNS.find((x) => x.id === l.design)?.name}</b>
            <span>
              {l.model} · {typeName(l.type)} · {l.qty}개
            </span>
          </div>
          <em>{PRICE[l.type] === null ? '' : fmt(PRICE[l.type]! * l.qty)}</em>
          {step === 'pick' && (
            <button type="button" aria-label="빼기" onClick={() => setCart(cart.filter((_, x) => x !== i))}>
              ×
            </button>
          )}
        </li>
      ))}
    </ul>
  )

  if (step === 'done' && done)
    return (
      <div ref={top} className="shop-narrow">
        <h1>주문을 받았어요</h1>
        <section className="shop-card">
          <p className="shop-no">{done.no}</p>
          <p>주문번호와 휴대폰 번호로 언제든 조회할 수 있어요.</p>
          {cartList}
          <p className="shop-total">
            <span>결제할 금액</span>
            <b>{fmt(done.total)}</b>
          </p>
          <PayButton no={done.no} phone={done.phone} />
          <a className="shop-sub" href={`/order/find?no=${done.no}`}>
            주문 조회로 가기
          </a>
        </section>
      </div>
    )

  if (step === 'ship')
    return (
      <form ref={top as unknown as React.Ref<HTMLFormElement>} className="shop-narrow" onSubmit={submit}>
        <button type="button" className="shop-back" onClick={() => go('pick')}>
          ← 케이스 다시 고르기
        </button>
        <h1>어디로 보낼까요?</h1>
        <section className="shop-card shop-fields">
          <label>
            <span>받는 분</span>
            <input name="name" autoComplete="name" maxLength={30} required />
          </label>
          <label>
            <span>휴대폰 번호</span>
            <input name="phone" inputMode="tel" autoComplete="tel" placeholder="01012345678" required />
          </label>
          <label>
            <span>이메일</span>
            <input name="email" type="email" autoComplete="email" maxLength={120} required />
          </label>
          <div className="shop-addr">
            <label>
              <span>우편번호</span>
              <input value={zip} onChange={(e) => setZip(e.target.value)} readOnly={!manual} inputMode="numeric" maxLength={5} required />
            </label>
            <button type="button" className="shop-line-btn" onClick={findAddr}>
              주소 찾기
            </button>
          </div>
          <label>
            <span>주소</span>
            <input value={addr1} onChange={(e) => setAddr1(e.target.value)} readOnly={!manual} maxLength={120} required />
          </label>
          <label>
            <span>상세 주소</span>
            <input id="addr2" name="addr2" autoComplete="address-line2" maxLength={80} />
          </label>
          <label>
            <span>배송 메모 (선택)</span>
            <input name="memo" maxLength={80} />
          </label>
          <input name="website" className="shop-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        </section>

        <section className="shop-card">
          {cartList}
          <p className="shop-total sub">
            <span>배송비</span>
            <b>{fmt(SHIP_FEE)}</b>
          </p>
          {q && (
            <p className="shop-total">
              <span>모두 더해서</span>
              <b>{fmt(q.total)}</b>
            </p>
          )}
        </section>

        <section className="shop-card shop-agree">
          <div className="shop-policy">
            <b>교환과 환불</b>
            <p>제작을 시작하기 전에는 바로 취소할 수 있어요. 받은 날부터 7일 안에는 돌려줄 수 있고, 단순 변심이면 반품 배송비는 고객이 내요.</p>
            <p>인쇄가 잘못됐거나, 깨졌거나, QR이 안 찍히면 배송비 없이 다시 만들어 드리거나 환불해 드려요.</p>
            <p>미성년자가 보호자 동의 없이 주문하면 본인이나 보호자가 취소할 수 있어요.</p>
          </div>
          <label>
            <input type="checkbox" name="agreeBuy" required /> 주문 내용과 교환·환불 조건을 확인했고 구매에 동의해요 (필수)
          </label>
          <label>
            <input type="checkbox" name="agreePrivacy" required /> 주문 확인과 배송을 위해 이름, 휴대전화, 이메일, 주소를 쓰고 5년 동안 보관하는 데 동의해요. 동의하지 않으면 주문할 수 없어요 (필수)
          </label>
          <label>
            <input type="checkbox" name="agreeAge" required /> 만 14세 이상이에요 (필수)
          </label>
        </section>
        {err && (
          <p className="shop-err" role="alert">
            {err}
          </p>
        )}
        <button className="shop-btn" disabled={busy || !q}>
          {busy ? '저장하는 중' : q ? `${fmt(q.total)} 주문하기` : '주문하기'}
        </button>
      </form>
    )

  return (
    <div ref={top}>
      <div className="shop-pick">
        <div className="shop-show">
          <CaseImg design={design} model={model} type={type} alt={`${model || DEFAULT_MODEL}에 끼운 ${d.name} 케이스`} />
          <p className="shop-model" aria-live="polite">
            {model || DEFAULT_MODEL} 모습
          </p>
          <p>
            <b>{d.qr}</b> 찍으면 내 3D 방이 열려요.
          </p>
        </div>
        <div className="shop-opts">
          <h1>{d.name}</h1>
          <p className="shop-desc">{d.line}</p>
          <p className="shop-price">{PRICE[type] === null ? '가격 준비 중' : fmt(PRICE[type]!)}</p>

          <div className="shop-fields">
            <ModelSelect value={model} onChange={(m) => (setModel(m), setErr(''))} />
            {WIDE_CAMERA.includes(model) && <p className="case-note">이 기종은 카메라 자리가 가로로 길어서 그림 윗부분이 덜 보여요.</p>}
          </div>

          <fieldset>
            <legend>디자인</legend>
            <div className="shop-thumbs">
              {DESIGNS.map((x) => (
                <label key={x.id} className={x.id === design ? 'on' : undefined}>
                  <input type="radio" name="design" checked={x.id === design} onChange={() => pickDesign(x.id)} />
                  <CaseImg design={x.id} model={model} />
                  <span>{x.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>종류</legend>
            <div className="shop-types">
              {TYPES.map((t) => {
                const no = t.id === 'mag' && !d.mag
                return (
                  <label key={t.id} className={no ? 'no' : t.id === type ? 'on' : undefined}>
                    <input type="radio" name="type" checked={t.id === type} disabled={no} onChange={() => setType(t.id)} />
                    <b>{t.name}</b>
                    <span>{no ? '이 디자인은 자석 링이 QR을 가려서 만들지 않아요' : t.desc}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="shop-qty shop-fields">
            <label>
              <span>수량</span>
              <select value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                {Array.from({ length: MAX_QTY }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}개
                  </option>
                ))}
              </select>
            </label>
          </div>
          {err && (
            <p className="shop-err" role="alert">
              {err}
            </p>
          )}
          <button type="button" className={cart.length ? 'shop-line-btn wide' : 'shop-btn'} onClick={add} disabled={!SHOP_OPEN}>
            {SHOP_OPEN ? '담기' : '아직 판매 전이에요'}
          </button>
          {!SHOP_OPEN && (
            <a className="shop-sub" href="/#beta">
              먼저 써 보고 싶다면 베타 신청하기
            </a>
          )}

          {cart.length > 0 && (
            <section className="shop-card" aria-live="polite">
              {cartList}
              <p className="shop-total">
                <span>배송비 {fmt(SHIP_FEE)} 포함</span>
                <b>{q ? fmt(q.total) : ''}</b>
              </p>
              <button type="button" className="shop-btn" onClick={() => go('ship')}>
                배송지 적기
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
