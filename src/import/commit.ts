import { db } from '../db'
import type { Category, Transaction, TxType } from '../types'
import type { ImportPlan } from './moze'
import { guessAccountEmoji, guessEmoji } from '../lib/emoji'

const PALETTE = ['#F6C667', '#8FB8F2', '#C9A7E8', '#F4A77A', '#EF8A8A', '#9AD0A6', '#7FD1D1', '#F2A7C3', '#B8C26B', '#C7CCD6']
const TYPE_ICON: Record<TxType, string> = { expense: '🧾', income: '💰', transfer: '🔁', receivable: '📥', payable: '📤', system: '⚙️' }

export interface CommitResult {
  added: number
  skipped: number
  newAccounts: number
  newCategories: number
  newProjects: number
}

export async function commitPlan(plan: ImportPlan, opts: { replaceAll: boolean }): Promise<CommitResult> {
  return db.transaction('rw', [db.accounts, db.categories, db.projects, db.transactions], async () => {
    if (opts.replaceAll) {
      await db.transactions.clear()
      await db.accounts.clear()
      await db.projects.clear()
      await db.categories.clear()
    }
    const res: CommitResult = { added: 0, skipped: 0, newAccounts: 0, newCategories: 0, newProjects: 0 }

    // accounts
    const accByName = new Map((await db.accounts.toArray()).map((a) => [a.name, a.id!]))
    let order = accByName.size
    for (const [name, currency] of plan.accounts) {
      const init = plan.initialBalances.get(name) ?? 0
      if (accByName.has(name)) {
        if (init) await db.accounts.update(accByName.get(name)!, { initialBalance: init })
        continue
      }
      const id = await db.accounts.add({
        name, currency, group: currency === 'TWD' ? '匯入帳戶' : `匯入帳戶（${currency}）`, icon: guessAccountEmoji(name),
        color: PALETTE[order % PALETTE.length], initialBalance: init, isCredit: false, archived: false, order: order++,
      })
      accByName.set(name, id as number)
      res.newAccounts++
    }

    // projects
    const projByName = new Map((await db.projects.toArray()).map((p) => [p.name, p.id!]))
    let porder = projByName.size
    for (const name of plan.projects) {
      if (projByName.has(name)) continue
      projByName.set(name, (await db.projects.add({ name, icon: '📁', color: PALETTE[porder % PALETTE.length], archived: false, order: porder++ })) as number)
      res.newProjects++
    }

    // categories
    const cats = await db.categories.toArray()
    const mainKey = (t: TxType, n: string) => `${t}|${n}`
    const mains = new Map<string, Category>()
    const subs = new Map<string, number>()
    for (const c of cats) if (!c.parentId) mains.set(mainKey(c.type, c.name), c)
    for (const c of cats) if (c.parentId) {
      const m = cats.find((x) => x.id === c.parentId)
      if (m) subs.set(`${c.type}|${m.name}|${c.name}`, c.id!)
    }
    let corder = mains.size
    const ensureMain = async (type: TxType, name: string) => {
      const k = mainKey(type, name)
      let m = mains.get(k)
      if (!m) {
        m = { type, name, parentId: 0, icon: guessEmoji(name, TYPE_ICON[type]), color: PALETTE[corder % PALETTE.length], order: corder++ }
        m.id = (await db.categories.add(m)) as number
        mains.set(k, m)
        res.newCategories++
      }
      return m
    }
    const catId = async (type: TxType, main: string, sub: string) => {
      if (!main && !sub) return 0
      const m = await ensureMain(type, main || sub)
      if (!sub || sub === m.name) return m.id!
      const k = `${type}|${m.name}|${sub}`
      let id = subs.get(k)
      if (!id) {
        const n = [...subs.keys()].filter((x) => x.startsWith(`${type}|${m.name}|`)).length
        id = (await db.categories.add({ type, name: sub, parentId: m.id!, icon: guessEmoji(sub, m.icon), color: m.color, order: n })) as number
        subs.set(k, id)
        res.newCategories++
      }
      return id
    }

    const existing = new Set<string>()
    if (!opts.replaceAll) await db.transactions.where('importKey').above('').each((t) => existing.add(t.importKey!))

    const now = Date.now()
    const batch: Transaction[] = []
    const stamp = now.toString(36)
    for (const t of plan.txs) {
      if (existing.has(t.importKey)) {
        res.skipped++
        continue
      }
      batch.push({
        type: t.type, date: t.date, amount: t.amount, currency: t.currency, accountId: accByName.get(t.account)!,
        categoryId: await catId(t.type, t.mainCat, t.subCat), projectId: t.project ? projByName.get(t.project)! : 0,
        name: t.name, merchant: t.merchant, tags: t.tags, note: t.note, fee: t.fee || undefined, discount: t.discount || undefined,
        transferId: t.transferKey ? `${stamp}-${t.transferKey}` : undefined, importKey: t.importKey, createdAt: now,
      })
    }
    await db.transactions.bulkAdd(batch)
    res.added = batch.length
    return res
  })
}
