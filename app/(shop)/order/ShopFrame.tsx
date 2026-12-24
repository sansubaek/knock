import { BIZ, PREVIEW } from '@/lib/shop/shop-catalog'
import './order.css'

export function ShopFrame({ children }: { children: React.ReactNode }) {
  const biz = [
    ['상호', BIZ.name],
    ['대표', BIZ.owner],
    ['사업자등록번호', BIZ.regNo],
    ['통신판매업', BIZ.tongsin],
    ['주소', BIZ.address],
    ['전화', BIZ.tel],
    ['이메일', BIZ.email],
  ].filter(([, v]) => v)
  return (
    <div className="shop">
      <header className="shop-top">
        <div className="shop-wrap shop-hd">
          <a className="shop-logo" href="/">
            PeaPod
          </a>
          <nav>
            <a href="/cases">케이스</a>
            <a href="/order/find">주문 조회</a>
          </nav>
        </div>
      </header>
      {PREVIEW && <p className="shop-preview">시험 화면이에요. 가격은 예시이고 결제되지 않아요.</p>}
      <main className="shop-wrap">{children}</main>
      <footer className="shop-foot shop-wrap">
        {biz.length > 0 && (
          <p>
            {biz.map(([k, v]) => (
              <span key={k}>
                {k} {v}
              </span>
            ))}
          </p>
        )}
        <nav>
          <a href="/terms">이용약관</a>
          <a href="/privacy">개인정보처리방침</a>
          <a href="/support">문의</a>
        </nav>
      </footer>
    </div>
  )
}
