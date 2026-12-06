import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { AccountController, MemberStatus } from './useAccount'

export interface ScreenProps {
  screen: string
  go: (screen: string) => void
  back: () => void
  account: AccountController
  region: string
  afterAuth: (status: MemberStatus) => void
  afterTrial: () => void
}

export function Page({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string
  description?: string
  icon: LucideIcon
  children: ReactNode
}) {
  return (
    <section className="flow-page ac-page">
      <div className="ac-symbol" aria-hidden="true">
        <Icon size={26} strokeWidth={1.9} />
      </div>
      <h1 className="flow-title">{title}</h1>
      {description && <p className="flow-description">{description}</p>}
      {children}
    </section>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="ac-actions">{children}</div>
}
