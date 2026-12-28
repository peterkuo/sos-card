# sos-card 專案交接

## 2026-12-28 · v003 Beta 續修

- 本機 v003 尚未發布，沿用相同版號。不同欄位可合併，同欄衝突或資料清除後舊頁提交會提示未儲存，載入新版前可先複製輸入。未確認草稿不可輸出。無聯絡人時顯示各語系的未填寫。單檔測試直接使用 URL.href。
- [任務與裝置](../tools/test-profile.json) 依 R219 核對 16 面向，沿用 74 組含 24 組實機。測試用合成資料，不實撥。Chrome 模擬、印刷樣式和 QR 文字檢查不能核銷電話交接、實體印刷尺寸、獨立掃碼或真機常亮。
- R204 r3、R224 r2、R223 r4 及 R227 生效差異依共用來源核對。技術參考及分界見 [知識庫](KNOWLEDGE.md#領域與參考關係)。回歸指令為 `node --test tools/verify.mjs tools/regression.test.mjs`、`node tools/smoke.mjs`（Playwright 安裝後可用 PLAYWRIGHT_CHANNEL=chrome）及共用穩定性檢查。

## 目標與使用情境

- **目標**：提供長輩與家屬事前準備型的三合一離線工具——「急診鎖屏卡（9:19.5 PNG）」、「皮夾雙面摺疊卡（300dpi PNG + `@media print`）」與「隨身亮屏檢視（計程車特大字回家地標卡 + 急診醫療卡 + 純 JS 離線 QR + Wake Lock）」。
- **使用情境**：子女於「編輯卡片」協助填寫稱謂、血型、藥物過敏、重大慢性病／醫囑、常去醫院、1–2 位緊急聯絡人、住家與明顯下車地標、看診必問備忘後，立即下載鎖屏圖設定為長輩手機鎖屏、列印皮夾摺疊卡，並將本網頁加入手機主畫面供隨時亮屏出示。
- **目前版本**：本機 `v003 · Beta`。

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

## v002 評審修繕紀錄（2026-12-26）
- **修繕依據**：[docs/REVIEW.md](REVIEW.md)（原評分 77）之關鍵 Bug 與 Top 3 高槓桿升級建議，並同步落實 `R098`、`R099`、`R100`。
- **主要變更**：
  1. **P0 司機橫向旋轉修復與 Wake Lock 復原**：`.driver-stage.rotated` 補上 `flex-shrink: 0`、橫向視口基準尺寸與 `vh` 字級，徹底解決 390px 手機旋轉 90° 縮成方塊破版；離開司機全螢幕自動復原進入前之 Wake Lock 狀態。
  2. **P0 移除隨身醫療卡清空鍵＋編輯頁防誤觸與 Undo（R099）**：移除急診展示頁 `#viewMedical` 底部的 `#clearCacheBtn`，改於「編輯卡片」為 `#resetFormBtn` 與 `#fillSampleBtn` 補上二段確認條（`#editConfirmBar`）與 5 秒復原條（`#editUndoBar`）；寫入 `cleared: true` 解決清空欄位後重整跳回範例資料的狀態矛盾。
  3. **急救 QR 瘦身＋Canvas 防撞字＋`beforeprint`＋原生圖片分享**：`buildQrPayload` 移除非緊急 `memo` 並將總長度控管在 ≤260 UTF-8 bytes（132px／17mm 皆可秒掃）；鎖屏與皮夾 Canvas 改用寬度量測省略號與不腰斬英文單字換行，皮夾正面姓名與血型角標分區永不撞字、QR 嚴格限框且註冊 `beforeprint` 即時渲染避免非皮夾分頁列印空白；鎖屏頁新增 `#shareLockBtn` 優先呼叫 `navigator.share({ files })` 傳圖給家人並提供下載 fallback，同時調整 `.seg-btn.active` 減少實心深綠搶焦點。
  4. **首屏瘦身、身分證防呆強化與 Top Layer Toast（R098/R100）**：壓縮手機首屏頂部 `.mode-tabs`、`.sub-switch` 與 `#sampleNotice` 高度（維持 ≥44px 熱區）；放寬 `hasIdPattern` 不依賴 `\b` 並涵蓋新式居留證 `8/9`，於頂部與儲存鈕上方同步警示並紅框高亮命中欄位；`#toast` 升級 `popover="manual"` 避開 `<dialog>` 遮罩；補齊 18 語系新增鍵值並重建 `offline.html`。
- **驗收結果**：
  - `node --test tools/verify.mjs`：21/21 通過（含密集中文 QR 壓測、身分證防呆、旋轉樣式與 R098/R099 回歸測試）。
  - `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs sos-card`：PASS（0 error, 0 warn）。
  - `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs sos-card`：PASS（5/5 gates）。

## 2026-12-28 · v003 · 修繕交接

- [核心任務與測試範圍](../tools/test-profile.json)（R219、R220）
- 首次編輯直接帶入範例，導致只填地標也會存入示範病史。範例現在僅供檢視，表單從空資料開始，草稿與舊資料在確認前不輸出。舊資料保留並要求逐欄核對，清除可復原。電話需整串格式可用才有撥號鍵，無效值只顯示文字並提示。驗證單填稱謂、地標、未存重載、QR、列印、鎖屏、皮夾、撥號替身與 18 語。未填地標不啟用司機滿版，有可撥電話才提示撥號。狀態提示移到安全區上緣，切換語系時清除。
- 保留 v002 歷史及原有語系，修復版僅本機提交。待獨立驗收通過後由發布員更新 Pages 與上架。
- verify 與回歸 26 項通過，strict lint 0 error / 0 warn，smoke 8/8。Edge 1280×800、390×844 觸控模擬與單檔截圖，2.1 內評 95 分，零 P0／P1。
- R105、R110、R099、R053、R203 通過。22 組視窗與 DPR 含單檔，滿版及旋轉後地標、退出鍵均可見。P2 手機狀態浮層短暫遮蓋分頁文字。電話交接、紙本與獨立掃碼共 24 組待實機。無通話硬體時實際通話 N/A。
