export type TxType = 'expense' | 'income' | 'transfer' | 'receivable' | 'payable' | 'system'

export const TX_TYPE_LABEL: Record<TxType, string> = {
  expense: '支出',
  income: '收入',
  transfer: '轉帳',
  receivable: '應收款項',
  payable: '應付款項',
  system: '系統',
}

export interface Account {
  id?: number
  name: string
  group: string
  currency: string
  icon: string
  color: string
  initialBalance: number
  isCredit: boolean
  creditLimit?: number
  archived: boolean
  order: number
}

/** Two levels: main categories have parentId = 0, sub categories point to a main category. */
export interface Category {
  id?: number
  type: TxType
  name: string
  parentId: number
  icon: string
  color: string
  order: number
  hidden?: boolean
}

export interface Project {
  id?: number
  name: string
  icon: string
  color: string
  archived: boolean
  order: number
}

/**
 * Each transaction moves money in exactly one account.
 * amount is signed from that account's point of view: negative = money out, positive = money in.
 * A transfer is two legs that share the same transferId.
 */
export interface Transaction {
  id?: number
  type: TxType
  date: string // local ISO "YYYY-MM-DDTHH:mm:ss"
  amount: number
  currency: string
  accountId: number
  categoryId: number // sub category (or main category when there is no sub) ; 0 = none
  projectId: number // 0 = none
  name: string
  merchant: string
  tags: string[]
  note: string
  fee?: number
  discount?: number
  transferId?: string
  importKey?: string
  createdAt: number
}

export interface Setting {
  key: string
  value: unknown
}
