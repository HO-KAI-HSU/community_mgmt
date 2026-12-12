# AGENTS.md：給 Codex（與其他 AI 代理）的專案說明

這份文件寫給接手「後台前端」的 AI 代理。**開始任何工作前請讀完**，再讀 `docs/handoff/worklog.md` 最上面幾段（目前進度與待辦）。更細的架構說明在 `CLAUDE.md`（英文，內容和這份一致，可以互相對照）。

## 輪替方式：Codex 暫代，Claude 會回來接手

Claude（Claude Code）休息時由 Codex 暫時接手，Claude 回來後再交回。之後可能會反覆輪替。

- **每次工作結束前**，在 `docs/handoff/worklog.md` 的**最上面**加一段，讓下一位不用重讀對話也能接上。內容包括：
  - 日期（台灣時間）和做的人
  - 做了什麼（commit 編號）
  - 測試結果
  - 要請 George 轉給後端的訊息
  - 做到一半的事
  - 等 George 決定的事
- **不要留下未 commit 的工作**。做到一半的工作，經 George 同意後 commit 到功能分支；不然就在 worklog 寫清楚改到哪些檔案。
- **規則改了，兩份文件都要改**：`AGENTS.md` 與 `CLAUDE.md` 的規則要一致。改 `CLAUDE.md` 之前先問 George。
- **重大或難以回頭的決定留給 George**：例如刪掉頁面或功能、大改版面、合併到 `main`、換套件或框架。不要趁暫代期間自己決定。

## 0. 與使用者溝通

- 使用者是 George。用**繁體中文**回覆：先講結果，用白話，少用術語。
- 需要 George 決定的事（範圍、要不要做、對外動作），先問，不要自己決定。
- 回報要誠實：測試失敗就說失敗並附上輸出；沒做的步驟要說沒做；沒用真實後端測過，就不能說「已驗證」。

## 1. 絕對不要做的事

| 不要做 | 原因 |
| --- | --- |
| 印出、寫進程式或 commit 任何秘密：`backoffice_admin` 等帳號的密碼、Token、`.env` | 密碼只由 George 給，只能在本機測試時用環境變數 `CM_PW` 帶入；不可寫進程式、設定、commit、文件；也不可修改這個帳號的密碼 |
| 修改後端 repo `C:\Users\George\source\repos\communitymgmt` | 後端由另一位代理負責。需要 API 變更時，寫在 worklog，由 George 轉貼（見第 7 節） |
| 在畫面上用假資料冒充真實功能（寫死的統計數字、沒有作用的按鈕或篩選） | 舊範本頁留下的假資料正在清理中（見 worklog）。新功能一律接真實 API，API 還沒有就不要放進畫面 |
| 新增 `alert()` 顯示訊息 | 規範是把成功或失敗訊息顯示在頁面或彈窗內（`docs/admin-ui-guidelines.md` 1.7）。舊程式裡還有，要等 George 決定才全面替換 |
| 用真實後端測試時，推播發給 `all`、發佈區權會、對 TEST- 以外的戶產生帳單或通知、重產「BA 系統（測試）」的告警密鑰、解除手機團隊在用的帳號綁定 | 這些都會**真的通知住戶的手機**，或讓別的團隊的測試金鑰失效。測試資料只用 `ZZF` 開頭的名稱，以及 `TEST-` 開頭的戶別（會發通知的測試只對 `TEST-A-101`）。產生管理費帳單一定要帶 `householdUid`，並設 `notify: false` |
| 沒有 George 同意就 commit、push、合併分支、`git reset --hard`、`git checkout -- .` | 可能弄丟工作 |
| 自己幫後端、iOS、Android 的 repo commit 或 push | 那是其他代理的工作 |

## 2. 專案概要

智慧建築社區物業管理系統的**後台管理網頁**（給管理室、櫃台、保全、管委會用），介面文字是繁體中文。另有兩個子專案或 repo：

- **後端 API**（.NET 8）：`C:\Users\George\source\repos\communitymgmt`，GitHub `HO-KAI-HSU/community_mgmt_api`，分支 `feature/app-api`。
- **iOS、Android APP**：住戶與警衛使用，在各自的 repo。

這個 repo：GitHub `HO-KAI-HSU/community_mgmt`，工作分支 **`feature/admin-auth-f0`**（尚未合併回 `main`）。

### 2.1 技術與結構

- Vue 3.5（Options API）、Vue CLI 5、AdminLTE 3、Bootstrap 4.4、jQuery、axios、vue-router（hash 模式）。
- 狀態管理沒有用 Vuex 或 Pinia，用 `reactive()` 的小型 store（`src/stores/`）。
- 主要檔案：
  - `public/index.html`、`public/config.js`：SPA 外殼與 API 位址，`config.host` 由 `src/plugins/api.js` 在發送請求時讀取。
  - `src/layouts/AdminLayout.vue`：頁首（右上告警數、使用者選單）、側欄、閒置登出。
  - `src/router/index.js`：路由。每個路由用 `meta.permission` 設定權限（例如 `fee:view`），沒權限會導向 `/forbidden`。
  - `src/config/menu.js`：側欄選單。新增頁面時要加在這裡，並設定 permission。外部連結用 `external: true`（例如中央監控）。
  - `src/plugins/api.js`：唯一的 API 呼叫層，每個端點一個方法。
  - `src/stores/auth.js`：登入使用者與權限，提供 `auth.can()`、`$can()`、`v-can`。
  - `src/plugins/session.js`：每個分頁各自用 sessionStorage 存 Token。
  - `src/utils/*.js`：純函式（CommonJS），可以用 node 直接測試。可測試的邏輯放這裡。
  - `src/components/<模組>/`：各模組的分頁與彈窗元件。
  - `src/views/`：頁面。
- **API 呼叫層**（`src/plugins/api.js`）：
  - Token 放在 `Authorization: Bearer`。遇到 401 `TOKEN_EXPIRED` 時，只發一次 refresh 並重試一次；refresh 失敗就回登入頁。
  - `handle()` 會顯示讀取中的遮罩。背景輪詢用 `quietGet`（不顯示遮罩）。
  - 錯誤用 `getErrorMessage`、`getFieldErrors`、`getErrorDetails` 讀取。後端的錯誤格式是 `{ success:false, error:{ code, message, details[], traceId } }`。
  - 匯出用 `download()`（`format=xlsx`）。後端回傳的相對檔案網址用 `resolveUrl()` 補上主機。
- **時間**：API 回傳 UTC，畫面一律用 `src/utils/datetime.js` 顯示台灣時間。只有日期的欄位（`yyyy-MM-dd`）本來就是台灣日期。
- **共用元件**：
  - `AppModal`：所有彈窗都用它。內容區可以捲動，標題列和按鈕列固定在畫面內（`modal-dialog-scrollable`）。
  - `AdminPagination`：伺服器分頁。
  - `AdminPageHeader`：頁首。
  - `FileField`：單一附件欄位。
  - `CrudDesignPanel`：舊範本頁用的頁面內表單，**新頁面不要用**。

### 2.2 各模組頁面

| 模組 | 頁面 | 後端規格 |
| --- | --- | --- |
| 登入、帳號、角色、稽核、系統設定、首頁計數、公告、行事曆、推播 | `Login`、`AccountManagement`、`AuditLogs`、`SystemSettings`、`Announcements`、`CommunityCalendar`、`PushMessages` | 06、20 |
| 資產與廠商 | `CommunityAssetManagement`、`AssetDetail`、`Vendors`、`VendorDetail` | 08 |
| 維養計畫 | `MaintenancePlans`、`MaintenancePlanDetail` | 09 |
| 組織（人員、差勤、管委會、周邊店家） | `Staff`、`StaffDetail`、`Attendance`、`Committee`、`Directory` | 10 |
| 戶別與產權 | `Households` | 11 |
| 區權會 | `Meetings`、`MeetingDetail`、`MeetingCheckIn` | 12 |
| 告警 | `Alarms`；頁首告警數由 `stores/alarmSummary.js` 每 60 秒輪詢 | 13 |
| 訪客、意見反映 | `Visitors`、`Feedback`、`FeedbackStats` | 14 |
| 郵務、公設 | `CommunityLogisticsManagement`、`CommunityFacilityManagement` | 15 |
| 管理費（只做帳務） | `Fees`（帳單、欠費、收款紀錄、各戶設定、費率與項目） | 17 |
| 績效、電子看板、巡邏報表、資料保存 | `KpiDashboard`、`Signages`、`PatrolQrSheet`、巡邏頁的報表分頁、`RetentionPolicies` | 18 |
| 巡邏、規約辦法、點數（舊範本頁） | `CommunityPatrolManagement`、`CommunityRuleManagement`、`CommunityPointManagement` | 06 及舊 API |

規格檔在後端 repo 的 `docs/smart-building/`，檔名以編號開頭，例如 `17-api-fees.md`。畫面配置在 `04-wireframes-admin-web.md`。

### 2.3 public-web 子專案（公開網頁，不用登入）

- 位置：`public-web/`，是獨立的 Vite + Vue 3 專案。
  - `/s/{code}`：大廳電子看板。和後台預覽共用 `src/components/signage/SignageDisplay.vue`（透過別名 `@admin`）。
  - `/m/{code}`：廠商用手機回報維養。
- 建置：`cd public-web && npm install && npm run build`，輸出到 `public-web/dist`。
- 部署：後端 Docker 的 `public-web`（nginx）直接讀這個資料夾，對外網址是 http://192.168.1.134:8090。後端 `.env` 的 `PUBLIC_WEB_DIST` 已經指到這裡。重新 build 後不用重開容器。
  - nginx 會把 `/api/v1/public/*` 和 `/api/v1/app/files/*` 轉給 APP API，所以頁面用相對路徑呼叫 API，不需要 CORS。
- 開發：`npm run dev` 在 http://localhost:5173 執行，`/api` 會轉到 http://localhost:5229。

### 2.4 UI 規範

- `docs/admin-ui-guidelines.md`：新頁面照這份寫。內容包括頁首、分頁、篩選列、表格、狀態標籤、彈窗、訊息、時間、無障礙。
- **按鈕規則看 1.9 節**（2026-12-12 起以舊範本頁為準）：
  - 一律 `btn-sm`，不用 `btn-xs`，文字不加「+」。
  - 新增用 `btn-success`；次要動作用 `btn-default`；危險動作用 `btn-outline-danger`；查詢用 `btn-info`「查詢」。
  - 不用 `btn-outline-secondary` 和 `btn-outline-primary`。
- 評估報告在 `docs/reports/`，改版前後的截圖在 `docs/screens/`。

## 3. 建置與測試

```bash
npm install                  # .npmrc 設定 legacy-peer-deps=true
npm run serve                # 開發伺服器 https://localhost:8081（自簽憑證）
npm run build                # 正式建置，輸出到 dist/
for t in tests/*.test.js; do node $t; done          # 單元測試（純 node + assert）
npx playwright test                                  # 全部 Playwright，需要開著開發伺服器
npx playwright test tests/playwright/fees.spec.js    # 單一檔案
npx playwright test -g "測試名稱"                    # 單一測試
npx playwright test tests/playwright/layout-audit.spec.js   # 版面檢查，三種尺寸，約 6 分鐘
node tests/screens/button-screens.js before|after   # 按鈕對照截圖，輸出到 docs/screens/buttons/
```

- **API 位址**：開發伺服器**不轉發 API**。瀏覽器直接呼叫 `public/config.js` 的 `config.host`，目前是 `http://localhost:5168`（後台 API）。手機 APP 的 API 是 5229。後端在 Docker 裡（PostgreSQL），由後端代理管理。
- **登入**：`previewAuth` 是 `false`，要用後台帳號登入。開發用的最高管理者是 `backoffice_admin`，**密碼向 George 拿**，只能用環境變數 `CM_PW` 帶進本機測試腳本。
- **Playwright 有兩種模式**：
  - **模擬模式**（大部分 spec）：用 `page.route` 攔截所有 `http://localhost:5168/**`。`beforeEach` 要先註冊一個回空陣列的 catch-all，再註冊各測試自己的 mock，因為 Playwright 會先用**最後註冊**的路由。這種模式不會碰到真實後端。
  - **真實後端模式**：測試腳本放在本機暫存區、不進 git，密碼從 `CM_PW` 讀取，並照第 1 節的規則只動測試資料。
- **AdminLTE 的勾選框**：真正的 `<input>` 是隱藏的。測試要點它的 `label[for=...]`，不能直接用 `check()`／`uncheck()`。
- **已知失敗的 4 個測試**（都是以前就有的問題，和新功能無關）：
  - `upload.spec.js` 的 2 個：測試沒有登入。現在後台必須登入，要補上 `loginAs`。
  - `logistics-ui-real.spec.js` 的 2 個：還連到舊後端 `https://localhost:7171`，要改成 `http://localhost:5168` 並加上登入。`tests/logistics-api-scenarios.ps1` 也一樣。
  - 這些修正還沒做，等 George 決定。
- **目前狀態**（2026-12-13）：Playwright 75 通過、4 失敗（就是上面 4 個）；layout-audit 三種尺寸各 21 個彈窗全部通過；單元測試全部通過。

## 4. 已知的坑

- **開發伺服器常被停掉**：George 的電腦記憶體吃緊時，Claude Code 會自動停掉背景的 `npm run serve`。看到 https://localhost:8081 打不開，就是這個原因。重開前先問 George。
- **舊範本頁**（公設、巡邏、規約辦法、點數、首頁下半部）：
  - 有假的統計卡、沒有作用的按鈕、頁面內的 `CrudDesignPanel` 表單，錯誤也用 `alert()` 顯示。
  - 要不要改，等 George 決定（worklog 的「Step 2」）。改之前不要動。
- **`logistics/list`**：控制器本身沒有篩選。篩選、分頁和 `meta.total` 是後端 `LegacyCompat` 統一處理，參數照規格 15 帶就有效。
- **權限模組**：沒有權限的按鈕一律不顯示（`v-if="$can(...)"`）。權限表來自 API（`permission-modules`）。
- **時間**：API 回傳 UTC。不要用 `new Date().toLocaleString()` 顯示，要用 `utils/datetime.js`。

## 5. 推送與分支

- 分支：`feature/admin-auth-f0`。要不要 commit、push，由 George 決定。
- **AI 代理的權限不能 `git push`**，請 George 在對話視窗執行 `! git push`。推完用 `git fetch && git status -sb` 確認本機和 `origin/feature/admin-auth-f0` 一致，並回報 commit 編號。
- commit 訊息用英文；不要寫進任何秘密。

## 6. 和後端的協作

- **API 規格以後端 repo 為準**：`C:\Users\George\source\repos\communitymgmt`（GitHub `community_mgmt_api`，分支 `feature/app-api`）的 `docs/smart-building/*.md`。
  - 後台用到的是：06（階段 A：登入、帳號、公告、行事曆、推播…）、08～15、17、18、20（FCM 推播）。
  - 每個端點的「狀態」欄：**設計**表示後端還在寫，**完成**表示已經可以用。
- **只讀不改**：可以直接讀後端 repo 的文件和程式碼，但不要修改。
- **新規格的流程**：照之前的做法，先從前端角度審規格（欄位夠不夠、篩選和分頁的格式、缺少哪些操作），把意見交給後端；後端改好、George 同意後才做畫面。
- **Codex 之間不能互傳訊息**：要給後端的問題、Bug 回報或審查意見，寫在 `docs/handoff/worklog.md` 那一段的「給後端的訊息」，請 George 轉貼。後端的回覆也由 George 貼回來。
