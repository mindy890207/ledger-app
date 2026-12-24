# 點滴記帳

手機用的記帳 PWA，介面參考常見記帳 App 的操作方式，可匯入 MOZE 匯出的 CSV。

- 資料存在手機瀏覽器的 IndexedDB，不上傳任何伺服器
- 技術：Vite + React + TypeScript + Dexie + vite-plugin-pwa

## 開發

```bash
npm install
npm run dev      # 開發伺服器
npm test         # 匯入解析器測試
npm run build    # 輸出到 dist/
```

## 功能（第一版）

概覽（月曆、收支趨勢）、帳戶（分組、餘額、明細）、記帳（支出／收入／轉帳／應收／應付）、
報表（類別圓餅圖、月份長條圖）、專案、類別管理、搜尋、MOZE CSV 匯入、JSON 備份與還原、CSV 匯出。
