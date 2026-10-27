<template>
  <div>
    <form @submit.prevent="search">
      <div class="form-row align-items-end">
        <div class="col-md-4 mb-2">
          <span class="small text-muted d-block mb-1">期間（台灣日期，最多 31 天）</span>
          <div class="d-flex align-items-center">
            <input v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="開始日期" :max="filters.to" />
            <span class="mx-1">~</span>
            <input v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="結束日期" :min="filters.from" />
          </div>
        </div>
        <div class="col-md-2 mb-2">
          <label for="acl-status" class="small text-muted mb-1">結果</label>
          <select id="acl-status" v-model="filters.status" class="form-control form-control-sm">
            <option value="">全部</option>
            <option value="success">成功（2xx）</option>
            <option value="client_error">用戶端錯誤（4xx）</option>
            <option value="server_error">伺服器錯誤（5xx）</option>
          </select>
        </div>
        <div class="col-md-2 mb-2">
          <label for="acl-module" class="small text-muted mb-1">模組</label>
          <select id="acl-module" v-model="filters.module" class="form-control form-control-sm">
            <option value="">全部</option>
            <option v-for="mod in modules" :key="mod.module" :value="mod.module">{{ mod.name }}</option>
          </select>
        </div>
        <div class="col-md-2 mb-2">
          <label for="acl-keyword" class="small text-muted mb-1">路徑</label>
          <input id="acl-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" placeholder="例如 staff-accounts" />
        </div>
        <div class="col-md-2 mb-2">
          <label for="acl-trace" class="small text-muted mb-1">traceId</label>
          <input id="acl-trace" v-model.trim="filters.traceId" type="search" class="form-control form-control-sm" />
        </div>
      </div>
      <div class="d-flex flex-wrap align-items-center justify-content-between mb-2">
        <fieldset class="d-flex flex-wrap align-items-center">
          <legend class="small text-muted mb-0 mr-2 w-auto float-none" style="font-size: 80%">方法</legend>
          <div v-for="method in methods" :key="method" class="custom-control custom-checkbox custom-control-inline">
            <input :id="`acl-m-${method}`" v-model="filters.methods" type="checkbox" class="custom-control-input" :value="method" />
            <label class="custom-control-label small" :for="`acl-m-${method}`">{{ method }}</label>
          </div>
        </fieldset>
        <div>
          <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
          <button v-if="$can('audit:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
        </div>
      </div>
    </form>

    <div v-if="filters.user" class="mb-2">
      <span class="badge badge-info p-2">
        人員：{{ filters.user.displayName }}
        <button type="button" class="btn btn-link btn-sm p-0 ml-1 text-white" aria-label="清除人員篩選" @click="clearUser">×</button>
      </span>
    </div>

    <div v-if="listError" class="alert alert-danger py-2" role="alert">{{ listError }}</div>

    <div class="table-responsive">
      <table class="table table-sm table-hover mb-2">
        <thead>
          <tr>
            <th scope="col" style="width: 160px">時間</th>
            <th scope="col">人員</th>
            <th scope="col">方法</th>
            <th scope="col">路徑</th>
            <th scope="col">狀態</th>
            <th scope="col" class="text-right">耗時</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!items.length">
            <td colspan="6" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '這段期間沒有紀錄' }}</td>
          </tr>
          <tr v-for="item in items" :key="item.id" class="log-row" tabindex="0" @click="openDetail(item)" @keydown.enter="openDetail(item)">
            <td class="text-nowrap">{{ formatTime(item.createdAt) }}</td>
            <td>
              <a v-if="item.user" href="#" title="只看這個人的紀錄" @click.prevent.stop="filterUser(item.user)">{{ item.user.displayName }}</a>
              <span v-else-if="item.attemptedAccount" class="text-muted" title="未登入的呼叫，括號內為登入時輸入的帳號">({{ item.attemptedAccount }})</span>
              <span v-else class="text-muted">—</span>
            </td>
            <td><span class="badge badge-light">{{ item.method }}</span></td>
            <td class="path-cell">{{ shortPath(item) }}</td>
            <td :class="{ 'text-danger font-weight-bold': item.statusCode >= 400 }">{{ item.statusCode }}</td>
            <td class="text-right text-nowrap">{{ item.durationMs }} ms</td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />

    <app-modal :show="detail.open" title="API 存取明細" size="lg" @close="detail.open = false">
      <div v-if="detail.error" class="alert alert-danger py-2" role="alert">{{ detail.error }}</div>
      <div v-else-if="!detail.item" class="text-muted">讀取中…</div>
      <div v-else>
        <dl class="row small mb-2">
          <dt class="col-sm-3">時間</dt><dd class="col-sm-9">{{ formatTime(detail.item.createdAt) }}</dd>
          <dt class="col-sm-3">人員</dt>
          <dd class="col-sm-9">
            <template v-if="detail.item.user">
              {{ detail.item.user.displayName }}（{{ detail.item.user.account }}）
              <span v-if="detail.item.staffRole" class="text-muted">· {{ detail.item.staffRole.name }}</span>
            </template>
            <template v-else-if="detail.item.attemptedAccount">未登入（輸入的帳號：{{ detail.item.attemptedAccount }}）</template>
            <template v-else>未登入</template>
          </dd>
          <dt class="col-sm-3">請求</dt>
          <dd class="col-sm-9 text-break"><span class="badge badge-light">{{ detail.item.method }}</span> {{ detail.item.path }}</dd>
          <dt class="col-sm-3">查詢參數</dt><dd class="col-sm-9 text-break">{{ detail.item.queryString || '—' }}</dd>
          <dt class="col-sm-3">結果</dt>
          <dd class="col-sm-9">
            <span :class="{ 'text-danger font-weight-bold': detail.item.statusCode >= 400 }">{{ detail.item.statusCode }}</span>
            · {{ detail.item.durationMs }} ms
          </dd>
          <dt class="col-sm-3">IP</dt><dd class="col-sm-9">{{ detail.item.ip || '—' }}</dd>
          <dt class="col-sm-3">瀏覽器</dt><dd class="col-sm-9 text-break">{{ detail.item.userAgent || '—' }}</dd>
          <dt class="col-sm-3">traceId</dt><dd class="col-sm-9 text-break"><code>{{ detail.item.traceId }}</code></dd>
        </dl>
        <template v-if="detail.item.method !== 'GET'">
          <h6 class="mt-3">
            傳入內容
            <span v-if="detail.item.requestTruncated" class="badge badge-warning ml-1">超過 16 KB，已截斷</span>
          </h6>
          <json-block :value="detail.item.requestBody" empty-text="沒有傳入內容" />
          <h6 class="mt-3">
            回傳內容
            <span v-if="detail.item.responseTruncated" class="badge badge-warning ml-1">超過 16 KB，已截斷</span>
          </h6>
          <json-block :value="detail.item.responseBody" empty-text="沒有回傳內容" />
        </template>
        <p v-else class="text-muted small mb-0">查詢類（GET）呼叫不記錄回傳內容。</p>
      </div>
      <template #footer>
        <button type="button" class="btn btn-default" @click="detail.open = false">關閉</button>
      </template>
    </app-modal>
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import AppModal from "../AppModal.vue";
import JsonBlock from "./JsonBlock.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTimeSeconds, todayTaipeiDate, daysBetweenInclusive } from "../../utils/datetime";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const ADMIN_PREFIX = "/api/v1/admin";

export default {
  name: "ApiAccessLogTab",
  components: { AdminPagination, AppModal, JsonBlock },
  props: {
    modules: { type: Array, default: () => [] },
  },
  data() {
    const today = todayTaipeiDate();
    return {
      methods: METHODS,
      filters: { from: today, to: today, status: "", module: "", keyword: "", traceId: "", methods: [...METHODS], user: null },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      detail: { open: false, item: null, error: "" },
    };
  },
  created() {
    this.load();
  },
  methods: {
    formatTime(value) {
      return formatTaipeiDateTimeSeconds(value, "—");
    },
    shortPath(item) {
      const path = (item.path || "").startsWith(ADMIN_PREFIX) ? item.path.slice(ADMIN_PREFIX.length) : item.path;
      return item.queryString ? `${path}?${String(item.queryString).replace(/^\?/, "")}` : path;
    },
    queryParams() {
      const f = this.filters;
      const params = { from: f.from, to: f.to };
      if (f.status) params.status = f.status;
      if (f.module) params.module = f.module;
      if (f.keyword) params.keyword = f.keyword;
      if (f.traceId) params.traceId = f.traceId;
      if (f.user) params.userUid = f.user.userUid;
      // All methods checked = no filter.
      if (f.methods.length && f.methods.length < METHODS.length) {
        params.method = METHODS.filter((m) => f.methods.includes(m)).join(",");
      }
      return params;
    },
    checkFilters() {
      const days = daysBetweenInclusive(this.filters.from, this.filters.to);
      if (!(days >= 1)) {
        return "請選擇正確的期間";
      }
      if (days > 31) {
        return "期間最多 31 天";
      }
      if (!this.filters.methods.length) {
        return "請至少勾選一種方法";
      }
      return "";
    },
    async load() {
      const filterError = this.checkFilters();
      if (filterError) {
        this.listError = filterError;
        return;
      }
      this.loading = true;
      try {
        const res = await api.getApiAccessLogs({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
      } catch (error) {
        this.listError = "讀取 API 存取紀錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    filterUser(user) {
      this.filters.user = user;
      this.search();
    },
    clearUser() {
      this.filters.user = null;
      this.search();
    },
    async openDetail(item) {
      this.detail = { open: true, item: null, error: "" };
      try {
        const res = await api.getApiAccessLog(item.id);
        this.detail.item = res.data;
      } catch (error) {
        this.detail.error = "讀取明細失敗：" + api.getErrorMessage(error);
      }
    },
    async exportList() {
      const filterError = this.checkFilters();
      if (filterError) {
        this.listError = filterError;
        return;
      }
      try {
        await api.exportApiAccessLogs(this.queryParams());
      } catch (error) {
        alert("匯出失敗：" + api.getErrorMessage(error));
      }
    },
  },
};
</script>

<style scoped>
.log-row {
  cursor: pointer;
}
.path-cell {
  max-width: 420px;
  word-break: break-all;
  font-family: SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8rem;
}
</style>
