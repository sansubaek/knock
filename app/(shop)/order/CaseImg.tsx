import { MAG_RING, shopImg, type CaseType } from '@/lib/shop/shop-catalog'

/** 기종에 맞는 케이스 그림. 맥세이프는 겉에 자석 링이 붙는 방식이라 링 그림을 한 장 더 겹친다. */
export function CaseImg({ design, model, type = 'basic', alt = '', lazy }: { design: string; model?: string; type?: CaseType; alt?: string; lazy?: boolean }) {
  return (
    <span className="case-img">
      <img src={shopImg(design, model)} width={504} height={1020} alt={alt} loading={lazy ? 'lazy' : undefined} />
      {type === 'mag' && <img className="ring" src={MAG_RING} width={504} height={1020} alt="" />}
    </span>
  )
}
