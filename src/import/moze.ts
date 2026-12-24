import Papa from 'papaparse'
import type { TxType } from '../types'

export type FieldKey =
  | 'account' | 'currency' | 'type' | 'mainCat' | 'subCat' | 'amount' | 'fee' | 'discount'
  | 'name' | 'merchant' | 'date' | 'time' | 'project' | 'note' | 'tags' | 'person'

export const FIELD_LABEL: Record<FieldKey, string> = {
  account: '帳戶', currency: '幣種', type: '記錄類型', mainCat: '主類別', subCat: '子類別', amount: '金額',
  fee: '手續費', discount: '折扣', name: '名稱', merchant: '商家', date: '日期', time: '時間', project: '專案',
  note: '備註／描述', tags: '標籤', person: '對象',
}
export const REQUIRED: FieldKey[] = ['account', 'amount', 'date']

const SYNONYMS: Record<FieldKey, string[]> = {
  account: ['帳戶', '账户', '帳戶名稱', 'account'],
  currency: ['幣種', '幣別', '货币', '币种', 'currency'],
  type: ['記錄類型', '记录类型', '類型', '交易類型', 'type', 'record type'],
  mainCat: ['主類別', '主类别', '類別', 'category', 'main category'],
  subCat: ['子類別', '子类别', 'subcategory', 'sub category'],
  amount: ['金額', '金额', 'amount'],
  fee: ['手續費', '手续费', 'fee', 'fees'],
  discount: ['折扣', 'discount'],
  name: ['名稱', '名称', '項目', 'name', 'title'],
  merchant: ['商家', '店家', 'store', 'merchant'],
  date: ['日期', 'date'],
  time: ['時間', '时间', 'time'],
  project: ['專案', '项目', 'project'],
  note: ['描述', '備註', '备注', 'note', 'notes', 'description', 'memo'],
  tags: ['標籤', '标签', 'tags', 'tag'],
  person: ['對象', '对象', 'person', 'contact'],
}

const norm = (s: string) => s.replace(/^\uFEFF/, '').trim().toLowerCase()

export function autoMap(headers: string[]): Partial<Record<FieldKey, number>> {
  const map: Partial<Record<FieldKey, number>> = {}
  const hs = headers.map(norm)
  for (const key of Object.keys(SYNONYMS) as FieldKey[]) {
    for (const syn of SYNONYMS[key]) {
      const i = hs.indexOf(syn.toLowerCase())
      if (i >= 0 && !Object.values(map).includes(i)) {
        map[key] = i
        break
      }
    }
  }
  return map
}

export function decodeBytes(buf: ArrayBuffer): string {
  const utf8 = new TextDecoder('utf-8').decode(buf)
  const bad = (utf8.match(/\uFFFD/g) ?? []).length
  if (bad > 3) {
    try {
      return new TextDecoder('big5').decode(buf)
    } catch {
      /* fall through */
    }
  }
  return utf8.replace(/^\uFEFF/, '')
}

export interface RawTable {
  headers: string[]
  rows: string[][]
}

export function parseCsv(text: string): RawTable {
  const res = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { skipEmptyLines: 'greedy' })
  const data = res.data
  // header = first row (within the first 5) that matches at least 3 known fields
  let h = 0
  for (let i = 0; i < Math.min(5, data.length); i++) {
    if (Object.keys(autoMap(data[i])).length >= 3) {
      h = i
      break
    }
  }
  return { headers: (data[h] ?? []).map((s) => s.replace(/^\uFEFF/, '').trim()), rows: data.slice(h + 1) }
}

export function parseNumber(s: string | undefined): number {
  if (!s) return 0
  const t = s.replace(/[,\s$¥€£₩]|NT|TWD|USD|JPY/gi, '').replace(/[−–]/g, '-')
  if (/^\(.*\)$/.test(t)) return -Number(t.slice(1, -1)) || 0
  const n = Number(t)
  return Number.isFinite(n) ? n : 0
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Returns "YYYY-MM-DDTHH:mm:ss" or null. */
export function parseDateTime(dateStr: string, timeStr = ''): string | null {
  const ds = dateStr.trim()
  const m = ds.match(/(\d{4})[/\-.年](\d{1,2})[/\-.月](\d{1,2})/)
  if (!m) return null
  let rest = timeStr.trim() || ds.slice(m.index! + m[0].length)
  let h = 0, mi = 0, s = 0
  const tm = rest.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/)
  if (tm) {
    h = Number(tm[1]); mi = Number(tm[2]); s = Number(tm[3] ?? 0)
    if (/下午|PM/i.test(rest) && h < 12) h += 12
    if (/上午|AM/i.test(rest) && h === 12) h = 0
  }
  return `${m[1]}-${pad(Number(m[2]))}-${pad(Number(m[3]))}T${pad(h)}:${pad(mi)}:${pad(s)}`
}

export function mapType(s: string, amount: number): TxType {
  const t = s.trim().toLowerCase()
  if (/支出|退款|expense|refund/.test(t)) return 'expense'
  if (/收入|income/.test(t)) return 'income'
  if (/轉|转|transfer/.test(t)) return 'transfer'
  if (/應收|应收|receivable/.test(t)) return 'receivable'
  if (/應付|应付|payable/.test(t)) return 'payable'
  if (/系統|系统|system|調整|adjust|手續費|紅利|回饋|折扣|利息|fee|reward|discount|interest/.test(t)) return 'system'
  return amount < 0 ? 'expense' : 'income'
}

export interface ImportTx {
  row: number
  type: TxType
  date: string
  amount: number // signed, net delta of the account
  fee: number
  discount: number
  currency: string
  account: string
  mainCat: string
  subCat: string
  project: string
  name: string
  merchant: string
  tags: string[]
  note: string
  transferKey?: string
  importKey: string
}

export interface ImportPlan {
  txs: ImportTx[]
  accounts: Map<string, string> // name -> currency
  initialBalances: Map<string, number> // from MOZE「初始金額」rows
  categories: { type: TxType; main: string; sub: string }[]
  projects: string[]
  warnings: string[]
  signedAmounts: boolean
  transferPairs: number
  transferSingles: number
}

export function buildPlan(table: RawTable, map: Partial<Record<FieldKey, number>>, defaultCurrency = 'TWD'): ImportPlan {
  const get = (r: string[], k: FieldKey) => (map[k] === undefined ? '' : (r[map[k]!] ?? '').trim())
  const warnings: string[] = []
  const pre: { r: string[]; i: number; amount: number; type: TxType }[] = []
  table.rows.forEach((r, i) => {
    if (r.every((c) => !c.trim())) return
    const amount = parseNumber(get(r, 'amount'))
    pre.push({ r, i, amount, type: mapType(get(r, 'type'), amount) })
  })

  // Decide whether the file already stores signed amounts (expenses negative).
  const exp = pre.filter((p) => p.type === 'expense' && p.amount !== 0)
  const negExp = exp.filter((p) => p.amount < 0).length
  const signedAmounts = exp.length === 0 ? true : negExp >= exp.length / 2
  if (!signedAmounts) warnings.push('檔案的支出金額是正數，已自動把支出改成負數。')

  const txs: ImportTx[] = []
  const accounts = new Map<string, string>()
  const catKeys = new Map<string, { type: TxType; main: string; sub: string }>()
  const projects = new Set<string>()
  const seen = new Map<string, number>()
  let badDate = 0
  const initialBalances = new Map<string, number>()

  for (const { r, i, amount: raw, type } of pre) {
    if (/初始|initial|opening/i.test(get(r, 'type'))) {
      const account = get(r, 'account') || '未命名帳戶'
      if (!accounts.has(account)) accounts.set(account, (get(r, 'currency') || defaultCurrency).toUpperCase())
      initialBalances.set(account, Math.round(((initialBalances.get(account) ?? 0) + raw) * 100) / 100)
      continue
    }
    const date = parseDateTime(get(r, 'date'), get(r, 'time'))
    if (!date) {
      badDate++
      continue
    }
    const account = get(r, 'account') || '未命名帳戶'
    const currency = (get(r, 'currency') || defaultCurrency).toUpperCase()
    const mainCat = get(r, 'mainCat')
    const subCat = get(r, 'subCat')
    let amount = raw
    if (!signedAmounts) {
      const hint = `${get(r, 'type')}${subCat}${get(r, 'name')}`
      if (type === 'expense' || type === 'receivable') amount = -Math.abs(raw)
      else if (type === 'income' || type === 'payable') amount = Math.abs(raw)
      else if (type === 'transfer') amount = /轉出|转出|\bout\b/i.test(hint) ? -Math.abs(raw) : /轉入|转入|\bin\b/i.test(hint) ? Math.abs(raw) : raw
    }
    const fee = -Math.abs(parseNumber(get(r, 'fee')))
    const discount = Math.abs(parseNumber(get(r, 'discount')))
    const net = Math.round((amount + fee + discount) * 100) / 100
    const name = get(r, 'name')
    const tags = get(r, 'tags').split(/[,，#\s]+/).map((s) => s.trim()).filter(Boolean)
    const project = get(r, 'project')
    const person = get(r, 'person').replace(/^不限定對象$/, '')
    let note = get(r, 'note')
    if (person) note = note ? `${note}\n對象：${person}` : `對象：${person}`

    const base = [date, account, net, type, mainCat, subCat, name].join('|')
    const dup = seen.get(base) ?? 0
    seen.set(base, dup + 1)

    if (!accounts.has(account)) accounts.set(account, currency)
    if (mainCat || subCat) {
      const k = `${type}|${mainCat}|${subCat}`
      if (!catKeys.has(k)) catKeys.set(k, { type, main: mainCat || subCat, sub: subCat })
    }
    if (project) projects.add(project)

    txs.push({
      row: i + 2, type, date, amount: net, fee, discount, currency, account, mainCat, subCat, project, name,
      merchant: get(r, 'merchant'), tags, note, importKey: `${base}|${dup}`,
    })
  }
  if (badDate) warnings.push(`有 ${badDate} 筆的日期看不懂，已略過。`)

  // Pair transfer legs: same timestamp, opposite signs, same absolute amount (or the only two legs).
  let pairs = 0
  let singles = 0
  const groups = new Map<string, ImportTx[]>()
  for (const t of txs) if (t.type === 'transfer') {
    const g = groups.get(t.date) ?? []
    g.push(t)
    groups.set(t.date, g)
  }
  let n = 0
  for (const g of groups.values()) {
    const outs = g.filter((t) => t.amount < 0)
    const ins = g.filter((t) => t.amount >= 0)
    for (const o of outs) {
      let j = ins.findIndex((x) => Math.abs(x.amount) === Math.abs(o.amount) && x.account !== o.account)
      if (j < 0 && outs.length === 1 && ins.length === 1 && ins[0].account !== o.account) j = 0
      const key = `imp-${n++}`
      o.transferKey = key
      if (j >= 0) {
        ins[j].transferKey = key
        ins.splice(j, 1)
        pairs++
      } else singles++
    }
    for (const x of ins) {
      x.transferKey = `imp-${n++}`
      singles++
    }
  }
  if (singles) warnings.push(`有 ${singles} 筆轉帳找不到另一邊，會以單邊轉帳匯入（餘額仍正確）。`)

  return { txs, accounts, initialBalances, categories: [...catKeys.values()], projects: [...projects], warnings, signedAmounts, transferPairs: pairs, transferSingles: singles }
}
