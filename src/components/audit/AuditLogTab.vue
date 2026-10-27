<template>
  <div>
    <form class="form-row align-items-end" @submit.prevent="search">
      <div class="col-md-4 mb-2">
        <span class="small text-muted d-block mb-1">期間（台灣日期，最多 1 年）</span>
        <div class="d-flex align-items-center">
          <input v-model="filters.from" type="date" class="form-control form-control-sm" aria-label="開始日期" :max="filters.to" />
          <span class="mx-1">~</span>
          <input v-model="filters.to" type="date" class="form-control form-control-sm" aria-label="結束日期" :min="filters.from" />
        </div>
      </div>
      <div class="col-md-2 mb-2">
        <label for="al-module" class="small text-muted mb-1">模組</label>
        <select id="al-module" v-model="filters.module" class="form-control form-control-sm">
          <option value="">全部</option>
          <option v-for="mod in modules" :key="mod.module" :value="mod.module">{{ mod.name }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="al-channel" class="small text-muted mb-1">管道</label>
        <select id="al-channel" v-model="filters.channel" class="form-control form-control-sm">
          <option value="">全部</option>
          <option v-for="(label, value) in channelLabels" :key="value" :value="value">{{ label }}</option>
        </select>
      </div>
      <div class="col-md-2 mb-2">
        <label for="al-keyword" class="small text-muted mb-1">動作／對象</label>
        <input id="al-keyword" v-model.trim="filters.keyword" type="search" class="form-control form-control-sm" />
      </div>
      <div class="col-md-2 mb-2 text-md-right">
        <button type="submit" class="btn btn-sm btn-primary mr-1">查詢</button>
        <button v-if="$can('audit:export')" type="button" class="btn btn-sm btn-default" @click="exportList">匯出</button>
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
            <th scope="col" style="width: 150px">時間</th>
            <th scope="col">人員</th>
            <th scope="col">管道</th>
            <th scope="col">模組</th>
            <th scope="col">動作／對象</th>
            <th scope="col">IP</th>
          </tr>
        </thead>
        <tbody v-if="!items.length">
          <tr>
            <td colspan="6" class="text-center text-muted py-4">{{ loading ? '讀取中…' : '這段期間沒有紀錄' }}</td>
          </tr>
        </tbody>
        <tbody v-for="item in items" :key="item.id">
          <tr class="log-row" :aria-expanded="expandedId === item.id" @click="toggle(item.id)">
            <td class="text-nowrap">{{ formatTime(item.createdAt) }}</td>
            <td>
              <a v-if="item.user" href="#" title="只看這個人的紀錄" @click.prevent.stop="filterUser(item.user)">{{ item.user.displayName }}</a>
              <span v-else class="text-muted">系統</span>
            </td>
            <td>{{ channelLabels[item.channel] || item.channel }}</td>
            <td>{{ moduleName(item.module) }}</td>
            <td>
              {{ item.actionName || item.action }}
              <span v-if="item.targetId" class="text-muted small ml-1">{{ item.targetType }} {{ item.targetId }}</span>
            </td>
            <td class="text-nowrap">{{ item.ip || '—' }}</td>
          </tr>
          <tr v-if="expandedId === item.id" class="detail-row">
            <td colspan="6">
              <div class="small text-muted mb-1">動作代碼：{{ item.action }}</div>
              <table v-if="changeRows(item.detail)" class="table table-sm table-bordered bg-white mb-0 change-table">
                <thead>
                  <tr><th scope="col">欄位</th><th scope="col">變更前</th><th scope="col">變更後</th></tr>
                </thead>
                <tbody>
                  <tr v-for="row in changeRows(item.detail)" :key="row.field">
                    <td>{{ row.field }}</td>
                    <td>{{ row.before }}</td>
                    <td>{{ row.after }}</td>
                  </tr>
                </tbody>
              </table>
              <json-block v-else :value="item.detail" empty-text="沒有詳細內容" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <admin-pagination v-model:page="page" v-model:page-size="pageSize" :total="total" @change="load" />
  </div>
</template>

<script>
import AdminPagination from "../AdminPagination.vue";
import JsonBlock from "./JsonBlock.vue";
import api from "../../plugins/api";
import { formatTaipeiDateTime, todayTaipeiDate, shiftDate, daysBetweenInclusive } from "../../utils/datetime";

const CHANNEL_LABELS = { web: "後台", app: "APP", worker: "排程", integration: "外部介接" };

function display(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export default {
  name: "AuditLogTab",
  components: { AdminPagination, JsonBlock },
  props: {
    modules: { type: Array, default: () => [] },
  },
  data() {
    const today = todayTaipeiDate();
    return {
      channelLabels: CHANNEL_LABELS,
      filters: { from: shiftDate(today, -6), to: today, module: "", channel: "", keyword: "", user: null },
      page: 1,
      pageSize: 20,
      total: 0,
      items: [],
      loading: false,
      listError: "",
      expandedId: null,
    };
  },
  created() {
    this.load();
  },
  methods: {
    formatTime(value) {
      return formatTaipeiDateTime(value, "—");
    },
    moduleName(code) {
      const mod = this.modules.find((m) => m.module === code);
      return mod ? mod.name : code || "—";
    },
    // { field: [before, after] } with plain values -> rows; anything else -> null (shown as JSON),
    // e.g. staff_role.set_permissions { before:[{…}], after:[{…}] } or exports { filter, count, file }.
    changeRows(detail) {
      if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
        return null;
      }
      const isPlain = (value) => value === null || typeof value !== "object";
      const keys = Object.keys(detail);
      if (!keys.length || !keys.every((key) => Array.isArray(detail[key]) && detail[key].length === 2 && detail[key].every(isPlain))) {
        return null;
      }
      return keys.map((key) => ({ field: key, before: display(detail[key][0]), after: display(detail[key][1]) }));
    },
    queryParams() {
      const params = { from: this.filters.from, to: this.filters.to };
      if (this.filters.module) params.module = this.filters.module;
      if (this.filters.channel) params.channel = this.filters.channel;
      if (this.filters.keyword) params.keyword = this.filters.keyword;
      if (this.filters.user) params.userUid = this.filters.user.userUid;
      return params;
    },
    checkRange() {
      const days = daysBetweenInclusive(this.filters.from, this.filters.to);
      if (!(days >= 1)) {
        return "請選擇正確的期間";
      }
      if (days > 366) {
        return "期間最多 1 年";
      }
      return "";
    },
    async load() {
      const rangeError = this.checkRange();
      if (rangeError) {
        this.listError = rangeError;
        return;
      }
      this.loading = true;
      try {
        const res = await api.getAuditLogs({ ...this.queryParams(), page: this.page, pageSize: this.pageSize });
        this.items = Array.isArray(res.data) ? res.data : [];
        this.total = res.meta && Number.isFinite(res.meta.total) ? res.meta.total : this.items.length;
        this.listError = "";
        this.expandedId = null;
      } catch (error) {
        this.listError = "讀取稽核紀錄失敗：" + api.getErrorMessage(error);
      } finally {
        this.loading = false;
      }
    },
    search() {
      this.page = 1;
      this.load();
    },
    toggle(id) {
      this.expandedId = this.expandedId === id ? null : id;
    },
    filterUser(user) {
      this.filters.user = user;
      this.search();
    },
    clearUser() {
      this.filters.user = null;
      this.search();
    },
    async exportList() {
      const rangeError = this.checkRange();
      if (rangeError) {
        this.listError = rangeError;
        return;
      }
      try {
        await api.exportAuditLogs(this.queryParams());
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
.detail-row td {
  background: #f8f9fa;
}
.change-table {
  max-width: 720px;
}
</style>
