'use client'

import { useState, type ReactNode } from 'react'
import { CaseImg } from '@/app/(shop)/order/CaseImg'
import { ModelSelect } from '@/app/(shop)/order/ModelSelect'
import { DEFAULT_MODEL, MODEL_KEY, WIDE_CAMERA } from '@/lib/shop/shop-catalog'

type P = { id: string; name: string; line: string; open: boolean; children: ReactNode }

/** 기종을 고르면 그 기종 모습으로 그림이 바뀐다. 고른 기종은 주문 화면까지 가져간다. */
export function CaseTop({ id, name, line, open, children }: P) {
  const [model, setModel] = useState('')
  const seen = model || DEFAULT_MODEL
  return (
    <div className="case-top">
      <div className="case-photo">
        <CaseImg design={id} model={model} alt={`${seen}에 끼운 ${name} 케이스. ${line}`} />
        <p aria-live="polite">{seen} 모습</p>
      </div>
      <div className="case-head">
        <h1>{name}</h1>
        <p className="case-line">{line}</p>
        <p>휴대폰 카메라로 케이스의 QR을 찍으면 내 3D 방이 열려요. 앱은 설치하지 않아요.</p>
        <div className="shop-fields">
          <ModelSelect value={model} onChange={setModel} />
          {WIDE_CAMERA.includes(model) && <p className="case-note">이 기종은 카메라 자리가 가로로 길어서 그림 윗부분이 덜 보여요.</p>}
        </div>
        {children}
        {open ? (
          <a className="shop-btn case-buy" href={`/order?design=${id}${model ? `&model=${MODEL_KEY[model]}` : ''}`}>
            {model ? '이 기종으로 주문하기' : '주문하기'}
          </a>
        ) : (
          <p className="case-soon">아직 판매하지 않아요. 준비되면 이 자리에 주문 버튼이 생겨요.</p>
        )}
      </div>
    </div>
  )
}
