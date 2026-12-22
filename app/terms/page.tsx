import type { Metadata } from 'next'
import { Markdown } from '@/lib/markdown'
import { legalDoc } from '@/lib/legal'

export const metadata: Metadata = { title: { absolute: '이용약관 · PeaPod' } }
export const dynamic = 'force-static'

export default function Page() {
  return (
    <div className="plain">
      <div className="plain-col doc">
        <a className="auth-logo" href="/">
          PeaPod
        </a>
        <Markdown source={legalDoc('terms')} />
      </div>
    </div>
  )
}
