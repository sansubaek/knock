'use client'

import { useActionState } from 'react'
import { DESIGNS, OPEN_MODELS, TYPES, typeName } from '@/lib/shop/shop-catalog'
import { MAKE_HEAD, saveCsv } from '../csv'
import { checkTicket, makeStock, makeTickets, releaseCase, voidTickets, type Msg, type StockState, type TicketState } from './actions'

const msg: Msg = { ok: false, message: '' }
const Note = ({ s }: { s: Msg }) => (s.message ? <p className={`adm-msg ${s.ok ? 'ok' : 'err'} no-print`} role="status">{s.message}</p> : null)
const show = (c: string) => `${c.slice(0, 3)} ${c.slice(3)}`

export type StockItem = { batch: string; no: number; design: string; model: string; type: string; qr: string }
export const saveStock = (it: StockItem[]) => saveCsv(`${it[0].batch}_제작용.csv`, [MAKE_HEAD, ...it.map((u) => [u.batch, u.no, u.design, u.model, typeName(u.type), u.qr])])

export function StockForm() {
  const [state, action, pending] = useActionState<StockState, FormData>(makeStock, { ...msg, items: [] })
  return (
    <div>
      <form action={action} className="adm-form">
        <label className="adm-field">
          <span>기종</span>
          <select className="adm-input" name="model" defaultValue="" required>
            <option value="" disabled>
              고르기
            </option>
            {OPEN_MODELS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label className="adm-field">
          <span>종류</span>
          <select className="adm-input" name="type" defaultValue="basic">
            {TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {DESIGNS.map((d) => (
          <label key={d.id} className="adm-field">
            <span>{d.name}</span>
            <input className="adm-input num" name={d.id} type="number" min={0} max={100} defaultValue={0} />
          </label>
        ))}
        <button type="submit" className="adm-btn primary" disabled={pending}>
          {pending ? '만드는 중…' : '재고 QR 만들기'}
        </button>
      </form>
      <Note s={state} />
      {state.items.length > 0 && (
        <button type="button" className="adm-btn" onClick={() => saveStock(state.items)}>
          제작용 CSV 받기
        </button>
      )}
    </div>
  )
}

export function StockCsv({ items }: { items: StockItem[] }) {
  return (
    <button type="button" className="adm-btn sm" onClick={() => saveStock(items)}>
      CSV
    </button>
  )
}

export function TicketForm() {
  const [state, action, pending] = useActionState<TicketState, FormData>(makeTickets, { ...msg, items: [] })
  const it = state.items
  return (
    <div>
      <form action={action} className="adm-form no-print">
        <label className="adm-field">
          <span>장수 (최대 500)</span>
          <input className="adm-input num" name="count" type="number" min={1} max={500} defaultValue={60} />
        </label>
        <button type="submit" className="adm-btn primary" disabled={pending || it.length > 0}>
          {pending ? '만드는 중…' : '등록권 만들기'}
        </button>
      </form>
      <Note s={state} />
      {it.length > 0 && (
        <div className="adm-issue">
          <div className="adm-note warn no-print">
            <b>코드는 지금 이 화면에서만 보여요.</b> CSV를 받아 둔 뒤에 화면을 옮기세요. 못 받았으면 이 묶음을 막고 새로 만들면 돼요.
          </div>
          <div className="adm-issue-acts no-print">
            <button type="button" className="adm-btn primary" onClick={() => saveCsv(`${it[0].batch}_카드인쇄용_비공개.csv`, [['묶음', '번호', '등록코드'], ...it.map((t) => [t.batch, t.seq, show(t.code)])])}>
              ① 카드 인쇄용 CSV
            </button>
            <button type="button" className="adm-btn" onClick={() => window.print()}>
              ② 직접 인쇄 (A4에 10장)
            </button>
          </div>
          <div className="print-sheet">
            {it.map((t) => (
              <div key={t.seq} className="wcard wcard-bang">
                <div className="wcard-head">
                  <span className="wcard-brand">PeaPod</span>
                  <span className="wcard-id">
                    {t.batch} / {t.seq}
                  </span>
                </div>
                <p className="wcard-title">내 방 열쇠</p>
                <ol className="wcard-steps">
                  <li>케이스 뒤 QR을 카메라로 찍어요</li>
                  <li>이메일로 가입해요</li>
                  <li>아래 6자리를 넣으면 이 케이스의 주인이 돼요</li>
                </ol>
                <div className="wcard-code">
                  <span>{t.code.slice(0, 3)}</span>
                  <span>{t.code.slice(3)}</span>
                </div>
                <p className="wcard-fine">한 번만 쓸 수 있어요. 등록하기 전에는 남에게 보여주지 마세요.</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function CheckForm() {
  const [state, action, pending] = useActionState(checkTicket, msg)
  return (
    <div>
      <form action={action} className="adm-form">
        <label className="adm-field">
          <span>고객이 불러 준 코드</span>
          <input className="adm-input mono" name="code" inputMode="numeric" maxLength={9} placeholder="482 913" autoComplete="off" required />
        </label>
        <button type="submit" className="adm-btn" disabled={pending}>
          확인
        </button>
      </form>
      <Note s={state} />
    </div>
  )
}

export function ReleaseForm() {
  const [state, action, pending] = useActionState(releaseCase, msg)
  return (
    <div>
      <form action={action} className="adm-form">
        <label className="adm-field">
          <span>QR 번호 6자</span>
          <input className="adm-input mono" name="qr" maxLength={8} placeholder="A7K2QX" autoComplete="off" required />
        </label>
        <label className="adm-field">
          <span>그 케이스에 쓴 카드</span>
          <select className="adm-input" name="mode" defaultValue="void">
            <option value="void">막기 (남이 등록했을 때)</option>
            <option value="keep">그대로 두기 (주인이 계정을 바꿀 때)</option>
          </select>
        </label>
        <button type="submit" className="adm-btn" disabled={pending}>
          등록 풀기
        </button>
      </form>
      <Note s={state} />
    </div>
  )
}

export function VoidForm() {
  const [state, action, pending] = useActionState(voidTickets, msg)
  return (
    <div>
      <form action={action} className="adm-form">
        <label className="adm-field">
          <span>카드 묶음</span>
          <input className="adm-input mono" name="batch" maxLength={12} placeholder="C261222-1" autoComplete="off" required />
        </label>
        <label className="adm-field">
          <span>번호 (비우면 묶음 전체)</span>
          <input className="adm-input num" name="seq" type="number" min={1} max={9999} />
        </label>
        <button type="submit" className="adm-btn" disabled={pending}>
          안 쓴 카드 막기
        </button>
      </form>
      <Note s={state} />
    </div>
  )
}
