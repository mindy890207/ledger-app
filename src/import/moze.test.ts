import { describe, expect, it } from 'vitest'
import { autoMap, buildPlan, parseCsv, parseDateTime, parseNumber } from './moze'

const CSV = `\uFEFF帳戶,幣種,記錄類型,主類別,子類別,金額,手續費,折扣,名稱,商家,日期,時間,專案,描述,標籤
銀行A,TWD,支出,飲食,午餐,-135,0,0,午餐,,2026/01/01,12:10,2026,,
銀行A,TWD,支出,飲食,飲料,-66,0,6,飲料,飲料店,2026/01/03,15:00,2026,養樂多綠 (L),#手搖
銀行A,TWD,收入,收入,薪水,"67,730",0,0,薪水,某公司,2026/01/05,09:00,,,
銀行A,TWD,轉帳,轉帳,一般轉帳,-5000,-15,0,,,2026/01/06,10:00,,,
現金,TWD,轉帳,轉帳,一般轉帳,5000,0,0,,,2026/01/06,10:00,,,
日圓帳戶,JPY,支出,娛樂,旅遊,-1200,0,0,車票,,2026/01/07,08:00,旅行,,
`

describe('moze import', () => {
  it('parses numbers and dates', () => {
    expect(parseNumber('"1,234.5"'.replace(/"/g, ''))).toBe(1234.5)
    expect(parseNumber('-$1,380')).toBe(-1380)
    expect(parseDateTime('2026/1/5', '下午 3:04')).toBe('2026-01-05T15:04:00')
    expect(parseDateTime('2026-12-01 09:19:30')).toBe('2026-12-01T09:19:30')
  })
  it('maps headers and builds plan', () => {
    const t = parseCsv(CSV)
    const m = autoMap(t.headers)
    expect(m.account).toBe(0)
    expect(m.note).toBe(13)
    const p = buildPlan(t, m)
    expect(p.txs).toHaveLength(6)
    expect(p.signedAmounts).toBe(true)
    expect(p.txs[1].amount).toBe(-60)
    expect(p.txs[1].tags).toEqual(['手搖'])
    expect(p.txs[2].amount).toBe(67730)
    expect(p.txs[3].amount).toBe(-5015)
    expect(p.transferPairs).toBe(1) // only two legs at that time, paired despite fee
    expect(p.accounts.get('日圓帳戶')).toBe('JPY')
    expect(p.projects).toEqual(['2026', '旅行'])
  })
  it('flips unsigned expenses and pairs transfers', () => {
    const csv = `帳戶,記錄類型,子類別,金額,日期,時間
A,支出,午餐,100,2026/01/01,12:00
A,轉帳,轉出,500,2026/01/02,10:00
B,轉帳,轉入,500,2026/01/02,10:00
`
    const t = parseCsv(csv)
    const p = buildPlan(t, autoMap(t.headers))
    expect(p.signedAmounts).toBe(false)
    expect(p.txs[0].amount).toBe(-100)
    expect(p.txs[1].amount).toBe(-500)
    expect(p.transferPairs).toBe(1)
    expect(p.txs[1].transferKey).toBe(p.txs[2].transferKey)
  })
})

describe('moze record types', () => {
  it('handles opening balances, refunds, system rows and discounts', () => {
    const csv = `帳戶,幣種,記錄類型,主類別,子類別,金額,手續費,折扣,名稱,商家,日期,時間,專案,描述,標籤,對象
A,TWD,初始金額,,,1000,0,0,,,,,,,,
A,TWD,支出,吃,午餐,-111,0,35,,,2026/01/01,12:00,,,,不限定對象
A,TWD,退款,吃,飲料,20,0,0,,,2026/01/02,12:00,,,,
A,TWD,紅利回饋,紅利回饋,紅利回饋,3,0,0,,,2026/01/03,12:00,,,,
A,TWD,手續費,手續費,手續費,-15,0,0,,,2026/01/03,12:00,,,,
A,TWD,轉出,轉帳,轉帳,-500,0,0,,,2026/01/04,10:00,,,,
B,USD,轉入,轉帳,轉帳,16,0,0,,,2026/01/04,10:00,,,,
`
    const t = parseCsv(csv)
    const p = buildPlan(t, autoMap(t.headers))
    expect(p.initialBalances.get('A')).toBe(1000)
    expect(p.txs).toHaveLength(6)
    expect(p.txs[0].amount).toBe(-76)
    expect(p.txs[0].note).toBe('')
    expect(p.txs[1].type).toBe('expense')
    expect(p.txs[1].amount).toBe(20)
    expect(p.txs[2].type).toBe('system')
    expect(p.txs[3].type).toBe('system')
    expect(p.transferPairs).toBe(1)
  })
})
