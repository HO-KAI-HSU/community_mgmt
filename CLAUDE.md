# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Vue 3 + Vue CLI admin backoffice (管理後台) for community property management (社區物管), built on the AdminLTE 3 / Bootstrap 4 / jQuery template. UI text is Traditional Chinese. It talks to a separate backend API (not in this repo), by default at `http://localhost:5168` (runs via docker-compose in the backend project).

## Commands

```bash
npm install                 # .npmrc sets legacy-peer-deps=true
npm run serve               # dev server at https://localhost:8081 (self-signed)
npm run build               # production build to dist/
npm run test:e2e            # Playwright tests in tests/playwright (needs the dev server running)
npx playwright test tests/playwright/auth.spec.js            # single spec
npx playwright test -g "test name"                           # single test by title
node tests/datetime.test.js                                  # plain-node unit tests (assert, no framework)
node tests/permission-matrix.test.js
node tests/announcement-calendar.test.js
node tests/assets.test.js
node tests/maintenance.test.js
node tests/households.test.js
node tests/meetings.test.js
node tests/alarms.test.js
node tests/visitors-feedback.test.js
node tests/logistics-facility.test.js
node tests/rule-file-payload.test.js
pwsh tests/logistics-api-scenarios.ps1                       # curl-based scenarios against the live backend
```

There is no linter configured.

Port/HTTPS caveats: `package.json` serves with `--https --port 8081`, while `vue.config.js` sets `https: false` (CLI flags win). Playwright uses `baseURL: https://localhost:8081` and the Chrome channel. `auth`, `accounts`, `system`, `community`, `existing-a4`, `assets`, `maintenance`, `org`, `households`, `meetings`, `alarms`, `visitors-feedback`, `logistics-facility` and `upload` specs mock the API with `page.route`. All but `upload` replace `config.js` to turn login on (`upload` doesn't log in, so it fails now that login is required), and register a catch-all for `http://localhost:5168/**` in `beforeEach` so no request reaches the real backend. Playwright runs the most recently registered route first, so the catch-all must be registered before a test's own mocks. `logistics-ui-real.spec.js` and `logistics-api-scenarios.ps1` still hardcode the old backend `https://localhost:7171`.

## Backend configuration

The API host is **not** set via env vars. `public/config.js` defines a global `config` object (`host`, `imgUrl`, `previewAuth`) loaded by a plain `<script>` in `public/index.html`; switch between its TEST and production blocks by hand. `src/plugins/api.js` reads `config.host` at request time.

`previewAuth` is `false`: log in with a back-office account (`backoffice_admin` is the dev super admin; get the password from the user, never commit it). `true` skips login on localhost and grants every permission for UI-only work, but every API call then fails with 401, because since 2026-11-08 the backend (`AdminApi:LegacyMode=false`) requires login everywhere.

The backend is a separate repo (`C:/Users/George/source/repos/communitymgmt`, owned by the "community service partner" Claude session). The admin API contract is `docs/smart-building/06-admin-api-stage-a.md` there; page layouts are in `04-wireframes-admin-web.md`.

## Architecture

- **Entry and layout**: `public/index.html` is the SPA shell (loads AdminLTE, jQuery, Bootstrap and many plugins from `public/plugins/` as global scripts). `App.vue` is just `<router-view>`. `/login` (`views/Login.vue`) renders alone; every other route is a child of `layouts/AdminLayout.vue` (navbar, sidebar, idle-logout prompt).
- **Routing**: `src/router/index.js`, hash history. Each route sets `meta.permission` (e.g. `rule:view`); the global guard waits for `auth.ready()`, sends logged-out users to `/login?redirect=…`, and sends users without the permission to `/forbidden`. The sidebar comes from `src/config/menu.js`; add new pages there with their permission.
- **Auth**: `src/stores/auth.js` (a `reactive()` store, no Vuex/Pinia) holds the user from `GET auth/me`, including `permissions` strings like `announcement:edit`. Use `auth.can(perm)`, `$can(perm)` in templates, or `v-can`. Tokens live in `src/plugins/session.js` (sessionStorage per tab). Each tab marks itself with `window.name` plus a BroadcastChannel ping; a duplicated tab drops its copied tokens, because the backend revokes everything when a refresh token is reused.
- **API layer**: `src/plugins/api.js` uses one axios instance (`api.client`) with one method per endpoint, exposed as `this.$api` / `window.$api` (views also `import api`).
  - Requests carry `Authorization: Bearer`. On 401 `TOKEN_EXPIRED` it makes a single shared `auth/refresh` call and retries once. On 401 `UNAUTHENTICATED` or a failed refresh, the handler set in `main.js` returns the user to login.
  - `handle()` shows/hides the loading overlay (`window.blockUI` / `unblockUI`) and resolves only when `success` is true.
  - Errors: `api.getErrorMessage(e)` and `api.getFieldErrors(e)` read both the new `{ success:false, error:{ code, message, details[], traceId } }` and the legacy `{ code, message, details }`. `CrudDesignPanel.showServerError(e)` shows them in the form; match fields with `field.apiField`.
  - `api.download(url, params)` fetches `format=xlsx` exports as a blob.
  - `api.resolveUrl(path)` prefixes `config.host` to the relative file URLs the API returns.
- **Endpoints**: only `/api/v1/admin/...`. The existing ones (rules, facilities, patrol, logistics) run in the backend's `AdminApi:LegacyMode`: no auth, the old error format, timestamps without a zone, and list `type`/`keyword` filled with `*` by `withListFilterDefaults`. Logistics pickup/return still call the resident `/api/v1/logistics/{uId}/…` until stage A4.
- **Time**: the API returns UTC; display Taiwan time with `src/utils/datetime.js` (`formatTaipeiDateTime`, `taipeiInputToUtcIso`, …). Date-only fields (`yyyy-MM-dd`) are already Taiwan dates.
- **Global side effects in `src/main.js`**: patches `Array.prototype.remove` / `groupBy`, wraps `window.alert` / `window.confirm` so they accept a callback (`confirm(msg, cb)`; still the native dialogs), and installs plugins (filter, validate, fileupload, datatable, auth, modal).
- **Community modules** (`src/views/Community*.vue`) each pair a view with static data from `src/mock/communityAdmin.js` (stat cards, workflow text, options; all data for the assets and points pages). Real CRUD goes through `api` and the shared `CrudDesignPanel` (pass `:can-edit="$can('module:edit')"`). `AdminPagination` is ready for server-side paging (page size 20/50/100).
- **Announcements** (`views/AnnouncementEdit.vue`) use `components/RichTextEditor.vue` (TipTap 2, limited to the tags the backend keeps). Content `img src` comes from the API as relative `/api/v1/admin/files/...` URLs. `utils/announcement.js` `toEditorHtml` prefixes `config.host` for display, and `toApiHtml` strips it before saving. PATCH leaves out fields that don't change; send `clearEndDate: true` to remove the end date.
- **Calendar** (`views/CommunityCalendar.vue`): Monday-first month grid from `utils/calendar.js`. All-day events use `startDate`/`endDate` (Taiwan dates); timed events use `startAt`/`endAt` (UTC). Non-`manual` events are read-only.
- **Assets** (stage B-1, backend spec `08-admin-api-assets.md`): `views/CommunityAssetManagement.vue` has the tabs 資產設備, 借出歸還 and 類別與區域; details are in `views/AssetDetail.vue`; the dialogs are in `components/assets/`. Categories, areas and vendor options are cached in `stores/assetLookups.js`; call `reload()` after changing them. The 「登記異動」 menu shows only the API's `asset.allowedChangeTypes`, and edit/delete follow `isEditable`/`isDeletable`, so don't re-implement the state rules. Status and area change only through asset changes, never through PATCH.
- **Maintenance** (stage B-2, spec `09-admin-api-maintenance.md`): `views/MaintenancePlans.vue` and `views/MaintenancePlanDetail.vue` (tabs 項目 / 排程月曆 / 回報紀錄). Dialogs are in `components/maintenance/`. The vendor report QR (`ReportCodeModal`, `qrcode` package) is shown only once by the API. Vendor contracts and licenses are on `views/VendorDetail.vue`; send `fileName` along with `fileKey`, or the API keeps the stored random name. Single-file uploads (assets, vendors, staff) return one object; multi-file uploads (announcements, maintenance) return a list.
- **Organization** (stage B-3, spec `10-api-organization.md`): `views/Staff.vue` (tabs 工作人員 / 職務與班別; shift names and times stay on the patrol page, only `lateGraceMinutes` is edited here), `StaffDetail.vue`, `Attendance.vue` (差勤紀錄 / 補打卡審核 / 交接紀錄), `Committee.vue`, `Directory.vue`. Job titles, shifts and staff options are cached in `stores/orgLookups.js`. Accounts are bound with `components/org/AppAccountPicker.vue` (`GET app-accounts/options`); send `userUid` only when the binding changes ("" unbinds). `components/FileField.vue` (+ `fileFields()`) is the shared single-attachment field.
- **Households** (stage B-4, spec `11-admin-api-households.md`): `views/Households.vue` (tabs 戶別 / 待開通, follows `?uid=` and `?tab=`); dialogs and the detail panel are in `components/households/`. Share math (fractions, remaining share, the over-1 check) is in `utils/households.js`. When editing a household, send `displayLabel` only if the user changed it, so the API can keep auto labels in step with building/unit. Unbinding an account logs the resident's APP out right away; don't unbind accounts the mobile team uses.
- **Owners' meetings** (stage B-5, spec `12-api-meetings.md`): `views/Meetings.vue`, `MeetingDetail.vue` (tabs 出席名單 / 議案與表決 / 會議資訊與紀錄, follows `?tab=`), and `MeetingCheckIn.vue`, the front-desk page that needs only `meeting:view`. The check-in page refreshes the attendee list and quorum every 10 s with `api.quietGet` (no loading overlay). On a 409 it shows the API message and reloads. Dialogs and `QuorumPanel` are in `components/meetings/`. `utils/meetings.js` matches proxy names like the API does (NFKC, no spaces, any case). It also turns `thresholds` into text and gives the capped share a household counts for (over 1/5 is capped, from `quorum.cappedHouseholds`). Editing a meeting sends only changed fields, because in-progress and closed meetings reject locked fields. **Publishing notifies every household on the list**, so don't publish when testing against the live backend. Dev has only 3 households, so proxy check-ins need `proxyLimitRatio` 1.
- **Alarms** (stage B-6, spec `13-api-alarms.md`): `views/Alarms.vue` (tabs 告警事件 / 點位設定 / 來源與金鑰, follows `?tab=`; `?id=` opens an alarm's detail). The tabs and dialogs are in `components/alarms/`. 來源與金鑰 needs `account:view`/`account:edit`, not `alarm:*`. `stores/alarmSummary.js` polls `alarms/summary` every 60 s (quietly, skipped while the tab is hidden), started by `AdminLayout` for users with `alarm:view`. It feeds the header `⚠ 告警 n` badge and the home `AlarmBanner`; a larger `latestId` than last poll flashes the badge and beeps (toggle in the user menu). 自動恢復 is `status: resolved` + `resolution: auto`. The secret is in the response only on create and rotate-secret; **rotating the 「BA 系統（測試）」 secret breaks the backend partner's test key**, so test with your own ZZF source. Menu 中央監控 opens `auth/me` `baPortalUrl` in a new tab (menu items with `external: true`).
- **Visitors and feedback** (stage C-1, spec `14-api-visitors-feedback.md`): `views/Visitors.vue` (tabs 在場 / 今日預約 / 歷史, follows `?tab=`; 歷史 defaults to the last 7 days of `expectedDate`). `components/visitors/VisitorFormModal.vue` does desk check-in, edit and 確認抵達. At desk check-in, picking a household looks up its bookings for today; 帶入 switches to `arrive` on that booking instead of creating a duplicate. Photos upload first (`visitors/files`) and the form sends `photoKey`; IDs keep only the type and last 4 characters. 還原在場 (`undo-leave`) works only for visitors who left today. `views/Feedback.vue` is a list beside `components/feedback/FeedbackDetail.vue` (follows `?uid=`; `?awaitingReply=true` comes from the home card); `FeedbackStats.vue` is at `/feedback/stats`. Replies are multipart (`content`, `photos` ≤3, `resolve`); skip message `authorType`s other than `resident`/`staff`. Replies and 通知住戶 really notify the resident, so on the live backend use only the TEST- households.
- **Packages and facilities** (stage C-2, spec `15-api-logistics-facility.md`): `CommunityLogisticsManagement.vue` has the tabs 未領取 / 已領取 / 退件 / 報表 (follows `?tab=`). Each tab is a `logistics/list` status filter (`arrival,overdue`, `pick-up`, `return-requested,returned`); the list's filtering and paging come from the backend's LegacyCompat layer, not the controller. Package JSON uses `uid`; the legacy POST/PATCH still need `status`. Returns go 退件 → 登記退件資料 → 已退回物流 (or 取消退件). 提醒 notifies the household now (once an hour per package; the API returns 409 otherwise) and doesn't count toward `reminderCount`. Package types come from `GET logistics/types`; 冷藏 is a temperature, not a type. `components/logistics/` holds the report tab (by serial number, up to 1000 rows on screen, or by household; printing is `window.print`) and the batch modal (one package per line). `CommunityFacilityManagement.vue` adds `maxPeople`, staff 代為入場 / 代為結束 on reservations, and `components/facilities/FacilityUsagePanel.vue` (使用中 / 今日未離場 / 今日未到 / 使用紀錄 from `facilities/usage`, with undo-checkout and revert-no-show). Package reminders and returns notify the household; test them only on TEST- households.
- **Push messages** really notify residents' APP. When testing against the live backend, send only to a single household or a test building, never `all`.
- **Pure helpers** live in `src/utils/` as CommonJS (`module.exports`) so plain-node tests can `require` them. Put testable logic there.
- AdminLTE CSS exists in both `public/css` and `src/assets/css`; project-specific styles are `src/assets/css/backend.css` and `community-admin.css`.
