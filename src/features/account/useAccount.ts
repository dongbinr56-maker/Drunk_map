import { useEffect, useState } from 'react'
import { deleteReportData } from '../reports/reportStore'

const STORAGE_KEY = 'gilmok.accounts.v1'
export const TRIAL_DURATION = 168 * 60 * 60 * 1000
const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000
const KOREA_OFFSET = 9 * 60 * 60 * 1000
export const MONTHLY_PRICE = 4900

type Consent = { at: number; amount: number; version: 'beta-1' }
interface Plan {
  trialStart: number | null
  firstChargeAt: number | null
  consent: Consent | null
  stopAt: number | null
  declined?: boolean
}

export interface LocalUser {
  id: string
  email: string
  plan: Plan | null
}

interface Store {
  users: LocalUser[]
  session: { id: string; expires: number } | null
}

export type MemberStatus = 'member' | 'trial' | 'paid'
export type AccountStatus = 'guest' | MemberStatus
const emptyStore: Store = { users: [], session: null }
let memoryStore: Store = emptyStore
let memoryOnly = false

function readStore(): Store {
  if (memoryOnly) return memoryStore
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return emptyStore
    const data = JSON.parse(saved) as Store
    return Array.isArray(data.users) ? data : emptyStore
  } catch {
    return memoryStore
  }
}

function storeData(data: Store) {
  memoryStore = data
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    memoryOnly = true
  }
}

function getUser(data: Store, now: number) {
  if (!data.session || data.session.expires <= now) return null
  return data.users.find((user) => user.id === data.session?.id) ?? null
}

// Preserve the original billing day after short months, using Korean calendar dates.
function monthlyBoundary(anchor: number, offset: number) {
  const date = new Date(anchor + KOREA_OFFSET)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + offset)
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(day, lastDay))
  return date.getTime() - KOREA_OFFSET
}

export function membershipAt(user: LocalUser, now: number) {
  const plan = user.plan
  const trialEnd = plan?.trialStart != null ? plan.trialStart + TRIAL_DURATION : null
  if (trialEnd && now < trialEnd) {
    return { status: 'trial' as const, end: trialEnd }
  }
  if (
    plan?.consent &&
    !plan.declined &&
    plan.firstChargeAt != null &&
    now >= plan.firstChargeAt &&
    (plan.stopAt == null || now < plan.stopAt)
  ) {
    const first = new Date(plan.firstChargeAt + KOREA_OFFSET)
    const today = new Date(now + KOREA_OFFSET)
    const elapsed =
      (today.getUTCFullYear() - first.getUTCFullYear()) * 12 +
      today.getUTCMonth() -
      first.getUTCMonth()
    const boundary = monthlyBoundary(plan.firstChargeAt, elapsed)
    const end = boundary > now ? boundary : monthlyBoundary(plan.firstChargeAt, elapsed + 1)
    return { status: 'paid' as const, end: plan.stopAt ?? end }
  }
  return { status: 'member' as const, end: null }
}

export function useAccount() {
  const [data, setData] = useState(readStore)
  const [now, setNow] = useState(Date.now)
  const user = getUser(data, now)
  const membership = user ? membershipAt(user, now) : { status: 'guest' as const, end: null }
  const { status, end } = membership

  useEffect(() => {
    const refresh = () => {
      setNow(Date.now())
      setData(readStore())
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) refresh()
    }
    const next = Math.min(end ?? Infinity, data.session?.expires ?? Infinity)
    const timer =
      Number.isFinite(next) && (end || user)
        ? window.setTimeout(refresh, Math.max(0, Math.min(next - Date.now() + 10, 2147483647)))
        : undefined
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [data.session?.expires, end, now, user?.id])

  function save(next: Store) {
    storeData(next)
    setData(next)
    setNow(Date.now())
  }

  function authenticate(email: string, mode: 'login' | 'signup'): MemberStatus {
    const current = readStore()
    const timestamp = Date.now()
    const address = email.trim().toLowerCase()
    let member = current.users.find((item) => item.email === address)
    if (!member && mode === 'login')
      throw new Error('이 브라우저에 가입한 이메일이 없어요. 먼저 가입해 주세요.')
    if (member && mode === 'signup') throw new Error('이미 가입한 이메일이에요. 로그인해 주세요.')
    if (!member) {
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
      member = { id, email: address, plan: null }
    }
    const users = current.users.some((item) => item.id === member.id)
      ? current.users
      : [...current.users, member]
    save({ users, session: { id: member.id, expires: timestamp + SESSION_DURATION } })
    return membershipAt(member, timestamp).status
  }

  function changePlan(update: (member: LocalUser, time: number) => Plan | null) {
    const current = readStore()
    const time = Date.now()
    const member = getUser(current, time)
    if (!member || member.id !== user?.id) {
      save(current)
      return false
    }
    const plan = update(member, time)
    save({
      ...current,
      users: current.users.map((item) => (item.id === member.id ? { ...item, plan } : item)),
    })
    return plan !== member.plan
  }

  function startTrial() {
    changePlan(
      (member, time) =>
        member.plan ?? { trialStart: time, firstChargeAt: null, consent: null, stopAt: null },
    )
  }

  function agreeToBilling(acceptedFor: MemberStatus, declined: boolean) {
    return changePlan((member, time) => {
      const current = membershipAt(member, time)
      if (
        current.status !== acceptedFor ||
        current.status === 'paid' ||
        (current.status === 'trial' && member.plan?.consent)
      )
        return member.plan
      return {
        trialStart: member.plan?.trialStart ?? null,
        firstChargeAt: current.status === 'trial' ? current.end : time,
        consent: { at: time, amount: MONTHLY_PRICE, version: 'beta-1' },
        stopAt: null,
        declined,
      }
    })
  }

  function stopBilling(acceptedFor: MemberStatus) {
    return changePlan((member, time) => {
      if (!member.plan) return null
      const current = membershipAt(member, time)
      if (current.status !== acceptedFor) return member.plan
      if (current.status === 'trial')
        return { ...member.plan, consent: null, firstChargeAt: null, declined: false }
      if (current.status === 'paid') return { ...member.plan, stopAt: current.end }
      return member.plan
    })
  }

  async function deleteAccount(): Promise<boolean> {
    const current = readStore()
    const member = getUser(current, Date.now())
    if (!member || member.id !== user?.id) {
      setData(current)
      setNow(Date.now())
      return false
    }

    const id = member.id
    function withoutMember(data: Store): Store {
      return {
        users: data.users.filter((item) => item.id !== id),
        session: data.session?.id === id ? null : data.session,
      }
    }

    try {
      // A failed persistent deletion must remain retryable, even in memory-only mode.
      await deleteReportData(member.id)
      const saved = localStorage.getItem(STORAGE_KEY)
      const persisted: Store = saved ? JSON.parse(saved) : emptyStore
      if (persisted.users.some((item) => item.id === member.id)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutMember(persisted)))
      }
    } catch {
      return false
    }

    memoryStore = withoutMember(current)
    setData(memoryStore)
    setNow(Date.now())
    return true
  }

  return {
    user,
    status,
    end,
    paymentFailed: status === 'member' && !!user?.plan?.declined && !!user.plan.consent,
    isEntitled: status === 'trial' || status === 'paid',
    canStartTrial: !!user && !user.plan,
    authenticate,
    startTrial,
    agreeToBilling,
    stopBilling,
    deleteAccount,
    logout: () => save({ ...readStore(), session: null }),
  }
}

export type AccountController = ReturnType<typeof useAccount>
