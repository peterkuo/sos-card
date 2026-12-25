# sos-card 專案交接

## 目標與使用情境

- **目標**：提供長輩與家屬事前準備型的三合一離線工具——「急診鎖屏卡（9:19.5 PNG）」、「皮夾雙面摺疊卡（300dpi PNG + `@media print`）」與「隨身亮屏檢視（計程車特大字回家地標卡 + 急診醫療卡 + 純 JS 離線 QR + Wake Lock）」。
- **使用情境**：子女於「編輯卡片」協助填寫稱謂、血型、藥物過敏、重大慢性病／醫囑、常去醫院、1–2 位緊急聯絡人、住家與明顯下車地標、看診必問備忘後，立即下載鎖屏圖設定為長輩手機鎖屏、列印皮夾摺疊卡，並將本網頁加入手機主畫面供隨時亮屏出示。
- **目前版本**：`v001 · Beta`（2026-12-25 首版上線）。

## 施工前查核與適用條件

- **查核日期**：2026-12-25，依 `../webapp-kit/AGENTS.md`、`docs/TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 核對。
- **主要裝置**：全裝置（手機手持亮屏優先，桌機與平板支援大字編輯、列印與下載）。
- **硬體與 API**：僅使用純前端 Canvas 2D、純 JS 離線 QR（`qr.js`）、`navigator.wakeLock`（若瀏覽器不支援會提示並優雅降級）、`window.print()`、`localStorage`。零外部 CDN、零伺服器上傳。
- **專案例外與 Beta 標記**：依使用者授權採用 `v001 · Beta` 低調標記於頁首；已完成 18 語系 UI 與 `tools/directory-names.json`。

## 檔案分工、資料保存、版本與快取機制

- `index.html`、`style.css`、`app.js`、`locales.js`、`qr.js`、`version.js`、`site.js`、`download.js`、`versions.js`、`sw.js`、`manifest.webmanifest`。
- 使用者資料僅保存於本機 `localStorage`（鍵值：`sos-card.profile.v1` 與 `sos-card.language`），離線歷史版會依 `tools/history.mjs` 自動隔離前綴 `archive:sos-card:<version>:`。
- 內建台灣身分證字號格式提示（前端正則檢查），提醒使用者勿填敏感證件號。

## 單檔離線版產生與驗收、授權和素材來源

- 執行 `node tools/offline.mjs` 產生 `offline.html`（不含統計、Service Worker 與外部連線）。
- `qr.js` 來源為 `@paulmillr/qr` 0.3.0（MIT License，與 `pill-relay/qr.js` 同源）；其餘程式與圖示（`tools/icons.mjs`）皆為 TaiOne 原創、MIT License。

## 本機預覽、測試、建置及發布指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

跨專案靜態與煙霧驗收（於 `C:\projects\webApp\webapp-kit` 執行）：

```sh
node tools/stability-lint.mjs sos-card
node tools/stability-smoke.mjs sos-card
```

## GitHub 儲存庫、分支、Pages 來源、正式網址

- **預計儲存庫**：`https://github.com/peterkuo/sos-card`（`main` 分支）
- **Pages 來源**：`main` 分支根目錄
- **預計正式網址**：`https://peterkuo.github.io/sos-card/`
- **目前狀態（2026-12-25）**：本機已完成獨立 Git 初始化與乾淨提交（`main`），但因共用工作區全域 `gh-throttle`（`createRepository`）處於 GitHub secondary rate limit 冷卻期至 `2026-12-25T08:25:36.172Z`（台北時間 `16:25:36`），本次依規範保留本機乾淨提交、未強行建倉。
- **冷卻解除後續接指令**：
  ```sh
  cd C:\projects\webApp\webapp-kit
  node tools/gh-throttle.mjs acquire --wait 600 --owner "conv-sos-card"
  cd C:\projects\webApp\sos-card
  gh repo create peterkuo/sos-card --public --description "100% offline senior emergency medical ID, 9:19.5 lock screen PNG, foldable wallet card & taxi home landmark card" --homepage "https://peterkuo.github.io/sos-card/" --source . --remote origin --push
  gh api -X POST repos/peterkuo/sos-card/pages -f build_type=legacy -f "source[branch]=main" -f "source[path]=/"
  node C:\projects\webApp\webapp-kit\tools\directory-queue.mjs enqueue sos-card --version v001 --sha $(git rev-parse HEAD) --url https://peterkuo.github.io/sos-card/
  ```

## 統計、搜尋驗證及索引狀態

- GoatCounter 僅於正式站 `https://peterkuo.github.io/sos-card/` 線上頂層載入時送出固定路徑 `/sos-card/`，不含任何卡片內容或網址參數。
- **Local 清單（`catalog.local`）**：已執行 `node tools/catalog.mjs --add sos-card` 登記完成（4417 服務未啟動故未執行線上刷新）。
- **公開目錄投遞箱（`directory-queue.mjs`）**：待建倉並確認 `https://peterkuo.github.io/sos-card/` 回傳 200 後再執行 `enqueue`。

## 已測項目與結果、實機待測項目

- `node --test tools/verify.mjs`：21/21 通過（含 18 語系完整鍵值、離線單檔一致性、SW 快取隔離、GoatCounter 隱私隔離、無孤兒控制項、卡片清理與 ID 格式防呆、純 JS QR 矩陣與列印／鎖屏尺寸驗證）。
- `node tools/stability-lint.mjs sos-card`：PASS，0 error(s), 0 warn(s)。
- `node tools/stability-smoke.mjs sos-card`：PASS，5/5 gates（clean-load、corrupt-storage、3 viewports overflow、offline-mode、rapid-clicks）。
- Headless Edge E2E 實測：`zh-TW` 編輯儲存、`localStorage` 重整保留、計程車全螢幕旋轉、急診醫療卡＋離線 QR、9:19.5 鎖屏圖卡與 300dpi 皮夾列印圖卡繪製、兩段式快取清除、`de` 與 `ar` RTL 390px 手機版零溢位、`file://` 開啟 `offline.html` 均無任何 console/page error。
- 實機待測：iOS Safari / Android Chrome 加入主畫面後之實體螢幕恆亮（Wake Lock）、實體列印對摺裁切與電話直撥測試。

## 補推與公開上架紀錄（2026-12-26）
- **GitHub 儲存庫**：[peterkuo/sos-card](https://github.com/peterkuo/sos-card)（public，`main`）
- **正式網址 / Pages**：[https://peterkuo.github.io/sos-card/](https://peterkuo.github.io/sos-card/)（`main` / `/` 已啟用）
- **交付版本**：`v001`（程式提交 `bc29675076838ae84c67f681a01de157b88617b4`，純交接紀錄不升版）
- **公開目錄佇列**：已投遞進 `webapp-kit` `directory-queue`，待全批補推完成後合批同步至 `webApps`。
