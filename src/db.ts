import Dexie, { type EntityTable } from 'dexie'
import type { Account, Category, Project, Setting, Transaction } from './types'

export const db = new Dexie('ledger') as Dexie & {
  accounts: EntityTable<Account, 'id'>
  categories: EntityTable<Category, 'id'>
  projects: EntityTable<Project, 'id'>
  transactions: EntityTable<Transaction, 'id'>
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({
  accounts: '++id, name, group, order',
  categories: '++id, type, parentId, name, order',
  projects: '++id, name, order',
  transactions: '++id, date, type, accountId, categoryId, projectId, transferId, importKey',
  settings: 'key',
})

export const BASE_CURRENCY = 'TWD'

const C = { food: '#F6C667', traffic: '#8FB8F2', fun: '#C9A7E8', home: '#F4A77A', health: '#EF8A8A', learn: '#9AD0A6', other: '#C7CCD6', money: '#7CCB8B' }

export async function seedIfEmpty() {
  const n = await db.categories.count()
  if (n > 0) return
  await db.transaction('rw', db.categories, db.accounts, async () => {
    const add = async (type: Category['type'], name: string, icon: string, color: string, subs: [string, string][], order: number) => {
      const pid = (await db.categories.add({ type, name, icon, color, parentId: 0, order })) as number
      let i = 0
      for (const [sn, si] of subs) await db.categories.add({ type, name: sn, icon: si, color, parentId: pid, order: i++ })
    }
    await add('expense', '飲食', '🍱', C.food, [['早餐', '🥪'], ['午餐', '🍜'], ['晚餐', '🍲'], ['飲料', '🧋'], ['點心', '🍰'], ['食材', '🧺']], 0)
    await add('expense', '交通', '🚌', C.traffic, [['大眾運輸', '🚇'], ['計程車', '🚕'], ['加油', '⛽'], ['停車', '🅿️']], 1)
    await add('expense', '娛樂', '🎮', C.fun, [['影音', '🎬'], ['閱讀', '📚'], ['旅遊', '🧳'], ['運動', '🏸']], 2)
    await add('expense', '居家', '🏠', C.home, [['房租', '🔑'], ['水電瓦斯', '💡'], ['電信網路', '📶'], ['日用品', '🧻']], 3)
    await add('expense', '醫療', '🩺', C.health, [['看診', '🏥'], ['藥品', '💊'], ['保險', '🛡️']], 4)
    await add('expense', '學習', '🎓', C.learn, [['課程', '🧑‍🏫'], ['書籍', '📖']], 5)
    await add('expense', '其他', '📦', C.other, [['禮物', '🎁'], ['雜項', '🧩']], 6)
    await add('income', '收入', '💰', C.money, [['薪水', '💵'], ['獎金', '🏆'], ['投資', '📈'], ['其他收入', '🪙']], 0)
    await add('transfer', '轉帳', '🔁', C.other, [['一般轉帳', '🔁'], ['信用卡繳款', '💳']], 0)
    await add('receivable', '應收款項', '📥', C.learn, [['借出', '🤝']], 0)
    await add('payable', '應付款項', '📤', C.health, [['借入', '🤝'], ['貸款', '🏦']], 0)
    await add('system', '系統', '⚙️', C.other, [['手續費', '🧾'], ['折扣', '🏷️'], ['紅利回饋', '🎉'], ['利息', '💹']], 0)
    if ((await db.accounts.count()) === 0) {
      await db.accounts.add({ name: '錢包', group: '現金', currency: BASE_CURRENCY, icon: '👛', color: '#F6C667', initialBalance: 0, isCredit: false, archived: false, order: 0 })
    }
  })
}
