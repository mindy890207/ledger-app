import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import type { Account, Category, Project, Transaction } from '../types'
import { periodRange, type Period } from './date'

export function useAccounts() {
  return useLiveQuery(() => db.accounts.orderBy('order').toArray(), []) ?? []
}
export function useCategories() {
  return useLiveQuery(() => db.categories.orderBy('order').toArray(), []) ?? []
}
export function useProjects() {
  return useLiveQuery(() => db.projects.orderBy('order').toArray(), []) ?? []
}
export function useTxInPeriod(p: Period) {
  const [a, b] = periodRange(p)
  return useLiveQuery(() => db.transactions.where('date').between(a, b, true, false).reverse().sortBy('date'), [a, b])
}
export function useBalances() {
  return (
    useLiveQuery(async () => {
      const map = new Map<number, number>()
      const accs = await db.accounts.toArray()
      for (const a of accs) map.set(a.id!, a.initialBalance)
      await db.transactions.each((t) => map.set(t.accountId, (map.get(t.accountId) ?? 0) + t.amount))
      return map
    }, []) ?? new Map<number, number>()
  )
}

export interface Lookup {
  acc: Map<number, Account>
  cat: Map<number, Category>
  proj: Map<number, Project>
}
export function useLookup(): Lookup {
  const accounts = useAccounts()
  const categories = useCategories()
  const projects = useProjects()
  return {
    acc: new Map(accounts.map((a) => [a.id!, a])),
    cat: new Map(categories.map((c) => [c.id!, c])),
    proj: new Map(projects.map((p) => [p.id!, p])),
  }
}

export function mainOf(cat: Map<number, Category>, id: number): Category | undefined {
  const c = cat.get(id)
  if (!c) return undefined
  return c.parentId ? cat.get(c.parentId) ?? c : c
}

/** Totals in base currency only (other currencies are skipped until exchange rates exist). */
export function totals(txs: Transaction[], base = 'TWD') {
  let expense = 0
  let income = 0
  let nExp = 0
  let nInc = 0
  for (const t of txs) {
    if (t.currency !== base) continue
    if (t.type === 'expense') {
      expense += -t.amount
      nExp++
    } else if (t.type === 'income') {
      income += t.amount
      nInc++
    }
  }
  return { expense, income, net: income - expense, nExp, nInc }
}
